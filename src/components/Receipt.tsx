import { createPortal } from 'react-dom';
import { rupees, type Bill, type ShopSettings } from '../db';

const fmtDate = (ms: number) =>
  new Date(ms).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Rendered into a hidden print area; only visible when printing. */
export function PrintReceipt({ bill, s }: { bill: Bill; s: ShopSettings }) {
  return createPortal(
    <div className={'print-area paper-' + s.paperWidth}>
      <div className="r-center r-shop">{s.shopName}</div>
      {s.address && <div className="r-center">{s.address}</div>}
      {s.phone && <div className="r-center">Ph: {s.phone}</div>}
      <div className="r-line" />
      <div>
        <b>Bill No: {bill.billNo}</b>
      </div>
      <div>{fmtDate(bill.createdAt)}</div>
      {bill.customerName && <div>Customer: {bill.customerName}</div>}
      <div className="r-line" />
      <table className="r-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>Amt</th>
          </tr>
        </thead>
        <tbody>
          {bill.lines.map((l) => (
            <tr key={l.key}>
              <td>{l.name}</td>
              <td>{l.qty}</td>
              <td>{l.price}</td>
              <td>{l.price * l.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="r-line" />
      {bill.discount > 0 && (
        <>
          <div className="r-row">
            <span>Subtotal</span>
            <span>{rupees(bill.subtotal)}</span>
          </div>
          <div className="r-row">
            <span>Discount</span>
            <span>- {rupees(bill.discount)}</span>
          </div>
        </>
      )}
      <div className="r-row r-total">
        <span>TOTAL</span>
        <span>{rupees(bill.total)}</span>
      </div>
      <div className="r-row">
        <span>Paid by</span>
        <span>{bill.payMode.toUpperCase()}</span>
      </div>
      <div className="r-line" />
      <div className="r-center">{s.footer}</div>
      {bill.status === 'cancelled' && <div className="r-center r-shop">** CANCELLED **</div>}
    </div>,
    document.body
  );
}

export function receiptText(bill: Bill, s: ShopSettings) {
  const lines = [
    `*${s.shopName}*`,
    `Bill No: ${bill.billNo}   ${fmtDate(bill.createdAt)}`,
    '------------------------',
    ...bill.lines.map((l) => `${l.name}  ${l.qty} x ${l.price} = ₹${l.price * l.qty}`),
    '------------------------'
  ];
  if (bill.discount > 0) lines.push(`Discount: -₹${bill.discount}`);
  lines.push(`*Total: ₹${bill.total}*  (${bill.payMode.toUpperCase()})`, '', s.footer);
  return lines.join('\n');
}

export function shareWhatsApp(bill: Bill, s: ShopSettings, phone?: string) {
  const text = encodeURIComponent(receiptText(bill, s));
  const digits = (phone || '').replace(/\D/g, '');
  const to = digits.length === 10 ? '91' + digits : digits;
  window.open(`https://wa.me/${to}?text=${text}`, '_blank');
}

export { fmtDate };
