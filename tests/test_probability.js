const test = require('node:test');
const assert = require('node:assert/strict');
const {categories, independentAtLeastOne, finiteAtLeastOne, simpleSession} = require('../docs/probability.js');
const {exactSession} = require('../docs/session.js');

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('any prize, break even, profit and net are separate quantities', () => {
  const v = categories([{p:.1,value:0},{p:.2,value:5},{p:.1,value:20}], 5);
  near(v.any,.4); near(v.lossPrize,.1); near(v.breakEven,.2); near(v.profit,.1);
  near(v.expectedPayout,3); near(v.expectedNet,-2);
});

test('unknown cash value remains unknown rather than a zero expected net', () => {
  const v = categories([{p:.1,value:null}], 5);
  near(v.unknown,.1); assert.equal(v.expectedNet,null);
});

test('independent and finite examples match separately calculated fixtures', () => {
  near(independentAtLeastOne(.25,4),175/256);
  // Exact no-prize ratio = (90 choose 4) / (100 choose 4).
  const none = (90*89*88*87)/(100*99*98*97);
  near(finiteAtLeastOne(10,100,4),1-none);
  near(finiteAtLeastOne(0,100,4),0);
});

test('exact two-outcome session distinguishes prize, break even and profit', () => {
  const s = simpleSession(.25,4,5,10);
  near(s.any,175/256); near(s.breakEven,54/256); near(s.profit,13/256);
  near(s.expectedNet,-10);
  near(s.distribution.reduce((a,b)=>a+b,0),1);
});

test('invalid probabilities and impossible finite pools fail', () => {
  assert.throws(()=>categories([{p:1.2,value:5}],5));
  assert.throws(()=>finiteAtLeastOne(11,10,1));
  assert.throws(()=>simpleSession(.5,501,5,10));
});

test('exact ladder session separates prize, break-even and profit', () => {
  // Ported from the removed ladderSession onto the shared exact engine.
  const ladder = exactSession([{p:.25,value:10}],5,4);
  near(1-ladder.nothing,175/256); near(ladder.back,54/256); near(ladder.ahead,13/256);
  near(ladder.mean-ladder.spent,-10); assert.equal(ladder.meanIsFloor,false);
});

test('unknown prize values keep full EV and session profit unknown', () => {
  const ladder = exactSession([{p:.1,value:null},{p:.2,value:10}],5,2);
  assert.equal(ladder.meanIsFloor,true);
  assert.ok(ladder.unknown > 0);
  near(ladder.aheadHigh, ladder.ahead + ladder.unknown);
});
