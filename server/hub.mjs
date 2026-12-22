#!/usr/bin/env node
/**
 * TrueFinace Hub — server sinkronisasi lokal.
 *
 * - Berjalan di komputer sendiri, hanya di jaringan lokal (LAN/Wi-Fi rumah).
 * - Tidak ada cloud, tidak ada telemetri. Data disimpan di server/data/db.json.
 * - Perangkat baru harus memasukkan kode 6 angka yang muncul di terminal/aplikasi.
 *
 * Jalankan:  npm run hub          (default port 5277)
 *            PORT=6000 npm run hub
 */
import { createServer } from 'node:http';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { networkInterfaces } from 'node:os';

import { DATA_DIR, readDb, writeDb, readJson, writeJson, withLock } from './store.mjs';
import { getNews, SOURCES as NEWS_SOURCES } from './news.mjs';
import { mergeDb, sameContent } from '../src/domain/merge.ts';
import { emptyDb } from '../src/data/db.ts';

const PORT = Number(process.env.PORT || 5277);
// Samakan dengan versi di package.json saat rilis (lihat docs/MAINTENANCE.md).
const VERSION = '0.9.0';
const DIST = resolve(process.cwd(), 'dist');
const PAIR_TTL_MS = 10 * 60 * 1000;
const MAX_BODY = 32 * 1024 * 1024;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const nowISO = () => new Date().toISOString();

function lanAddresses() {
  const out = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

async function loadDevices() {
  return readJson('devices.json', { devices: [] });
}

async function saveDevices(store) {
  await writeJson('devices.json', store);
}

async function currentRev() {
  const state = await readJson('rev.json', { rev: 0 });
  return state.rev ?? 0;
}

async function bumpRev() {
  const rev = (await currentRev()) + 1;
  await writeJson('rev.json', { rev });
  return rev;
}

async function ensureDb() {
  const db = await readDb();
  if (db && Array.isArray(db.txs)) return db;
  const fresh = emptyDb();
  await writeDb(fresh);
  return fresh;
}

async function issueCode() {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const expiresAt = new Date(Date.now() + PAIR_TTL_MS).toISOString();
  await writeJson('pair.json', { code, expiresAt });
  return { code, expiresAt };
}

async function authenticate(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const store = await loadDevices();
  const device = store.devices.find((d) => d.tokenHash === sha256(token));
  if (!device) return null;
  if (!device.lastSeenAt || Date.now() - Date.parse(device.lastSeenAt) > 60_000) {
    device.lastSeenAt = nowISO();
    await saveDevices(store);
  }
  return device;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
};

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Error('body terlalu besar');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const attempts = new Map();
function tooManyAttempts(ip) {
  const entry = attempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.until) { attempts.delete(ip); return false; }
  return entry.count >= 6;
}
function noteAttempt(ip) {
  const entry = attempts.get(ip) ?? { count: 0, until: Date.now() + 5 * 60 * 1000 };
  entry.count += 1;
  attempts.set(ip, entry);
}

