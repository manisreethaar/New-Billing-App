import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { t } from '../i18n';
import { Icon } from '../icons';

export function Modal({
  title,
  onClose,
  children,
  wide
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg no-print" onClick={onClose}>
      <div className={'modal' + (wide ? ' wide' : '')} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="close" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/** Big on-screen number pad. Works with a hardware keyboard too. */
export function Keypad({
  value,
  onChange,
  allowDot = true,
  listen = true
}: {
  value: string;
  onChange: (v: string) => void;
  allowDot?: boolean;
  listen?: boolean; // turn off when a popup above has its own keypad
}) {
  const press = (k: string) => {
    if (k === '⌫') return onChange(value.slice(0, -1));
    if (k === 'C') return onChange('');
    if (k === '.' && (!allowDot || value.includes('.'))) return;
    if (value.length >= 9) return;
    if (value === '0' && k !== '.') return onChange(k === '00' ? '0' : k);
    onChange(value + k);
  };
  useEffect(() => {
    if (!listen) return;
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === '.') press('.');
      else if (e.key === 'Backspace') press('⌫');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', allowDot ? '.' : 'C', '0', '⌫'];
  return (
    <div className="keypad">
      {keys.map((k) => (
        <button key={k} className={'key' + (k === '⌫' || k === 'C' ? ' key-soft' : '')} onClick={() => press(k)}>
          {k}
        </button>
      ))}
    </div>
  );
}

/** +/- stepper with big buttons */
export function Stepper({ value, onChange, min = 1 }: { value: number; onChange: (n: number) => void; min?: number }) {
  return (
    <div className="stepper">
      <button onClick={() => onChange(Math.max(min, value - 1))} aria-label="less">
        −
      </button>
      <span>{value}</span>
      <button onClick={() => onChange(value + 1)} aria-label="more">
        +
      </button>
    </div>
  );
}

export function upiLink(upiId: string, name: string, amount: number, note: string) {
  const p = new URLSearchParams({ pa: upiId, pn: name || 'Shop', am: amount.toFixed(2), cu: 'INR', tn: note });
  return 'upi://pay?' + p.toString().replace(/\+/g, '%20');
}

export function QrImage({ text, size = 260 }: { text: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(text, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc);
  }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt="UPI QR code" className="qr" /> : <div style={{ height: size }} />;
}

export function Confirm({
  text,
  yes,
  onYes,
  onNo,
  danger = true
}: {
  text: ReactNode;
  yes: string;
  onYes: () => void;
  onNo: () => void;
  danger?: boolean;
}) {
  return (
    <Modal title="Are you sure?" onClose={onNo}>
      <p className="confirm-text">{text}</p>
      <div className="row-btns">
        <button className="btn big ghost" onClick={onNo}>
          {t('Cancel')}
        </button>
        <button className={'btn big ' + (danger ? 'danger' : 'primary')} onClick={onYes}>
          {yes}
        </button>
      </div>
    </Modal>
  );
}
