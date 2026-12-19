import { useEffect, useState } from 'react';
import GradientASCII from '../components/reactbits/GradientASCII.tsx';
import ASCIIText from '../components/reactbits/ASCIIText.tsx';
import FallingText from '../components/reactbits/FallingText.tsx';

/**
 * Layar sambutan: panggung gelap dengan glow ASCII (GradientASCII),
 * nama aplikasi dalam ASCII (ASCIIText), dan tagline yang jatuh (FallingText).
 * Panggung sengaja selalu gelap supaya kontras judul konsisten di tema apa pun.
 */
/** Hormati preferensi sistem: tanpa gerak = tanpa WebGL sama sekali. */
function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export function Welcome({ onStart, onDemo }: { onStart: () => void; onDemo: () => void }) {
  const reduced = useReducedMotion();

  return (
    <div className="welcome" data-stage="dark" data-still={reduced ? 'true' : undefined}>
      <div className="welcome-bg" aria-hidden="true">
        {!reduced && (
        <GradientASCII
          colors={['#04140e', '#0a3d2c', '#1f7a58', '#5cc79a', '#9ce6c4']}
          shape="horizon"
          characters=" .:-=+*#%@"
          cellSize={16}
          density={0.8}
          glyphOpacity={0.7}
          glow={0.26}
          softness={0.72}
          scale={1.25}
          flow={0.55}
          speed={0.7}
          gradientOpacity={0.8}
          grain={0.05}
          variation={2}
          clickEffect="wave"
          lightMode={false}
        />
        )}
      </div>
      <div className="welcome-scrim" aria-hidden="true" />

      <div className="welcome-inner">
        <p className="welcome-eyebrow">Aplikasi keuangan pribadi · local-first</p>

        <div className="welcome-title">
          <ASCIIText
            text="TrueFinace"
            asciiFontSize={7}
            textScale={1}
            textColor="#f2fbf6"
            colors={['#eafff5', '#9ce6c4', '#38a97c']}
            theme="dark"
            blocks={0.45}
            waves={0.8}
            waveSpeed={0.9}
            chroma={0.12}
            scramble={0.55}
            clickRipple
            idle
            interactive
          />
        </div>

        <FallingText
          text="Dompet, sekaligus kompas keuanganmu."
          fontSize="clamp(.95rem, 1.9vw, 1.15rem)"
          trigger="auto"
          restoreDelay={1700}
          accentColor="rgba(232, 248, 240, .92)"
        />

        <div className="welcome-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
            Mulai
          </button>
          <button type="button" className="btn welcome-ghost btn-lg" onClick={onDemo}>
            Coba dengan data contoh
          </button>
        </div>

        <p className="welcome-note">
          Data tinggal di perangkat ini. Tanpa akun, tanpa server, tanpa internet.
        </p>
        <p className="welcome-note welcome-tour-hint">
          Setelah masuk, ada panduan singkat yang menjelaskan tiap bagian aplikasi.
        </p>
      </div>
    </div>
  );
}
