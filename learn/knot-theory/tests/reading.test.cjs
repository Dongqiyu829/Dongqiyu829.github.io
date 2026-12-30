const test = require("node:test");
const assert = require("node:assert/strict");
const {crossingModel, correctionLab, finalInvariant, evaluateAtOne} = require("../assets/course.js");

test("orientations, underpass order and crossing sign agree in all eight states", () => {
  // In a plane with y up, moving from the over-arrow to the under-arrow
  // through an angle strictly between 0 and pi gives sign +1.
  const args = {"↗":45, "↖":135, "↙":225, "↘":315};
  for (const left of [1,-1]) for (const right of [1,-1]) {
    for (const swap of [false,true]) {
      const {a,b,lk}=crossingModel(left,right,swap);
      assert.equal(a.leftOver,!swap);
      assert.equal(b.leftOver,false);
      for (const {over,under,sign} of [a,b]) {
        const turn=(360+args[under.arrow]-args[over.arrow])%360;
        assert.ok(turn!==0 && turn!==180);
        assert.equal(turn<180 ? 1 : -1, sign);
      }
      assert.equal(a.sign,swap ? -left*right : left*right);
      assert.equal(b.sign,left*right);
      assert.equal(lk,swap ? 0 : left*right);
      assert.equal(crossingModel(-left,-right,swap).lk,lk);
    }
  }
});

test("one mixed switch leaves the corrected second derivative unchanged", () => {
  const C=k=>24*k*k-6*k;
  assert.equal(C(5),570);
  for (let k=-6;k<=6;k++) {
    const change=correctionLab(k);
    assert.equal(change.squareCorrection+change.linearCorrection,C(k+1)-C(k));
    assert.equal(change.deltaSecond,4*(-6*(k+1)-6*k)+8-2);
    assert.equal(change.deltaSecond+C(k+1),C(k));
  }
});

test("the figure-eight and trefoil contributions cancel but the test is inconclusive", () => {
  const E=[[1,4],[-1,2],[1,0],[-1,-2],[1,-4]];
  assert.deepEqual([0,1,2].map(i=>evaluateAtOne(E,i)),[1,0,24]);
  assert.equal(finalInvariant(-24,24),finalInvariant(0,0));
});
