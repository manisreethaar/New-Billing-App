import Dexie, { type Table } from 'dexie';

export type Category = 'gold' | 'fancy' | 'imbom' | 'gift';
export type PayMode = 'cash' | 'upi' | 'card';

export interface Item {
  id?: number;
  name: string;
  category: Category;
  group: string; // e.g. "Bangles", "Chains"
  price: number;
  fav?: 0 | 1; // shown first
  active: 0 | 1;
  sold?: number; // how many times sold (used to sort popular items first)
}

export interface BillLine {
  key: string; // unique within cart
  itemId?: number;
  name: string;
  category: Category;
  price: number;
  qty: number;
}

export interface Bill {
  id?: number;
  billNo: number;
  createdAt: number; // ms
  day: string; // YYYY-MM-DD (for fast daily lookups)
  customerName?: string;
  customerPhone?: string;
  lines: BillLine[];
  subtotal: number;
  discount: number;
  total: number;
  payMode: PayMode;
  cashGiven?: number;
  status: 'paid' | 'cancelled';
}

export interface Expense {
  id?: number;
  createdAt: number;
  day: string;
  kind: string; // Purchase, Rent, Salary, ...
  note?: string;
  amount: number;
}

export interface Setting {
  key: string;
  value: any;
}

class ShopDB extends Dexie {
  items!: Table<Item, number>;
  bills!: Table<Bill, number>;
  expenses!: Table<Expense, number>;
  settings!: Table<Setting, string>;
  constructor() {
    super('shop-billing');
    this.version(1).stores({
      items: '++id, category, group, active, name',
      bills: '++id, &billNo, createdAt, day, status, customerPhone',
      expenses: '++id, createdAt, day',
      settings: 'key'
    });
  }
}

export const db = new ShopDB();

export const CATEGORIES: { id: Category; label: string; ta: string; color: string; emoji: string }[] = [
  { id: 'gold', label: 'Gold Covering', ta: 'கவரிங்', color: '#c9961a', emoji: '👑' },
  { id: 'fancy', label: 'Fancy', ta: 'ஃபேன்ஸி', color: '#d63a7a', emoji: '💄' },
  { id: 'imbom', label: 'Imbom (5 Metal)', ta: 'ஐம்பொன்', color: '#6a5acd', emoji: '💍' },
  { id: 'gift', label: 'Gift Items', ta: 'பரிசு பொருட்கள்', color: '#1a9c8c', emoji: '🎁' }
];
export const catInfo = (c: Category) => CATEGORIES.find((x) => x.id === c)!;

export const EXPENSE_KINDS = ['Stock Purchase', 'Rent', 'Salary', 'Electricity', 'Transport', 'Tea / Snacks', 'Other'];

// ---------- helpers ----------
export const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const rupees = (n: number) =>
  '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return s ? (s.value as T) : fallback;
}
export const setSetting = (key: string, value: any) => db.settings.put({ key, value });

export interface ShopSettings {
  shopName: string;
  address: string;
  phone: string;
  upiId: string;
  upiName: string;
  footer: string;
  lang: 'en' | 'ta';
  paperWidth: '58' | '80' | 'A4';
  pin: string; // optional PIN to delete bills
}

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'My Fancy Store',
  address: 'Main Road',
  phone: '',
  upiId: '',
  upiName: '',
  footer: 'Thank you! Visit again 🙏',
  lang: 'en',
  paperWidth: '58',
  pin: ''
};

/** Takes the next bill number inside a transaction so two quick bills never share a number. */
export async function saveBill(bill: Omit<Bill, 'id' | 'billNo'>): Promise<Bill> {
  return db.transaction('rw', db.bills, db.settings, db.items, async () => {
    const last = await getSetting<number>('lastBillNo', 0);
    const billNo = last + 1;
    await setSetting('lastBillNo', billNo);
    const full: Bill = { ...bill, billNo };
    full.id = await db.bills.add(full);
    for (const l of bill.lines) {
      if (l.itemId) {
        const it = await db.items.get(l.itemId);
        if (it) await db.items.update(l.itemId, { sold: (it.sold || 0) + l.qty });
      }
    }
    return full;
  });
}

