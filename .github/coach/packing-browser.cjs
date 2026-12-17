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
  page.setDefaultTimeout(9500);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(req.method()==="POST")calls.push(req.postDataJSON());});
  let mode="";
  await ctx.route("**/*",async r=>{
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
  assert.deepEqual(calls,[]);assert.deepEqual(errors,[]);
  console.log(width,english?"en":"zh","45, fixed, repeat, 8/45, 129, home AI enabled, 0 large-case POSTs",mock?"and simulated node, notice, offline and Jones OK":"OK");
  await ctx.close();
}
(async()=>{
  const browser=await launch();
  try{for(const width of [320,390,1280])await check(browser,width);await check(browser,390,true);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
