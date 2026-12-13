import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { catInfo, db, dayKey, rupees, type Bill } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Icon } from '../icons';
import { Confirm, Modal } from '../components/ui';
import { fmtDate, PrintReceipt, shareWhatsApp } from '../components/Receipt';

export default function Bills() {
  const { settings, toast } = useApp();
  const [day, setDay] = useState(dayKey());
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Bill | null>(null);
  const [printBill, setPrintBill] = useState<Bill | null>(null);
  const [askCancel, setAskCancel] = useState(false);

  const bills = useLiveQuery(async () => {
    const s = q.trim();
    if (s) {
      // search across all days by bill number, name or phone
      const all = await db.bills.reverse().limit(2000).toArray();
      const low = s.toLowerCase();
      return all.filter((b) => String(b.billNo) === s || b.customerName?.toLowerCase().includes(low) || b.customerPhone?.includes(s));
    }
    return (await db.bills.where('day').equals(day).toArray()).reverse();
  }, [day, q]);

  useEffect(() => {
    if (!printBill) return;
    const id = setTimeout(() => {
      window.print();
      setPrintBill(null);
    }, 100);
    return () => clearTimeout(id);
  }, [printBill]);

  const paid = (bills || []).filter((b) => b.status === 'paid');
  const sum = (m?: string) => paid.filter((b) => !m || b.payMode === m).reduce((a, b) => a + b.total, 0);

  const shiftDay = (n: number) => {
    const d = new Date(day + 'T12:00:00');
    d.setDate(d.getDate() + n);
    setDay(dayKey(d));
  };

  const cancelBill = async () => {
    if (!open) return;
    if (settings.pin) {
      const p = window.prompt('Enter PIN to cancel the bill');
      if (p !== settings.pin) {
        toast('Wrong PIN');
        setAskCancel(false);
        return;
      }
    }
    await db.bills.update(open.id!, { status: 'cancelled' });
    const id = open.id!;
    setAskCancel(false);
    setOpen(null);
    toast(`Bill ${open.billNo} cancelled`, { label: t('Undo'), run: () => db.bills.update(id, { status: 'paid' }) });
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t('Bills')}</h1>
        <label className="search-box light">
          <Icon name="search" size={20} />
          <input placeholder="Bill number, name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {!q && (
        <div className="day-nav">
          <button className="icon-btn" aria-label="Previous day" onClick={() => shiftDay(-1)}>
            <Icon name="back" />
          </button>
          <input type="date" value={day} max={dayKey()} onChange={(e) => e.target.value && setDay(e.target.value)} />
          <button className="icon-btn" aria-label="Next day" onClick={() => shiftDay(1)} disabled={day >= dayKey()}>
            <Icon name="next" />
          </button>
          {day !== dayKey() && (
            <button className="btn ghost" onClick={() => setDay(dayKey())}>
              {t('Today')}
            </button>
          )}
        </div>
      )}

      <div className="stats">
        <div className="stat main">
          <span>{t('Sales')}</span>
          <b>{rupees(sum())}</b>
          <small>{paid.length} {paid.length === 1 ? 'bill' : 'bills'}</small>
        </div>
        <div className="stat">
          <span><Icon name="cash" size={18} /> {t('Cash')}</span>
          <b>{rupees(sum('cash'))}</b>
        </div>
        <div className="stat">
          <span><Icon name="qr" size={18} /> UPI</span>
          <b>{rupees(sum('upi'))}</b>
        </div>
        <div className="stat">
          <span><Icon name="card" size={18} /> {t('Card')}</span>
          <b>{rupees(sum('card'))}</b>
        </div>
      </div>

      <div className="bill-list">
        {(bills || []).map((b) => (
          <button key={b.id} className={'bill-row' + (b.status === 'cancelled' ? ' cancelled' : '')} onClick={() => setOpen(b)}>
            <span className="bno">#{b.billNo}</span>
            <span className="btime">
              {new Date(b.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              {q && <small> {b.day}</small>}
            </span>
            <span className="bitems">
              {b.customerName ? <b>{b.customerName}: </b> : null}
              {b.lines.map((l) => l.name).join(', ')}
            </span>
            <span className={'mode ' + b.payMode}>{b.payMode.toUpperCase()}</span>
            <span className="bamt">{b.status === 'cancelled' ? 'CANCELLED' : rupees(b.total)}</span>
          </button>
        ))}
        {bills && bills.length === 0 && <p className="empty">No bills {q ? 'found' : 'on this day'}.</p>}
      </div>

      {open && (
        <Modal title={`Bill #${open.billNo}`} onClose={() => setOpen(null)}>
          <div className="hint">
            {fmtDate(open.createdAt)}, paid by {open.payMode.toUpperCase()}
            {open.customerName && `, ${open.customerName}`}
            {open.customerPhone && ` (${open.customerPhone})`}
          </div>
          {open.status === 'cancelled' && <p className="warn">This bill is CANCELLED. It is not counted in sales.</p>}
          <table className="tbl">
            <tbody>
              {open.lines.map((l) => (
                <tr key={l.key}>
                  <td>
                    <span className="dot" style={{ background: catInfo(l.category).color }} /> {l.name}
                  </td>
                  <td>
                    {l.qty} × ₹{l.price}
                  </td>
                  <td className="r">₹{l.qty * l.price}</td>
                </tr>
              ))}
              {open.discount > 0 && (
                <tr>
                  <td colSpan={2}>Discount</td>
                  <td className="r">- ₹{open.discount}</td>
                </tr>
              )}
              <tr className="tot">
                <td colSpan={2}>{t('Total')}</td>
                <td className="r">{rupees(open.total)}</td>
              </tr>
            </tbody>
          </table>
          <div className="row-btns">
            <button className="btn big ghost" onClick={() => setPrintBill(open)}>
              <Icon name="print" /> {t('Print')}
            </button>
            <button className="btn big whatsapp" onClick={() => shareWhatsApp(open, settings, open.customerPhone)}>
              <Icon name="chat" /> WhatsApp
            </button>
          </div>
          {open.status === 'paid' ? (
            <button className="btn ghost danger-text full" onClick={() => setAskCancel(true)}>
              Cancel this bill (return or mistake)
            </button>
          ) : (
            <button
              className="btn ghost full"
              onClick={async () => {
                await db.bills.update(open.id!, { status: 'paid' });
                setOpen(null);
              }}
            >
              <Icon name="undo" size={18} /> Restore this bill
            </button>
          )}
        </Modal>
      )}
      {askCancel && open && (
        <Confirm
          text={`Cancel bill #${open.billNo} of ${rupees(open.total)}? It will be removed from sales totals.`}
          yes="Yes, cancel bill"
          onYes={cancelBill}
          onNo={() => setAskCancel(false)}
        />
      )}
      {printBill && <PrintReceipt bill={printBill} s={settings} />}
    </div>
  );
}
