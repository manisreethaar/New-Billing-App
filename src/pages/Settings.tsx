import { useRef, useState } from 'react';
import { exportBackup, importBackup, setSetting, type ShopSettings } from '../db';
import { useApp } from '../store';
import { t } from '../i18n';
import { Icon } from '../icons';
import { QrImage, upiLink } from '../components/ui';

export default function Settings() {
  const { settings, saveSettings, toast } = useApp();
  const [f, setF] = useState<ShopSettings>(settings);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<ShopSettings>) => setF((x) => ({ ...x, ...p }));

  const backup = async () => {
    const json = await exportBackup();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `shop-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    await setSetting('lastBackup', Date.now());
    toast('Backup downloaded');
  };

  const restore = async (file: File) => {
    if (!window.confirm('Restore will REPLACE all current data with the backup. Continue?')) return;
    try {
      await importBackup(await file.text());
      toast('Backup restored');
      setTimeout(() => location.reload(), 800);
    } catch (e: any) {
      toast('Could not restore: ' + e.message);
    }
  };

  return (
    <div className="page settings">
      <div className="page-head">
        <h1>{t('Settings')}</h1>
      </div>

      <div className="cards2">
        <div className="card">
          <h3>Shop details printed on the bill</h3>
          <label className="field">
            Shop name
            <input value={f.shopName} onChange={(e) => set({ shopName: e.target.value })} />
          </label>
          <label className="field">
            Address
            <input value={f.address} onChange={(e) => set({ address: e.target.value })} />
          </label>
          <label className="field">
            Phone
            <input inputMode="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
          </label>
          <label className="field">
            Message at bill bottom
            <input value={f.footer} onChange={(e) => set({ footer: e.target.value })} />
          </label>
          <label className="field">
            Printer paper
            <select value={f.paperWidth} onChange={(e) => set({ paperWidth: e.target.value as any })}>
              <option value="58">58 mm thermal (small)</option>
              <option value="80">80 mm thermal</option>
              <option value="A4">A4 / normal printer</option>
            </select>
          </label>
          <label className="field">
            Language / மொழி
            <div className="seg">
              <button className={f.lang === 'en' ? 'on' : ''} onClick={() => set({ lang: 'en' })}>
                English
              </button>
              <button className={f.lang === 'ta' ? 'on' : ''} onClick={() => set({ lang: 'ta' })}>
                தமிழ்
              </button>
            </div>
          </label>
          <label className="field">
            PIN to cancel bills (optional, leave empty for none)
            <input inputMode="numeric" value={f.pin} onChange={(e) => set({ pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
          </label>
        </div>

        <div className="card">
          <h3>UPI payment QR</h3>
          <label className="field">
            UPI ID (from GPay / PhonePe / Paytm – e.g. 9876543210@ybl)
            <input value={f.upiId} onChange={(e) => set({ upiId: e.target.value.trim() })} placeholder="yourname@okaxis" />
          </label>
          <label className="field">
            Name shown to customer
            <input value={f.upiName} onChange={(e) => set({ upiName: e.target.value })} placeholder={f.shopName} />
          </label>
          {f.upiId ? (
            <div className="upi-box">
              <QrImage text={upiLink(f.upiId, f.upiName || f.shopName, 1, 'Test')} size={180} />
              <p className="hint small">Test: scan this with your phone – it should show ₹1 to your name. (Don’t pay.)</p>
            </div>
          ) : (
            <p className="warn">Add the UPI ID so customers can scan and pay the exact bill amount.</p>
          )}

          <h3 style={{ marginTop: 24 }}>Backup</h3>
          <p className="hint">All bills are stored only on this device. Take a backup every week and keep it in Google Drive / WhatsApp to yourself.</p>
          <div className="row-btns">
            <button className="btn big primary" onClick={backup}>
              <Icon name="download" /> Take backup
            </button>
            <button className="btn big ghost" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" /> Restore
            </button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </div>
      </div>

      <div className="save-bar">
        <button
          className="btn big primary"
          onClick={async () => {
            await saveSettings(f);
            toast('Settings saved');
          }}
        >
          {t('Save')} settings
        </button>
      </div>
    </div>
  );
}
