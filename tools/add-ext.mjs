// Menambahkan ekstensi eksplisit pada impor relatif agar modul bisa dijalankan
// langsung oleh Node (type stripping) selain oleh Vite.
import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, dirname, resolve, extname } from 'node:path';

const ROOTS = ['src', 'tests'];

async function walk(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) await walk(p, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(p);
  }
  return out;
}

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

async function resolveSpec(fromFile, spec) {
  if (!spec.startsWith('.')) return spec;
  if (extname(spec)) return spec;
  const base = resolve(dirname(fromFile), spec);
  for (const candidate of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (await exists(candidate)) {
      const rel = spec + candidate.slice(base.length);
      return rel.replace(/\\/g, '/');
    }
  }
  return spec;
}

let changed = 0;
const files = (await Promise.all(ROOTS.map((r) => walk(r)))).flat();

for (const file of files) {
  const src = await readFile(file, 'utf8');
  const specs = [...src.matchAll(/from '(\.[^']*)'/g)].map((m) => m[1]);
  let next = src;
  for (const spec of specs) {
    const resolved = await resolveSpec(file, spec);
    if (resolved !== spec) {
      next = next.split(`from '${spec}'`).join(`from '${resolved}'`);
    }
  }
  if (next !== src) {
    await writeFile(file, next, 'utf8');
    changed++;
    console.log('updated', file);
  }
}
console.log(`\n${changed} file diperbarui dari ${files.length} file`);
