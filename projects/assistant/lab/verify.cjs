/* Run locally with Node. This uses only the files next to this script. */
"use strict";
const assert = require("node:assert/strict");
const tests = require("./checks.js");
const cases = require("./samples.js");
const result = tests.checkAll(cases);
assert.deepEqual(result, {
  boxCount: 364, optima: 364, volumeGaps: 321,
  braidCount: 72, relations: 60, stateCount: 6580
});
assert.equal(tests.packing([9,9,9], [[0,0,0]]).optimum, 1);
assert.equal(tests.packing([10,10,10], [[0,0,0],[5,0,0]]).exact, false);
assert.equal(tests.packing([16,16,16], []).optimum, 24);
assert.throws(() => tests.packing([10,10,10], [[0,0,0],[4,0,0]]), /overlap/);
assert.throws(() => tests.packing([10,10,10], [[0,6,0]]), /outside/);
assert.throws(() => tests.packing([10,10,10], [[1.5,0,0]]), /outside/);
assert.throws(() => tests.packing([1,1,1], []), /box domain/);
assert.throws(() => tests.braid(2, [2]), /domain/);
assert.throws(() => tests.braid(4, [1,0,3]), /domain/);
assert.throws(() => tests.braid(4, Array(11).fill(1)), /domain/);
assert.deepEqual(tests.braid(2, []).terms, [[1,1],[-1,1]]);
assert.deepEqual(tests.braid(2, [1,1,1]).terms, [[-2,1],[-6,1],[-8,-1]]);
assert.deepEqual(tests.braid(3, [1,2,1]).terms, tests.braid(3, [2,1,2]).terms);
assert.deepEqual(tests.braid(4, [1,3,-2]).terms, tests.braid(4, [3,1,-2]).terms);
const bad = JSON.parse(JSON.stringify(cases));
bad.braids[4][2][0][1]++;
assert.throws(() => tests.checkAll(bad), /polynomial/);
console.log(result);
const mixed = require("./mixed.js");
const dp = require("./tilings.js");
const measured = dp.measure(mixed);
assert.deepEqual(measured, {n:84,full:[9,9,9,84],sums:[46059,45875,46059,60480],states:9067});
let index=0,ordersTested=0;
function permutations(ids) {
  if(ids.length<2)return [ids];
  return ids.flatMap(i=>permutations(ids.filter(k=>i!==k)).map(t=>[i,...t]));
}
for(let a=2;a<=8;a++)for(let b=1;b<=4;b++)for(let c=1;c<=3;c++){
  const [items]=mixed[index++];
  assert.deepEqual(items,[[a,b,8],[a,9-b,8],[10-a,9,c],[10-a,9,8-c]]);
  for(const ids of permutations([0,1,2,3])){
    const shuffled=ids.map((id,i)=>{
      const start=(i+ordersTested)%3, v=items[id];
      return v.slice(start).concat(v.slice(0,start));
    });
    const found=dp.solve(shuffled);
    assert.equal(dp.check(shuffled,found.layout),720);
    ordersTested++;
  }
}
assert.equal(ordersTested,2016);
const items=mixed[31][0], layout=mixed[31][1];
assert.equal(dp.check(items,layout),528);
assert.equal(dp.solve(items).used,720);
assert.throws(()=>dp.check(items,[layout[0],layout[0]]),/box ID/);
assert.throws(()=>dp.check(items,[[0,0,0,0,1,1,1]]),/orientation/);
assert.throws(()=>dp.check(items,[[0,9,0,0,4,3,8]]),/bounds/);
assert.throws(()=>dp.check(items,[[0,0,0,0,4,3,8],[1,1,1,0,4,6,8]]),/overlap/);
assert.throws(()=>dp.solve(items.slice(0,2)),/four items/);
assert.equal(dp.solve(Array.from({length:4},()=>[10,9,8])).used,720);
assert.equal(dp.solve(Array.from({length:4},()=>[10,10,10])).used,0);
console.log(measured,{ordersTested});
console.log("All reference comparisons and boundary checks passed.");
