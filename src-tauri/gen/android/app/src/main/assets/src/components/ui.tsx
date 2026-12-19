import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode
} from 'react';
import { formatNumber, formatRp } from '../lib/money.ts';
import type { Institution } from '../data/institutions.ts';
import { inkOn } from '../lib/color.ts';

/* ------------------------------------------------------------------ ikon */

const PATHS: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.8V20h14V9.8" /></>,
  list: <><path d="M4 7h16M4 12h16M4 17h10" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /><circle cx="17" cy="14.5" r="1.2" /></>,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.2" /></>,
  chart: <><path d="M4 19V5" /><path d="M4 19h16" /><path d="M8 15l4-5 3 3 4-6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3.05V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.1a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.6" /></>,
  eyeOff: <><path d="M3 3l18 18" /><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.3 3" /><path d="M6.3 7.8A16 16 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 3.6-.7" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  x: <><path d="M6 6l12 12M18 6L6 18" /></>,
  chevron: <><path d="M9 6l6 6-6 6" /></>,
  chevronDown: <><path d="M6 9l6 6 6-6" /></>,
  trash: <><path d="M4 7h16" /><path d="M9 7V5h6v2" /><path d="M6 7l1 13h10l1-13" /></>,
  edit: <><path d="M4 20h4l10-10-4-4L4 16z" /><path d="M14 6l4 4" /></>,
  check: <><path d="M5 13l4 4L19 7" /></>,
  down: <><path d="M12 5v14" /><path d="M6 13l6 6 6-6" /></>,
  up: <><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></>,
  swap: <><path d="M7 4v13" /><path d="M4 8l3-4 3 4" /><path d="M17 20V7" /><path d="M20 16l-3 4-3-4" /></>,
  lock: <><rect x="5" y="10" width="14" height="10" rx="2.5" /><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" /></>,
  download: <><path d="M12 4v10" /><path d="M8 11l4 4 4-4" /><path d="M5 19h14" /></>,
  upload: <><path d="M12 16V6" /><path d="M8 9l4-4 4 4" /><path d="M5 19h14" /></>,
  sparkle: <><path d="M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6z" /><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3.5v3M16 3.5v3" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".8" fill="currentColor" /></>,
  shield: <><path d="M12 3l7 3v6c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  card: <><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M3 10.5h18" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3 2.7-5 6-5s6 2 6 5" /><path d="M16 5.5a3 3 0 0 1 0 5.6" /><path d="M17.5 20c0-2.2-.8-3.9-2-5" /></>,
  arrowLeft: <><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></>,
  refresh: <><path d="M20 11a8 8 0 1 0-2 6" /><path d="M20 5v6h-6" /></>,
  news: <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M7 9h10M7 12.5h10M7 16h6" /></>
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name] ?? PATHS.info}
    </svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path d="M16 6.5l4.2 9.5L16 25.5 11.8 16z" fill="#fff" />
      <circle cx="16" cy="16" r="2" fill="var(--accent)" />
    </svg>
  );
}

/* --------------------------------------------------------------- privasi */

const PrivacyContext = createContext(false);

export function PrivacyProvider({ masked, children }: { masked: boolean; children: ReactNode }) {
  return <PrivacyContext.Provider value={masked}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy(): boolean {
  return useContext(PrivacyContext);
}

// animasi penyamaran singkat; berakhir di '*'
const SCRAMBLE_CHARS = '*#%&*+*';
const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Angka disamarkan dengan karakter acak sebentar, lalu menetap seperti "Rp ★★.★★★". */
export function Scramble({ text, duration = 850 }: { text: string; duration?: number }) {
  const [frame, setFrame] = useState<string>('');
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);

  // angka yang disembunyikan tampil sebagai bintang biasa, bukan simbol aneh
  const settled = useMemo(() => text.replace(/\d/g, '*'), [text]);

  const start = useCallback(() => {
    if (prefersReduced()) { setFrame(settled); setDone(true); return; }
    setDone(false);
    const begin = performance.now();
    const tick = () => {
      const elapsed = performance.now() - begin;
      if (elapsed >= duration) {
        setFrame(settled);
        setDone(true);
        return;
      }
      setFrame(text.replace(/\d/g, () => SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]));
      timer.current = window.setTimeout(tick, 55);
    };
    tick();
  }, [settled, text, duration]);

  useEffect(() => {
    start();
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [start]);

  return (
    <span className="scramble" onMouseEnter={() => { if (done) start(); }} title="Angka disamarkan (mode privasi)">
      {frame || settled}
    </span>
  );
}

