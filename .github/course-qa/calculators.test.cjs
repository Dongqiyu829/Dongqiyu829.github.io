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

const {dimensionQuestion: parse} = require("../../assets/guide-core.js");
// Independent oracle for the small test containers. Visit each occupied unit
// cube instead of using the solver's pairwise rectangle checks.
function checkCubes(plan,stock) {
  const seen=new Set(), counts=stock.map(()=>0);
  for(const {at,dims,group} of plan.layout) {
    const original=stock[group].dims;
    assert.deepEqual(plan.fixed ? dims : [...dims].sort(),plan.fixed ? original : [...original].sort());
    counts[group]++;
    assert.ok(at.every((n,i)=>Number.isInteger(n) && n>=0 && n+dims[i]<=plan.container[i]));
    for(let x=at[0];x<at[0]+dims[0];x++)
      for(let y=at[1];y<at[1]+dims[1];y++)
        for(let z=at[2];z<at[2]+dims[2];z++) {
          const k=[x,y,z].join();
          assert.ok(!seen.has(k),k);
          seen.add(k);
        }
  }
  assert.deepEqual(counts,stock.map(g=>g.count));
  assert.equal(seen.size,plan.volume);
  if(plan.strips) for(const band of plan.strips) {
    const layer=plan.layout.filter(box=>box.group===band.group);
    assert.equal(Math.max(...layer.map(box=>box.at[2]+box.dims[2])),band.layers*band.dims[2]);
    assert.equal(layer.length,band.count);
  }
}
test("Mixed inventory, reversible axes and follow-ups yield verifiable placements",()=>{
  const stock=[{count:5,dims:[3,2,3]},{count:20,dims:[1,9,2]},{count:20,dims:[3,5,7]}];
  for(const q of [
    "20*20*10的集装箱，5个3*2*3，20个1*9*2，20个3*5*7，最多能装几个？怎么装？",
    "5 个 3 × 2 × 3、20 个 1 × 9 × 2、20 个 3 × 5 × 7 放进 20 × 20 × 10 的集装箱最多几个？",
    "How many fit in a 20x20x10 container with 5 boxes 3x2x3, 20 boxes 1x9x2 and 20 boxes 3x5x7?"
  ]) {
    assert.equal(api.classify(q).kind,"pack");
    const answer=parse(q), r=answer.multi;
    assert.equal(api.fitsStation(answer),false);
    assert.equal(answer.maximum,true);
    assert.deepEqual([r.state,r.total,r.volume,r.capacity],["fits",45,2550,4000]);
    assert.ok(r.layout.every(box=>box.at[2]===0));
    assert.deepEqual(r.strips.map(b=>[b.start,b.depth,b.rows,b.columns]),[[0,15,5,4],[15,2,1,20],[17,2,1,5]]);
    checkCubes(r,stock);
    const fixed=parse("如果不能旋转呢？",answer);
    assert.equal(fixed.multi.fixed,true);
    checkCubes(fixed.multi,stock);
    assert.equal(parse("怎么装？",fixed).multi.fixed,true);
    assert.equal(parse("Allow rotation",fixed).multi.fixed,false);
    assert.equal(parse("怎么装？"),null);
  }
});
test("Browser and node limits are independent. No silent truncation",()=>{
  for(const n of [1,24,25,128,129]) {
    const answers=parse("容器 8x8x2，"+n+" 个 1x1x1，最多几个？");
    assert.equal(api.fitsStation(answers),n<=24);
    if(n<=128) checkCubes(answers.multi,[{dims:[1,1,1],count:n}]);
    else assert.deepEqual(answers.limit,{total:129,kinds:1});
  }
  for(const n of [4,5,8,9]) {
    const info=parse("容器 10x10x10，"+Array.from({length:n},(_,i)=>"1 个 "+(i+1)+"x1x1").join("，")+"，最多几个？");
    assert.equal(api.fitsStation(info),n<=4);
    assert.equal(info.multi?.total ?? info.limit?.kinds,n);
  }
  assert.equal(api.fitsStation(parse("容器1001x10x10，2个1x1x1")),false);
  assert.equal(api.fitsStation(parse("容器1000x10x10，2个1x1x1")),true);
  assert.deepEqual(parse("容器10x10x10，1 个 3x3x3 能装下吗？").fit.box,[3,3,3]);
  assert.equal(api.fitsStation(parse("容器3x3x3，2个1x1x1，不可堆叠")),false);
});
test("Bounds on a maximum remain distinct from search failure",()=>{
  for(const [q,lower,upper] of [
    ["容器4x4x4，45个2x2x2，最多能放下几个？",8,8],
    ["容器4x4x4，2个3x3x3，最多能放几个？",1,1],
    ["容器4x4x4，2个5x1x1，最多能放几个？",0,0],
    ["容器4x4x4，2个5x1x1，3个2x2x2，最多能放几个？",3,3],
    ["3个2x3x4放进5x5x3，最多能放下几个？",2,3]
  ]) {
    const {multi}=parse(q);
    assert.equal(multi.best?.total||0,lower);
    assert.equal(multi.upper,upper);
    if(multi.best)checkCubes(multi.best,multi.best.groups);
  }
});
