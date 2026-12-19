// Penyimpanan berkas untuk TrueFinace Hub dan server MCP.
// Satu sumber kebenaran: server/data/db.json (di luar repo, git-ignored).
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const DATA_DIR = process.env.TRUEFINACE_DATA || join(process.cwd(), 'server', 'data');
export const DB_FILE = join(DATA_DIR, 'db.json');
const LOCK_DIR = join(DATA_DIR, '.lock');

export async function ensureDir() {
  await mkdir(DATA_DIR, { recursive: true });
}

export async function readDb() {
  try {
    return JSON.parse(await readFile(DB_FILE, 'utf8'));
  } catch {
    return null;
  }
}

export async function writeDb(db) {
  await ensureDir();
  const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(db));
  await rename(tmp, DB_FILE);
}

export async function readJson(name, fallback) {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, name), 'utf8'));
  } catch {
    return fallback;
  }
}

export async function writeJson(name, value) {
  await ensureDir();
  const target = join(DATA_DIR, name);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2));
  await rename(tmp, target);
}

/** Kunci sederhana berbasis direktori: aman untuk satu proses & antar proses. */
export async function withLock(fn, tries = 80) {
  await ensureDir();
  let held = false;
  for (let i = 0; i < tries; i++) {
    try {
      await mkdir(LOCK_DIR);
      held = true;
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  if (!held) throw new Error('Gagal mendapat kunci data (masih dipakai proses lain).');
  try {
    return await fn();
  } finally {
    await rm(LOCK_DIR, { recursive: true, force: true }).catch(() => {});
  }
}
