import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORIES, catInfo, db, dayKey, rupees, saveBill, type Bill, type BillLine, type Category, type Item, type PayMode } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Confirm, Keypad, Modal, QrImage, Stepper, upiLink } from '../components/ui';
import { PrintReceipt, shareWhatsApp } from '../components/Receipt';

interface Cart {
  id: number;
  lines: BillLine[];
  discount: number;
  customerName: string;
  customerPhone: string;
}

const CART_KEY = 'billing.carts';
const newCart = (): Cart => ({ id: Date.now() + Math.random(), lines: [], discount: 0, customerName: '', customerPhone: '' });
const loadCarts = (): Cart[] => {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    if (Array.isArray(c) && c.length) return c;
  } catch {}
  return [newCart()];
};
const sumLines = (ls: BillLine[]) => ls.reduce((a, l) => a + l.price * l.qty, 0);

type Tab = 'popular' | Category;

export default function Billing() {
  const { settings, toast } = useApp();
  const [carts, setCarts] = useState<Cart[]>(loadCarts);
  const [activeIdx, setActiveIdx] = useState(0);
  const [tab, setTab] = useState<Tab>('popular');
  const [group, setGroup] = useState<string>('');
  const [q, setQ] = useState('');
  const [flash, setFlash] = useState<string>('');
  const [showCartMobile, setShowCartMobile] = useState(false);

  const [customOpen, setCustomOpen] = useState(false);
  const [editLine, setEditLine] = useState<BillLine | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [payMode, setPayMode] = useState<PayMode | null>(null);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [doneBill, setDoneBill] = useState<Bill | null>(null);
  const [printBill, setPrintBill] = useState<Bill | null>(null);

  useEffect(() => localStorage.setItem(CART_KEY, JSON.stringify(carts)), [carts]);
  const idx = Math.min(activeIdx, carts.length - 1);
  const cart = carts[idx];
  const subtotal = sumLines(cart.lines);
  const total = Math.max(0, subtotal - cart.discount);
  const count = cart.lines.reduce((a, l) => a + l.qty, 0);

  const updateCart = (fn: (c: Cart) => Cart) => setCarts((cs) => cs.map((c, i) => (i === idx ? fn(c) : c)));

  const items = useLiveQuery(() => db.items.where('active').equals(1).toArray(), []) || [];

  const groups = useMemo(() => {
    if (tab === 'popular') return [];
    return [...new Set(items.filter((i) => i.category === tab).map((i) => i.group))];
  }, [items, tab]);

  const shown = useMemo(() => {
    let list = items;
    const s = q.trim().toLowerCase();
    if (s) list = list.filter((i) => i.name.toLowerCase().includes(s) || i.group.toLowerCase().includes(s));
    else if (tab === 'popular') list = [...list].sort((a, b) => (b.fav || 0) - (a.fav || 0) || (b.sold || 0) - (a.sold || 0)).slice(0, 30);
    else {
      list = list.filter((i) => i.category === tab && (!group || i.group === group));
      list = [...list].sort((a, b) => (b.fav || 0) - (a.fav || 0) || a.group.localeCompare(b.group) || a.price - b.price);
    }
    return list;
  }, [items, tab, group, q]);

  const addLine = (line: Omit<BillLine, 'key'>) => {
    updateCart((c) => {
      const same = c.lines.find((l) => l.itemId && l.itemId === line.itemId && l.price === line.price);
      if (same) {
        setFlash(same.key);
        return { ...c, lines: c.lines.map((l) => (l === same ? { ...l, qty: l.qty + line.qty } : l)) };
      }
      const key = String(Date.now()) + Math.random().toString(36).slice(2, 6);
      setFlash(key);
      return { ...c, lines: [...c.lines, { ...line, key }] };
    });
    setTimeout(() => setFlash(''), 500);
  };

  const addItem = (it: Item) => addLine({ itemId: it.id, name: it.name, category: it.category, price: it.price, qty: 1 });

  const changeQty = (key: string, qty: number) =>
    updateCart((c) => ({ ...c, lines: c.lines.map((l) => (l.key === key ? { ...l, qty } : l)) }));

  const removeLine = (key: string) => {
    const before = cart;
    const removed = cart.lines.find((l) => l.key === key);
    updateCart((c) => ({ ...c, lines: c.lines.filter((l) => l.key !== key) }));
    const cartId = before.id;
    toast(`Removed ${removed?.name}`, {
      label: t('Undo'),
      run: () => setCarts((cs) => cs.map((c) => (c.id === cartId ? before : c)))
    });
  };

  const clearCart = () => {
    const before = cart;
    updateCart((c) => ({ ...newCart(), id: c.id }));
    setConfirmClear(false);
    toast('Bill cleared', { label: t('Undo'), run: () => setCarts((cs) => cs.map((c) => (c.id === before.id ? before : c))) });
  };

  const addCustomer = () => {
    setCarts((cs) => [...cs, newCart()]);
    setActiveIdx(carts.length);
  };

  const closeCustomerTab = (i: number) => {
    if (carts[i].lines.length && !window.confirm('This customer has items. Remove this bill?')) return;
    setCarts((cs) => (cs.length === 1 ? [newCart()] : cs.filter((_, j) => j !== i)));
    setActiveIdx((a) => Math.max(0, a >= i ? a - 1 : a));
  };

  const finish = async (mode: PayMode, cashGiven?: number) => {
    const now = new Date();
    const bill = await saveBill({
      createdAt: now.getTime(),
      day: dayKey(now),
      customerName: cart.customerName.trim() || undefined,
      customerPhone: cart.customerPhone.trim() || undefined,
      lines: cart.lines,
      subtotal,
      discount: cart.discount,
      total,
      payMode: mode,
      cashGiven,
      status: 'paid'
    });
    setPayMode(null);
    setShowCartMobile(false);
    setDoneBill(bill);
    // remove this cart; keep others waiting
    setCarts((cs) => {
      const rest = cs.filter((_, i) => i !== idx);
      return rest.length ? rest : [newCart()];
    });
    setActiveIdx(0);
  };

  useEffect(() => {
    if (!printBill) return;
    const id = setTimeout(() => {
      window.print();
      setPrintBill(null);
    }, 100);
    return () => clearTimeout(id);
  }, [printBill]);

  const catColor = tab === 'popular' ? '#7a1f4b' : catInfo(tab).color;

  return (
    <div className="billing">
      {/* ---------------- LEFT: items ---------------- */}
      <section className="catalog">
        <div className="cust-tabs">
          {carts.map((c, i) => (
            <div key={c.id} className={'cust-tab' + (i === idx ? ' on' : '')} onClick={() => setActiveIdx(i)}>
              <span>
                🧍 {c.customerName || `${t('Customer')} ${i + 1}`}
                {c.lines.length > 0 && <b> · {rupees(Math.max(0, sumLines(c.lines) - c.discount))}</b>}
              </span>
              {carts.length > 1 && (
                <button
                  className="x"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeCustomerTab(i);
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          <button className="cust-add" onClick={addCustomer}>
            ＋ {t('New customer')}
          </button>
        </div>

        <div className="search-row">
          <input
            className="search"
            placeholder={'🔍 ' + t('Search') + '…  (e.g. bangle, clip)'}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button className="btn ghost" onClick={() => setQ('')}>
              ✕
            </button>
          )}
        </div>

        <div className="cat-tabs">
          <button className={'cat-tab' + (tab === 'popular' ? ' on' : '')} style={{ '--c': '#7a1f4b' } as any} onClick={() => { setTab('popular'); setGroup(''); setQ(''); }}>
            ⭐ {t('Popular')}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={'cat-tab' + (tab === c.id ? ' on' : '')}
              style={{ '--c': c.color } as any}
              onClick={() => {
                setTab(c.id);
                setGroup('');
                setQ('');
              }}
            >
              {c.emoji} {settings.lang === 'ta' ? c.ta : c.label}
            </button>
          ))}
        </div>

        {groups.length > 1 && !q && (
          <div className="chips">
            <button className={'chip' + (!group ? ' on' : '')} onClick={() => setGroup('')}>
              {t('All')}
            </button>
            {groups.map((g) => (
              <button key={g} className={'chip' + (group === g ? ' on' : '')} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
        )}

        <div className="grid" style={{ '--c': catColor } as any}>
          <button className="tile tile-custom" onClick={() => setCustomOpen(true)}>
            <span className="tile-icon">⌨️</span>
            <span className="tile-name">{t('Type price')}</span>
            <span className="tile-sub">any item</span>
          </button>
          {shown.map((it) => {
            const inCart = cart.lines.filter((l) => l.itemId === it.id).reduce((a, l) => a + l.qty, 0);
            return (
              <button
                key={it.id}
                className="tile"
                style={{ '--c': catInfo(it.category).color } as any}
                onClick={() => addItem(it)}
              >
                {inCart > 0 && <span className="badge">{inCart}</span>}
                <span className="tile-name">{it.name}</span>
                <span className="tile-price">₹{it.price}</span>
                <span className="tile-sub">{it.group}</span>
              </button>
            );
          })}
          {shown.length === 0 && <p className="empty">No items found. Use “{t('Type price')}” to bill it.</p>}
        </div>
      </section>

      {/* ---------------- RIGHT: cart ---------------- */}
      <aside className={'cart' + (showCartMobile ? ' open' : '')}>
        <div className="cart-head">
          <button className="btn ghost mobile-only" onClick={() => setShowCartMobile(false)}>
            ← {t('Back')}
          </button>
          <h2>
            🧾 {t('Bill')} <small>({count} items)</small>
          </h2>
          <button className="btn ghost sm" onClick={() => setCustomerOpen(true)}>
            👤 {cart.customerName || t('Name')}
          </button>
        </div>

        <div className="cart-lines">
          {cart.lines.length === 0 && <div className="cart-empty">👈 {t('Tap items to add')}</div>}
          {cart.lines.map((l) => (
            <div key={l.key} className={'line' + (flash === l.key ? ' flash' : '')} style={{ '--c': catInfo(l.category).color } as any}>
              <button className="line-info" onClick={() => setEditLine(l)}>
                <span className="line-name">{l.name}</span>
                <span className="line-price">
                  ₹{l.price} × {l.qty} <u>edit ✎</u>
                </span>
              </button>
              <Stepper value={l.qty} onChange={(n) => changeQty(l.key, n)} />
              <span className="line-total">₹{l.price * l.qty}</span>
              <button className="del" onClick={() => removeLine(l.key)} aria-label="Delete">
                🗑
              </button>
            </div>
          ))}
        </div>

        <div className="cart-foot">
          <div className="sum-row">
            <span>Subtotal</span>
            <span>{rupees(subtotal)}</span>
          </div>
          <button className="sum-row link" onClick={() => cart.lines.length && setDiscountOpen(true)}>
            <span>🏷️ {t('Discount')}</span>
            <span>{cart.discount ? '- ' + rupees(cart.discount) : 'Add ＋'}</span>
          </button>
          <div className="grand">
            <span>{t('Total')}</span>
            <span>{rupees(total)}</span>
          </div>
          <div className="pay-btns">
            <button className="pay cash" disabled={!cart.lines.length} onClick={() => setPayMode('cash')}>
              💵 {t('Cash')}
            </button>
            <button className="pay upi" disabled={!cart.lines.length} onClick={() => setPayMode('upi')}>
              📱 {t('UPI')}
            </button>
            <button className="pay card" disabled={!cart.lines.length} onClick={() => setPayMode('card')}>
              💳 {t('Card')}
            </button>
          </div>
          {cart.lines.length > 0 && (
            <button className="btn ghost danger-text full" onClick={() => setConfirmClear(true)}>
              🗑 {t('Clear all')}
            </button>
          )}
        </div>
      </aside>

      {/* mobile bottom bar */}
      <button className="cart-bar mobile-only" onClick={() => setShowCartMobile(true)}>
        <span>🧾 {count} items</span>
        <b>{rupees(total)}</b>
        <span>View bill →</span>
      </button>

      {/* ---------------- popups ---------------- */}
      {customOpen && (
        <CustomItemModal
          defaultCat={tab === 'popular' ? 'fancy' : tab}
          lang={settings.lang}
          onClose={() => setCustomOpen(false)}
          onAdd={(l) => {
            addLine(l);
            setCustomOpen(false);
          }}
        />
      )}
      {editLine && (
        <EditLineModal
          line={editLine}
          onClose={() => setEditLine(null)}
          onSave={(price, qty, name) => {
            updateCart((c) => ({ ...c, lines: c.lines.map((l) => (l.key === editLine.key ? { ...l, price, qty, name } : l)) }));
            setEditLine(null);
          }}
          onDelete={() => {
            removeLine(editLine.key);
            setEditLine(null);
          }}
        />
      )}
      {discountOpen && (
        <DiscountModal
          subtotal={subtotal}
          current={cart.discount}
          onClose={() => setDiscountOpen(false)}
          onSave={(d) => {
            updateCart((c) => ({ ...c, discount: d }));
            setDiscountOpen(false);
          }}
        />
      )}
      {customerOpen && (
        <Modal title={'👤 ' + t('Customer')} onClose={() => setCustomerOpen(false)}>
          <label className="field">
            {t('Name')} (optional)
            <input autoFocus value={cart.customerName} onChange={(e) => updateCart((c) => ({ ...c, customerName: e.target.value }))} />
          </label>
          <label className="field">
            {t('Phone')} (optional, for WhatsApp bill)
            <input inputMode="tel" value={cart.customerPhone} onChange={(e) => updateCart((c) => ({ ...c, customerPhone: e.target.value }))} />
          </label>
          <button className="btn big primary full" onClick={() => setCustomerOpen(false)}>
            {t('Done')}
          </button>
        </Modal>
      )}
      {payMode && (
        <PayModal
          mode={payMode}
          setMode={setPayMode}
          total={total}
          upiId={settings.upiId}
          upiName={settings.upiName || settings.shopName}
          shopName={settings.shopName}
          onClose={() => setPayMode(null)}
          onDone={finish}
        />
      )}
      {confirmClear && <Confirm text="Remove all items from this bill?" yes={t('Clear all')} onYes={clearCart} onNo={() => setConfirmClear(false)} />}
      {doneBill && (
        <Modal title={'✅ ' + t('Bill saved')} onClose={() => setDoneBill(null)}>
          <div className="done">
            <div className="done-amt">{rupees(doneBill.total)}</div>
            <div>
              Bill No. <b>{doneBill.billNo}</b> · {doneBill.payMode.toUpperCase()}
            </div>
            {doneBill.payMode === 'cash' && doneBill.cashGiven && doneBill.cashGiven > doneBill.total && (
              <div className="change-big">
                {t('Give back')}: {rupees(doneBill.cashGiven - doneBill.total)}
              </div>
            )}
            <div className="row-btns">
              <button className="btn big ghost" onClick={() => setPrintBill(doneBill)}>
                🖨️ {t('Print')}
              </button>
              <button className="btn big whatsapp" onClick={() => shareWhatsApp(doneBill, settings, doneBill.customerPhone)}>
                WhatsApp
              </button>
            </div>
            <button className="btn big primary full" onClick={() => setDoneBill(null)}>
              ＋ {t('New bill')}
            </button>
          </div>
        </Modal>
      )}
      {printBill && <PrintReceipt bill={printBill} s={settings} />}
    </div>
  );
}

/* ================= popups ================= */

function CustomItemModal({
  defaultCat,
  lang,
  onClose,
  onAdd
}: {
  defaultCat: Category;
  lang: string;
  onClose: () => void;
  onAdd: (l: Omit<BillLine, 'key'>) => void;
}) {
  const [cat, setCat] = useState<Category>(defaultCat);
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [name, setName] = useState('');
  const p = parseFloat(price) || 0;
  const info = catInfo(cat);
  return (
    <Modal title={'⌨️ ' + t('Type price')} onClose={onClose}>
      <div className="seg">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={cat === c.id ? 'on' : ''} style={{ '--c': c.color } as any} onClick={() => setCat(c.id)}>
            {c.emoji} {lang === 'ta' ? c.ta : c.label}
          </button>
        ))}
      </div>
      <div className="display">₹ {price || '0'}</div>
      <Keypad value={price} onChange={setPrice} />
      <div className="qty-row">
        <span>{t('Qty')}</span>
        <Stepper value={qty} onChange={setQty} />
      </div>
      <input className="name-input" placeholder={`Item name (optional) – default “${info.label} item”`} value={name} onChange={(e) => setName(e.target.value)} />
      <button
        className="btn big primary full"
        disabled={p <= 0}
        onClick={() => onAdd({ name: name.trim() || `${info.label} item`, category: cat, price: p, qty })}
      >
        {t('Add')} {p > 0 && `₹${p * qty}`}
      </button>
    </Modal>
  );
}

