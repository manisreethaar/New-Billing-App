import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATEGORIES, COVERING_KINDS, catInfo, db, dayKey, pad, rupees } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Icon } from '../icons';

type Period = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function rangeFor(p: Period, month: string, year: number, from: string, to: string): [string, string, string] {
  const now = new Date();
  if (p === 'today') return [dayKey(now), dayKey(now), t('Today')];
  if (p === 'yesterday') {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    return [dayKey(d), dayKey(d), t('Yesterday')];
  }
  if (p === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return [dayKey(d), dayKey(now), 'Last 7 days'];
  }
  if (p === 'month') {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return [`${month}-01`, `${month}-${pad(last)}`, `${MONTHS[m - 1]} ${y}`];
  }
  if (p === 'year') return [`${year}-01-01`, `${year}-12-31`, String(year)];
  return [from, to, `${from} to ${to}`];
}

export default function Reports() {
  const { settings } = useApp();
  const now = new Date();
  const [period, setPeriod] = useState<Period>('today');
  const [month, setMonth] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [year, setYear] = useState(now.getFullYear());
  const [from, setFrom] = useState(dayKey(now));
  const [to, setTo] = useState(dayKey(now));
  const [start, end, label] = rangeFor(period, month, year, from, to);

  const data = useLiveQuery(async () => {
    const [bills, expenses] = await Promise.all([
      db.bills.where('day').between(start, end, true, true).toArray(),
      db.expenses.where('day').between(start, end, true, true).toArray()
    ]);
    return { bills: bills.filter((b) => b.status === 'paid'), cancelled: bills.filter((b) => b.status === 'cancelled').length, expenses };
  }, [start, end]);

  const r = useMemo(() => {
    if (!data) return null;
    const { bills, expenses } = data;
    const sales = bills.reduce((a, b) => a + b.total, 0);
    const discount = bills.reduce((a, b) => a + b.discount, 0);
    const exp = expenses.reduce((a, e) => a + e.amount, 0);
    const byMode = { cash: 0, upi: 0, card: 0 } as Record<string, number>;
    bills.forEach((b) => (byMode[b.payMode] += b.total));
    const byCat: Record<string, number> = {};
    const byItem: Record<string, { qty: number; amt: number }> = {};
    const byKind: Record<string, { qty: number; amt: number }> = {};
    bills.forEach((b) => {
      // spread bill discount across lines proportionally so category totals add up to sales
      const f = b.subtotal ? b.total / b.subtotal : 1;
      b.lines.forEach((l) => {
        byCat[l.category] = (byCat[l.category] || 0) + l.price * l.qty * f;
        const k = l.name;
        byItem[k] = byItem[k] || { qty: 0, amt: 0 };
        byItem[k].qty += l.qty;
        byItem[k].amt += l.price * l.qty * f;
        if (l.category === 'gold') {
          const kk = l.kind || 'Other';
          byKind[kk] = byKind[kk] || { qty: 0, amt: 0 };
          byKind[kk].qty += l.qty;
          byKind[kk].amt += l.price * l.qty * f;
        }
      });
    });
    const top = Object.entries(byItem)
      .sort((a, b) => b[1].amt - a[1].amt)
      .slice(0, 10);
    // chart buckets
    const multiMonth = start.slice(0, 7) !== end.slice(0, 7) && (period === 'year' || period === 'custom');
    const buckets: { key: string; label: string; v: number }[] = [];
    if (multiMonth) {
      const cur = new Date(start + 'T12:00:00');
      cur.setDate(1);
      while (dayKey(cur).slice(0, 7) <= end.slice(0, 7)) {
        const k = dayKey(cur).slice(0, 7);
        buckets.push({ key: k, label: MONTHS[cur.getMonth()], v: 0 });
        cur.setMonth(cur.getMonth() + 1);
      }
      bills.forEach((b) => {
        const x = buckets.find((k) => k.key === b.day.slice(0, 7));
        if (x) x.v += b.total;
      });
    } else if (start !== end) {
      const cur = new Date(start + 'T12:00:00');
      while (dayKey(cur) <= end) {
        buckets.push({ key: dayKey(cur), label: String(cur.getDate()), v: 0 });
        cur.setDate(cur.getDate() + 1);
      }
      bills.forEach((b) => {
        const x = buckets.find((k) => k.key === b.day);
        if (x) x.v += b.total;
      });
    } else {
      for (let h = 9; h <= 22; h++) buckets.push({ key: String(h), label: `${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}`, v: 0 });
      bills.forEach((b) => {
        const h = new Date(b.createdAt).getHours();
        const x = buckets.find((k) => k.key === String(Math.min(22, Math.max(9, h))));
        if (x) x.v += b.total;
      });
    }
    return { sales, discount, exp, byMode, byCat, byKind, top, buckets, count: bills.length };
  }, [data, start, end, period]);

  const exportCsv = async () => {
    const bills = await db.bills.where('day').between(start, end, true, true).toArray();
    const rows = [['Bill No', 'Date', 'Time', 'Customer', 'Phone', 'Category', 'Item', 'Code', 'Qty', 'Rate', 'Amount', 'Bill Discount', 'Bill Total', 'Payment', 'Status']];
    bills.forEach((b) =>
      b.lines.forEach((l, i) =>
        rows.push([
          String(b.billNo),
          b.day,
          new Date(b.createdAt).toLocaleTimeString('en-IN'),
          b.customerName || '',
          b.customerPhone || '',
          catInfo(l.category).label,
          l.kind || l.name,
          l.code || '',
          String(l.qty),
          String(l.price),
          String(l.qty * l.price),
          i === 0 ? String(b.discount) : '',
          i === 0 ? String(b.total) : '',
          b.payMode,
          b.status
        ])
      )
    );
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
    a.download = `sales_${start}_to_${end}.csv`;
    a.click();
  };

  const max = r ? Math.max(1, ...r.buckets.map((b) => b.v)) : 1;
  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t('Reports')}</h1>
        <button className="btn ghost" onClick={exportCsv}>
          <Icon name="download" /> Download for Excel
        </button>
      </div>

      <div className="seg wrap">
        {(
          [
            ['today', t('Today')],
            ['yesterday', t('Yesterday')],
            ['week', '7 days'],
            ['month', t('This month').replace('This ', '')],
            ['year', t('This year').replace('This ', '')],
            ['custom', 'From – To']
          ] as [Period, string][]
        ).map(([p, l]) => (
          <button key={p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>
            {p === 'month' ? 'Month' : p === 'year' ? 'Year' : l}
          </button>
        ))}
      </div>
      <div className="day-nav">
        {period === 'month' && <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />}
        {period === 'year' && (
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        )}
        {period === 'custom' && (
          <>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> to
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        )}
        <b className="period-label">{label}</b>
      </div>

      {r && (
        <>
          <div className="stats">
            <div className="stat main">
              <span>{t('Sales')}</span>
              <b>{rupees(r.sales)}</b>
              <small>
                {r.count} {r.count === 1 ? 'bill' : 'bills'}{data!.cancelled ? `, ${data!.cancelled} cancelled` : ''}
              </small>
            </div>
            <div className="stat">
              <span>{t('Expenses')}</span>
              <b>{rupees(r.exp)}</b>
            </div>
            <div className="stat">
              <span>Sales minus expenses</span>
              <b className={r.sales - r.exp < 0 ? 'neg' : 'pos'}>{rupees(r.sales - r.exp)}</b>
            </div>
            <div className="stat">
              <span>Avg bill</span>
              <b>{rupees(r.count ? r.sales / r.count : 0)}</b>
              <small>Discount given {rupees(r.discount)}</small>
            </div>
          </div>

          <div className="cards2">
            <div className="card">
              <h3>Sales by {start === end ? 'hour' : r.buckets.length > 31 || period === 'year' ? 'month' : 'day'}</h3>
              <div className="bars">
                {r.buckets.map((b) => (
                  <div key={b.key} className="bar-col" title={`${b.label}: ${rupees(b.v)}`}>
                    <div className="bar-val">{b.v > 0 && r.buckets.length <= 14 ? Math.round(b.v) : ''}</div>
                    <div className="bar" style={{ height: `${(b.v / max) * 100}%` }} />
                    <div className="bar-lbl">{b.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h3>By payment</h3>
              {(['cash', 'upi', 'card'] as const).map((m) => (
                <HBar key={m} label={m === 'cash' ? 'Cash' : m === 'upi' ? 'UPI' : 'Card'} v={r.byMode[m]} total={r.sales} color={m === 'cash' ? '#2e8b57' : m === 'upi' ? '#5b4bdb' : '#c46a00'} />
              ))}
              <h3 style={{ marginTop: 18 }}>By category</h3>
              {CATEGORIES.map((c) => (
                <HBar key={c.id} label={settings.lang === 'ta' ? c.ta : c.label} v={r.byCat[c.id] || 0} total={r.sales} color={c.color} />
              ))}
            </div>
          </div>

          <div className="cards2">
            <div className="card">
              <h3>Covering sold, by item</h3>
              {Object.keys(r.byKind).length === 0 && <p className="empty">No covering sold.</p>}
              <table className="tbl">
                <tbody>
                  {COVERING_KINDS.filter((k) => r.byKind[k]).map((k) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{r.byKind[k].qty} sold</td>
                      <td className="r">{rupees(Math.round(r.byKind[k].amt))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card">
              <h3>Most sold</h3>
              {r.top.length === 0 && <p className="empty">No sales yet.</p>}
              <table className="tbl">
                <tbody>
                  {r.top.map(([name, v]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{v.qty} sold</td>
                      <td className="r">{rupees(Math.round(v.amt))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function HBar({ label, v, total, color }: { label: string; v: number; total: number; color: string }) {
  const pct = total ? (v / total) * 100 : 0;
  return (
    <div className="hbar">
      <div className="hbar-top">
        <span>{label}</span>
        <b>
          {rupees(Math.round(v))} <small>({pct.toFixed(0)}%)</small>
        </b>
      </div>
      <div className="hbar-track">
        <div style={{ width: pct + '%', background: color }} />
      </div>
    </div>
  );
}
