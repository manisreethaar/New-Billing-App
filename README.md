# Shop Billing – billing & accounts for our fancy store

A simple, big-button billing app for a **gold covering, fancy, imbom (5-metal) and gift items** shop.
It is built for one person to bill many customers quickly, with no technical knowledge needed.

- Works on a **tablet, phone or laptop**. It can be installed like an app (“Add to Home screen”).
- **Works without internet.** All data stays on the device. No monthly fees and no server.
- English / **தமிழ்** labels (Settings → Language).

## What it does

| Need | How the app handles it |
|---|---|
| Bill fast | Products appear as price tags on a light pearl display tray, grouped by category (Gold Covering, Fancy, Imbom, Gift) and then by group (Bangles, Chains, Hair Accessories…). **One tap adds an item. Tap again to add one more.** Popular shows the best sellers and starred items first. |
| Fancy items | One simple list of big picture tiles (Glass Bangles, Metal Bangles, Plastic Bangles, Chain, Hair Band, Hair Clip, Earrings, Ring, Bindi, Clutch…). **Tap the item, the last price is already filled in (type a new one if it changed), then Add.** No menus to open. |
| Gold covering sales codes | **Sales code** button: type the 2 to 3 letter code from the tag (AX, CXX…) on the on-screen letters or a keyboard. A known code shows its price; a new code asks the price once and **remembers it** for next time. Codes can also be set in Items, and the search box finds items by code. |
| Product pictures | Every product has a drawn icon (jhumka, bangle, clip, clutch, diya…). In Items, **Take photo** replaces it with a real photo from the tablet camera. |
| Hundreds of small items | You don’t need to add every item. The **“Type price”** tile opens a big keypad: type the price, choose the category, then press Add. Reports still group it by category. |
| Find an item | Search box at the top (for example “clip”, “bangle”). |
| Change or delete items in the bill | Each row has **− / +** buttons for quantity and 🗑 to remove it. Tap the row to change the price or name. Every delete shows an **Undo** button for a few seconds. “Clear all” asks first. |
| Many customers at the counter | **＋ New customer** starts a second bill while the first one waits. Switch between them with the tabs at the top. Open bills are kept even if the app is closed. |
| Discount / bargaining | Tap Discount and enter ₹ or %, or use the one-tap **“Round to ₹400”** buttons. |
| Online payment | **📱 UPI** shows a QR code that already has the exact bill amount. The customer scans it with GPay, PhonePe or Paytm. (Set your UPI ID once in Settings.) |
| Cash change | **💵 Cash**: tap the note the customer gave (₹100 / ₹500…) and it shows **“Give back ₹60”** in large text. |
| Receipt | Print on a 58 mm or 80 mm thermal printer or on A4, or send it on **WhatsApp**. |
| Mistake / return | Bills → open the bill → **Cancel this bill**. It stays visible but is removed from the totals, and it can be restored. An optional PIN can protect this. |
| Daily / monthly / yearly accounts | **Reports**: Today, Yesterday, 7 days, any Month, any Year, or a custom From–To range. Shows sales, number of bills, cash/UPI/card split, sales by category, top-selling items, and a chart. **Excel (CSV) export.** |
| Expenses | Record stock purchases, rent, salary and so on. Reports show **Sales − Expenses**. |
| Item prices | **Items** page is the shop catalogue: each category shows its groups and products with pictures. Add, edit or delete items, star them, or hide them when out of stock. |
| Data safety | Settings → **Take backup** (one file). Keep it in Google Drive or WhatsApp. The app reminds you if there has been no backup for a week. **Restore** brings everything back on a new device. |

## Using it (for the shop)

1. Open the app link on the tablet in Chrome, then use menu ⋮ → **Add to Home screen / Install app**.
2. **Settings ⚙️**: enter the shop name, address, phone and **UPI ID**, then press Save.
3. **Items 📦**: correct the prices of the starter items, and add your own items.
4. Start billing: tap items → choose **Cash / UPI / Card** → press **Payment received** → Print or WhatsApp → the next bill opens.

## For developers

```bash
npm install
npm run dev      # http://localhost:5173 (also reachable from a tablet on the same Wi-Fi)
npm run build    # production build in dist/
```

Stack: React + TypeScript + Vite. Data is stored on the device in IndexedDB (Dexie). It runs offline as a PWA (vite-plugin-pwa), and QR codes are drawn with the `qrcode` library.

**Hosting:** `.github/workflows/deploy.yml` publishes the app to GitHub Pages every time `main` is updated.
Turn this on once in the repo: Settings → Pages → Source: **GitHub Actions**.

### Roadmap / next ideas
- Direct Bluetooth thermal printer support (no print dialog)
- Stock count per item with low-stock alerts
- Customer list with purchase history and credit (udhaar) tracking
- GST invoice format, if the shop is GST-registered
- Optional cloud sync so the owner can see sales on a phone from home

## Product photos

Items show real photos from `public/photos/` (bangle photos supplied by the shop; the rest are free-to-use Unsplash photos). Items with no matching photo show a drawing. Taking a photo of an item in **Items → Take photo** always overrides the stock picture.
