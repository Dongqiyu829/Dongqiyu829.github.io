// node --test learn/linear-algebra/tests/reading-practice.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseNumber, matchesAnswer} = require("../assets/learning-modes");
const {trialState} = require("../assets/inner-product-lab");
const {rowNumber, rowHint, rowOperation} = require("../assets/beginner-labs");
const {diagnose, transfers} = require("../assets/transfer-practice");

function close(actual, expected) {
  assert.ok(Math.abs(actual-expected) <= 1e-10*Math.max(1,Math.abs(expected)), actual+" ≠ "+expected);
}

test("student input accepts fractions, distinguishes zero from small numbers and rejects underflow", () => {
  assert.equal(parseNumber("−１ ／ ２"), -.5);
  assert.equal(parseNumber("½"), .5);
  assert.equal(parseNumber(" ３.５ / -７ "), -.5);
  assert.ok(matchesAnswer(parseNumber("0e-999"),0));
  assert.ok(matchesAnswer(parseNumber("-0/5"),0));
  assert.ok(matchesAnswer(parseNumber("0.333333333"),1/3));
  for (const invalid of ["1e-999","-1/0","1e-300 / 1e300","0/0","e−3","0.1+0.2","", "1/3/5"]) {
    assert.ok(Number.isNaN(parseNumber(invalid)),invalid);
  }
  for (const nonzero of ["1e-15","−1/100000000000","1e-280"]) {
    assert.ok(!matchesAnswer(parseNumber(nonzero),0),nonzero);
  }
});

test("each field is checked against the actual computation in 00–09 including 04T", () => {
  const dir=path.join(__dirname,"../lessons");
  const answers={};
  for (const file of fs.readdirSync(dir).filter(f=>f.endsWith(".html"))) {
    const html=fs.readFileSync(path.join(dir,file),"utf8");
    for (const [,key,body] of html.matchAll(/data-check-method="([^"]+)"([\s\S]*?)data-check-values/g)) {
      assert.ok(!answers[key],key);
      answers[key]=[...body.matchAll(/data-expected="([^"]+)"/g)].map(m=>Number(m[1]));
    }
  }
  const [x,y]=answers.system;
  assert.deepEqual([3*x+y,x-y],[11,5]);
  const [s,t]=answers.basis;
  assert.deepEqual([s+t,s-t],[1,4]);
  const [a,b]=answers.inverse;
  assert.deepEqual([2*a+b,a+2*b],[1,8]);
  assert.deepEqual(answers.column,[-2+2,-1+4]);
  assert.deepEqual(answers.quadrant,[2,1].map(v=>-v/2));
  assert.deepEqual(answers.product,[2+2*1,0+2*3,1,3]);
  assert.deepEqual(answers.image,[0,-1,2,1,3*0-2*(-1),3*2-2*1]);
  assert.deepEqual(answers.trace,[3-2,2*(3-2)+2]);
  assert.deepEqual(answers.determinant,[1-2*3,Math.abs(1-2*3),2-(-1)*(-2)]);
  assert.deepEqual(answers.projection,[3*2,2*2,6/4,6/4*2,0]);
  const cost=(t,wx,wy)=>wx*(2-t)**2+wy*(1-t)**2;
  assert.deepEqual(answers.weighted,[2+3,1+3,5/4,5/4,cost(5/4,1,3)]);
  assert.deepEqual(answers.swapped,[7/4,cost(7/4,3,1)]);
  assert.equal(Object.keys(answers).length,12);
});

test("diagnosis substitutes the supplied numbers, identifies each row/column and supports partial work", () => {
  assert.match(diagnose("system",[4,1],1),/13.*11.*3.*5/);
  assert.match(diagnose("basis",[5/2,-3/2],0),/第一式.*成立.*第二式.*成立/);
  assert.doesNotMatch(diagnose("inverse",[null,-2],0),/NaN|undefined|左边/);
  assert.match(diagnose("product",[],1),/第 1 行.*第 2 列.*1×0.*2×3/);
  assert.match(diagnose("transfer-04",[],2),/第 2 行.*第 1 列.*1×2.*1×1/);
  for(const [id,record] of Object.entries(transfers)) {
    record.fields.forEach((_,i)=>assert.ok(diagnose("transfer-"+id,[],i)?.trim(),id+" "+i));
  }
});

test("progressive row hints use the current rows, including exact factors and swaps", () => {
  const initial=[[3,1,11],[1,-1,5]];
  assert.doesNotMatch(rowHint(initial,1),/-1\/3/);
  assert.match(rowHint(initial,2),/-1\/3/);
  let rows=rowOperation(initial,"add",1,0,parseNumber(rowNumber(-1/3,true)));
  assert.equal(rows[1][0],0);
  assert.match(rowHint(rows,2),/-3\/4/);
  rows=rowOperation(rows,"scale",1,0,parseNumber("-3/4"));
  rows=rowOperation(rows,"add",0,1,-1);
  rows=rowOperation(rows,"scale",0,1,parseNumber("1/3"));
  assert.match(rowHint(rows,1),/完成/);
  close(rows[0][2],4);close(rows[1][2],-1);
  assert.deepEqual(initial,[[3,1,11],[1,-1,5]]);
  assert.match(rowHint([[0,1,2],[1,2,4]],1),/交换/);
  assert.match(rowHint([[1,2,4],[0,0,0]],2),/自由/);
  assert.match(rowHint([[1,2,4],[0,0,3]],2),/矛盾/);
  assert.throws(()=>rowOperation(initial,"scale",1,0,0),/限制/);
  assert.throws(()=>rowOperation(initial,"scale",0,1,1e-10),/精度/);
});

