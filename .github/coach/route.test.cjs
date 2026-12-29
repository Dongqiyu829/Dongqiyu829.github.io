// No production requests. Check the shipped geometry and Jones calculators,
// then submit the exact payload to both existing Worker chat decoders.
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {choose,modelRequest,toolReceipt,textReply,packingCaution,contextFor,replyCaution,publicNoteKey,relevantSuggestion}=require("../../chat/route.js");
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
test("All three browser entry points share the two fixed AI origins and never override via user input",()=>{
  const read=file=>readFileSync(resolve(__dirname,"../..",file),"utf8");
  const origin="https://qa-sg.dongqiyu.cn:10443";
  for(const file of ["index.html","chat/index.html","learn/ask/index.html"]){
    const html=read(file);
    const policies=[...html.matchAll(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/gi)];
    assert.equal(policies.length,1,file);
    const connect=policies[0][1].split(";").map(s=>s.trim()).filter(s=>s.startsWith("connect-src "));
    assert.deepEqual(connect,["connect-src 'self' "+origin+" https://ai.dongqiyu.cn"],file);
  }
  for(const [file,path] of [["assets/site-device.js",""],["chat/app.js","/v1/chat"],["assets/guide-plus.js","/v1/explain"]]){
    const js=read(file);
    assert.ok(js.includes('"'+origin+path+'"'),file);
    assert.doesNotMatch(js,/\.workers\.dev\b/i,file);
  }
});
test("Every local passage maps to its full published ID and both chat backends can read it",()=>{
  const data=require("../../learn/ask/passages.json");
  const reader=require("../../learn/ask/retrieve.js").create(data);
  const catalog=new Map(data.pages.flatMap(p=>p.items.map(it=>[
    p.id+"/"+it.id,{version:data.edition,zh:it.topic+"\n"+it.text}
  ])));
  const seen=new Set();
  for(const primary of reader.items.values()) {
    const key=publicNoteKey({primary});
    const job=chatJob({lang:"zh",edition:data.edition,key,question:"请解释这一节",turns:[]},catalog);
    assert.equal(job?.note,primary.topic+"\n"+primary.text,key);
    assert.ok(chatTask(job,"chat-v3")?.message.question.includes(primary.topic),key);
    seen.add(key);
  }
  assert.equal(seen.size,catalog.size);
  for(const q of ["你是根据哪些条件判断的？","为什么不能把两个问题合起来","条件是什么？"]) {
    const [match]=reader.ask(q);
    assert.ok(!match?.primary || !relevantSuggestion(match,reader),q);
  }
  for(const q of ["如何判断正则条件？","请用投影解释核空间。","二分查找为什么能结束？","怎么证明递归树的层数？"]) {
    const [match]=reader.ask(q);
    assert.ok(match?.primary && relevantSuggestion(match,reader),q);
  }
});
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

test("Only whole profile requests stay on the page. A manual request still goes through chat-v3",()=>{
  for(const [subject,forms] of Object.entries({
    owner:["请问站主是谁？","这个网站的作者是谁？","Who made this website?"],
    assistant:["你是谁？","请介绍一下你自己。","你能帮我做什么？","Who are you?","Introduce yourself."],
    model:["请问，你用的是什么模型？","你现在用什么显卡？","What model are you using?"]
  })) for(const q of forms) {
    const r=route(q);
    assert.equal(r.mode,"profile",q);
    assert.equal(r.tool.subject,subject,q);
    assert.equal(modelRequest(q,[],"zh",r,helpers),undefined);
    assert.ok(helpers.local(r.tool,true));
    assert.equal(route(q,{local:true}).mode,"notes");
    const direct=route(q,{direct:true});
    assert.equal(direct.mode,"model");
    const {payload}=modelRequest(q,[],"zh",direct,helpers);
    assert.equal(JSON.parse(chatTask(chatJob(payload),"chat-v3").message.history).at(-1)[0],q);
    assert.equal(helpers.ownerAnswer(payload.turns[0][1]),subject==="owner");
  }
  const self=route("你是谁？").tool;
  assert.equal(helpers.result(self,{via:"station",engine:"qwen35-4b",state:"answer",text:helpers.local(self,true)}),"");
});

