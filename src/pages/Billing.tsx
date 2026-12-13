import { useEffect, useState } from 'react';
import { CATEGORIES, COVERING_KINDS, cleanCode, codePrices, dayKey, rememberCodes, rupees, saveBill, type Bill, type BillLine, type Category, type PayMode } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Confirm, Keypad, Modal, QrImage, Stepper, upiLink } from '../components/ui';
import { PrintReceipt, shareWhatsApp } from '../components/Receipt';
import { Art, Icon, ProductPic } from '../icons';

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

const photo = (name: string) => `${import.meta.env.BASE_URL}photos/${name}.jpg`;
const CAT_PHOTO: Record<Category, string> = { gold: 'necklace', fancy: 'bangle-red', imbom: 'ring', gift: 'giftbox' };
/** Name printed on the bill for the three simple categories. */
const LINE_NAME: Record<Category, string> = { gold: 'Covering', fancy: 'Fancy', imbom: 'Five Metal', gift: 'Gift' };

function LinePic({ line }: { line: BillLine }) {
  if (line.category === 'gold') return <ProductPic item={{ name: line.kind || line.name, group: 'Covering' }} size={30} />;
  return <img className="pic-photo" src={photo(CAT_PHOTO[line.category])} alt="" />;
}

export default function Billing() {
  const { settings, toast } = useApp();
  const [carts, setCarts] = useState<Cart[]>(loadCarts);
  const [activeIdx, setActiveIdx] = useState(0);
  const [cat, setCat] = useState<Category>('gold');
  const [flash, setFlash] = useState<string>('');
  const [showCartMobile, setShowCartMobile] = useState(false);

  const [editLine, setEditLine] = useState<BillLine | null>(null);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [payMode, setPayMode] = useState<PayMode | null>(null);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [doneBill, setDoneBill] = useState<Bill | null>(null);
  const [printBill, setPrintBill] = useState<Bill | null>(null);
  const popupOpen = !!(editLine || discountOpen || payMode || customerOpen || confirmClear || doneBill);

  useEffect(() => localStorage.setItem(CART_KEY, JSON.stringify(carts)), [carts]);
  const idx = Math.min(activeIdx, carts.length - 1);
  const cart = carts[idx];
  const subtotal = sumLines(cart.lines);
  const total = Math.max(0, subtotal - cart.discount);
  const count = cart.lines.reduce((a, l) => a + l.qty, 0);

  const updateCart = (fn: (c: Cart) => Cart) => setCarts((cs) => cs.map((c, i) => (i === idx ? fn(c) : c)));

  const addLine = (line: Omit<BillLine, 'key'>) => {
    updateCart((c) => {
      // the same thing at the same price just goes up in quantity
      const same = c.lines.find((l) => l.category === line.category && l.name === line.name && l.price === line.price);
      if (same) {
        setFlash(same.key);
        return { ...c, lines: c.lines.map((l) => (l === same ? { ...l, qty: l.qty + line.qty } : l)) };
      }
      const key = String(Date.now()) + Math.random().toString(36).slice(2, 6);
      setFlash(key);
      return { ...c, lines: [...c.lines, { ...line, key }] };
    });
    setTimeout(() => setFlash(''), 600);
  };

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
    await rememberCodes(cart.lines);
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

  useEffect(() => {
    if (!printBill) return;
    const id = setTimeout(() => {
      window.print();
      setPrintBill(null);
    }, 100);
    return () => clearTimeout(id);
  }, [printBill]);

  return (
    <div className="billing">
      <section className="tray">
        <div className="tray-top">
          <div className="cust-tabs" role="tablist">
            {carts.map((c, i) => (
              <div key={c.id} role="tab" aria-selected={i === idx} className={'cust-tab' + (i === idx ? ' on' : '')} onClick={() => setActiveIdx(i)}>
                <Icon name="user" size={18} />
                <span className="cust-name">{c.customerName || `${t('Customer')} ${i + 1}`}</span>
                {c.lines.length > 0 && <b className="cust-amt">{rupees(Math.max(0, sumLines(c.lines) - c.discount))}</b>}
                {carts.length > 1 && (
                  <button
                    className="x"
                    aria-label="Remove this customer"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeCustomerTab(i);
                    }}
                  >
                    <Icon name="close" size={14} />
                  </button>
                )}
              </div>
            ))}
            <button className="cust-add" onClick={addCustomer}>
              <Icon name="plus" size={18} /> {t('New customer')}
            </button>
          </div>
        </div>

        <div className="entry">
          <nav className="cat-cards" aria-label="What was sold">
            {CATEGORIES.map((c) => (
              <button key={c.id} className={'cat-card' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>
                <img src={photo(CAT_PHOTO[c.id])} alt="" />
                <span>{settings.lang === 'ta' ? c.ta : c.label}</span>
              </button>
            ))}
          </nav>
          <EntryPanel key={cat} cat={cat} listen={!popupOpen} onAdd={addLine} />
        </div>
      </section>

      {/* ---------------- RIGHT: the bill ---------------- */}
      <aside className={'cart' + (showCartMobile ? ' open' : '')}>
        <div className="cart-head">
          <button className="icon-btn mobile-only" aria-label={t('Back')} onClick={() => setShowCartMobile(false)}>
            <Icon name="back" />
          </button>
          <div className="cart-title">
            <h2>{t('Bill')}</h2>
            <small>
              {count} {count === 1 ? 'piece' : 'pieces'}
            </small>
          </div>
          <button className="cust-btn" onClick={() => setCustomerOpen(true)}>
            <Icon name="user" size={18} /> {cart.customerName || 'Add customer'}
          </button>
        </div>

        <div className="cart-lines">
          {cart.lines.length === 0 && (
            <div className="cart-empty">
              <Art k="bangle" size={64} />
              <p>{t('Tap items to add')}</p>
            </div>
          )}
          {cart.lines.map((l) => {
            return (
              <div key={l.key} className={'line' + (flash === l.key ? ' flash' : '')}>
                <button className="line-pic" onClick={() => setEditLine(l)} aria-label={`Change ${l.name}`}>
                  <LinePic line={l} />
                </button>
                <button className="line-name" onClick={() => setEditLine(l)}>
                  {l.name}
                </button>
                <span className="line-total">₹{l.price * l.qty}</span>
                <button className="line-price" onClick={() => setEditLine(l)}>
                  ₹{l.price} each <Icon name="pencil" size={13} />
                </button>
                <span className="line-ctl">
                  <Stepper value={l.qty} onChange={(n) => changeQty(l.key, n)} />
                  <button className="del" onClick={() => removeLine(l.key)} aria-label={`Remove ${l.name}`}>
                    <Icon name="trash" size={20} />
                  </button>
                </span>
              </div>
            );
          })}
        </div>

        <div className="cart-foot">
          <div className="sum-row">
            <span>Subtotal</span>
            <span>{rupees(subtotal)}</span>
          </div>
          <button className="sum-row link" disabled={!cart.lines.length} onClick={() => setDiscountOpen(true)}>
            <span>
              <Icon name="percent" size={18} /> {t('Discount')}
            </span>
            <span>{cart.discount ? '− ' + rupees(cart.discount) : 'Add discount'}</span>
          </button>
          <div className="grand">
            <span>{t('Total')}</span>
            <span className="grand-amt">{rupees(total)}</span>
          </div>
          <div className="pay-btns">
            <button className="pay pay-cash" disabled={!cart.lines.length} onClick={() => setPayMode('cash')}>
              <Icon name="cash" size={26} /> {t('Cash')}
            </button>
            <button className="pay pay-upi" disabled={!cart.lines.length} onClick={() => setPayMode('upi')}>
              <Icon name="qr" size={26} /> {t('UPI')}
            </button>
            <button className="pay pay-card" disabled={!cart.lines.length} onClick={() => setPayMode('card')}>
              <Icon name="card" size={26} /> {t('Card')}
            </button>
          </div>
          {cart.lines.length > 0 && (
            <button className="clear-btn" onClick={() => setConfirmClear(true)}>
              <Icon name="trash" size={16} /> {t('Clear all')}
            </button>
          )}
        </div>
      </aside>

      {/* phone: bottom bar opens the bill */}
      <button className="cart-bar mobile-only" onClick={() => setShowCartMobile(true)}>
        <span>
          {count} {count === 1 ? 'piece' : 'pieces'}
        </span>
        <b>{rupees(total)}</b>
        <span className="cart-bar-go">
          View bill <Icon name="next" size={18} />
        </span>
      </button>

      {/* ---------------- popups ---------------- */}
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
        <Modal title={t('Customer')} onClose={() => setCustomerOpen(false)}>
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
        <Modal title={t('Bill saved')} onClose={() => setDoneBill(null)}>
          <div className="done">
            <div className="done-amt">{rupees(doneBill.total)}</div>
            <div>
              Bill No. <b>{doneBill.billNo}</b>, paid by {doneBill.payMode.toUpperCase()}
            </div>
            {doneBill.payMode === 'cash' && doneBill.cashGiven && doneBill.cashGiven > doneBill.total && (
              <div className="change-big">
                {t('Give back')}: {rupees(doneBill.cashGiven - doneBill.total)}
              </div>
            )}
            <div className="row-btns">
              <button className="btn big ghost" onClick={() => setPrintBill(doneBill)}>
                <Icon name="print" /> {t('Print')}
              </button>
              <button className="btn big whatsapp" onClick={() => shareWhatsApp(doneBill, settings, doneBill.customerPhone)}>
                <Icon name="chat" /> WhatsApp
              </button>
            </div>
            <button className="btn big primary full" onClick={() => setDoneBill(null)}>
              {t('New bill')}
            </button>
          </div>
        </Modal>
      )}
      {printBill && <PrintReceipt bill={printBill} s={settings} />}
    </div>
  );
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Where a sale is typed in.
 * Covering: pick the piece, type its letter code and price.
 * Fancy, Five Metal, Gifts: just the amount.
 */
