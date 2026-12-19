import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * Adaptasi ringan FallingText (React Bits) tanpa matter-js.
 * Teks jatuh, menumpuk di dasar, lalu kembali ke tempatnya setelah diam sejenak.
 * Menghormati prefers-reduced-motion dan hanya berjalan saat terlihat.
 */
export interface FallingTextProps {
  text: string;
  fontSize?: string;
  accentColor?: string;
  trigger?: 'auto' | 'hover' | 'click';
  restoreDelay?: number;
  className?: string;
  style?: CSSProperties;
}

interface Piece {
  el: HTMLSpanElement;
  x0: number;
  y0: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  w: number;
  h: number;
  released: boolean;
}

const GRAVITY = 2100;
const RESTITUTION = 0.34;
const FRICTION = 0.86;
const ANGULAR = 0.94;

export default function FallingText({
  text,
  fontSize = '1.05rem',
  accentColor = 'var(--accent)',
  trigger = 'auto',
  restoreDelay = 1400,
  className = '',
  style
}: FallingTextProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const block = textRef.current;
    if (!wrap || !block || reduced) return;

    const spans = [...block.querySelectorAll<HTMLSpanElement>('[data-piece]')];
    if (!spans.length) return;

    let pieces: Piece[] = [];
    let raf = 0;
    let last = 0;
    let quietSince = 0;
    let phase: 'idle' | 'falling' | 'restoring' = 'idle';
    let visible = true;
    let stopped = false;

    const measure = () => {
      const box = wrap.getBoundingClientRect();
      const height = wrap.clientHeight;
      block.style.minHeight = `${block.offsetHeight}px`;
      pieces = spans.map((el) => {
        const rect = el.getBoundingClientRect();
        const x = rect.left - box.left;
        const y = rect.top - box.top;
        el.style.position = 'absolute';
        el.style.left = '0';
        el.style.top = '0';
        el.style.width = `${rect.width}px`;
        el.style.height = `${rect.height}px`;
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        return {
          el, x0: x, y0: y, x, y, vx: 0, vy: 0, angle: 0, spin: 0,
          w: rect.width, h: rect.height, released: false
        };
      });
      return height;
    };

    const floorOf = () => wrap.clientHeight;

    const step = (now: number) => {
      raf = 0;
      if (stopped || !visible) return;
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      const floor = floorOf();
      let settled = 0;

      for (const p of pieces) {
        if (!p.released) { p.released = true; p.vx = (Math.random() - 0.5) * 40; p.spin = (Math.random() - 0.5) * 1.8; }
        p.vy += GRAVITY * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle = Math.max(-0.05, Math.min(0.05, p.angle + p.spin * dt));

        const bottom = p.y + p.h;
        if (bottom > floor) {
          p.y = floor - p.h;
          if (Math.abs(p.vy) < 60) { p.vy = 0; p.vx *= 0.5; }
          else p.vy = -p.vy * RESTITUTION;
          p.vx *= FRICTION;
          p.spin *= 0.4;
          if (Math.abs(p.vx) < 8) p.vx = 0;
          if (Math.abs(p.spin) < 0.25) p.spin = 0;
        }
        if (p.y < -p.h) { p.y = -p.h; p.vy = Math.abs(p.vy) * 0.2; }
        p.spin *= ANGULAR;
        if (p.vy === 0 && p.vx === 0 && p.spin === 0) settled++;
      }

      // pisahkan potongan yang sudah mendarat supaya tidak saling menimpa
      const landed = pieces.filter((p) => p.y + p.h >= floor - 1).sort((a, b) => a.x - b.x);
      for (let i = 1; i < landed.length; i++) {
        const prev = landed[i - 1];
        const minX = prev.x + prev.w + 3;
        if (landed[i].x < minX) landed[i].x = Math.min(minX, Math.max(0, wrap.clientWidth - landed[i].w));
      }

      for (const p of pieces) {
        p.el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotate(${p.angle.toFixed(3)}rad)`;
      }

      if (settled === pieces.length) {
        quietSince ||= now;
        if (now - quietSince > restoreDelay) { restore(); return; }
      } else {
        quietSince = 0;
      }

      raf = requestAnimationFrame(step);
    };

    const restore = () => {
      phase = 'restoring';
      pieces.forEach((p, i) => {
        p.el.style.transition = `transform 620ms cubic-bezier(.34,1.2,.64,1) ${Math.min(i * 12, 240)}ms`;
        p.el.style.transform = `translate3d(${p.x0}px, ${p.y0}px, 0) rotate(0rad)`;
      });
      window.setTimeout(() => {
        if (stopped) return;
        pieces.forEach((p) => {
          p.el.style.transition = '';
          p.el.style.position = '';
          p.el.style.left = '';
          p.el.style.top = '';
          p.el.style.width = '';
          p.el.style.height = '';
          p.el.style.transform = '';
        });
        block.style.minHeight = '';
        pieces = [];
        phase = 'idle';
      }, 900);
    };

    const drop = () => {
      if (phase !== 'idle') return;
      measure();
      phase = 'falling';
      last = 0;
      if (!raf) raf = requestAnimationFrame(step);
    };

    const fonts = document.fonts?.ready ?? Promise.resolve();
    let armed = true;
    fonts.then(() => {
      if (stopped) return;
      if (trigger === 'auto') window.setTimeout(() => { if (!stopped && armed) { armed = false; drop(); } }, 900);
    });

    const onEnter = () => { if (trigger === 'hover') drop(); };
    const onClick = () => { if (trigger === 'click') drop(); };
    wrap.addEventListener('pointerenter', onEnter);
    wrap.addEventListener('click', onClick);

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && phase === 'falling' && !raf) raf = requestAnimationFrame(step);
    });
    io.observe(wrap);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('click', onClick);
      pieces.forEach((p) => { p.el.style.transition = ''; p.el.style.transform = ''; });
      if (block) block.style.minHeight = '';
    };
  }, [text, trigger, restoreDelay, reduced]);

  return (
    <div
      ref={wrapRef}
      className={`falling-text ${className}`.trim()}
      style={style}
      data-trigger={trigger}
    >
      <div
        ref={textRef}
        className="falling-text__block"
        style={{ fontSize, color: accentColor }}
        aria-label={text}
      >
        {reduced
          ? <span>{text}</span>
          : text.split(/\s+/).filter(Boolean).map((word, i, all) => (
            <span key={`${word}-${i}`} className="falling-text__piece" data-piece>
              {word}{i < all.length - 1 ? '\u00a0' : ''}
            </span>
          ))}
      </div>
    </div>
  );
}