/* ------------------------------------------------------------------ uang */

export function Money({
  value, sign, className = '', split = false
}: { value: number; sign?: boolean; className?: string; split?: boolean }) {
  const masked = usePrivacy();

  if (split) {
    const body = formatNumber(Math.abs(value));
    const mark = value < 0 ? '− ' : sign ? '+ ' : '';
    return (
      <span className={`money ${className}`.trim()}>
        <span className="cur">{mark}Rp</span> {masked ? <Scramble text={body} /> : body}
      </span>
    );
  }

  const text = formatRp(value, { sign });
  return (
    <span className={`money ${className}`.trim()}>
      {masked ? <Scramble text={text} /> : text}
    </span>
  );
}

/* ----------------------------------------------------------------- toast */

interface ToastItem { id: number; message: string; actionLabel?: string; onAction?: () => void }
interface ToastApi { show: (message: string, action?: { label: string; run: () => void }) => void }

const ToastContext = createContext<ToastApi>({ show: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(1);

  const show = useCallback((message: string, action?: { label: string; run: () => void }) => {
    const id = seq.current++;
    setItems((prev) => [...prev.slice(-2), { id, message, actionLabel: action?.label, onAction: action?.run }]);
  }, []);

  useEffect(() => {
    if (!items.length) return;
    const timer = setTimeout(() => setItems((prev) => prev.slice(1)), 7000);
    return () => clearTimeout(timer);
  }, [items]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {items.map((item) => (
          <div className="toast" key={item.id}>
            <span>{item.message}</span>
            {item.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  item.onAction?.();
                  setItems((prev) => prev.filter((x) => x.id !== item.id));
                }}
              >
                {item.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

/* ----------------------------------------------------------------- sheet */

export function Sheet({
  open, onClose, title, children
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Tombol back Android / Backspace browser: dorong satu entri riwayat saat sheet
  // terbuka, sehingga "kembali" menutup sheet ini — bukan memundurkan halaman.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    history.pushState({ tfSheet: true }, '');
    const onPop = () => closeRef.current();
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // ditutup lewat tombol (bukan back): buang entri yang tadi didorong
      if (history.state?.tfSheet) history.back();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn close" onClick={onClose} aria-label="Tutup">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- progress */

export function Progress({ pct, level = 'ok' }: { pct: number; level?: 'ok' | 'warn' | 'over' }) {
  const cls = level === 'over' ? 'progress over' : level === 'warn' ? 'progress warn' : 'progress';
  return (
    <div className={cls} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
    </div>
  );
}

export function EmptyState({
  icon = 'info', title, body, action
}: { icon?: string; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="ico"><Icon name={icon} size={20} /></span>
      <b>{title}</b>
      <p>{body}</p>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ tabs */

export function Tabs<T extends string>({
  value, options, onChange, label, block
}: { value: T; options: { value: T; label: string; icon?: string }[]; onChange: (v: T) => void; label: string; block?: boolean }) {
  return (
    <div className={`tabs ${block ? 'tabs--block' : ''}`} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          {o.icon && <Icon name={o.icon} size={14} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- sparkline */

export function Sparkline({ values, height = 64, label }: { values: number[]; height?: number; label?: string }) {
  if (!values.length) return <p className="sparkline-empty">Belum ada riwayat nilai.</p>;

  const w = 100;
  const h = 100;
  const pad = 6;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, max * 0.05);
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;

  const pts = values.map((v, i) => {
    const x = pad + i * step;
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });

  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0].toFixed(2)},${h} L${pts[0][0].toFixed(2)},${h} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      style={{ height }}
      role="img"
      aria-label={label ?? 'Grafik nilai'}
    >
      <path className="area" d={area} />
      <path className="line" d={line} vectorEffect="non-scaling-stroke" />
      <circle className="dot" cx={last[0]} cy={last[1]} r="2.4" />
    </svg>
  );
}

/* -------------------------------------------------------- institusi / bank */

export function InstitutionMark({ inst, size = 34 }: { inst: Institution; size?: number }) {
  return (
    <span
      className="mark"
      style={{
        background: inst.color, color: inkOn(inst.color),
        width: size, height: size, borderRadius: Math.round(size * 0.3)
      }}
      aria-hidden="true"
    >
      {inst.short}
    </span>
  );
}
