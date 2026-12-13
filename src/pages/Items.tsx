import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORIES, catInfo, db, type Category, type Item } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Confirm, Modal } from '../components/ui';

export default function Items() {
  const { settings, toast } = useApp();
  const [cat, setCat] = useState<Category>('gold');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Item | null>(null);
  const items = useLiveQuery(() => db.items.toArray(), []) || [];

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items
      .filter((i) => (s ? i.name.toLowerCase().includes(s) : i.category === cat))
      .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  }, [items, cat, q]);

  const groupsFor = (c: Category) => [...new Set(items.filter((i) => i.category === c).map((i) => i.group))];

  return (
    <div className="page">
      <div className="page-head">
        <h1>📦 {t('Items')}</h1>
        <input className="search" placeholder={'🔍 ' + t('Search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" onClick={() => setEdit({ name: '', category: cat, group: groupsFor(cat)[0] || '', price: 0, active: 1 })}>
          ＋ {t('Add item')}
        </button>
      </div>
      <div className="cat-tabs">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={'cat-tab' + (cat === c.id && !q ? ' on' : '')} style={{ '--c': c.color } as any} onClick={() => { setCat(c.id); setQ(''); }}>
            {c.emoji} {settings.lang === 'ta' ? c.ta : c.label} <small>({items.filter((i) => i.category === c.id).length})</small>
          </button>
        ))}
      </div>
      <p className="hint">Tap an item to change its price or name. ⭐ items show first while billing.</p>
      <div className="item-list">
        {shown.map((it) => (
          <button key={it.id} className={'item-row' + (it.active ? '' : ' off')} onClick={() => setEdit(it)}>
            <span className="dot" style={{ background: catInfo(it.category).color }} />
            <span className="iname">
              {it.fav ? '⭐ ' : ''}
              {it.name}
              {!it.active && ' (hidden)'}
            </span>
            <span className="igroup">{it.group}</span>
            <span className="iprice">₹{it.price}</span>
          </button>
        ))}
        {shown.length === 0 && <p className="empty">No items.</p>}
      </div>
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
  const set = (p: Partial<Item>) => setF((x) => ({ ...x, ...p }));
  const valid = f.name.trim() && f.price > 0 && f.group.trim();

  const save = async () => {
    const row = { ...f, name: f.name.trim(), group: f.group.trim() };
    if (row.id) await db.items.put(row);
    else await db.items.add(row);
    onSaved(`Saved ${row.name}`);
  };

  return (
    <Modal title={item.id ? '✎ Edit item' : '＋ ' + t('Add item')} onClose={onClose}>
      <div className="seg wrap">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={f.category === c.id ? 'on' : ''} style={{ '--c': c.color } as any} onClick={() => set({ category: c.id, group: groups(c.id)[0] || '' })}>
            {c.emoji} {lang === 'ta' ? c.ta : c.label}
          </button>
        ))}
      </div>
      <label className="field">
        {t('Name')}
        <input autoFocus value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Glass Bangles (A grade)" />
      </label>
      <label className="field">
        {t('Price')} (₹)
        <input inputMode="decimal" value={f.price || ''} onChange={(e) => set({ price: parseFloat(e.target.value) || 0 })} />
      </label>
      <div className="field">
        Type / Group
        {!newGroup ? (
          <div className="chips">
            {groups(f.category).map((g) => (
              <button key={g} className={'chip' + (f.group === g ? ' on' : '')} onClick={() => set({ group: g })}>
                {g}
              </button>
            ))}
            <button className="chip" onClick={() => { setNewGroup(true); set({ group: '' }); }}>
              ＋ New
            </button>
          </div>
        ) : (
          <input value={f.group} onChange={(e) => set({ group: e.target.value })} placeholder="e.g. Hair clips" />
        )}
      </div>
      <label className="check">
        <input type="checkbox" checked={!!f.fav} onChange={(e) => set({ fav: e.target.checked ? 1 : 0 })} /> ⭐ Show first (fast item)
      </label>
      <label className="check">
        <input type="checkbox" checked={!f.active} onChange={(e) => set({ active: e.target.checked ? 0 : 1 })} /> Hide from billing (out of stock)
      </label>
      <div className="row-btns">
        {item.id && (
          <button className="btn big danger" onClick={() => setAskDel(true)}>
            🗑 {t('Delete')}
          </button>
        )}
        <button className="btn big primary" disabled={!valid} onClick={save}>
          ✓ {t('Save')}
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
