// Real pages. Only local checks simulate a small remote reply. No outbound chats.
const {launch}=require("../../learn/algorithms/scripts/test-utils.cjs");
const assert=require("node:assert/strict");
const path=require("node:path");
const base=new URL(process.argv[2]||"http://127.0.0.1:8195/");
if(!["127.0.0.1","localhost","dongqiyu829.github.io"].includes(base.hostname))throw Error("Unexpected host");
const mock=base.hostname!=="dongqiyu829.github.io";
const q=process.env.PACKING_CASE || "20*20*10的集装箱，5个3*2*3，20个1*9*2，20个3*5*7，最多能装下几个？怎么装？";
const en="How many fit in a 20x20x10 container with 5 boxes 3x2x3, 20 boxes 1x9x2 and 20 boxes 3x5x7?";
async function check(browser,width,english=false) {
  const ctx=await browser.newContext({locale:english?"en-US":"zh-CN",
    viewport:{width,height:width===320?670:width===390?844:930},isMobile:width<600,hasTouch:width<600});
  const page=await ctx.newPage(),calls=[],errors=[];
  page.setDefaultTimeout(mock ? 9500 : 30000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(req.method()==="POST"&&req.url()!==require("./probe-stub.cjs").url)calls.push(req.postDataJSON());});
  let mode="";
  await ctx.route("**/*",async r=>{
    if(await require("./probe-stub.cjs").handle(r,base.origin))return;
    const req=r.request();
    if(req.method()==="GET" && req.url().startsWith(base.origin+"/"))return r.continue();
    if(!mock || !mode || !req.url().endsWith("/v1/chat"))return r.abort();
    const headers={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"Content-Type"};
    if(req.method()==="OPTIONS")return r.fulfill({status:204,headers});
    if(mode==="offline")return r.abort();
    const text=mode==="jones"?"本机计算 · B3 [1,-2,1,-2] P2(q) = q^4 - q^2 + 1 - q^-2 + q^-4.":
      mode==="notice"?"本机工具 · 参数无效":"本机计算 · 三维装箱，8 件已摆下。";
    return r.fulfill({headers,json:{state:"answer",engine:"qwen35-4b",via:"station",text,reset:Date.now()+500000,left:18}});
  });
  const $=sel=>page.locator(sel);
  const shot=async name=>{
    if(process.env.COACH_RESULTS)await page.screenshot({path:path.resolve(process.env.COACH_RESULTS,
      (mock?"local-":"public-")+name+"-"+width+(english?"en":"")+".png")});
  };
  async function checkAnswer(reply) {
    assert.match(await reply.innerText(),/最多装下 45 个|All 45 boxes fit/);
    assert.match(await reply.innerText(),/2550 \/ 4000 \(63.75%\)/);
    assert.equal(await reply.locator(".packing-floor>svg>rect").count(),46);
    assert.equal(await reply.locator(".packing-steps li").count(),3);
    assert.equal(await reply.locator(".packing-coordinates li").count(),45);
    assert.equal(await reply.locator(".packing-coordinates li").first().textContent(),"5×3×7 @ (0, 0, 0)");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll("#thread,#conversation,.packing-floor,.packing-steps,.packing-head")].every(e=>e.scrollWidth<=e.clientWidth+2)),true);
  }
  await page.goto(new URL("chat/",base).href);
  const ask=async question=>{
    const n=await $(".reply").count();
    await $("#question").fill(question);await $("#submit").click();
    const reply=$(".reply").nth(n);
    await reply.waitFor();
    return reply;
  };
  const stock=english?en:q;
  const first=await ask(stock);
  await checkAnswer(first);
  assert.match(await first.innerText(),/不扣次数|no request or quota used/);
  await shot("chat");
  assert.ok(await first.locator(".packing-head").evaluate(el=>{
    const a=el.getBoundingClientRect(),b=document.querySelector("#thread").getBoundingClientRect();
    return a.top>=b.top-2 && a.bottom<=b.bottom+2;
  }),"The headline should be visible on arrival");
  await first.locator(".packing-coordinates summary").click();
  await first.locator(".packing-coordinates li").first().waitFor();
  await first.locator(".packing-coordinates summary").click();
  await $("#refs").uncheck();
  await checkAnswer(await ask(stock));
  const fixed=await ask("如果不能旋转呢？");
  assert.match(await fixed.innerText(),/固定原朝向|Fixed orientation/);
  assert.equal(await fixed.locator(".packing-coordinates li").count(),45);
  assert.equal(await fixed.locator(".packing-floor").count(),0);
  const again=await ask("怎么装？");
  assert.match(await again.innerText(),/固定原朝向|Fixed orientation/);
  assert.match(await (await ask("容器4x4x4，45个2x2x2，最多能放下几个？")).innerText(),/最多装下 8 个|maximum is 8/);
  assert.match(await (await ask("容器10x10x10，129个1x1x1")).innerText(),/129/);
  assert.deepEqual(calls,[]);
  await $("#clear").click();
  const fill=english
    ? "Volume first. 10x10x10 container with 9 boxes 3x7x6, 8 boxes 5x5x5 and 20 boxes 2x3x1."
    : process.env.PACK_FILL || "10×10×10的集装箱，九个3*7*6，8 个 5×5×5，20个2*3*1，体积利用率优先";
  async function checkFill(reply) {
    const text=await reply.innerText();
    assert.match(text,/8 个 5×5×5|8 × 5×5×5/);
    assert.match(text,/100%/);
    assert.match(text,/8 × 125 = 1000/);
    assert.match(text,/2 排，共摆 2 层|2 rows per layer, 2 layers/);
    assert.doesNotMatch(text,/无法全部放下|won't all fit|2254/);
    assert.equal(await reply.locator(".packing-coordinates li").count(),8);
    assert.equal(await reply.locator(".packing-coordinates li").last().textContent(),"5×5×5 @ (5, 5, 5)");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
      [...document.querySelectorAll("#thread,#conversation,.packing-actions,.packing-head")].every(e=>e.scrollWidth<=e.clientWidth+2)),true);
  }
  const full=await ask(fill);
  await checkFill(full);
  await shot("volume");
  await $("#question").fill("draft");
  assert.ok(await full.locator(".packing-actions button").first().isDisabled());
  await $("#question").fill("");
  await full.getByRole("button",{name:/为什么|Why/}).click();
  const why=$(".reply").nth(1);
  await why.waitFor();
  assert.match(await why.innerText(),/8 × 125 = 1000/);
  assert.equal(await full.locator("button").count(),0);
  const left=await ask(english?"What's left?":"还剩哪些？");
  assert.match(await left.innerText(),/9 (个|×) 3×7×6.*20 (个|×) 2×3×1/);
  assert.doesNotMatch(await left.innerText(),/5×5×5/);
  await left.getByRole("button",{name:/件数优先|Box count first/}).click();
  const many=$(".reply").nth(3);
  await many.waitFor();
  assert.match(await many.innerText(),/最多装下 27 个|maximum is 27/);
  assert.match(await many.innerText(),/1120 > 1000/);
  assert.match(await many.innerText(),/995 \/ 1000 \(99.5%\)/);
  assert.equal(await many.locator(".packing-coordinates li").count(),27);
  await shot("count");
  assert.match(await (await ask("为什么？")).innerText(),/1120 > 1000/);
  assert.match(await (await ask("利用率是多少？")).innerText(),/99.5%/);
  await checkFill(await ask(english?"Volume first":"改成体积优先"));
  assert.match(await (await ask("5*5*5改成7个")).innerText(),/99.5%/);
  assert.match(await (await ask("容器 5x5x3，3个2x3x4，体积优先")).innerText(),/尚未证明最优|Optimality is unproven/);
  assert.match(await (await ask("容器 4x4x4，2个5x1x1，体积优先")).innerText(),/0%/);
  const cubeQuestion=english?
    "15 x 20 x 23 container with 10 cubes of side 3, 10 boxes 3*8*9 and 20 boxes 1*11*13. Volume first.":
    process.env.PACK_CUBES || "15 x 20 x 23的集装箱，10个边长3的正方体，10个3*8*9，20个1*11*13，体积利用率优先";
  const cubes=await ask(cubeQuestion);
  assert.match(await cubes.innerText(),/5290 \/ 6900 \(76.67%\)/);
  assert.match(await cubes.innerText(),/Z = 18/);
  assert.equal(await cubes.locator(".packing-coordinates li").count(),40);
  await shot("cubes");
  assert.match(await (await ask("还剩多少空间？")).innerText(),/1610/);
  assert.match(await (await ask("为什么？")).innerText(),/全部库存|All available boxes/);
  assert.deepEqual(calls,[]);
  if(mock) {
    const small="容器 10×10×10，8 个 5×5×5 能装下吗？";
    mode="station";
    const node=await ask(small);
    assert.match(await node.innerText(),/C\+\+/);
    assert.deepEqual(calls[0].turns,[]);
    await node.locator(".packing-check>summary").click();
    assert.equal(await node.locator(".packing-coordinates li").count(),8);
    mode="notice";
    assert.match(await (await ask(small)).innerText(),/浏览器计算|Browser calculation/);
    mode="offline";
    assert.match(await (await ask(small)).innerText(),/8 个箱子都能放下|All 8 boxes fit/);
    mode="jones";
    await $("#clear").click();
    assert.match(await (await ask("求 3 股辫 [1,-2,1,-2] 的 Jones 多项式")).innerText(),/复核一致|browser verified/);
    assert.equal(calls.length,4);
    mode="station";
    await ask(fill);
    await $("#clear").click();
    await ask("为什么？");
    assert.deepEqual(calls[4].turns,[]);
    assert.equal(calls.length,5);
    mode="";calls.length=0;
  }
  await page.goto(new URL("",base).href);
  await $("#coach-toggle").click();
  assert.equal(await $("#coach-toggle").getAttribute("aria-pressed"),"true");
  await $("#guide-input").fill(stock);await $("#guide-input").press("Enter");
  await $("#conversation .packing-head").waitFor();
  await checkAnswer($("#conversation article").first());
  await shot("home");
  await $("#conversation .again button").first().click();
  await $("#conversation").getByText(/固定原朝向|Fixed orientation/).first().waitFor();
  await $("#guide-input").fill("容器20x20x20，129个1x1x1");
  await $("#guide-input").press("Enter");
  await $("#conversation").getByText(/128/).first().waitFor();
  await $("#guide-input").fill(fill);await $("#guide-input").press("Enter");
  await $("#conversation .packing-head").filter({hasText:/体积优先|Volume first/}).waitFor();
  await checkFill($("#conversation article").first());
  await shot("volume-home");
  await $("#conversation .again button").filter({hasText:/件数优先|Box count first/}).click();
  await $("#conversation .packing-head").filter({hasText:/最多装下 27 个|maximum is 27/}).waitFor();
  await $("#guide-input").fill(english?"Why?":"为什么？");await $("#guide-input").press("Enter");
  await $("#conversation article .said").filter({hasText:/为什么|Why/}).waitFor();
  assert.match(await $("#conversation article").first().innerText(),/1120 > 1000/);
  await $("#guide-input").fill(cubeQuestion);await $("#guide-input").press("Enter");
  await $("#conversation .packing-head").filter({hasText:/76.67%/}).waitFor();
  assert.equal(await $("#conversation .packing-coordinates li").count(),40);
  assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
  console.log(width,english?"en":"zh","45, fixed, repeat, 8/45, 129, 100% vs 27, 40 w/cubes, follow-ups, edits, home AI enabled, 0 local packing POSTs",mock?"and simulated node, notice, offline and Jones OK":"OK");
  await ctx.close();
}
(async()=>{
  const browser=process.env.PACK_WEBKIT==="1" ? await require("playwright").webkit.launch({headless:true}) : await launch();
  try{for(const width of [320,390,1280])await check(browser,width);await check(browser,390,true);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
