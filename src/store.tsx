import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { db, DEFAULT_SETTINGS, type ShopSettings } from './db';
import { setLang } from './i18n';

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

interface Ctx {
  settings: ShopSettings;
  saveSettings: (s: Partial<ShopSettings>) => Promise<void>;
  toast: (text: string, action?: Toast['action']) => void;
}

const AppCtx = createContext<Ctx>(null!);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    db.settings.get('shop').then((s) => {
      const merged = { ...DEFAULT_SETTINGS, ...(s?.value || {}) };
      setLang(merged.lang);
      setSettings(merged);
      setLoaded(true);
    });
  }, []);

  const saveSettings = useCallback(
    async (patch: Partial<ShopSettings>) => {
      const next = { ...settings, ...patch };
      setLang(next.lang);
      setSettings(next);
      await db.settings.put({ key: 'shop', value: next });
    },
    [settings]
  );

  const toast = useCallback((text: string, action?: Toast['action']) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 6000 : 2500);
  }, []);

  if (!loaded) return null;
  return (
    <AppCtx.Provider value={{ settings, saveSettings, toast }}>
      {children}
      <div className="toasts no-print">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.text}</span>
            {t.action && (
              <button
                onClick={() => {
                  t.action!.run();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}