function EditLineModal({
  line,
  onClose,
  onSave,
  onDelete
}: {
  line: BillLine;
  onClose: () => void;
  onSave: (price: number, qty: number, name: string) => void;
  onDelete: () => void;
}) {
  const [price, setPrice] = useState(String(line.price));
  const [qty, setQty] = useState(line.qty);
  const [name, setName] = useState(line.name);
  const [fresh, setFresh] = useState(true); // first key press replaces the old price
  const p = parseFloat(price) || 0;
  return (
    <Modal title={'✎ ' + line.name} onClose={onClose}>
      <input className="name-input" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="display">₹ {price || '0'}</div>
      <Keypad
        value={price}
        onChange={(v) => {
          if (fresh) {
            setFresh(false);
            setPrice(v.length > price.length ? v.slice(price.length) : '');
          } else setPrice(v);
        }}
      />
      <div className="qty-row">
        <span>{t('Qty')}</span>
        <Stepper value={qty} onChange={setQty} />
      </div>
      <div className="row-btns">
        <button className="btn big danger" onClick={onDelete}>
          🗑 {t('Delete')}
        </button>
        <button className="btn big primary" disabled={p <= 0} onClick={() => onSave(p, qty, name.trim() || line.name)}>
          ✓ {t('Save')} ₹{p * qty}
        </button>
      </div>
    </Modal>
  );
}

