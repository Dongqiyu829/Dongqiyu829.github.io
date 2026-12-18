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
    assert.equal(Math.max(...layer.map(box=>box.at[2]+box.dims[2])),(band.lift||0)+band.layers*band.dims[2]);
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

const stockQuestion="10×10×10 的集装箱，有九个 3*7*6，8 个 5×5×5，20个2*3*1";
test("Select by fill, explain, change the objective, and recompute from the original stock",()=>{
  for (const q of [
    stockQuestion+"，怎么装？体积利用率优先",
    "如果有"+stockQuestion.replaceAll("×","*")+"，怎么装？优先看体积",
    "Volume first. 10x10x10 container with 9 boxes 3x7x6, 8 boxes 5x5x5 and 20 boxes 2x3x1."
  ]) {
    const a=parse(q), r=a.multi;
    assert.equal(a.objective,"volume");
    assert.deepEqual([r.state,r.total,r.volume,r.capacity,r.volumeUpper],["volume",37,2254,1000,1000]);
    assert.equal(api.fitsStation(a),false);
    assert.deepEqual([r.best.total,r.best.volume],[8,1000]);
    checkCubes(r.best,[{dims:[5,5,5],count:8}]);
    const reason=parse("为什么可以装满？",a);
    assert.equal(reason.followUp,"why");
    const rem=parse("那还剩哪些？",reason);
    assert.equal(rem.followUp,"left");
    assert.equal(rem.multi,r);
    const byCount=parse("那换成件数优先呢？",rem);
    const t=byCount.multi;
    assert.deepEqual([t.total,t.upper,t.best.total,t.best.volume],[37,27,27,995]);
    checkCubes(t.best,[{dims:[2,3,1],count:20},{dims:[5,5,5],count:7}]);
    assert.equal(parse("怎么装？",byCount).multi,t);
    assert.equal(parse("利用率是多少？",byCount).followUp,"rate");
    const fixed=parse("不能旋转呢？",byCount);
    assert.ok(fixed.multi.fixed);
    checkCubes(fixed.multi.best,fixed.multi.best.groups);
    const more=parse("我说的是体积利用率优先",fixed);
    assert.equal(more.multi.best.volume,1000);
    assert.equal(more.multi.fixed,true);
    assert.equal(parse("Allow rotation",more).multi.fixed,false);
    for (const item of [a,byCount,reason,rem,more]) {
      for(const label of api.packingPrompts(item).flat()) {
        const next=parse(label,item);
        assert.ok(next?.multi,label);
        assert.equal(api.fitsStation(next),false,label);
      }
    }
  }
});
test("Browser volume goal bounds cover mixed, all-in, impossible, and unresolved inventories",()=>{
  for (const [q,v,bound] of [
    ["容器6x2x1，1个4x2x1，2个2x2x1",12,12],
    ["容器4x4x4，2个5x1x1",0,0],
    ["容器4x4x4，2个5x1x1，3个2x2x2",24,24],
    ["容器4x4x4，2个3x3x3",27,27],
    ["容器10x10x10，3个4x3x2",72,72],
    ["容器5x5x3，3个2x3x4",48,72],
    ["容器3x3x1，2个2x2x1，2个2x2x1",4,8]
  ]) {
    const info=parse(q+"，体积优先"), r=info.multi;
    assert.equal(api.fitsStation(info),false);
    const placed=r.state==="fits"?r:r.best;
    assert.equal(placed?.volume||0,v);
    assert.equal(r.volumeUpper??r.volume,bound);
    if (placed) checkCubes(placed,placed.groups);
  }
  assert.equal(parse("容器1x1x1，129个1x1x1，体积优先").limit.total,129);
  assert.equal(parse("容器10000x10000x10000，128个10000x10000x10000，体积优先").multi.best.volume,1e12);
});
test("The browser retains only the current inventory, updates quantities and won't treat unrelated topics as follow-ups",()=>{
  const a=parse(stockQuestion+"，能全部装下吗？");
  assert.equal(a.objective,"all");
  assert.equal(a.multi.best,undefined);
  const b=parse("按体积最大化呢？",a);
  const next=parse("如果5×5×5只有7个呢？",b);
  assert.deepEqual([a.multi.total,b.multi.total,next.multi.total],[37,37,36]);
  assert.ok(next.multi.best.volume>=995);
  checkCubes(next.multi.best,next.multi.best.groups);
  const without=parse("去掉3*7*6",b);
  assert.equal(without.multi.total,28);
  assert.equal(without.multi.best.volume,1000);
  assert.equal(parse("能不能全部装下？",b).objective,"all");
  for (const q of ["为什么归并排序是稳定的？","计算 2*3*1 的矩阵","怎么证明逆序对","什么是体积","what is an algorithm?"]) {
    assert.equal(parse(q,b),null,q);
  }
  for(const q of ["为什么？","还剩哪些？","按件数优先","最多能放几件","体积优先"]) assert.equal(parse(q),null,q);
});
test("An explicit cube is a 3D item. All forty boxes have verified, non-overlapping positions",()=>{
  for (const cubes of ["10个边长3的正方体","10 个棱长为 3 的立方体","十个边长是3的正方体","10 cubes of side 3","10 个 3×3×3"]) {
    const info=parse("15 x 20 x 23的集装箱，然后有"+cubes+"，10个3*8*9的箱子，20个1*11*13的箱子，怎么摆？体积利用率优先？");
    const r=info.multi;
    assert.equal(info.objective,"volume");
    assert.deepEqual([r.state,r.total,r.volume,r.capacity],["fits",40,5290,6900]);
    checkCubes(r,[{count:10,dims:[3,3,3]},{count:10,dims:[3,8,9]},{count:20,dims:[1,11,13]}]);
    assert.equal(r.strips.find(g=>g.group===0).lift,18);
    assert.equal(api.fitsStation(info),false);
  }
  for (const value of ["边长3厘米的正方体","边长为3的正方形","边长-3的正方体","边长1.5的立方体"])
    assert.equal(parse("集装箱15x20x23，10个"+value+"，10个3x8x9，体积优先").id,"format",value);
});
test("One inventory can be queried and edited without leaking into another question",()=>{
  const first=parse(stockQuestion+"，能全装吗？");
  const a=parse("不是，我要体积利用率优先",first);
  assert.equal(a.multi.best.volume,1000);
  assert.equal(parse("为什么不全装？",a).followUp,"all");
  assert.equal(parse("那3x7x6的怎么办",a).followUp,"size");
  assert.equal(parse("还能装几个？",a).followUp,"space");
  assert.equal(parse("换成12x12x12的集装箱呢？",a).multi.capacity,1728);
  const change=parse("不能旋转，改成件数优先",a);
  assert.equal(change.objective,"count");
  assert.equal(change.multi.fixed,true);
  const less=parse("不要5*5*5",a);
  assert.ok(less.multi.best.volume>=750);
  assert.ok(less.multi.best.volume<less.multi.volumeUpper);
  assert.equal(parse("9x9x9改成2个",a).followUp,"clarify");
});
