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
console.log("All reference comparisons and boundary checks passed.");