test("Mixed tasks preserve the complete question and exclude identity from quotations and hypothetical tasks",()=>{
  for (const [q,subject] of [
    ["你用的模型是何时发布的，训练数据更新到哪一月？","model"],
    ["你的知识库更新到哪天？再举一个没法确认的例子。","model"],
    ["What is your knowledge cutoff, and how does that differ from a release date?","model"],
    ["站主是谁？还想了解他的专业。","owner"],
    ["请把“你叫什么名字”改写得更礼貌。"],
    ["把“你是什么模型？”翻成德语，保留问号。"],
    ["介绍一下你自己，再解释正交投影。"],
    ["Why does ‘what is your name’ sound different from ‘who are you’?"],
    ["What are you doing in the induction step?"],
    ["把“求三股辫 [1,-2,1] 的 Jones 多项式”译成英文。"],
    ["用 Python 写个三股辫 [1,-2,1] 的输入示例。"]
  ]) {
    const plan=route(q);
    assert.equal(plan.mode,"model",q);
    assert.equal(plan.subject,subject,q);
    const {payload}=modelRequest(q,[["聊聊数学","你想学哪一节？"]],"zh",plan,helpers);
    assert.ok(validTurns(payload.turns));
    const job=chatJob(payload),task=chatTask(job,"chat-v3");
    assert.ok(task,q);
    const [original,context]=JSON.parse(task.message.history).at(-1);
    assert.equal(original,q);
    assert.equal(job.messages.at(-3).content,q);
    assert.equal(helpers.ownerAnswer(context),subject==="owner",q);
    assert.equal(context.includes("Qwen"),subject==="model",q);
    assert.equal(helpers.classify(task.message.question),null);
    assert.doesNotMatch(task.message.question,/自我介绍|介绍一下你自己|你是谁|what are you|introduce yourself/i);
  }
  const long="你是什么模型？"+"讲".repeat(393);
  const {payload}=modelRequest(long,[],"zh",route(long),helpers);
  assert.equal(JSON.parse(chatTask(chatJob(payload),"chat-v3").message.history).at(-1)[0],long);
  for (const q of ["翻译成英文：10x10x10，30个1x1x1","请翻译：容器10x10x10，30个1x1x1","10x10x10，30个1x1x1"]) {
    assert.equal(route(q).mode,"confirm",q);
    assert.equal(route(q,{direct:true}).mode,"model");
  }
});

test("Only useful turns go back to the node. A fresh topic and owner follow-ups stay distinct",()=>{
  const qa=["什么是基？","一组线性无关的生成向量。"];
  const profile=["你叫什么名字？","我是站主个人网站的 AI 助手。"];
  const owner=["请介绍站主的学习方向。","站主在学习数学。"];
  const stale=["上一条我没有看懂","我是本站的 AI 助手。本站在旧电脑上运行。Cloudflare 中转请求。"];
  const all=[qa,profile,owner,stale];
  assert.deepEqual(contextFor("能否再给一个二维的例子？",all,helpers),[qa]);
  assert.deepEqual(contextFor("他在哪里读书？",all,helpers),[qa,owner]);
  assert.deepEqual(contextFor("换个话题，写封信",all,helpers),[]);
  assert.deepEqual(contextFor("New topic. A word puzzle",all,helpers),[]);
  assert.equal(route("那它是哪年发布的？",{profile:"model"}).subject,"model");
  assert.equal(route("他在哪所学校？",{profile:"owner"}).subject,"owner");
  assert.equal(route("他是这本小说里的主角，你猜他是谁？",{profile:"owner"}).subject,undefined);
  assert.equal(route("那你能举个例子吗？",{profile:"model"}).subject,undefined);
  assert.equal(route("另一个问题，请讲讲中世纪",{profile:"owner"}).subject,undefined);
  assert.equal(route("不要上传，介绍一下你自己",{direct:true}).mode,"offline");
  assert.equal(route("你是谁？a@example.org",{direct:true}).mode,"private");
});
test("Replies need no owner name. Off-topic boilerplate stays reviewable but out of context",()=>{
  const q="请解释概率里的条件独立。", a="知道条件后，另一个事件不再改变概率。";
  const who="站主是谁？";
  const bio=helpers.local(helpers.classify(who),true);
  assert.equal(replyCaution(q,a,helpers,true),undefined);
  assert.equal(replyCaution(who,bio,helpers,true,"owner"),undefined);
  assert.equal(replyCaution("请介绍站主的项目",bio,helpers,true),undefined);
  assert.ok(replyCaution(q,bio,helpers,true));
  assert.ok(replyCaution("他是故事里的谁？","Qiyu Dong.",helpers,false));
  assert.ok(replyCaution("这本书的作者是谁？","Qiyu Dong. He wrote the book.",helpers,false));
  assert.equal(replyCaution(q,"我是董骐与网站的助手。已知条件之后，两件事就互不影响。",helpers,true),undefined);
  assert.ok(replyCaution(q,"我是本站的 AI 助手。Cloudflare 负责转发。",helpers,true));
  assert.equal(replyCaution(q,"I am a teaching assistant. Given A, the remaining events are independent.",helpers,false),undefined);
  assert.deepEqual(contextFor("继续",[[q,bio]],helpers),[]);
  const date="模型何时发布？";
  assert.ok(replyCaution(date,"知识截止日期是 2025 年初。",helpers,true,"model"));
  assert.equal(replyCaution(date,"模型卡没有知识截止日期。",helpers,true,"model"),undefined);
});