function DiscountModal({
  subtotal,
  current,
  onClose,
  onSave
}: {
  subtotal: number;
  current: number;
  onClose: () => void;
  onSave: (d: number) => void;
}) {
  const [val, setVal] = useState(current ? String(current) : '');
  const [pct, setPct] = useState(false);
  const n = parseFloat(val) || 0;
  const d = Math.min(subtotal, Math.round(pct ? (subtotal * n) / 100 : n));
  const roundTo = (step: number) => subtotal - Math.floor(subtotal / step) * step;
  return (
    <Modal title={'🏷️ ' + t('Discount')} onClose={onClose}>
      <div className="seg">
        <button className={!pct ? 'on' : ''} onClick={() => setPct(false)}>
          ₹ Rupees
        </button>
        <button className={pct ? 'on' : ''} onClick={() => setPct(true)}>
          % Percent
        </button>
      </div>
      <div className="quick">
        {[5, 10].map((p) => (
          <button key={p} className="chip" onClick={() => { setPct(true); setVal(String(p)); }}>
            {p}%
          </button>
        ))}
        {[10, 50, 100].map((s) => roundTo(s) > 0 && (
          <button key={s} className="chip" onClick={() => { setPct(false); setVal(String(roundTo(s))); }}>
            Round to ₹{subtotal - roundTo(s)}
          </button>
        ))}
      </div>
      <div className="display">
        {pct ? `${val || 0}% = ` : ''}- ₹{d}
      </div>
      <Keypad value={val} onChange={setVal} />
      <div className="sum-row big-text">
        <span>New total</span>
        <b>{rupees(subtotal - d)}</b>
      </div>
      <div className="row-btns">
        <button className="btn big ghost" onClick={() => onSave(0)}>
          No discount
        </button>
        <button className="btn big primary" onClick={() => onSave(d)}>
          ✓ {t('Save')}
        </button>
      </div>
    </Modal>
  );
}