function isLocal(req) {
  const ip = req.socket.remoteAddress ?? '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

async function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  if (!extname(rel)) rel = '/index.html';
  const file = join(DIST, normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(DIST)) { res.writeHead(403).end('forbidden'); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': extname(file) === '.html' ? 'no-store' : 'public, max-age=31536000, immutable'
    });
    res.end(data);
  } catch {
    try {
      const fallback = await readFile(join(DIST, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Length': fallback.length, 'Cache-Control': 'no-store' });
      res.end(fallback);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('TrueFinace Hub aktif, tetapi folder dist/ belum ada. Jalankan: npm run build');
    }
  }
}

const server = createServer(async (req, res) => {
  cors(res);
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const path = url.pathname;

  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }

  try {
    if (path === '/health') {
      const store = await loadDevices();
      json(res, 200, { ok: true, app: 'truefinace-hub', version: VERSION, devices: store.devices.length, rev: await currentRev() });
      return;
    }

    if (path === '/api/pair/start' && req.method === 'POST') {
      const store = await loadDevices();
      if (store.devices.length > 0) {
        json(res, 401, { ok: false, error: 'Hub sudah dipasangkan. Minta kode dari aplikasi yang sudah tersambung.' });
        return;
      }
      if (!isLocal(req)) {
        json(res, 403, { ok: false, error: 'Kode pertama hanya bisa diminta dari komputer hub. Lihat terminal tempat hub berjalan.' });
        return;
      }
      const pair = await issueCode();
      console.log(`\n  Kode pasangkan: ${pair.code}  (berlaku 10 menit)\n`);
      json(res, 200, { ok: true, ...pair });
      return;
    }

    if (path === '/api/pair/claim' && req.method === 'POST') {
      const ip = req.socket.remoteAddress ?? '?';
      if (tooManyAttempts(ip)) { json(res, 429, { ok: false, error: 'Terlalu banyak percobaan. Coba lagi dalam 5 menit.' }); return; }
      const body = await readBody(req);
      const code = String(body.code ?? '').replace(/\D/g, '');
      const pair = await readJson('pair.json', null);
      const store = await loadDevices();
      const valid = pair && pair.code === code && Date.parse(pair.expiresAt) > Date.now();
      if (!valid) {
        noteAttempt(ip);
        json(res, 401, { ok: false, error: 'Kode salah atau sudah kedaluwarsa. Minta kode baru.' });
        return;
      }
      const token = randomBytes(24).toString('base64url');
      const device = {
        id: `dev_${randomBytes(6).toString('hex')}`,
        name: String(body.deviceName ?? 'Perangkat').slice(0, 40) || 'Perangkat',
        tokenHash: sha256(token),
        createdAt: nowISO(),
        lastSeenAt: nowISO()
      };
      store.devices.push(device);
      await saveDevices(store);
      await writeJson('pair.json', { code: null, expiresAt: null });
      await ensureDb();
      console.log(`  Perangkat tersambung: ${device.name} (${device.id})`);
      json(res, 200, { ok: true, deviceId: device.id, token, name: device.name, rev: await currentRev() });
      return;
    }

    if (path === '/api/pair/code' && req.method === 'POST') {
      if (!(await authenticate(req))) { json(res, 401, { ok: false, error: 'Perangkat tidak dikenali.' }); return; }
      const pair = await issueCode();
      console.log(`\n  Kode untuk perangkat baru: ${pair.code}  (berlaku 10 menit)\n`);
      json(res, 200, { ok: true, ...pair });
      return;
    }

    if (path === '/api/news' && req.method === 'GET') {
      // berita publik: tidak butuh token, supaya HP bisa membacanya tanpa pairing
      const limit = Number(url.searchParams.get('limit') ?? 60);
      const source = String(url.searchParams.get('sumber') ?? url.searchParams.get('source') ?? '');
      const force = url.searchParams.get('paksa') === '1';
      const news = await getNews({ force, limit, source });
      json(res, 200, { ...news, tersedia: NEWS_SOURCES.map((s) => ({ id: s.id, name: s.name, tag: s.tag })) });
      return;
    }

    if (path === '/api/state' && req.method === 'GET') {
      if (!(await authenticate(req))) { json(res, 401, { ok: false, error: 'Perangkat tidak dikenali.' }); return; }
      json(res, 200, { ok: true, rev: await currentRev(), db: await ensureDb() });
      return;
    }

    if (path === '/api/state' && req.method === 'POST') {
      const device = await authenticate(req);
      if (!device) { json(res, 401, { ok: false, error: 'Perangkat tidak dikenali.' }); return; }
      const body = await readBody(req);
      const incoming = body.db;
      if (!incoming || !Array.isArray(incoming.txs)) { json(res, 400, { ok: false, error: 'Payload db tidak valid.' }); return; }

      await withLock(async () => {
        const current = await ensureDb();
        const merged = mergeDb(current, incoming);
        const serverGained = !sameContent(current, merged);
        const clientStale = !sameContent(incoming, merged);
        let rev = await currentRev();
        if (serverGained) {
          await writeDb(merged);
          rev = await bumpRev();
        }
        json(res, 200, { ok: true, rev, changed: clientStale, db: merged });
      });
      return;
    }

    if (path === '/api/devices' && req.method === 'GET') {
      if (!(await authenticate(req))) { json(res, 401, { ok: false, error: 'Perangkat tidak dikenali.' }); return; }
      const store = await loadDevices();
      json(res, 200, {
        ok: true,
        devices: store.devices.map((d) => ({ id: d.id, name: d.name, createdAt: d.createdAt, lastSeenAt: d.lastSeenAt }))
      });
      return;
    }

    if (path.startsWith('/api/devices/') && req.method === 'DELETE') {
      if (!(await authenticate(req))) { json(res, 401, { ok: false, error: 'Perangkat tidak dikenali.' }); return; }
      const id = decodeURIComponent(path.slice('/api/devices/'.length));
      const store = await loadDevices();
      const before = store.devices.length;
      store.devices = store.devices.filter((d) => d.id !== id);
      if (store.devices.length === before) { json(res, 404, { ok: false, error: 'Perangkat tidak ditemukan.' }); return; }
      await saveDevices(store);
      json(res, 200, { ok: true });
      return;
    }

    if (path.startsWith('/api/')) { json(res, 404, { ok: false, error: 'Endpoint tidak ada.' }); return; }

    await serveStatic(req, res, path);
  } catch (err) {
    console.error('[hub]', err?.message ?? err);
    json(res, 500, { ok: false, error: 'Hub gagal memproses permintaan.' });
  }
});

server.listen(PORT, '0.0.0.0', async () => {
  const store = await loadDevices();
  const addrs = lanAddresses();
  console.log('');
  console.log('  TrueFinace Hub ' + VERSION);
  console.log('  Data   : ' + join(DATA_DIR, 'db.json'));
  console.log('  Lokal  : http://localhost:' + PORT);
  for (const ip of addrs) console.log('  Jaringan: http://' + ip + ':' + PORT + '   ← buka di HP');
  if (store.devices.length === 0) {
    const pair = await issueCode();
    console.log('');
    console.log('  Belum ada perangkat. Kode pasangkan: ' + pair.code + '  (berlaku 10 menit)');
  } else {
    console.log('  Perangkat tersambung: ' + store.devices.map((d) => d.name).join(', '));
  }
  console.log('  Tambah perangkat: minta kode dari Pengaturan → Sinkronisasi, atau tekan Ctrl+C lalu hapus server/data/devices.json untuk mulai ulang.');
  console.log('');
});
