// Pemeriksa kontras WCAG untuk pasangan warna DESIGN.md.
// Jalankan: node tools/contrast.mjs   (exit 1 bila ada yang gagal)

const toRgb = (hex) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const luminance = (hex) => {
  const [r, g, b] = toRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

/** [nama, depan, belakang, minimum] */
const PAIRS = [
  // mode terang
  ['teks / surface', '#121712', '#ffffff', 4.5],
  ['teks-muted / surface', '#5f675f', '#ffffff', 4.5],
  ['teks-faint / surface', '#6b736b', '#ffffff', 4.5],
  ['teks / canvas', '#121712', '#f1f3ef', 4.5],
  ['on-ink / ink', '#ffffff', '#121712', 4.5],
  ['on-accent / accent', '#0b1a10', '#3fd07f', 4.5],
  ['accent-strong / surface', '#0c7a48', '#ffffff', 4.5],
  ['accent-strong / accent-soft', '#0c7a48', '#e3f6eb', 4.5],
  ['income / surface', '#0c7a48', '#ffffff', 4.5],
  ['expense / surface', '#b4441a', '#ffffff', 4.5],
  ['warning / warning-bg', '#8f5f00', '#fff2d3', 4.5],
  ['danger / danger-bg', '#b3261e', '#fce4e2', 4.5],
  ['focus ring / surface', '#0c7a48', '#ffffff', 3],
  // mode gelap
  ['teks / surface (gelap)', '#eef3ee', '#151c17', 4.5],
  ['teks-muted / surface (gelap)', '#a0aba3', '#151c17', 4.5],
  ['teks-faint / surface (gelap)', '#8b948a', '#151c17', 4.5],
  ['on-ink / ink (gelap)', '#0a0e0b', '#eef3ee', 4.5],
  ['on-accent / accent (gelap)', '#0b1a10', '#3fd07f', 4.5],
  ['accent-strong / surface (gelap)', '#5ee79a', '#151c17', 4.5],
  ['income / surface (gelap)', '#5ee79a', '#151c17', 4.5],
  ['expense / surface (gelap)', '#ff9466', '#151c17', 4.5],
  ['warning / warning-bg (gelap)', '#f2c45a', '#33280f', 4.5],
  ['danger / danger-bg (gelap)', '#ff8a80', '#361a18', 4.5]
];

let failed = 0;
console.log('Kontras WCAG — TrueFinace\n');
for (const [name, fg, bg, min] of PAIRS) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (min ${min})  ${name.padEnd(34)} ${fg} on ${bg}`
  );
}

console.log(`\n${PAIRS.length - failed}/${PAIRS.length} pasangan lolos.`);
if (failed) {
  console.error(`${failed} pasangan di bawah ambang.`);
  process.exitCode = 1;
}
