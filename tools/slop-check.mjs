/**
 * Pemeriksa "AI slop" versi sendiri — diukur dari DOM yang benar-benar dirender,
 * bukan dari kode CSS. Empat hal yang diukur, sama seperti audit Impeccable:
 *
 *   1. teks fungsional di bawah 11px
 *   2. kontras teks di bawah 4.5:1 (dihitung dari warna latar efektif)
 *   3. kartu di dalam kartu (surface berbingkai di dalam surface berbingkai)
 *   4. urutan heading yang melompat (h1 → h3)
 *   5. baris teks lebih dari 80 karakter
 *   6. porsi tiap keluarga font (deteksi "satu font untuk semuanya")
 *
 * Jalankan: node tools/slop-check.mjs [--theme dark|light] [--json]
 * Butuh `vite preview` di port 5274 dan dist/index-demo.html (npm run demo:page).
 */
import { spawn } from 'node:child_process';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9334;
const BASE = process.env.TF_BASE ?? 'http://localhost:5274';
const DEMO = `${BASE}/index-demo.html`;
const ROUTES = ['beranda', 'akun', 'laporan', 'berita', 'pengaturan'];

const args = process.argv.slice(2);
const theme = args.includes('--theme') ? args[args.indexOf('--theme') + 1] : 'dark';
const asJson = args.includes('--json');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-color-profile=srgb',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.cwd() + '/.chrome-slop',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

async function waitForDevtools() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch { /* belum siap */ }
    await sleep(250);
  }
  throw new Error('DevTools tidak merespons');
}

await waitForDevtools();
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let seq = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
};

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result.value;
}

/* Skrip audit yang dijalankan di dalam halaman. */
const AUDIT = String.raw`(() => {
  const px = (v) => parseFloat(v) || 0;
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c.r / 255) + 0.7152 * lin(c.g / 255) + 0.0722 * lin(c.b / 255);
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1
  });
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const label = (el) => {
    const cls = [...el.classList].filter((c) => !/^(is-|has-)/.test(c)).slice(0, 2).join('.');
    let path = el.tagName.toLowerCase() + (cls ? '.' + cls : '');
    const parent = el.parentElement;
    if (parent && parent !== document.body) {
      const pcls = [...parent.classList].slice(0, 1).join('.');
      path = parent.tagName.toLowerCase() + (pcls ? '.' + pcls : '') + ' > ' + path;
    }
    return path;
  };

  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || px(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  /** Warna latar efektif: susun semua background-color dari elemen ke atas. */
  const bgOf = (el) => {
    let node = el;
    let stack = [];
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== 'none') return { skip: 'gradient' };
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) {
        stack.push(c);
        if (c.a >= 1) break;
      }
      node = node.parentElement;
    }
    const base = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    let acc = { ...base, a: 1 };
    for (let i = stack.length - 1; i >= 0; i--) acc = over(stack[i], acc);
    return acc;
  };

  const result = { tiny: [], contrast: [], nested: [], headings: [], longlines: [], fonts: {} };

  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'svg', 'SVG', 'PATH'].includes(el.tagName)) continue;
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.nodeValue.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' ')
      .trim();
    if (!own) continue;

    const size = px(s.fontSize);
    const fam = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    result.fonts[fam] = (result.fonts[fam] || 0) + own.length;

    if (size < 11) result.tiny.push({ sel: label(el), size: +size.toFixed(2), text: own.slice(0, 42) });

    const fg = parse(s.color);
    const bg = bgOf(el);
    if (fg && !bg.skip) {
      const composited = fg.a < 1 ? over(fg, bg) : fg;
      const r = ratio(composited, bg);
      if (r < 4.5) {
        result.contrast.push({ sel: label(el), ratio: +r.toFixed(2), size: +size.toFixed(2), text: own.slice(0, 32) });
      }
    }
  }

  /* baris panjang: perkiraan karakter per baris dari tinggi kotak */
  for (const el of document.querySelectorAll('p, li')) {
    if (!visible(el)) continue;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (text.length < 80) continue;
    const s = getComputedStyle(el);
    const lh = px(s.lineHeight) || px(s.fontSize) * 1.5;
    const lines = Math.max(1, Math.round(el.getBoundingClientRect().height / lh));
    const perLine = Math.round(text.length / lines);
    if (perLine > 80) result.longlines.push({ sel: label(el), perLine, lines, chars: text.length });
  }

  /* surface berbingkai: radius >= 12 + latar tidak transparan + (border atau shadow) */
  const surfaces = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const radius = px(s.borderTopLeftRadius);
    const bg = parse(s.backgroundColor);
    const hasBg = bg && bg.a > 0.5;
    const hasBorder = px(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none';
    const hasShadow = s.boxShadow && s.boxShadow !== 'none';
    const r = el.getBoundingClientRect();
    if (radius >= 12 && hasBg && (hasBorder || hasShadow) && r.width >= 160 && r.height >= 56) {
      surfaces.push({ el, depth: 0 });
    }
  }
  for (const item of surfaces) {
    let p = item.el.parentElement;
    while (p) {
      if (surfaces.some((s) => s.el === p)) {
        result.nested.push({ sel: label(item.el), inside: label(p) });
        break;
      }
      p = p.parentElement;
    }
  }

  /* urutan heading */
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible);
  let prev = 0;
  for (const h of hs) {
    const lvl = Number(h.tagName[1]);
    if (prev && lvl > prev + 1) {
      result.headings.push({ from: 'h' + prev, to: 'h' + lvl, text: h.textContent.trim().slice(0, 40) });
    }
    prev = lvl;
  }

  return result;
})()`;

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

