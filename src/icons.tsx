import type { ReactNode } from 'react';
import type { Category, Item } from './db';

/* ------------------------------------------------------------------
   UI icons – 24px line icons, drawn for this app
------------------------------------------------------------------- */
const ui: Record<string, ReactNode> = {
  counter: (
    <>
      <path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      <path d="M12 12.2l1 1.8-1 1.8-1-1.8z" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" />
      <path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20h16" />
      <path d="M7 20v-6M12 20V7M17 20v-9" />
    </>
  ),
  tray: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 12h18M9 6v12M15 6v12" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6H18v3" />
      <rect x="4" y="9" width="16" height="10" rx="1.5" />
      <path d="M16 14h1.5" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
      <path d="M10.5 10.5v5M13.5 10.5v5" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20l1-4L16 5l3 3L8 19z" />
      <path d="M14 7l3 3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
  print: (
    <>
      <path d="M7 9V4h10v5" />
      <rect x="4" y="9" width="16" height="7" rx="1.5" />
      <path d="M7 14h10v6H7z" />
    </>
  ),
  chat: (
    <>
      <path d="M4.5 19.5l1.2-3.6A7.5 7.5 0 1 1 8.6 18.6z" />
      <path d="M9.5 9.5c.3 2 2 3.8 4 4.3l1-1 1.5.7-.4 1.3" />
    </>
  ),
  cash: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 9.5v5M18 9.5v5" />
    </>
  ),
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18M7 14.5h4" />
    </>
  ),
  star: <path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4L12 16.2 7.2 18.8l1-5.4-4-3.7 5.4-.7z" />,
  keypad: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8.5 7.5h7M8.5 11h1M11.5 11h1M14.5 11h1M8.5 14h1M11.5 14h1M14.5 14h1M8.5 17h1M11.5 17h1M14.5 17h1" />
    </>
  ),
  code: <path d="M4.5 9h15M4.5 15h15M10 4L8 20M16 4l-2 20" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  camera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  percent: (
    <>
      <path d="M3.5 12.5L11 5h8v8l-7.5 7.5z" />
      <circle cx="15.5" cy="8.5" r="1.2" />
    </>
  ),
  sparkle: <path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z" />,
  download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />,
  upload: <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14" />,
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14" rx="1.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  undo: <path d="M8 6L4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3" />
};

export function Icon({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      className={'ic ' + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ui[name] || ui.tray}
    </svg>
  );
}

