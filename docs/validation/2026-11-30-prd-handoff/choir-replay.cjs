'use strict';

const assert = require('node:assert/strict');

const scores = [96, 96, 91, 87, 87, 82];
const expected = [[1, true], [1, true], [3, true], [4, true], [4, true], [6, false]];

function oldRow(scores, score) {
  const place = scores.indexOf(score) + 1;
  return { place, invitation: place <= 3 };
}

function revisedRow(scores, score) {
  const invitedScores = [...new Set(scores)].slice(0, 3);
  return { place: scores.indexOf(score) + 1, invitation: invitedScores.includes(score) };
}

const variants = { old: oldRow, revised: revisedRow };
const variant = process.argv[2];
assert.ok(Object.hasOwn(variants, variant), '请选择 old 或 revised');
const rows = scores.map(score => variants[variant](scores, score));
const failures = rows.flatMap((row, index) => {
  const [place, invitation] = expected[index];
  return row.place === place && row.invitation === invitation ? [] : [index + 1];
});
console.log(JSON.stringify({ variant, rows, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
