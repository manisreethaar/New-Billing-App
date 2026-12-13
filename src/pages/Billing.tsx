import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORIES, catInfo, cleanCode, db, dayKey, groupOrder, rupees, saveBill, suggestedPrice, type Bill, type BillLine, type Category, type Item, type PayMode } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Confirm, Keypad, Modal, QrImage, Stepper, upiLink } from '../components/ui';
import { PrintReceipt, shareWhatsApp } from '../components/Receipt';
import { Art, CATEGORY_ART, Icon, ProductPic, artKeyFor } from '../icons';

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
  const [codeOpen, setCodeOpen] = useState(false);
  const [priceItem, setPriceItem] = useState<Item | null>(null);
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

  const allItems = useLiveQuery(() => db.items.toArray(), []);
  const items = useMemo(() => (allItems || []).filter((i) => i.active), [allItems]);
  const itemById = useMemo(() => new Map((allItems || []).map((i) => [i.id!, i])), [allItems]);

  const groups = useMemo(() => {
    if (tab === 'popular') return [];
    const inCat = items.filter((i) => i.category === tab);
    return groupOrder(tab, inCat.map((i) => i.group)).map((g) => ({ name: g, count: inCat.filter((i) => i.group === g).length }));
  }, [items, tab]);

  // what the shelf shows, already split into titled sections
  const sections = useMemo(() => {
    const s = q.trim().toLowerCase();
    // gold: cheapest first; fancy: the order of the shop display (bangles, chain, band, clip...)
    const byPrice = (a: Item, b: Item) =>
      (b.fav || 0) - (a.fav || 0) || (a.category === 'fancy' && b.category === 'fancy' ? (a.id || 0) - (b.id || 0) : a.price - b.price);
    if (s) {
      const hits = items.filter((i) => i.name.toLowerCase().includes(s) || i.group.toLowerCase().includes(s) || (i.code || '').toLowerCase().includes(s));
      hits.sort((a, b) => Number((b.code || '').toLowerCase() === s) - Number((a.code || '').toLowerCase() === s) || byPrice(a, b));
      return [{ title: hits.length ? `Results for “${q.trim()}”` : '', list: hits }];
    }
    if (tab === 'popular') {
      const list = [...items].sort((a, b) => (b.fav || 0) - (a.fav || 0) || (b.sold || 0) - (a.sold || 0)).slice(0, 24);
      return [{ title: 'Best sellers and starred items', list }];
    }
    const wanted = group ? groups.filter((g) => g.name === group) : groups;
    return wanted.map((g) => ({ title: g.name, list: items.filter((i) => i.category === tab && i.group === g.name).sort(byPrice) }));
  }, [items, tab, group, groups, q]);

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
  // Fancy prices change from piece to piece, so ask the price; everything else is one tap
  const onTile = (it: Item) => (it.category === 'fancy' ? setPriceItem(it) : addItem(it));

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

  const catCount = (c: Category) => items.filter((i) => i.category === c).length;
  const qtyInCart = (id?: number) => cart.lines.filter((l) => l.itemId === id).reduce((a, l) => a + l.qty, 0);

  return (
    <div className="billing">
      {/* ---------------- LEFT: the display tray ---------------- */}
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
          <label className="search-box">
            <Icon name="search" size={20} />
            <input placeholder={t('Search') + ' – bangle, clip, chain…'} value={q} onChange={(e) => setQ(e.target.value)} />
            {q && (
              <button aria-label="Clear search" onClick={() => setQ('')}>
                <Icon name="close" size={16} />
              </button>
            )}
          </label>
        </div>

        <nav className="cat-ribbon">
          <button
            className={'cat' + (tab === 'popular' && !q ? ' on' : '')}
            style={{ '--c': '#C8A04A', '--tint': '#F5EAD0' } as any}
            onClick={() => {
              setTab('popular');
              setGroup('');
              setQ('');
            }}
          >
            <span className="cat-art">
              <Icon name="sparkle" size={26} />
            </span>
            <span className="cat-text">
              <b>{t('Popular')}</b>
              <small>Quick picks</small>
            </span>
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={'cat' + (tab === c.id && !q ? ' on' : '')}
              style={{ '--c': c.color, '--tint': c.tint } as any}
              onClick={() => {
                setTab(c.id);
                setGroup('');
                setQ('');
              }}
            >
              <span className="cat-art">
                <Art k={CATEGORY_ART[c.id]} size={34} />
              </span>
              <span className="cat-text">
                <b>{settings.lang === 'ta' ? c.ta : c.label}</b>
                <small>{catCount(c.id)} items</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="tray-body">
          {groups.length > 1 && !q && (
            <aside className="group-rail" style={{ '--c': catInfo(tab as Category).color } as any}>
              <button className={'grp' + (!group ? ' on' : '')} onClick={() => setGroup('')}>
                <span className="grp-name">{t('All')}</span>
                <span className="grp-n">{groups.reduce((a, g) => a + g.count, 0)}</span>
              </button>
              {groups.map((g) => (
                <button key={g.name} className={'grp' + (group === g.name ? ' on' : '')} onClick={() => setGroup(g.name)}>
                  <span className="grp-name">{g.name}</span>
                  <span className="grp-n">{g.count}</span>
                </button>
              ))}
            </aside>
          )}

          <div className="shelf">
            <div className="actions-row">
              {(tab === 'gold' || tab === 'popular') && !q && (
                <button className="tag tag-custom tag-code" onClick={() => setCodeOpen(true)}>
                  <span className="tag-pic">
                    <Icon name="code" size={30} />
                  </span>
                  <span className="tag-name">Sales code</span>
                  <span className="tag-note">Type the code, like AX</span>
                </button>
              )}
              <button className="tag tag-custom" onClick={() => setCustomOpen(true)}>
                <span className="tag-pic">
                  <Icon name="keypad" size={30} />
                </span>
                <span className="tag-name">{t('Type price')}</span>
                <span className="tag-note">Any item not listed</span>
              </button>
            </div>
            {sections.map((sec) => (
              <div className="shelf-sec" key={sec.title}>
                {sec.title && <h3 className="shelf-title">{sec.title}</h3>}
                <div className="tags">
                  {sec.list.map((it) => {
                    const n = qtyInCart(it.id);
                    const ci = catInfo(it.category);
                    return (
                      <button key={it.id} className="tag" style={{ '--c': ci.color, '--tint': ci.tint } as any} onClick={() => onTile(it)}>
                        <span className="tag-hole" />
                        {it.code && artKeyFor(it.name) !== 'tag' && <span className="code-chip">{it.code}</span>}
                        {n > 0 && <span className="badge">{n}</span>}
                        {it.fav ? (
                          <span className="tag-star" aria-label="starred">
                            <Icon name="star" size={14} />
                          </span>
                        ) : null}
                        <span className="tag-pic">
                          <ProductPic item={it} size={64} />
                        </span>
                        <span className="tag-name">{it.name}</span>
                        <span className="tag-price">₹{it.price}</span>
                      </button>
                    );
                  })}
                </div>
                {sec.list.length === 0 && <p className="shelf-empty">Nothing matches. Use “{t('Type price')}” to bill it.</p>}
              </div>
            ))}
          </div>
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
            const ci = catInfo(l.category);
            const it = l.itemId ? itemById.get(l.itemId) : undefined;
            return (
              <div key={l.key} className={'line' + (flash === l.key ? ' flash' : '')} style={{ '--c': ci.color, '--tint': ci.tint } as any}>
                <button className="line-info" onClick={() => setEditLine(l)}>
                  <span className="line-pic">
                    <ProductPic item={it || { name: l.name, group: '' }} size={30} />
                  </span>
                  <span className="line-text">
                    <span className="line-name">{l.name}</span>
                    <span className="line-price">
                      ₹{l.price} each <Icon name="pencil" size={13} />
                    </span>
                  </span>
                </button>
                <Stepper value={l.qty} onChange={(n) => changeQty(l.key, n)} />
                <span className="line-total">₹{l.price * l.qty}</span>
                <button className="del" onClick={() => removeLine(l.key)} aria-label={`Remove ${l.name}`}>
                  <Icon name="trash" size={20} />
                </button>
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
      {codeOpen && (
        <CodeModal
          items={allItems || []}
          onClose={() => setCodeOpen(false)}
          onAdd={(l) => {
            addLine(l);
            setCodeOpen(false);
          }}
        />
      )}
      {priceItem && (
        <PriceModal
          item={priceItem}
          onClose={() => setPriceItem(null)}
          onAdd={(price, qty) => {
            addLine({ itemId: priceItem.id, name: priceItem.name, category: priceItem.category, price, qty });
            setPriceItem(null);
          }}
        />
      )}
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

/* ================= popups ================= */

/** Fancy items: tap the item, confirm or type the price, add. */
function PriceModal({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (price: number, qty: number) => void }) {
  const start = suggestedPrice(item);
  const [price, setPrice] = useState(String(start));
  const [qty, setQty] = useState(1);
  const [fresh, setFresh] = useState(true); // the first key typed replaces the suggested price
  const p = parseFloat(price) || 0;
  const ci = catInfo(item.category);
  const chips = [...new Set([...(item.prices || []), item.price])].slice(0, 5);
  return (
    <Modal title={item.name} onClose={onClose}>
      <div className="price-head" style={{ '--c': ci.color, '--tint': ci.tint } as any}>
        <span className="pic">
          <ProductPic item={item} size={48} />
        </span>
        <div>
          <b>Price for one</b>
          <small>Type a new price or tap one below</small>
        </div>
      </div>
      <div className="quick">
        {chips.map((c) => (
          <button key={c} className={'chip big' + (p === c ? ' on' : '')} onClick={() => { setPrice(String(c)); setFresh(false); }}>
            ₹{c}
          </button>
        ))}
      </div>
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
      <button className="btn big primary full" disabled={p <= 0} onClick={() => onAdd(p, qty)}>
        {t('Add')} ₹{p * qty}
      </button>
    </Modal>
  );
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Gold covering: type the 2 to 3 letter sales code written on the piece. */
function CodeModal({ items, onClose, onAdd }: { items: Item[]; onClose: () => void; onAdd: (l: Omit<BillLine, 'key'>) => void }) {
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'code' | 'price'>('code');
  const [price, setPrice] = useState('');
  const [fresh, setFresh] = useState(true);
  const [qty, setQty] = useState(1);
  const [remember, setRemember] = useState(true);
  const match = code ? items.find((i) => i.code === code) : undefined;
  const p = parseFloat(price) || 0;
  const lineName = (it?: Item) => (it && !it.name.toUpperCase().includes(code) ? `${it.name} ${code}` : it?.name || `Gold ${code}`);

  const type = (k: string) => setCode((c) => cleanCode(c + k));
  useEffect(() => {
    if (step !== 'code') return;
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (/^[a-zA-Z0-9]$/.test(e.key)) type(e.key);
      else if (e.key === 'Backspace') setCode((c) => c.slice(0, -1));
      else if (e.key === 'Enter') document.getElementById('code-go')?.click();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [step]);

  const addMatched = () => match && onAdd({ itemId: match.id, name: lineName(match), category: 'gold', price: suggestedPrice(match), qty });
  const goPrice = () => {
    setPrice(match ? String(suggestedPrice(match)) : '');
    setFresh(true);
    setStep('price');
  };
  const addTyped = async () => {
    let itemId = match?.id;
    if (!match && remember) {
      itemId = await db.items.add({ name: `Gold ${code}`, category: 'gold', group: 'Sales codes', code, price: p, active: 1, sold: 0 });
    }
    onAdd({ itemId, name: lineName(match), category: 'gold', price: p, qty });
  };

  return (
    <Modal title="Sales code" onClose={onClose}>
      {step === 'code' ? (
        <>
          <div className="code-display">{code || <span className="ph">Type the code on the tag</span>}</div>
          <div className="letters">
            {LETTERS.map((l) => (
              <button key={l} className="letter" onClick={() => type(l)}>
                {l}
              </button>
            ))}
            <button className="letter wide" onClick={() => setCode((c) => c.slice(0, -1))} aria-label="Delete last letter">
              <Icon name="back" size={20} />
            </button>
          </div>
          {match && (
            <div className="code-match" style={{ '--c': catInfo('gold').color } as any}>
              <span className="pic">
                <ProductPic item={match} size={34} />
              </span>
              <div style={{ flex: 1 }}>
                <b>{match.name}</b>
                <div>₹{suggestedPrice(match)}</div>
              </div>
              <Stepper value={qty} onChange={setQty} />
            </div>
          )}
          {code && !match && <div className="code-match new">New code. Enter its price on the next screen.</div>}
          <div className="row-btns">
            {match ? (
              <>
                <button className="btn big ghost" onClick={goPrice}>
                  Change price
                </button>
                <button id="code-go" className="btn big primary" onClick={addMatched}>
                  {t('Add')} ₹{suggestedPrice(match) * qty}
                </button>
              </>
            ) : (
              <button id="code-go" className="btn big primary" disabled={!code} onClick={goPrice}>
                Next: price
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="code-display" style={{ minHeight: 64, fontSize: '2rem' }}>{code}</div>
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
          {!match && (
            <label className="check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember {code} and this price for next time
            </label>
          )}
          <div className="row-btns">
            <button className="btn big ghost" onClick={() => setStep('code')}>
              <Icon name="back" size={20} /> Code
            </button>
            <button className="btn big primary" disabled={p <= 0} onClick={addTyped}>
              {t('Add')} ₹{p * qty}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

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
    <Modal title={t('Type price')} onClose={onClose}>
      <div className="seg">
        {CATEGORIES.map((c) => (
          <button key={c.id} className={cat === c.id ? 'on' : ''} style={{ '--c': c.color } as any} onClick={() => setCat(c.id)}>
            {lang === 'ta' ? c.ta : c.label}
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
