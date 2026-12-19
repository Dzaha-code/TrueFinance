/**
 * Warna teks di atas latar berwarna (monogram bank, chip, stiker).
 *
 * Warna merek seperti #118eea (DANA) atau #f5a623 (Sakuku) terlalu terang untuk
 * teks putih (3,5:1), jadi teks putih tidak boleh dipakai otomatis. Fungsi ini
 * memilih antara putih dan hijau-gelap tema, mana yang kontrasnya lebih tinggi,
 * sehingga monogram tetap terbaca di semua warna institusi.
 */

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const channels = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastOn(bg: string, fg: string): number {
  const a = luminance(bg);
  const b = luminance(fg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const LIGHT_INK = '#ffffff';
const DARK_INK = '#0b1a10';

/** Warna teks dengan kontras tertinggi di atas `bg`. */
export function inkOn(bg: string): string {
  return contrastOn(bg, LIGHT_INK) >= contrastOn(bg, DARK_INK) ? LIGHT_INK : DARK_INK;
}
