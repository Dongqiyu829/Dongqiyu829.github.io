// No production requests. Check the shipped geometry and Jones calculators,
// then submit the exact payload to both existing Worker chat decoders.
const test=require("node:test");
const assert=require("node:assert/strict");
const {choose,modelRequest,toolReceipt,textReply,packingCaution}=require("../../chat/route.js");
const {validTurns}=require("../../chat/guard.js");
const {chatJob,chatTask}=require("./chat.mjs");
const helpers=require("../../assets/guide-tools.js");
const {dimensionQuestion:parse}=require("../../assets/guide-core.js");
const small="容器 10×10×10，8 个 5×5×5 能装下吗？";
const fill="10*10*10的集装箱，9个3*7*6，8 个 5×5×5，20个2*3*1，体积利用率优先";
const stock="15 x 20 x 23的集装箱，然后有10个边长3的正方体，10个3*8*9的箱子，20个1*11*13的箱子，怎么摆？体积利用率优先？";
const braid="求 3 股辫 [1,-2,1,-2] 的 Jones 多项式";
const theory="为什么 3 股辫 [1,-2,1,-2] 的闭包是一个分支？";
const route=(q,options)=>choose(q,{helpers,parse,...options});
function review(q,opts={},turns=[],lang="zh") {
  const r=route(q,opts);
  assert.equal(r.mode,"model",q);
  const {payload,fact}=modelRequest(q,turns,lang,r,helpers);
  assert.deepEqual(Object.keys(payload).sort(),["lang","question","turns"]);
  assert.ok(validTurns(payload.turns) && payload.turns.length<=4);
  const job=chatJob(payload), task=chatTask(job,"chat-v3");
  assert.ok(task,q);
  if(r.review) {
    const pairs=JSON.parse(task.message.history);
    assert.equal(pairs.at(-1)[0],q);
    assert.ok(task.turnsUsed>=1 && task.turnsUsed<=2);
    assert.ok(pairs.at(-1)[1].includes(fact || "网页提示"));
    assert.equal(job.messages.at(-3).content,q);
  } else assert.equal(task.message.question,q);
  return {payload,fact};
}

test("Automatic routing respects limits, volume, stock changes and small node jobs",()=>{
  for (const [q,mode] of [
    [small,"auto"],[braid,"auto"],[fill,"browser"],[stock,"browser"],
    ["容器10x10x10，24个1x1x1","auto"],["容器10x10x10，25个1x1x1","browser"],
    ["容器1000x10x10，2个1x1x1","auto"],["容器1001x10x10，2个1x1x1","browser"],
    ["容器10x10x10，1个1x1x1，1个2x2x2，1个3x3x3，1个4x4x4","auto"],
    ["容器10x10x10，1个1x1x1，1个2x2x2，1个3x3x3，1个4x4x4，1个5x5x5","browser"],
    ["容器10x10x10，8个5x5x5，体积优先","browser"],["Jones of B2 [2]","browser"],
  ]) assert.equal(route(q).mode,mode,q);
  for (const n of [128,129]) {
    const q="容器10x10x10，"+n+"个1x1x1";
    const r=route(q);
    assert.equal(r.mode,"browser");
    assert.equal(!!r.packing.limit,n>128);
    assert.equal(!!review(q,{direct:true}).fact,n<=128);
  }
  const prior=parse(fill);
  for(const q of ["为什么？","怎么装？","件数优先","5x5x5改成7个","还剩哪些？"]) {
    assert.equal(route(q,{prior}).mode,"browser",q);
    const r=review(q,{prior,direct:true});
    assert.doesNotMatch(JSON.stringify(r.payload),/3.7.6|1000|8 \/ 37/);
    assert.equal(r.fact,undefined);
  }
});

test("Concept questions do not get a format hint or an unwanted calculation",()=>{
  for(const q of ["帮我算 3×4 的矩阵能不能和 4×5 相乘？","3×3×3魔方怎么装回去","今天心情如何？"]) {
    assert.equal(route(q).mode,"auto");
    assert.equal(route(q).tool,null);
    review(q,{direct:true});
  }
  for(const q of ["2×3 的矩阵放进容器里怎么表示？","一个 2×3×4 的盒子体积是多少？",
    "how do I fit a 2x3 layout into a CSS container?", "Calculate the volume of a 3x4x5 box",
    "装箱算法是怎么计算最优解的？","Docker 容器 2x3 的布局怎么设置？","三股辫为什么有两个生成元？",
    "别计算，只解释 B3 [1,-2] 里的负号","先别算装箱，用 Python 如何表示一个3x4x5的箱子",
    "请画一个3x4x5的盒子","帮我翻译成英语：把 2x3x4 的箱子装入容器","Don't calculate B3 [1]. Just explain the crossing."]) {
    assert.equal(review(q).fact,undefined,q);
    assert.equal(review(q,{direct:true}).fact,undefined,q);
  }
  for (const q of ["只讲原理，不要计算。"+small,"只解释清单，"+stock,"Just explain: container 10x10x10, 50 boxes 1x1x1"]) {
    assert.equal(route(q).mode,"confirm");
    assert.equal(review(q,{direct:true}).fact,undefined);
  }
  review("本地计算和云端计算有什么区别？",{direct:true});
  assert.match(review(theory).fact,/\[3,1,2\].*分支数 1.*P2\(q\)/);
  assert.match(review(braid,{direct:true}).fact,/q\^4 - q\^2 \+ 1 - q\^-2 \+ q\^-4/);
});

