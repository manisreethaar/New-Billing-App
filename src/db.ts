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
  photo?: string; // small JPEG data URL taken with the tablet camera
  code?: string; // sales code written on gold covering pieces, e.g. "AX" or "CXX"
  prices?: number[]; // recently used prices, newest first (for quick price buttons)
}

export interface BillLine {
  key: string; // unique within cart
  itemId?: number;
  name: string;
  category: Category;
  price: number;
  qty: number;
  kind?: string; // covering only: Chain, Earring, Ring...
  code?: string; // covering only: the letter code on the tag, e.g. "AX"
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
    this.version(2).stores({
      items: '++id, category, group, active, name, code'
    });
  }
}

export const db = new ShopDB();

export const CATEGORIES: { id: Category; label: string; ta: string; color: string; tint: string }[] = [
  { id: 'gold', label: 'Covering', ta: 'கவரிங்', color: '#A87A12', tint: '#F6EBCF' },
  { id: 'fancy', label: 'Fancy', ta: 'ஃபேன்ஸி', color: '#B3195A', tint: '#F8DDE8' },
  { id: 'imbom', label: 'Five Metal', ta: 'ஐம்பொன்', color: '#8C4A2F', tint: '#F1DFD3' },
  { id: 'gift', label: 'Gifts', ta: 'பரிசு பொருட்கள்', color: '#1D6F7F', tint: '#D8ECEF' }
];
/** What a covering piece can be. The bill line reads e.g. "Chain AX". */
export const COVERING_KINDS = ['Chain', 'Earring', 'Ring', 'Bangle', 'Necklace', 'Other'];

/** Last price used for each covering code, so the next "AX" fills its price by itself. */
export async function codePrices(): Promise<Record<string, number>> {
  const saved = await getSetting<Record<string, number> | null>('codePrices', null);
  if (saved) return saved;
  // first run: pick up codes saved on items earlier
  const map: Record<string, number> = {};
  (await db.items.toArray()).forEach((i) => i.code && (map[i.code] = i.price));
  return map;
}
export async function rememberCodes(lines: BillLine[]) {
  const coded = lines.filter((l) => l.code);
  if (!coded.length) return;
  const map = await codePrices();
  coded.forEach((l) => (map[l.code!] = l.price));
  await setSetting('codePrices', map);
}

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
        if (it) {
          const prices = [l.price, ...(it.prices || []).filter((p) => p !== l.price)].slice(0, 4);
          await db.items.update(l.itemId, { sold: (it.sold || 0) + l.qty, prices });
        }
      }
    }
    return full;
  });
}

// ---------- starter catalogue (prices can be changed in "Items") ----------
// Grouped the way the shop's display is arranged. Group order here = order on screen.
export const CATALOG: [Category, string, [string, number][]][] = [
  ['gold', 'Chains', [['Thin Chain', 150], ['Medium Chain', 250], ['Thick Chain', 350], ['Rope Chain', 300], ['Mangalyam Chain', 450]]],
  ['gold', 'Necklace & Haram', [['Short Necklace', 450], ['Choker', 550], ['Attigai', 600], ['Long Haram', 650], ['Mango Mala', 850]]],
  ['gold', 'Earrings', [['Jimikki', 180], ['Stud', 80], ['Hanging Earring', 150], ['Maatal', 120], ['Ear Chain', 100]]],
  ['gold', 'Bangles & Kada', [['Bangle (pair)', 250], ['Bangle Set of 4', 450], ['Kada', 300], ['Kids Bangle', 150]]],
  ['gold', 'Rings', [['Plain Ring', 80], ['Stone Ring', 120], ['Adjustable Ring', 100]]],
  ['gold', 'Bridal & Temple', [['Netti Chutti', 200], ['Hip Chain (Oddiyanam)', 500], ['Jada Billai', 350], ['Bridal Set', 1500]]],
  ['gold', 'Anklets & Metti', [['Kolusu', 300], ['Metti', 80]]],
  ['gold', 'Nose Pins', [['Nose Pin', 60], ['Nose Ring', 80]]],
  // Fancy is one simple list: tap the item, type the price.
  ['fancy', 'Fancy', [['Glass Bangles', 60], ['Metal Bangles', 80], ['Plastic Bangles', 30], ['Chain', 80], ['Hair Band', 30], ['Hair Clip', 20], ['Earrings', 50], ['Ring', 30], ['Bindi', 10], ['Clutch', 250], ['Purse', 150], ['Pouch', 60], ['Kumkum', 15], ['Cosmetics', 40], ['Other Items', 50]]],
  ['imbom', 'Rings', [['Imbom Ring', 350], ['Imbom Stone Ring', 450]]],
  ['imbom', 'Bangles & Kappu', [['Imbom Bangle', 650], ['Imbom Kappu', 450]]],
  ['imbom', 'Chains & Pendants', [['Imbom Chain', 750], ['Imbom Pendant', 300]]],
  ['imbom', 'Metti & Kolusu', [['Imbom Metti', 250], ['Imbom Kolusu', 900]]],
  ['gift', 'Photo Frames', [['Photo Frame Small', 150], ['Photo Frame Large', 300]]],
  ['gift', 'Showpieces', [['Showpiece', 200], ['Flower Vase', 180]]],
  ['gift', 'Idols & Pooja', [['God Idol', 250], ['Brass Diya', 150]]],
  ['gift', 'Soft Toys', [['Teddy Small', 180], ['Teddy Big', 450]]],
  ['gift', 'Small Gifts', [['Key Chain', 40], ['Gift Box', 100], ['Return Gift Pack', 60]]]
];

/** Order of groups inside a category: catalogue order first, new groups after. */
export function groupOrder(category: Category, groups: string[]) {
  const known = CATALOG.filter(([c]) => c === category).map(([, g]) => g);
  return [...new Set(groups)].sort((a, b) => {
    const ia = known.indexOf(a), ib = known.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}

const CATALOG_VERSION = 3;
export async function seedIfEmpty() {
  const version = await getSetting<number>('catalogVersion', 0);
  const hasItems = (await db.items.count()) > 0;
  const hasBills = (await db.bills.count()) > 0;
  // First start, or upgrading the old starter list before any real bill was made
  if (!hasItems || (version < CATALOG_VERSION && !hasBills)) {
    const rows: Item[] = [];
    for (const [category, group, list] of CATALOG)
      for (const [name, price] of list) rows.push({ name, category, group, price, active: 1, sold: 0 });
    await db.items.clear();
    await db.items.bulkAdd(rows);
  }
  else if (version < CATALOG_VERSION) {
    // Bills already exist: keep every item and id, just put all fancy items in one simple list
    await db.items.where('category').equals('fancy').modify({ group: 'Fancy' });
  }
  await setSetting('catalogVersion', CATALOG_VERSION);
}

/** The price to suggest for an item: the one used last time, else its list price. */
export const suggestedPrice = (it: Item) => it.prices?.[0] ?? it.price;

export const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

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
