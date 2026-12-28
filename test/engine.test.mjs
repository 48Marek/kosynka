import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../docs/engine.js';

const all = s => [...s.stock, ...s.waste, ...s.found.flat(), ...s.tab.flatMap(c => [...c.down, ...c.up])].sort((a, b) => a - b);
const full = Array.from({ length: 52 }, (_, i) => i);
const empty = (o = {}) => ({ seed: 0, draw: 1, moves: 0, stock: [], waste: [], found: [[], [], [], []], tab: Array.from({ length: 7 }, () => ({ down: [], up: [] })), ...o });

test('роздача: 52 різні карти, 1..7 у стовпцях, 24 у колоді, seed відтворюється', () => {
  const s = K.deal(42, 1);
  assert.deepEqual(all(s), full);
  assert.equal(s.stock.length, 24);
  s.tab.forEach((c, i) => assert.deepEqual([c.down.length, c.up.length], [i, 1]));
  assert.deepEqual(K.deal(42, 1), s);
  assert.notDeepEqual(K.deal(43, 1).stock, s.stock);
});
test('колода: по 1 і по 3, перегортання повертає той самий порядок', () => {
  for (const d of [1, 3]) {
    const s = K.deal(7, d);
    let t = s;
    for (let i = 0; i < 24 / d; i++) t = K.drawCard(t);
    assert.equal(t.stock.length, 0);
    assert.deepEqual(K.drawCard(t).stock, s.stock);
  }
  assert.equal(K.drawCard(empty()), null);
});
test('стовпці: колір чергується, ранг на 1 менший, на порожнє лише король', () => {
  const s = empty({ waste: [13 + 4] }); // 5♥
  s.tab[0] = { down: [], up: [5] };     // 6♠
  s.tab[1] = { down: [], up: [39 + 5] };// 6♦
  assert.ok(K.move(s, { from: 'waste', to: 't0', n: 1 }));
  assert.equal(K.move(s, { from: 'waste', to: 't1', n: 1 }), null);
  assert.equal(K.move(s, { from: 'waste', to: 't2', n: 1 }), null);
  assert.ok(K.move({ ...s, waste: [12] }, { from: 'waste', to: 't2', n: 1 }));
});
test('бази: від туза, за мастю, по одній карті', () => {
  const s = empty({ waste: [0] });
  const t = K.move(s, { from: 'waste', to: 'f0', n: 1 });
  assert.deepEqual(t.found[0], [0]);
  assert.equal(K.move(s, { from: 'waste', to: 'f1', n: 1 }), null);
  assert.equal(K.move({ ...s, waste: [1] }, { from: 'waste', to: 'f0', n: 1 }), null);
  assert.ok(K.move({ ...t, waste: [1] }, { from: 'waste', to: 'f0', n: 1 }));
});
test('стос переноситься цілим, закрита карта відкривається, вихідний стан не змінюється', () => {
  const s = empty();
  s.tab[0] = { down: [20, 30], up: [5, 17] };
  s.tab[1] = { down: [], up: [19] }; // 7♥
  const before = structuredClone(s);
  const t = K.move(s, { from: 't0', to: 't1', n: 2 });
  assert.deepEqual(t.tab[1].up, [19, 5, 17]);
  assert.deepEqual(t.tab[0], { down: [20], up: [30] });
  assert.deepEqual(s, before);
});
test('300 партій за підказками: карти не губляться, автозавершення завжди виграє', () => {
  let won = 0;
  for (let seed = 0; seed < 300; seed++) {
    let s = K.deal(seed, seed % 2 ? 3 : 1);
    for (let i = 0; i < 1000 && !K.isWon(s); i++) {
      if (K.canFinish(s)) {
        for (let j = 0; j < 2000 && !K.isWon(s); j++) s = K.finishStep(s);
        assert.ok(K.isWon(s), `seed ${seed}`);
        break;
      }
      const h = K.hint(s);
      if (!h) break;
      s = h === 'draw' ? K.drawCard(s) : K.move(s, h);
      assert.ok(s);
      assert.deepEqual(all(s), full);
    }
    if (K.isWon(s)) won++;
  }
  console.log(`виграно за підказками: ${won} із 300`);
  assert.ok(won > 30);
});
