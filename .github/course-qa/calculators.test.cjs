// node --test .github/course-qa/calculators.test.cjs
// The project's knot_atlas_oracles.json uses q_atlas = q^2. No network or model is needed.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const api = require("../../assets/guide-tools.js");
const cases = [
  [2,[1,1,1],"q^-2 + q^-6 - q^-8"],
  [3,[1,-2,1,-2],"q^4 - q^2 + 1 - q^-2 + q^-4"],
  [2,[1,1,1,1,1],"q^-4 + q^-8 - q^-10 + q^-12 - q^-14"],
  [3,[1,1,1,2,-1,2],"q^-2 - q^-4 + 2q^-6 - q^-8 + q^-10 - q^-12"],
  [4,[1,1,2,-1,-3,2,-3],"q^4 - q^2 + 2 - 2q^-2 + q^-4 - q^-6 + q^-8"],
];
test("Five reference knots, signed powers and normalization", () => {
  for (const [n,word,value] of cases) {
    assert.deepEqual(api.jones({n,word}), {value,components:1});
    assert.deepEqual(api.classify("求 B"+n+" ["+word+"] 的 Jones").braid, {n,word});
  }
  assert.equal(api.jones(api.classify("三股辫 σ1 σ2^-1 σ1 σ2^-1").braid).value,cases[1][2]);
  assert.deepEqual(api.jones({n:2,word:[1,-1]}),{value:"q + q^-1",components:2});
  assert.equal(api.jones({n:2,word:[1]}).value,"1");
  assert.equal(api.jones({n:2,word:[]}).components,2);
});
test("Calculations and general questions stay separate", () => {
  assert.equal(api.classify("Can a 10×10×10 container hold 8 boxes 5×5×5?").kind,"pack");
  assert.equal(api.classify("容器10x10x10，8个5x5x5").kind,"pack");
  assert.equal(api.classify("你是谁？").kind,"identity");
  for (const q of ["What is a GPU?", "什么是辫子群？","[2,2,1] 有多少逆序对？", "装箱软件怎么核对布局？"]) {
    assert.equal(api.classify(q),null);
  }
  for (const q of ["B6 [1]", "B2 [2]", "B2 [0]", "B2 [1,]", "B3 [1,-2] [1]", "B2 σ1^17", "B3 [1] HOMFLY"]) {
    assert.equal(api.classify(q)?.braid,undefined);
  }
  assert.ok(api.classify("B2 [1,1,1] && cmd.exe").denied);
  assert.throws(() => api.jones({n:5,word:Array(17).fill(1)}));
});
test("A cloud label, a simulated input or a wrong polynomial cannot certify a result", () => {
  const t=api.classify("Jones of B2 [1,1,1]");
  const data={state:"answer",engine:"qwen35-4b",via:"station",
    text:"Local calculation · The closure of B2 [1,1,1] has 1 component. Reduced Jones P2(q) = q^-2 + q^-6 - q^-8."};
  assert.equal(api.result(t,data),"both");
  assert.equal(api.result(t,{...data,via:"cloud"}),"");
  assert.equal(api.result(t,{...data,text:"A guess"}),"");
  assert.equal(api.result(t,{...data,text:data.text.replace("q^-8","q^8")}),"mismatch");
  assert.equal(api.result(t,{...data,text:data.text.replace("B2","B3")}),"mismatch");
  assert.equal(api.result(t,{...data,truncated:true}),"");
});