/* ------------------------------------------------------------------
   Product art – 48px line drawings of the things sold in the shop
------------------------------------------------------------------- */
const art: Record<string, ReactNode> = {
  chain: (
    <>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const a = Math.PI * (0.12 + (i * 0.76) / 6);
        const x = 24 - Math.cos(a) * 16;
        const y = 12 + Math.sin(a) * 20;
        return <ellipse key={i} cx={x} cy={y} rx="3.2" ry="2" transform={`rotate(${(a * 180) / Math.PI - 90} ${x} ${y})`} />;
      })}
    </>
  ),
  necklace: (
    <>
      <path d="M9 8c0 14 6 20 15 20s15-6 15-20" />
      <path d="M12 9c1 11 5.5 15.5 12 15.5S35 20 36 9" />
      <path d="M24 28l3.5 4.5L24 40l-3.5-7.5z" />
      <circle cx="16" cy="21.5" r="1.2" />
      <circle cx="32" cy="21.5" r="1.2" />
    </>
  ),
  jhumka: (
    <>
      <path d="M24 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />
      <path d="M24 11v4" />
      <path d="M14 30c0-8 4.5-15 10-15s10 7 10 15z" />
      <path d="M14 30h20" />
      {[16, 20, 24, 28, 32].map((x) => (
        <circle key={x} cx={x} cy="35" r="1.6" />
      ))}
      <path d="M18 22h12" />
    </>
  ),
  stud: (
    <>
      <circle cx="24" cy="24" r="4" />
      {[0, 60, 120, 180, 240, 300].map((d) => (
        <ellipse key={d} cx="24" cy="14.5" rx="3.6" ry="5.2" transform={`rotate(${d} 24 24)`} />
      ))}
    </>
  ),
  drop: (
    <>
      <path d="M24 5c-3 0-4 3-1 5" />
      <circle cx="24" cy="13" r="2.5" />
      <path d="M24 15.5v4" />
      <path d="M24 19.5c-5 6-7.5 10-7.5 13.5a7.5 7.5 0 0 0 15 0c0-3.5-2.5-7.5-7.5-13.5z" />
      <path d="M24 28v6" />
    </>
  ),
  ring: (
    <>
      <circle cx="24" cy="29" r="11" />
      <circle cx="24" cy="29" r="8" />
      <path d="M24 9l5 5-5 5-5-5z" />
      <path d="M19 14h10" />
    </>
  ),
  bangle: (
    <>
      <ellipse cx="24" cy="22" rx="16" ry="7" />
      <ellipse cx="24" cy="22" rx="12.5" ry="4.6" />
      <path d="M8 22v4c0 3.9 7.2 7 16 7s16-3.1 16-7v-4" />
    </>
  ),
  glassBangles: (
    <>
      <ellipse cx="24" cy="16" rx="15" ry="5" />
      <ellipse cx="24" cy="23" rx="15" ry="5" />
      <ellipse cx="24" cy="30" rx="15" ry="5" />
      <path d="M12 16.5l2 1.8M33 14l2 1.6M15 31l2 1.8" />
    </>
  ),
  kada: (
    <>
      <ellipse cx="24" cy="20" rx="15" ry="6.5" />
      <path d="M9 20v8c0 3.6 6.7 6.5 15 6.5s15-2.9 15-6.5v-8" />
      <path d="M9 24c0 3.6 6.7 6.5 15 6.5S39 27.6 39 24" />
      {[14, 20, 26, 32].map((x) => (
        <circle key={x} cx={x + 1} cy="28.5" r="0.9" />
      ))}
    </>
  ),
  anklet: (
    <>
      <path d="M8 18c3 8 9 12 16 12s13-4 16-12" />
      {[13, 19, 24, 29, 35].map((x, i) => {
        const y = [24.5, 28.3, 30, 28.3, 24.5][i];
        return (
          <g key={x}>
            <path d={`M${x} ${y}v3`} />
            <circle cx={x} cy={y + 5} r="2" />
          </g>
        );
      })}
    </>
  ),
  nosepin: (
    <>
      <path d="M28 22c6 2 8 8 4 12s-11 3-13-2" />
      <circle cx="22" cy="20" r="4.5" />
      <path d="M22 16.8v6.4M18.8 20h6.4" />
    </>
  ),
  nettiChutti: (
    <>
      <path d="M10 7c4 3 9 4.5 14 4.5S34 10 38 7" />
      <path d="M24 11.5v13" />
      <circle cx="24" cy="30" r="5.5" />
      <circle cx="24" cy="30" r="2" />
      <path d="M21 36l3 5 3-5" />
    </>
  ),
  hipChain: (
    <>
      <path d="M5 18c6 8 12 11 19 11s13-3 19-11" />
      <path d="M5 23c6 8 12 11 19 11s13-3 19-11" />
      <rect x="18" y="25" width="12" height="12" rx="2" transform="rotate(45 24 31)" />
      <circle cx="24" cy="31" r="2" />
    </>
  ),
  bridal: (
    <>
      <path d="M8 9c0 15 7 22 16 22s16-7 16-22" />
      <path d="M14 10c1 10 5 15 10 15s9-5 10-15" />
      {[0, 1, 2, 3, 4].map((i) => {
        const x = 14 + i * 5;
        const y = [26, 29.5, 31, 29.5, 26][i];
        return <path key={i} d={`M${x} ${y}l1.6 3.5-1.6 3.5-1.6-3.5z`} />;
      })}
    </>
  ),
  pendant: (
    <>
      <path d="M10 6c2 9 7 13 14 13s12-4 14-13" />
      <circle cx="24" cy="21" r="2" />
      <path d="M24 23c-4.5 0-7.5 3.5-7.5 8s3.5 9 7.5 11c4-2 7.5-6.5 7.5-11s-3-8-7.5-8z" />
      <circle cx="24" cy="31" r="2.6" />
    </>
  ),
  bindi: (
    <>
      <rect x="10" y="8" width="28" height="32" rx="3" />
      {[17, 24, 31].map((x) =>
        [15, 24, 33].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r={x === 24 && y === 24 ? 3 : 2} />)
      )}
    </>
  ),
  kumkum: (
    <>
      <ellipse cx="24" cy="18" rx="13" ry="4.5" />
      <path d="M11 18v10c0 2.5 5.8 4.5 13 4.5s13-2 13-4.5V18" />
      <path d="M17 18.5c2-1.5 4.5-2 7-2s5 .5 7 2" />
      <path d="M24 9v4.5" />
      <circle cx="24" cy="8" r="1.5" />
    </>
  ),
  hairband: (
    <>
      <path d="M9 34c0-12 6.7-20 15-20s15 8 15 20" />
      <path d="M13 34c0-10 5-16 11-16s11 6 11 16" />
      <path d="M19 16.5l1.5 2.5M27 16.5l-1.5 2.5" />
    </>
  ),
  clip: (
    <>
      <path d="M8 22h28a4 4 0 0 1 0 8H8z" />
      <path d="M8 22c4-5 10-5 14 0" />
      {[12, 17, 22, 27, 32].map((x) => (
        <path key={x} d={`M${x} 30v4`} />
      ))}
      <circle cx="36" cy="26" r="1.4" />
    </>
  ),
  rubberband: (
    <>
      <circle cx="19" cy="22" r="9" />
      <circle cx="29" cy="26" r="9" />
      <circle cx="22" cy="29" r="7" />
    </>
  ),
  clutch: (
    <>
      <rect x="7" y="15" width="34" height="20" rx="3" />
      <path d="M7 18l17 9 17-9" />
      <rect x="21" y="24" width="6" height="5" rx="1.2" />
    </>
  ),
  purse: (
    <>
      <path d="M9 18h30l-2.5 20h-25z" />
      <path d="M17 18v-3a7 7 0 0 1 14 0v3" />
      <path d="M12 24h24" />
    </>
  ),
  pouch: (
    <>
      <path d="M15 14h18l4 21a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z" />
      <path d="M15 14c3 3 15 3 18 0" />
      <path d="M21 16l-3 7M27 16l3 7" />
    </>
  ),
  lipstick: (
    <>
      <rect x="18" y="26" width="12" height="14" rx="1.5" />
      <rect x="19.5" y="20" width="9" height="6" />
      <path d="M20.5 20v-7l7-4v11" />
    </>
  ),
  kajal: (
    <>
      <path d="M12 38l20-24 4 3.3-20 24z" />
      <path d="M32 14l2.5-4.5 4 3.3-2.5 4.5" />
      <path d="M16 36l3 2.6" />
    </>
  ),
  nailpolish: (
    <>
      <rect x="20" y="8" width="8" height="12" rx="1.5" />
      <path d="M16 20h16l2 14a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5z" />
      <path d="M19 28h10" />
    </>
  ),
  mirror: (
    <>
      <ellipse cx="24" cy="18" rx="11" ry="12" />
      <ellipse cx="24" cy="18" rx="8" ry="9" />
      <path d="M24 30v10M20 40h8" />
      <path d="M19.5 14l3-3" />
    </>
  ),
  safetypin: (
    <>
      <path d="M11 32l20-20a4 4 0 0 1 6 6L17 38" />
      <circle cx="13.5" cy="35.5" r="3.5" />
      <path d="M14 30l17-17" />
    </>
  ),
  comb: (
    <>
      <path d="M8 18h32v6H8z" />
      {[11, 15, 19, 23, 27, 31, 35].map((x) => (
        <path key={x} d={`M${x} 24v10`} />
      ))}
    </>
  ),
  toering: (
    <>
      <ellipse cx="24" cy="27" rx="11" ry="6" />
      <ellipse cx="24" cy="27" rx="8" ry="3.8" />
      <path d="M20 21c1.5-3 6.5-3 8 0" />
      <circle cx="24" cy="18.5" r="2" />
    </>
  ),
  frame: (
    <>
      <rect x="8" y="8" width="32" height="32" rx="1.5" />
      <rect x="13" y="13" width="22" height="22" />
      <path d="M13 31l7-7 5 5 3-3 7 6" />
      <circle cx="29" cy="19" r="2" />
    </>
  ),
  vase: (
    <>
      <path d="M19 8h10M20 8c0 4-6 7-6 16s4.5 16 10 16 10-7 10-16-6-12-6-16" />
      <path d="M15.5 24h17" />
      <path d="M24 28c-2 1-2 4 0 5 2-1 2-4 0-5z" />
    </>
  ),
  diya: (
    <>
      <path d="M8 26h32c-2 7-8 11-16 11S10 33 8 26z" />
      <path d="M36 26c2-1 4-1 5 0" />
      <path d="M24 22c-3-3-2-8 0-12 2 4 3 9 0 12z" />
      <path d="M18 41h12" />
    </>
  ),
  teddy: (
    <>
      <circle cx="13" cy="13" r="5" />
      <circle cx="35" cy="13" r="5" />
      <circle cx="24" cy="24" r="14" />
      <ellipse cx="24" cy="29" rx="6" ry="4.5" />
      <circle cx="19" cy="21" r="1.2" />
      <circle cx="29" cy="21" r="1.2" />
      <path d="M22.5 27.5h3" />
    </>
  ),
  keychain: (
    <>
      <circle cx="15" cy="15" r="7" />
      <path d="M20 20l14 14M28 28l4-4M32 32l4-4" />
      <circle cx="15" cy="15" r="2.5" />
    </>
  ),
  giftbox: (
    <>
      <rect x="9" y="20" width="30" height="20" rx="1.5" />
      <rect x="7" y="14" width="34" height="6" rx="1" />
      <path d="M24 14v26" />
      <path d="M24 14c-3-6-10-7-10-3s7 3 10 3zM24 14c3-6 10-7 10-3s-7 3-10 3z" />
    </>
  ),
  tag: (
    <>
      <path d="M8 24L22 10h16v16L24 40z" />
      <circle cx="31" cy="17" r="2.5" />
    </>
  )
};