// ---------- starter catalogue (prices can be changed in "Items") ----------
const seed: [Category, string, [string, number][]][] = [
  ['gold', 'Chains', [['Thin Chain', 150], ['Medium Chain', 250], ['Thick Chain', 350], ['Long Haram', 650], ['Mangalyam Chain', 450]]],
  ['gold', 'Earrings', [['Jimikki', 180], ['Stud', 80], ['Hanging Earring', 150], ['Maatal', 120]]],
  ['gold', 'Rings', [['Plain Ring', 80], ['Stone Ring', 120], ['Adjustable Ring', 100]]],
  ['gold', 'Bangles', [['Bangle (pair)', 250], ['Bangle Set (4)', 450], ['Kada', 300]]],
  ['gold', 'Necklace', [['Short Necklace', 450], ['Choker', 550], ['Attigai', 600]]],
  ['gold', 'Others', [['Anklet / Kolusu', 300], ['Nose Pin', 60], ['Hip Chain', 500], ['Netti Chutti', 200]]],
  ['fancy', 'Bindi', [['Bindi Small', 10], ['Bindi Fancy', 20], ['Bindi Sticker Box', 30]]],
  ['fancy', 'Glass Bangles', [['Glass Bangles (A)', 60], ['Glass Bangles (B)', 40], ['Glass Bangles (C)', 30], ['Glass Bangles Bridal', 150]]],
  ['fancy', 'Metal Bangles', [['Metal Bangles', 80], ['Metal Bangles Set', 150]]],
  ['fancy', 'Plastic Bangles', [['Plastic Bangles', 30], ['Kids Bangles', 20]]],
  ['fancy', 'Hair', [['Hair Band', 30], ['Hair Clip', 20], ['Banana Clip', 40], ['Rubber Band Pack', 10], ['Claw Clip', 50]]],
  ['fancy', 'Earrings', [['Fancy Earring', 50], ['Oxidised Earring', 80], ['Kids Earring', 30]]],
  ['fancy', 'Chains', [['Fancy Chain', 80], ['Black Thread Chain', 40]]],
  ['fancy', 'Rings', [['Fancy Ring', 30], ['Toe Ring', 40]]],
  ['fancy', 'Bags', [['Clutch', 250], ['Purse', 150], ['Pouch', 60]]],
  ['fancy', 'Others', [['Kumkum', 15], ['Safety Pin', 10], ['Mirror', 30], ['Kajal', 40], ['Nail Polish', 30], ['Lipstick', 60]]],
  ['imbom', 'Rings', [['Imbom Ring', 350], ['Imbom Stone Ring', 450]]],
  ['imbom', 'Others', [['Imbom Bangle', 650], ['Imbom Chain', 750], ['Imbom Kappu', 450], ['Imbom Toe Ring', 250]]],
  ['gift', 'Gifts', [['Photo Frame', 150], ['Showpiece', 200], ['Gift Box', 100], ['Soft Toy', 180], ['Key Chain', 40], ['Idol', 250]]]
];

export async function seedIfEmpty() {
  if ((await db.items.count()) > 0) return;
  const rows: Item[] = [];
  for (const [category, group, list] of seed)
    for (const [name, price] of list) rows.push({ name, category, group, price, active: 1, sold: 0 });
  await db.items.bulkAdd(rows);
}

// ---------- backup ----------
export async function exportBackup(): Promise<string> {
  const [items, bills, expenses, settings] = await Promise.all([
    db.items.toArray(),
    db.bills.toArray(),
    db.expenses.toArray(),
    db.settings.toArray()
  ]);
  return JSON.stringify({ app: 'shop-billing', version: 1, exportedAt: new Date().toISOString(), items, bills, expenses, settings });
}

export async function importBackup(json: string) {
  const data = JSON.parse(json);
  if (data.app !== 'shop-billing') throw new Error('This is not a backup file from this app');
  await db.transaction('rw', db.items, db.bills, db.expenses, db.settings, async () => {
    await Promise.all([db.items.clear(), db.bills.clear(), db.expenses.clear(), db.settings.clear()]);
    await db.items.bulkAdd(data.items || []);
    await db.bills.bulkAdd(data.bills || []);
    await db.expenses.bulkAdd(data.expenses || []);
    await db.settings.bulkAdd(data.settings || []);
  });
}
