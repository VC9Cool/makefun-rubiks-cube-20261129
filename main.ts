import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import min2phase from './min2phase.cjs';

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
min2phase.initFull();
// Reflecting all six faces changes the search order. A reflection swaps R with L
// and reverses the direction of quarter turns when mapping an answer back.
const faces = 'URFDLB';
const reflect = c => (c === 'R' ? 'L' : c === 'L' ? 'R' : c);
function reflectedState(state) {
  let result = '';
  for (const face of faces) {
    const offset = 9 * faces.indexOf(reflect(face));
    for (let row = 0; row < 3; row++) {
      for (let col = 2; col >= 0; col--) result += reflect(state[offset + 3 * row + col]);
    }
  }
  return result;
}
function turnBack(move) {
  return reflect(move[0]) + (move.length === 1 ? "'" : move[1] === '2' ? '2' : '');
}
function accept(item, moves, mirror) {
  if (moves.startsWith('Error')) return;
  let path = moves.trim().split(/\s+/).filter(Boolean);
  if (path.length >= item.length) return;
  if (mirror) path = path.map(turnBack);
  item.solution = path.join(' ');
  item.length = path.length;
}
const cases = readdirSync(input).sort().map(id => {
  const facelets = readFileSync(join(input, id, 'cube.txt'), 'utf8').trim();
  const item = { id, searches: [], solution: '', length: Infinity, spent: 0 };
  for (const [mode, state] of [facelets, reflectedState(facelets)].entries()) {
    const search = new min2phase.Search();
    item.searches.push(search);
    accept(item, search.solution(state, 21, 100000, 0), mode === 1);
  }
  if (!Number.isFinite(item.length)) throw new Error(id + ': no solution');
  return item;
});

// Prioritize long solutions, but give each unfinished cube a share of the search.
// Every cutoff measures phase-two probes, so repeating a run reproduces the moves.
for (let round = 0; round < 144; round++) {
  let next;
  let highest = -Infinity;
  for (const item of cases) {
    if (item.length <= 14) continue;
    const priority = (item.length - 14) / (1 + item.spent);
    if (priority > highest) { highest = priority; next = item; }
  }
  if (!next) break;
  const mode = next.spent++ % 2;
  accept(next, next.searches[mode].next(3000, 3000, 0), mode === 1);
}
for (const item of cases) {
  mkdirSync(join(output, item.id), { recursive: true });
  writeFileSync(join(output, item.id, 'solution.txt'), item.solution + '\n');
}