const KEYWORDS: [RegExp, string][] = [
  [/key ?chain/i, 'keychain'],
  [/jimikki|jhumka/i, 'jhumka'],
  [/stud/i, 'stud'],
  [/maatal|ear chain/i, 'chain'],
  [/hanging|drop|earring/i, 'drop'],
  [/netti|chutti|jada/i, 'nettiChutti'],
  [/hip|oddiyanam/i, 'hipChain'],
  [/bridal set/i, 'bridal'],
  [/haram|mala|necklace|choker|attigai/i, 'necklace'],
  [/pendant|dollar/i, 'pendant'],
  [/glass bangle/i, 'glassBangles'],
  [/kada|kappu/i, 'kada'],
  [/bangle/i, 'bangle'],
  [/kolusu|anklet|payal/i, 'anklet'],
  [/metti|toe/i, 'toering'],
  [/nose/i, 'nosepin'],
  [/ring/i, 'ring'],
  [/chain/i, 'chain'],
  [/bindi/i, 'bindi'],
  [/kumkum|sindoor|powder/i, 'kumkum'],
  [/hair band|headband/i, 'hairband'],
  [/rubber/i, 'rubberband'],
  [/clip|hair pin/i, 'clip'],
  [/clutch/i, 'clutch'],
  [/purse|bag/i, 'purse'],
  [/pouch/i, 'pouch'],
  [/lipstick|cosmetic|makeup/i, 'lipstick'],
  [/kajal|eyeliner/i, 'kajal'],
  [/nail/i, 'nailpolish'],
  [/mirror/i, 'mirror'],
  [/safety/i, 'safetypin'],
  [/comb/i, 'comb'],
  [/frame/i, 'frame'],
  [/vase|showpiece/i, 'vase'],
  [/idol|diya|lamp|pooja/i, 'diya'],
  [/teddy|toy/i, 'teddy'],
  [/gift|box|pack/i, 'giftbox']
];