test("weighted and ordinary trial motion, loss gap and the nearest reachable point agree", () => {
  for(const w of [[1,1],[1,3],[3,1],[.5,3]])
  for(const u of [[2,1],[0,0],[3,-3],[-.5,1]])
  for(const v of [[1,1],[1,2],[.5,0],[-2,1],[0,0]])
  for(const t of [-3,-1.25,0,.8,1.25,1.5,3]) {
    const state=trialState(u,v,t,w);
    const cost=s=>w[0]*(u[0]-s*v[0])**2+w[1]*(u[1]-s*v[1])**2;
    assert.deepEqual(state.q,v.map(x=>t*x));close(state.error,cost(t));
    if(!v.some(Boolean)) {
      assert.equal(state.direction,"constant");assert.equal(state.coefficient,null);
      assert.equal(state.gap,0);close(cost(30),cost(t));
      continue;
    }
    const best=(w[0]*v[0]*u[0]+w[1]*v[1]*u[1])/(w[0]*v[0]**2+w[1]*v[1]**2);
    close(state.coefficient,best);close(state.gap,cost(t)-cost(best));
    assert.ok(state.extent>=Math.abs(best)&&state.extent>=Math.abs(t));
    assert.equal(state.direction,t<best?"increase":t>best?"decrease":"at");
    assert.equal(trialState(u,v,best,w).direction,"at");
  }
  assert.equal(trialState([3,1],[.5,0],0).extent,6);
  assert.equal(trialState([2,1],[1,1],1.5).error,.5);
  assert.equal(trialState([2,1],[1,1],1.25,[1,3]).error,.75);
});

test("the stated eigenvector normalization is valid for both practice matrices", () => {
  const {tasks} = require("../assets/eigen-practice");
  for (const task of Object.values(tasks)) {
    const [a,b,c,d]=task.matrix, [l,m,y,z]=task.values;
    assert.equal(b,1); // If x=0 then the first row forces y=0.
    assert.equal(l+m,a+d);
    assert.equal(l*m,a*d-b*c);
    for (const [lambda,v] of [[l,y],[m,z]]) {
      assert.deepEqual([a+b*v,c+d*v],[lambda,lambda*v]);
    }
  }
});

test("reachability of a displayed preset is a column-space condition, not a small SSE", () => {
  const {targetInDemoRange:inRange,leastSquares} = require("../assets/svd-math");
  const v=[1e-10,0];
  const error=leastSquares([[0,0],[0,0]],v).sse;
  assert.ok(error>0 && error<1e-16);
  assert.equal(inRange("zero",0,v),false);
  assert.equal(inRange("zero",0,[0,-0]),true);
  assert.equal(inRange("rank1",1,[.1,.2]),true);
  assert.equal(inRange("rank1",1,[1,2+1e-11]),false);
  assert.equal(inRange("rank1",1,[1e-300,0]),false);
  assert.equal(inRange("near",1,[2,0]),true);
  assert.equal(inRange("near",1,[0,1e-300]),false);
  assert.equal(inRange("near",2,[0,1e-300]),true);
  assert.equal(inRange("full",2,v),true);
});

test("nearest slider tick, exact fraction and zero direction are different outcomes", () => {
  const {coefficientText}=require("../assets/inner-product-lab");
  const trial=t=>trialState([2,1],[1,2],t,[1,3]);
  assert.equal(trial(.61).nearestTick,false);
  assert.equal(trial(.62).nearestTick,true);
  assert.equal(trial(.62).direction,"decrease");
  assert.ok(trial(.62).error<trial(.61).error);
  assert.ok(trial(.62).error>trial(8/13).error);
  assert.equal(coefficientText(trial(.62)),"8/13≈0.615");
  assert.equal(trial(parseNumber("８／１３")).direction,"at");
  assert.equal(trialState([2,1],[0,0],0).nearestTick,false);
  const half=t=>trialState([1,0],[2,2],t,[1,3]);
  assert.equal(half(.12).nearestTick,true);
  assert.equal(half(.13).nearestTick,true);
  assert.equal(half(.125).nearestTick,false);
  const steps=[-3,-1.5,-.5,0,.5,2,2.5,3];
  for(const w of [[1,1],[1,2.5],[3,1]])for(const x of steps)for(const y of steps){
    const state=trialState([-2.5,1.5],[x,y],0,w);
    if(state.coefficient===null)continue;
    const ratio=coefficientText(state).split("≈")[0];
    assert.equal(parseNumber(ratio),state.coefficient);
  }
});

test("challenge arguments use other sample points than the independent computation", () => {
  const {bank,reasonOptions}=require("../assets/definiteness-challenges");
  const {quadratic}=require("../assets/quadratic-math");
  for(const item of bank){
    const target="q("+item.sample.point.join(",")+")";
    for(const [,text] of reasonOptions(item)){
      assert.ok(!text.replaceAll("−","-").includes(target),item.id);
    }
  }
  const q=(id,p)=>quadratic(bank.find(item=>item.id===id).M,p);
  assert.equal(q("p2",[1,0]),2);
  assert.equal(q("s1",[1,.5]),0);
  assert.equal(q("i2",[2,1]),-3);
});

test("zero evidence in a definiteness challenge cannot be replaced by a tiny nonzero value", () => {
  const {bank,assess} = require("../assets/definiteness-challenges");
  const cases=bank.filter(item=>item.sample.value===0);
  assert.ok(cases.length>1);
  for(const item of cases) {
    assert.ok(assess(item,item.kind,item.reason,0).correct);
    assert.ok(!assess(item,item.kind,item.reason,1e-10).valueCorrect);
  }
});
