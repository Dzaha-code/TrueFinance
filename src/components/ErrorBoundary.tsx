import { Component, type ErrorInfo, type ReactNode } from 'react';
import { listSnapshots, readSnapshot } from '../data/snapshots.ts';
import { copyText, humanDateTime, saveFile } from '../data/backup.ts';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Kalau satu layar melempar error, seluruh aplikasi tidak boleh jadi layar putih.
 * Yang ditawarkan: muat ulang, unduh/salin detail error, dan pulihkan snapshot
 * terakhir langsung dari sini — karena saat panik, menu Pengaturan belum tentu bisa dibuka.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TrueFinace crash:', error, info.componentStack);
  }

  private detail = (): string => {
    const error = this.state.error;
    return [
      `TrueFinace ${__APP_VERSION__}`,
      new Date().toISOString(),
      error?.message ?? 'tanpa pesan',
      error?.stack ?? ''
    ].join('\n');
  };

  private restoreLatest = (): void => {
    const latest = listSnapshots()[0];
    if (!latest) return;
    const found = readSnapshot(latest.id);
    if (!found.ok) return;
    try {
      localStorage.setItem('truefinace.db', JSON.stringify(found.db));
      location.reload();
    } catch {
      /* biarkan pengguna memakai tombol muat ulang */
    }
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const latest = listSnapshots()[0];

    return (
      <div className="lock">
        <div className="lock-card" style={{ textAlign: 'left', maxWidth: 460 }}>
          <h1 style={{ fontSize: '1.7rem', marginBottom: 4 }}>Ada yang gagal dimuat</h1>
          <p className="hint">
            Data di perangkat ini tidak dihapus. Coba muat ulang dulu; kalau tetap gagal,
            pulihkan snapshot terakhir.
          </p>
          <p className="error-text" style={{ wordBreak: 'break-word' }}>
            {error.message}
          </p>
          <div className="row-wrap">
            <button className="btn btn-primary" onClick={() => location.reload()}>Muat ulang</button>
            {latest && (
              <button className="btn btn-ghost" onClick={this.restoreLatest}>
                Pulihkan snapshot terakhir
              </button>
            )}
          </div>
          <div className="row-wrap">
            <button
              className="btn btn-quiet btn-sm"
              onClick={() => void saveFile(`truefinace-error-${Date.now()}.txt`, this.detail(), 'text/plain')}
            >
              Unduh detail error
            </button>
            <button className="btn btn-quiet btn-sm" onClick={() => void copyText(this.detail())}>
              Salin detail
            </button>
          </div>
          {latest && (
            <p className="hint">
              Snapshot terakhir: {humanDateTime(latest.at)} · {latest.counts.txs} transaksi.
              Pemulihan ini mengganti data saat ini dengan isi snapshot tersebut.
            </p>
          )}
        </div>
      </div>
    );
  }
}