export const artKeyFor = (text: string) => KEYWORDS.find(([re]) => re.test(text))?.[1] || 'tag';

export function Art({ k, size = 48 }: { k: string; size?: number }) {
  return (
    <svg
      className="art"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art[k] || art.tag}
    </svg>
  );
}

/** The picture of a product: her own photo if she took one, otherwise the drawing. */
const PHOTOS: [RegExp, string][] = [
  [/glass bangle/i, 'bangle-red'],
  [/plastic bangle/i, 'bangle-green'],
  [/metal bangle/i, 'bangle-orange'],
  [/bangle|kada|kappu/i, 'bangle-gold'],
  [/jimikki|jhumka/i, 'jhumka'],
  [/stud|earring/i, 'earring'],
  [/haram|necklace|choker|bridal set/i, 'necklace'],
  [/key ?chain|ear chain|maatal/i, ''],
  [/chain/i, 'chain'],
  [/^ring|\bring\b|rings/i, 'ring'],
  [/clutch/i, 'clutch'],
  [/purse|wallet/i, 'purse'],
  [/nail/i, 'nailpolish'],
  [/lipstick|cosmetic|makeup/i, 'cosmetics'],
  [/teddy|toy/i, 'toy'],
  [/gift|box|pack/i, 'giftbox'],
  [/vase|showpiece/i, 'showpiece'],
  [/idol|diya|lamp|pooja/i, 'diya']
];
const photoFor = (text: string) => PHOTOS.find(([re]) => re.test(text))?.[1] || '';

export function ProductPic({ item, size = 48 }: { item: Pick<Item, 'name' | 'group' | 'photo' | 'code'>; size?: number }) {
  if (item.photo) return <img className="pic-photo" src={item.photo} alt="" />;
  const stock = photoFor(item.name) || (artKeyFor(item.name) === 'tag' ? photoFor(item.group) : '');
  if (stock) return <img className="pic-photo" src={`${import.meta.env.BASE_URL}photos/${stock}.jpg`} alt="" loading="lazy" />;
  const k = artKeyFor(item.name) !== 'tag' ? artKeyFor(item.name) : artKeyFor(item.group);
  // a coded gold piece with no matching drawing shows its code instead
  if (item.code && k === 'tag') return <span className="code-pic" style={{ fontSize: size * 0.42 }}>{item.code}</span>;
  return <Art k={k} size={size} />;
}

export const CATEGORY_ART: Record<Category, string> = {
  gold: 'necklace',
  fancy: 'glassBangles',
  imbom: 'ring',
  gift: 'giftbox'
};

/** Shrinks a camera photo to a small square JPEG so hundreds of items still fit on the tablet. */
export function photoToDataUrl(file: File, px = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = px;
      const s = Math.min(img.width, img.height);
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, px, px);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
