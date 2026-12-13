import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORIES, catInfo, cleanCode, db, groupOrder, type Category, type Item } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Confirm, Modal } from '../components/ui';
import { Art, CATEGORY_ART, Icon, ProductPic, artKeyFor, photoToDataUrl } from '../icons';

export default function Items() {
  const { settings, toast } = useApp();
  const [cat, setCat] = useState<Category>('gold');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Item | null>(null);
  const items = useLiveQuery(() => db.items.toArray(), []) || [];

  const groupsFor = (c: Category) => groupOrder(c, items.filter((i) => i.category === c).map((i) => i.group));

  // category -> groups -> items, ready to print as a catalogue
  const sections = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = items.filter((i) => (s ? i.name.toLowerCase().includes(s) || i.group.toLowerCase().includes(s) || (i.code || '').toLowerCase().includes(s) : i.category === cat));
    const cats = s ? CATEGORIES.map((c) => c.id) : [cat];
    return cats.flatMap((c) =>
      groupOrder(c, list.filter((i) => i.category === c).map((i) => i.group)).map((g) => ({
        cat: c,
        group: g,
        list: list.filter((i) => i.category === c && i.group === g).sort((a, b) => a.price - b.price)
      }))
    );
  }, [items, cat, q]);

  const info = catInfo(cat);

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t('Items')}</h1>
        <label className="search-box light">
          <Icon name="search" size={20} />
          <input placeholder={t('Search') + ' all items'} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="btn primary" onClick={() => setEdit({ name: '', category: cat, group: groupsFor(cat)[0] || '', price: 0, active: 1 })}>
          <Icon name="plus" /> {t('Add item')}
        </button>
      </div>

      <nav className="cat-ribbon light">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            className={'cat' + (cat === c.id && !q ? ' on' : '')}
            style={{ '--c': c.color, '--tint': c.tint } as any}
            onClick={() => {
              setCat(c.id);
              setQ('');
            }}
          >
            <span className="cat-art">
              <Art k={CATEGORY_ART[c.id]} size={34} />
            </span>
            <span className="cat-text">
              <b>{settings.lang === 'ta' ? c.ta : c.label}</b>
              <small>
                {items.filter((i) => i.category === c.id).length} items{groupsFor(c.id).length > 1 ? `, ${groupsFor(c.id).length} groups` : ''}
              </small>
            </span>
          </button>
        ))}
      </nav>

      {!q && (
        <div className="cat-banner" style={{ '--c': info.color, '--tint': info.tint } as any}>
          <Art k={CATEGORY_ART[cat]} size={56} />
          <div>
            <h2>{settings.lang === 'ta' ? info.ta : info.label}</h2>
            <p>Tap a product to change its price, name or photo. Starred products come first on the billing screen.</p>
          </div>
        </div>
      )}

      {sections.map((sec) => {
        const ci = catInfo(sec.cat);
        return (
          <section key={sec.cat + sec.group} className="cat-group" style={{ '--c': ci.color, '--tint': ci.tint } as any}>
            <header>
              <span className="cg-art">
                <Art k={artKeyFor(sec.group) !== 'tag' ? artKeyFor(sec.group) : artKeyFor(sec.list[0]?.name || '')} size={30} />
              </span>
              <h3>
                {sec.group}
                {q && <small> in {ci.label}</small>}
              </h3>
              <span className="cg-n">{sec.list.length}</span>
              <button
                className="cg-add"
                onClick={() => setEdit({ name: '', category: sec.cat, group: sec.group, price: 0, active: 1 })}
                aria-label={`Add item to ${sec.group}`}
              >
                <Icon name="plus" size={18} /> Add
              </button>
            </header>
            <div className="cg-items">
              {sec.list.map((it) => (
                <button key={it.id} className={'cg-item' + (it.active ? '' : ' off')} onClick={() => setEdit(it)}>
                  <span className="cg-pic">
                    <ProductPic item={it} size={40} />
                  </span>
                  <span className="cg-name">
                    {it.name}
                    {it.code && <small className="cg-code">Code {it.code}</small>}
                    {!it.active && <small>Hidden from billing</small>}
                  </span>
                  {it.fav ? <Icon name="star" size={16} className="cg-star" /> : null}
                  <span className="cg-price">₹{it.price}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {sections.length === 0 && <p className="empty">No items match “{q}”.</p>}

      {edit && (
        <ItemEditor
          item={edit}
          groups={groupsFor}
          lang={settings.lang}
          onClose={() => setEdit(null)}
          onSaved={(msg) => {
            setEdit(null);
            toast(msg);
          }}
        />
      )}
    </div>
  );
}

function ItemEditor({
  item,
  groups,
  lang,
  onClose,
  onSaved
}: {
  item: Item;
  groups: (c: Category) => string[];
  lang: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [f, setF] = useState<Item>(item);
  const [newGroup, setNewGroup] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Item>) => setF((x) => ({ ...x, ...p }));
  const valid = f.name.trim() && f.price > 0 && f.group.trim();
  const ci = catInfo(f.category);

  const save = async () => {
    const row = { ...f, name: f.name.trim(), group: f.group.trim() };
    if (row.code) {
      const clash = await db.items.where('code').equals(row.code).first();
      if (clash && clash.id !== row.id) return onSaved(`Code ${row.code} is already used for ${clash.name}`);
    }
    if (row.id) await db.items.put(row);
    else await db.items.add(row);
    onSaved(`Saved ${row.name}`);
  };

  return (
    <Modal title={item.id ? 'Edit item' : t('Add item')} onClose={onClose}>
      <div className="photo-row" style={{ '--c': ci.color, '--tint': ci.tint } as any}>
        <span className="photo-big">
          <ProductPic item={{ ...f, name: f.name || f.group }} size={64} />
        </span>
        <div className="photo-actions">
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>
            <Icon name="camera" /> {f.photo ? 'Retake photo' : 'Take photo'}
          </button>
          {f.photo && (
            <button className="btn ghost danger-text" onClick={() => set({ photo: undefined })}>
              Use drawing instead
            </button>
          )}
          <small>A photo helps find the item faster while billing.</small>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) set({ photo: await photoToDataUrl(file) });
          }}
        />
      </div>
      <div className="seg wrap">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={f.category === c.id ? 'on' : ''} style={{ '--c': c.color } as any} onClick={() => set({ category: c.id, group: groups(c.id)[0] || '' })}>
            {lang === 'ta' ? c.ta : c.label}
          </button>
        ))}
      </div>
      <label className="field">
        {t('Name')}
        <input autoFocus={!item.id} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="For example: Glass Bangles A Grade" />
      </label>
      {f.category === 'gold' && (
        <label className="field">
          Sales code (2 to 3 letters, like AX or CXX)
          <input value={f.code || ''} onChange={(e) => set({ code: cleanCode(e.target.value) || undefined })} placeholder="For example: AX" style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }} />
        </label>
      )}
      <label className="field">
        {t('Price')} in ₹
        <input inputMode="decimal" value={f.price || ''} onChange={(e) => set({ price: parseFloat(e.target.value) || 0 })} />
      </label>
      <div className="field">
        Group
        {!newGroup ? (
          <div className="chips">
            {groups(f.category).map((g) => (
              <button key={g} className={'chip' + (f.group === g ? ' on' : '')} onClick={() => set({ group: g })}>
                {g}
              </button>
            ))}
            <button
              className="chip"
              onClick={() => {
                setNewGroup(true);
                set({ group: '' });
              }}
            >
              <Icon name="plus" size={16} /> New group
            </button>
          </div>
        ) : (
          <input value={f.group} onChange={(e) => set({ group: e.target.value })} placeholder="For example: Hair Clips" />
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={!!f.fav} onChange={(e) => set({ fav: e.target.checked ? 1 : 0 })} /> Star it: show first while billing
      </label>
      <label className="check">
        <input type="checkbox" checked={!f.active} onChange={(e) => set({ active: e.target.checked ? 0 : 1 })} /> Out of stock: hide from billing
      </label>
      <div className="row-btns">
        {item.id && (
          <button className="btn big danger" onClick={() => setAskDel(true)}>
            <Icon name="trash" /> {t('Delete')}
          </button>
        )}
        <button className="btn big primary" disabled={!valid} onClick={save}>
          {t('Save')} item
        </button>
      </div>
      {askDel && (
        <Confirm
          text={`Delete “${item.name}”? Old bills will still show it.`}
          yes={t('Delete')}
          onNo={() => setAskDel(false)}
          onYes={async () => {
            await db.items.delete(item.id!);
            onSaved(`Deleted ${item.name}`);
          }}
        />
      )}
    </Modal>
  );
}