function PayModal({
  mode,
  setMode,
  total,
  upiId,
  upiName,
  shopName,
  onClose,
  onDone
}: {
  mode: PayMode;
  setMode: (m: PayMode) => void;
  total: number;
  upiId: string;
  upiName: string;
  shopName: string;
  onClose: () => void;
  onDone: (m: PayMode, cashGiven?: number) => Promise<void>;
}) {
  const [given, setGiven] = useState('');
  const [busy, setBusy] = useState(false);
  const g = parseFloat(given) || 0;
  const done = async (cash?: number) => {
    if (busy) return;
    setBusy(true);
    await onDone(mode, cash);
  };
  const notes = [...new Set([total, Math.ceil(total / 100) * 100, Math.ceil(total / 500) * 500, 2000].filter((n) => n >= total))].slice(0, 4);
  return (
    <Modal title={`${t('Total')}: ${rupees(total)}`} onClose={onClose} wide={mode === 'upi'}>
      <div className="seg">
        <button className={mode === 'cash' ? 'on' : ''} onClick={() => setMode('cash')}>
          💵 {t('Cash')}
        </button>
        <button className={mode === 'upi' ? 'on' : ''} onClick={() => setMode('upi')}>
          📱 {t('UPI')}
        </button>
        <button className={mode === 'card' ? 'on' : ''} onClick={() => setMode('card')}>
          💳 {t('Card')}
        </button>
      </div>

      {mode === 'cash' && (
        <>
          <p className="hint">{t('Money received')} (optional – to see change)</p>
          <div className="quick">
            {notes.map((n) => (
              <button key={n} className="chip big" onClick={() => setGiven(String(n))}>
                ₹{n}
              </button>
            ))}
          </div>
          <div className="display">₹ {given || '0'}</div>
          <Keypad value={given} onChange={setGiven} />
          {g > 0 && (
            <div className={'change-big' + (g < total ? ' short' : '')}>
              {g >= total ? `${t('Give back')}: ${rupees(g - total)}` : `Short by ${rupees(total - g)}`}
            </div>
          )}
          <button className="btn big primary full" disabled={busy || (g > 0 && g < total)} onClick={() => done(g || undefined)}>
            ✓ {t('Payment received')}
          </button>
        </>
      )}

      {mode === 'upi' && (
        <div className="upi-box">
          {upiId ? (
            <>
              <QrImage text={upiLink(upiId, upiName, total, `${shopName} bill`)} size={280} />
              <div className="upi-amt">{rupees(total)}</div>
              <div className="hint">
                {t('Scan & Pay')} · {upiId}
              </div>
              <div className="hint small">GPay · PhonePe · Paytm · any UPI app</div>
            </>
          ) : (
            <p className="warn">⚠️ Please add your UPI ID in Settings ⚙️ to show the QR code.</p>
          )}
          <button className="btn big primary full" disabled={busy} onClick={() => done()}>
            ✓ {t('Payment received')}
          </button>
        </div>
      )}

      {mode === 'card' && (
        <>
          <p className="hint">Swipe the card on your machine for {rupees(total)}, then press below.</p>
          <button className="btn big primary full" disabled={busy} onClick={() => done()}>
            ✓ {t('Payment received')}
          </button>
        </>
      )}
    </Modal>
  );
}