function EntryPanel({ cat, listen, onAdd }: { cat: Category; listen: boolean; onAdd: (l: Omit<BillLine, 'key'>) => void }) {
  const covering = cat === 'gold';
  const [kind, setKind] = useState('');
  const [code, setCode] = useState('');
  const [price, setPrice] = useState('');
  const [fresh, setFresh] = useState(false); // a remembered price is replaced by the first key typed
  const [known, setKnown] = useState<Record<string, number>>({});
  const [qty, setQty] = useState(1);
  const p = parseFloat(price) || 0;
  const ready = p > 0 && (!covering || !!kind);

  useEffect(() => {
    if (covering) codePrices().then(setKnown);
  }, [covering]);

  const typeCode = (next: string) => {
    const c = cleanCode(next);
    setCode(c);
    if (known[c]) {
      setPrice(String(known[c]));
      setFresh(true);
    } else if (fresh) {
      setPrice('');
      setFresh(false);
    }
  };

  const add = () => {
    if (!ready) return;
    const name = covering ? [kind, code].filter(Boolean).join(' ') : LINE_NAME[cat];
    onAdd({ name, category: cat, price: p, qty, ...(covering ? { kind, code: code || undefined } : {}) });
    if (covering && code) setKnown((k) => ({ ...k, [code]: p }));
    setCode('');
    setPrice('');
    setFresh(false);
    setQty(1);
  };

  // a keyboard works too: letters for the code, numbers for the price, Enter to add
  useEffect(() => {
    if (!listen) return;
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter') add();
      else if (covering && /^[a-zA-Z]$/.test(e.key)) typeCode(code + e.key);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const priceBox = (
    <div className="entry-col">
      <div className="entry-label">{covering ? 'Price' : 'Amount'}</div>
      <div className={'display' + (fresh ? ' suggested' : '')}>₹ {price || '0'}</div>
      <Keypad
        listen={listen}
        value={price}
        onChange={(v) => {
          if (fresh) {
            setFresh(false);
            setPrice(v.length > price.length ? v.slice(price.length) : '');
          } else setPrice(v);
        }}
      />
    </div>
  );

  return (
    <div className={'entry-panel' + (covering ? ' covering' : '')}>
      {covering && (
        <div className="kinds" role="radiogroup" aria-label="Item">
          {COVERING_KINDS.map((k) => (
            <button key={k} role="radio" aria-checked={kind === k} className={'kind' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
      )}
      <div className="entry-grid">
        {covering && (
          <div className="entry-col">
            <div className="entry-label">
              Code {known[code] ? <span className="entry-known">Last sold at ₹{known[code]}</span> : null}
            </div>
            <div className="code-display">{code || <span className="ph">Letters on the tag</span>}</div>
            <div className="letters">
              {LETTERS.map((l) => (
                <button key={l} className="letter" onClick={() => typeCode(code + l)}>
                  {l}
                </button>
              ))}
              <button className="letter wide" aria-label="Delete letter" onClick={() => typeCode(code.slice(0, -1))}>
                <Icon name="back" size={20} />
              </button>
            </div>
          </div>
        )}
        {priceBox}
      </div>
      <div className="entry-foot">
        <span className="entry-qty">
          {t('Qty')} <Stepper value={qty} onChange={setQty} />
        </span>
        <button className="btn big primary add-btn" disabled={!ready} onClick={add}>
          {covering && !kind ? 'Choose the item first' : <>Add to bill{p > 0 && ` ₹${p * qty}`}</>}
        </button>
      </div>
    </div>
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
    <Modal title={line.name} onClose={onClose}>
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
          <Icon name="trash" size={20} /> {t('Delete')}
        </button>
        <button className="btn big primary" disabled={p <= 0} onClick={() => onSave(p, qty, name.trim() || line.name)}>
          {t('Save')} ₹{p * qty}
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
    <Modal title={t('Discount')} onClose={onClose}>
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
          Apply discount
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
          <Icon name="cash" size={20} /> {t('Cash')}
        </button>
        <button className={mode === 'upi' ? 'on' : ''} onClick={() => setMode('upi')}>
          <Icon name="qr" size={20} /> {t('UPI')}
        </button>
        <button className={mode === 'card' ? 'on' : ''} onClick={() => setMode('card')}>
          <Icon name="card" size={20} /> {t('Card')}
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
            <Icon name="check" /> {t('Payment received')}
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
                {t('Scan & Pay')} to {upiId}
              </div>
              <div className="hint small">Works with GPay, PhonePe, Paytm and any UPI app</div>
            </>
          ) : (
            <p className="warn">Add your UPI ID in Settings to show the QR code here.</p>
          )}
          <button className="btn big primary full" disabled={busy} onClick={() => done()}>
            <Icon name="check" /> {t('Payment received')}
          </button>
        </div>
      )}

      {mode === 'card' && (
        <>
          <p className="hint">Swipe the card on your machine for {rupees(total)}, then press below.</p>
          <button className="btn big primary full" disabled={busy} onClick={() => done()}>
            <Icon name="check" /> {t('Payment received')}
          </button>
        </>
      )}
    </Modal>
  );
}