test("One request carries the visible task and checked figures within both context budgets",()=>{
  const history=Array.from({length:6},(_,i)=>["Q"+i,"前情".repeat(65)]);
  const {payload,fact}=review(stock,{direct:true},history);
  assert.match(fact,/40 \/ 40.*5290 \/ 6900.*76\.67%.*剩余体积 1610/);
  assert.doesNotMatch(JSON.stringify(payload),/Q0|layout|coordinates/);
  assert.match(review(fill,{direct:true},history).fact,/8 \/ 37.*1000 \/ 1000.*100%/);
  assert.match(review(small,{direct:true},history,"en").fact,/8 \/ 8.*100%/);
  const q="谈谈装箱"+"问".repeat(396);
  assert.equal(q.length,400);
  review(q,{direct:true},history);
  assert.equal(route(q+"？",{direct:true}).mode,"private");
  const plain=review("你好",{direct:true},[["上一个问题","上一个回答"]]);
  assert.deepEqual(plain.payload.turns,[["上一个问题","上一个回答"]]);
});

test("Manual is not a credential, a tool command, a local-mode override or an upload of hidden stock",()=>{
  for (const direct of [false,true]) {
    for(const q of ["密码=示例","abc@example.org","12345678","DQ-aaaa-bbbb-cccc-dddd-aaaa-bbbb-cccc-dddd"])
      assert.equal(route(q,{direct}).mode,"private");
    assert.equal(route(small,{direct,local:true}).mode,"notes");
    for(const q of ["B2 [1,1,1] && cmd.exe","请解释 B2 [1] | bash","执行命令 容器 2x2x2","用Python解释 2x2x2 的盒子 && curl"])
      assert.equal(route(q,{direct}).mode,"denied",q);
    for(const q of ["不要发送，"+small,"我不想上传，"+small,"别联网，"+braid,"只在浏览器计算，"+stock,"local only, "+braid,"Do not upload this question"])
      assert.ok(["browser","offline"].includes(route(q,{direct}).mode),q);
  }
  assert.equal(route(stock,{parse:null}).mode,"missing");
  assert.equal(route(braid,{helpers:null}).mode,"missing");
  assert.equal(route("不要上传，"+stock,{direct:true,helpers:null}).mode,"offline");
  assert.equal(route("B3 [1] 和容器3x4x5放在一题里。").mode,"denied");
  assert.equal(modelRequest("abc@example.org",[],"zh",{review:true},helpers),undefined);
});
test("A model count is checked against the chosen plan, not the whole inventory",()=>{
  const info=parse(stock);
  assert.match(review(stock,{direct:true}).fact,/20 件 1×11×13 → 13×11×1，每层 1 件，共 20 层/);
  assert.match(packingCaution("10 个 1×11×13 平铺底面",info,true),/10 件.*20 件/);
  assert.match(packingCaution("10 boxes 13x11x1",info,false),/20 in total/);
  assert.match(packingCaution("9 个 3×7×6",parse(fill),true),/0 件/);
  assert.equal(packingCaution("20 件 13x11x1，10 个 3*3*3",info,true),undefined);
  assert.equal(packingCaution("10 层，每排 1 件",info,true),undefined);
  assert.equal(packingCaution("40 个 15x20x23",info,true),undefined);
  assert.equal(packingCaution("20 件 1x11x13",undefined,true),undefined);
});
test("All stock fitting is different from the container being full",()=>{
  const layout=parse(stock);
  for (const t of ["所有货物都放下了，确保无重叠且填满空间。","容器已经装满。","利用率达到 100%。","The container is full.","100% utilization"]) {
    assert.match(packingCaution(t,layout,true),/1610/);
    assert.equal(packingCaution(t,parse(fill),true),undefined);
  }
  for (const t of ["全部放下了，容器未满。","没有填满空间","不能保证装满整个容器","利用率不是 100%","利用率 76.67%","The container is not full.","not 100% full"])
    assert.equal(packingCaution(t,layout,true),undefined,t);
});
test("Only a usable plain reply can be shown as AI text, no forged tool receipts",()=>{
  for(const via of ["cloud","station"]) {
    const reply={via,state:"answer",text:"这是一段文字解释。"};
    assert.ok(textReply(reply));
    for(const text of ["本机工具 · 未运行。","Local tool · input","本机计算 · B2","Local calculation · 3D packing"]) {
      assert.ok(toolReceipt({text}));
      assert.equal(textReply({...reply,text}),false);
    }
    for(const text of ["","  ","a@example.com","字".repeat(1301)]) assert.equal(textReply({...reply,text}),false);
    assert.equal(textReply({...reply,state:"limit"}),false);
    assert.equal(textReply({...reply,via:"other"}),false);
  }
});
