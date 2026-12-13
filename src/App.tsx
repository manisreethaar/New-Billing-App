import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Billing from './pages/Billing';
import Bills from './pages/Bills';
import Reports from './pages/Reports';
import Items from './pages/Items';
import Expenses from './pages/Expenses';
import Settings from './pages/Settings';
import { db, dayKey, getSetting, rupees } from './db';
import { useApp } from './store';
import { t } from './i18n';
import { Icon } from './icons';

const PAGES = [
  { id: 'billing', icon: 'counter', label: 'Billing' },
  { id: 'bills', icon: 'receipt', label: 'Bills' },
  { id: 'reports', icon: 'chart', label: 'Reports' },
  { id: 'items', icon: 'tray', label: 'Items' },
  { id: 'expenses', icon: 'wallet', label: 'Expenses' },
  { id: 'settings', icon: 'gear', label: 'Settings' }
] as const;
type PageId = (typeof PAGES)[number]['id'];

export default function App() {
  const { settings } = useApp();
  const [page, setPage] = useState<PageId>('billing');
  const [needBackup, setNeedBackup] = useState(false);

  const today = useLiveQuery(async () => {
    const b = await db.bills.where('day').equals(dayKey()).toArray();
    const paid = b.filter((x) => x.status === 'paid');
    return { total: paid.reduce((a, x) => a + x.total, 0), count: paid.length };
  }, []);

  useEffect(() => {
    (async () => {
      const last = await getSetting<number>('lastBackup', 0);
      const bills = await db.bills.count();
      setNeedBackup(bills > 20 && Date.now() - last > 7 * 864e5);
    })();
  }, [page]);

  return (
    <div className="app">
      <nav className="nav no-print">
        <div className="brand">
          <span className="brand-mark">{settings.shopName.trim().charAt(0) || 'S'}</span>
          <span className="brand-name">{settings.shopName}</span>
        </div>
        {PAGES.map((p) => (
          <button key={p.id} className={'nav-btn' + (page === p.id ? ' on' : '')} onClick={() => setPage(p.id)}>
            <span className="nav-ic">
              <Icon name={p.icon} size={26} />
            </span>
            <span className="nav-lbl">{t(p.label)}</span>
          </button>
        ))}
        {today && (
          <div className="today-box">
            <span>{t('Today')}</span>
            <b>{rupees(today.total)}</b>
            <small>{today.count} {today.count === 1 ? 'bill' : 'bills'}</small>
          </div>
        )}
      </nav>
      <main className="main no-print">
        {needBackup && page !== 'settings' && (
          <button className="backup-banner" onClick={() => setPage('settings')}>
            It has been over a week since the last backup. Tap here to take one now.
          </button>
        )}
        {page === 'billing' && <Billing />}
        {page === 'bills' && <Bills />}
        {page === 'reports' && <Reports />}
        {page === 'items' && <Items />}
        {page === 'expenses' && <Expenses />}
        {page === 'settings' && <Settings />}
      </main>
    </div>
  );
}