const report = { theme, routes: {} };

/* tour dimatikan dulu supaya gelembungnya tidak ikut diukur */
await send('Page.navigate', { url: `${DEMO}?warm=1#/beranda` });
await sleep(1200);
await evaluate(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  if (!raw) return 'no-db';
  const data = JSON.parse(raw);
  data.settings.tourDone = true;
  localStorage.setItem('truefinace.db', JSON.stringify(data));
  return 'ok';
})()`);

for (const route of ROUTES) {
  /* parameter unik memaksa muat ulang penuh, bukan sekadar pindah hash */
  await send('Page.navigate', { url: `${DEMO}?r=${route}#/${route}` });
  await sleep(1300);
  await evaluate(`document.documentElement.dataset.theme = '${theme}'; 'ok'`);
  await sleep(400);
  report.routes[route] = await evaluate(AUDIT);
}

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  let total = 0;
  for (const [route, r] of Object.entries(report.routes)) {
    const count = r.tiny.length + r.contrast.length + r.nested.length + r.headings.length + r.longlines.length;
    total += count;
    console.log(`\n### ${route} — ${count} temuan`);
    if (r.tiny.length) {
      console.log(`  teks < 11px (${r.tiny.length}):`);
      for (const t of r.tiny.slice(0, 12)) console.log(`    ${t.size}px  ${t.sel}  "${t.text}"`);
      if (r.tiny.length > 12) console.log(`    … ${r.tiny.length - 12} lagi`);
    }
    if (r.contrast.length) {
      console.log(`  kontras < 4.5 (${r.contrast.length}):`);
      for (const c of r.contrast.slice(0, 10)) console.log(`    ${c.ratio}:1  ${c.sel} (${c.size}px)  "${c.text}"`);
      if (r.contrast.length > 10) console.log(`    … ${r.contrast.length - 10} lagi`);
    }
    if (r.nested.length) {
      console.log(`  kartu bersarang (${r.nested.length}):`);
      for (const n of r.nested.slice(0, 10)) console.log(`    ${n.sel}  di dalam  ${n.inside}`);
    }
    if (r.headings.length) {
      console.log(`  heading melompat (${r.headings.length}):`);
      for (const h of r.headings) console.log(`    ${h.from} → ${h.to}  "${h.text}"`);
    }
    if (r.longlines.length) {
      console.log(`  baris > 80 karakter (${r.longlines.length}):`);
      for (const l of r.longlines) console.log(`    ~${l.perLine} kar/baris  ${l.sel}`);
    }
  }
  const fonts = report.routes.beranda.fonts;
  const chars = Object.values(fonts).reduce((a, b) => a + b, 0);
  console.log('\n### porsi font (beranda)');
  for (const [name, n] of Object.entries(fonts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${((n / chars) * 100).toFixed(1)}%  ${name}`);
  }
  console.log(`\nTOTAL temuan: ${total}`);
}

ws.close();
chrome.kill();
process.exit(0);
