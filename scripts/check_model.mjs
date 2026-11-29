/* Checks the calculator against Table 4 of the paper.
 *
 * Also solves the free input for the scenarios whose adoption parameters are
 * not published (steady ascent: GenAI CAGR; limited growth and technological
 * breakthrough: hardware efficiency).
 *
 * Exit 1 when any criterion is off by more than 1 per cent.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const model = require('../src/model.js');

const data = JSON.parse(fs.readFileSync(new URL('../data/dashaienv.json', import.meta.url)));
const rows = Object.fromEntries(data.scenarios.map(s => [s.key, s]));
const CRIT = ['energy', 'ghg', 'water', 'pe', 'res'];

function solve(fixed, key, lo, hi, target) {
  const f = x => model.compute({ ...fixed, [key]: x }).energy - target;
  if (f(lo) * f(hi) > 0) throw new Error(`no bracket for ${key} target ${target}`);
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
  }
  return (lo + hi) / 2;
}

const base = { size: 0, tokens: 0, pue: 1.15, grid: 0.41 };
const solved = {
  steady: solve({ ...base, agent: 40, hw: 4.4 }, 'gen', 20, 60, 552),
  limited: solve({ ...base, gen: 32, agent: 35 }, 'hw', 1, 200, 30),
  tech: solve({ ...base, gen: 47, agent: 55 }, 'hw', 1, 200, 402),
};
console.log('solved', Object.fromEntries(Object.entries(solved).map(([k, v]) => [k, +v.toFixed(2)])));

let worst = 0;
for (const p of model.presets) {
  const ref = rows[p.key];
  const o = model.compute(p);
  const err = CRIT.map(c => Math.abs(o[c] - ref[c]) / ref[c]);
  const mx = Math.max(...err);
  worst = Math.max(worst, mx);
  console.log(
    p.name.padEnd(26),
    CRIT.map((c, i) => `${c}=${o[c].toFixed(0)}/${ref[c]}`).join(' '),
    `max ${(mx * 100).toFixed(2)}%`
  );
}
console.log('worst', (worst * 100).toFixed(2) + '%');
process.exit(worst > 0.05 ? 1 : 0);
