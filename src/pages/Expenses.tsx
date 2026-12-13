import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey, EXPENSE_KINDS, pad, rupees } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Icon } from '../icons';
import { Keypad, Modal } from '../components/ui';

export default function Expenses() {
  const { toast } = useApp();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}`);
  const [adding, setAdding] = useState(false);
  const list = useLiveQuery(() => db.expenses.where('day').startsWith(month).reverse().sortBy('createdAt'), [month]) || [];
  const total = list.reduce((a, e) => a + e.amount, 0);

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t('Expenses')}</h1>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Add expense
        </button>
      </div>
      <div className="stats">
        <div className="stat main">
          <span>Total this month</span>
          <b>{rupees(total)}</b>
          <small>{list.length} entries</small>
        </div>
      </div>
      <div className="bill-list">
        {list.map((e) => (
          <div key={e.id} className="bill-row">
            <span className="btime">{e.day.slice(8)}/{e.day.slice(5, 7)}</span>
            <span className="bitems">
              <b>{e.kind}</b> {e.note && `· ${e.note}`}
            </span>
            <span className="bamt">{rupees(e.amount)}</span>
            <button
              className="del"
              onClick={async () => {
                await db.expenses.delete(e.id!);
                toast('Expense deleted', { label: t('Undo'), run: () => db.expenses.add(e) });
              }}
            >
              <Icon name="trash" size={20} />
            </button>
          </div>
        ))}
        {list.length === 0 && <p className="empty">No expenses this month.</p>}
      </div>
      {adding && <AddExpense onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddExpense({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState(EXPENSE_KINDS[0]);
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [day, setDay] = useState(dayKey());
  const a = parseFloat(amt) || 0;
  return (
    <Modal title="Add expense" onClose={onClose}>
      <div className="chips">
        {EXPENSE_KINDS.map((k) => (
          <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="display">₹ {amt || '0'}</div>
      <Keypad value={amt} onChange={setAmt} />
      <input className="name-input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="field">
        Date
        <input type="date" value={day} max={dayKey()} onChange={(e) => setDay(e.target.value)} />
      </label>
      <button
        className="btn big primary full"
        disabled={a <= 0}
        onClick={async () => {
          await db.expenses.add({ createdAt: Date.now(), day, kind, note: note.trim() || undefined, amount: a });
          onClose();
        }}
      >
        {t('Save')} expense
      </button>
    </Modal>
  );
}
