import { runAll } from './assert.ts';
import './money.test.ts';
import './balances.test.ts';
import './budgets.test.ts';
import './recurring.test.ts';
import './assets.test.ts';
import './insights.test.ts';
import './backup.test.ts';
import './merge.test.ts';

const result = await runAll();
if (result.failed > 0) {
  console.error(`\n${result.failed} tes gagal.`);
  process.exitCode = 1;
}

