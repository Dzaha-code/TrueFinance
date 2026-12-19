/**
 * Runner tes kecil tanpa dependensi eksternal.
 * Dijalankan dengan: node --experimental-strip-types tests/run.ts
 * (API describe/it/expect dibuat kompatibel dengan yang dipakai di tes.)
 */
import assert from 'node:assert/strict';

interface TestCase {
  name: string;
  fn: () => void | Promise<void>;
}

const registry: TestCase[] = [];
let prefix = '';

export function describe(name: string, fn: () => void): void {
  const previous = prefix;
  prefix = previous ? `${previous} › ${name}` : name;
  try {
    fn();
  } finally {
    prefix = previous;
  }
}

export function it(name: string, fn: () => void | Promise<void>): void {
  registry.push({ name: prefix ? `${prefix} › ${name}` : name, fn });
}

export interface RunnerResult {
  passed: number;
  failed: number;
  failures: { name: string; error: unknown }[];
}

export async function runAll(): Promise<RunnerResult> {
  const failures: { name: string; error: unknown }[] = [];
  let passed = 0;

  for (const test of registry) {
    try {
      await test.fn();
      passed++;
      console.log(`  ✓ ${test.name}`);
    } catch (error) {
      failures.push({ name: test.name, error });
      console.log(`  ✗ ${test.name}`);
      console.log(`      ${(error as Error)?.message ?? String(error)}`);
    }
  }

  console.log(`\n${passed} lulus, ${failures.length} gagal, ${registry.length} total`);
  return { passed, failed: failures.length, failures };
}

type Matchers = {
  toBe: (v: unknown) => void;
  toEqual: (v: unknown) => void;
  toBeTruthy: () => void;
  toBeFalsy: () => void;
  toBeNull: () => void;
  toBeUndefined: () => void;
  toContain: (v: unknown) => void;
  toHaveLength: (n: number) => void;
  toBeCloseTo: (v: number, digits?: number) => void;
  toBeGreaterThan: (v: number) => void;
  toBeLessThan: (v: number) => void;
  toBeGreaterThanOrEqual: (v: number) => void;
};

function build(actual: unknown, negate: boolean): Matchers {
  const check = (pass: boolean, message: string) => {
    if (negate ? pass : !pass) assert.fail(message);
  };
  return {
    toBe: (v) => check(Object.is(actual, v), `diharapkan ${String(v)}, dapat ${String(actual)}`),
    toEqual: (v) => {
      let equal = true;
      try { assert.deepStrictEqual(actual, v); } catch { equal = false; }
      check(equal, `diharapkan ${JSON.stringify(v)}, dapat ${JSON.stringify(actual)}`);
    },
    toBeTruthy: () => check(!!actual, `diharapkan truthy, dapat ${String(actual)}`),
    toBeFalsy: () => check(!actual, `diharapkan falsy, dapat ${String(actual)}`),
    toBeNull: () => check(actual === null, `diharapkan null, dapat ${String(actual)}`),
    toBeUndefined: () => check(actual === undefined, `diharapkan undefined, dapat ${String(actual)}`),
    toContain: (v) => check(
      typeof actual === 'string' ? actual.includes(String(v)) : Array.isArray(actual) && actual.includes(v),
      `diharapkan memuat ${String(v)}`
    ),
    toHaveLength: (n) => check((actual as { length?: number })?.length === n, `diharapkan panjang ${n}`),
    toBeCloseTo: (v, digits = 2) => check(
      typeof actual === 'number' && Math.abs(actual - v) < Math.pow(10, -digits) / 2,
      `diharapkan mendekati ${v}, dapat ${String(actual)}`
    ),
    toBeGreaterThan: (v) => check((actual as number) > v, `diharapkan > ${v}, dapat ${String(actual)}`),
    toBeLessThan: (v) => check((actual as number) < v, `diharapkan < ${v}, dapat ${String(actual)}`),
    toBeGreaterThanOrEqual: (v) => check((actual as number) >= v, `diharapkan >= ${v}, dapat ${String(actual)}`)
  };
}

export function expect(actual: unknown): Matchers & { not: Matchers } {
  return { ...build(actual, false), not: build(actual, true) };
}
