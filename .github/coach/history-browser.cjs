// Real chat UI, isolated browser profiles. The chat endpoint is intercepted
// even on the public site. No test conversation or credential leaves the page.
const {launch,path}=require("../../learn/algorithms/scripts/test-utils.cjs");
const assert=require("node:assert/strict");
const base=new URL(process.argv[2] || "http://127.0.0.1:8195/");
assert.ok(["localhost","127.0.0.1","dongqiyu829.github.io"].includes(base.hostname));
const key="qiyu-chat-history-v1";
const wk=process.env.HISTORY_WEBKIT==="1";
const label=(base.hostname==="dongqiyu829.github.io"?"public":"local")+(wk?"-wk":"-edge");
const q="什么是核空间？";
const pack="10×10×10 的集装箱，9个3×7×6，8个5×5×5，20个2×3×1，体积利用率优先";
const callName="讨论一下递归树";
const marker="历史乙";
async function setup(browser,width,locale,fault) {
  const ctx=await browser.newContext({locale,isMobile:width<600,hasTouch:width<600,
    viewport:{width,height:width<360?654:width<640?844:901}});
  const calls=[],errors=[],visits=[];
  let held, resume;
  if(fault==="denied") await ctx.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("disabled");}}));
  if(fault==="quota") await ctx.addInitScript(()=>{Storage.prototype.setItem=()=>{throw Error("quota");};});
  await ctx.route("**/*",async route=>{
    if(await require("./probe-stub.cjs").handle(route,base.origin))return;
    const req=route.request();
    if (req.method()==="GET" && req.url().startsWith(base.origin+"/")) {
      if(fault==="missing" && new URL(req.url()).pathname.endsWith("history.js"))return route.abort();
      visits.push(req.url());
      return route.continue();
    }
    if (!req.url().endsWith("/v1/chat")) {errors.push(req.method()+" unexpected fetch");return route.abort();}
    const headers={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"Content-Type"};
    if(req.method()==="OPTIONS") return route.fulfill({status:204,headers});
    const data=req.postDataJSON();
    calls.push(data);
    const text="回答 · "+data.question+" <b>plain</b>";
    if(held) await held;
    return route.fulfill({headers,json:{state:"answer",via:"station",engine:"qwen35-4b",text,
      reset:Date.now()+600000,left:24,turnsUsed:data.turns.length,key:data.key}}).catch(()=>{});
  });
  const page=await ctx.newPage();
  const $=s=>page.locator(s);
  page.setDefaultTimeout(wk?26000:13000);
  page.on("pageerror",err=>errors.push(err.message));
  const shot=async name=>{
    if(process.env.HISTORY_SHOTS)
      await page.screenshot({path:path.resolve(process.env.HISTORY_SHOTS,label+"-"+name+"-"+width+"-"+locale+".png")});
  };
  const open=async()=>{await $("#history").click();await $("#archive[open]").waitFor();};
  const close=async()=>{await $("#archive-close").click();await $("#archive[open]").waitFor({state:"detached"});};
  const pick=async text=>{
    await $("#history-list .history-open").filter({hasText:text}).first().click();
    await $("#archive[open]").waitFor({state:"detached"});
  };
  const send=async text=>{
    const n=await $(".reply").count();
    await $("#question").fill(text);await $("#submit").click();
    await $(".reply").nth(n).waitFor();
    return $(".reply").nth(n).innerText();
  };
  const tidy=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
    [...document.querySelectorAll(".tools,main,#thread,#archive[open],#history-list,.history-row,#compose")].every(e=>e.scrollWidth<=e.clientWidth+2)),
    "overflow "+width+" "+locale);
  const read=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const confirm=()=>page.once("dialog",d=>d.accept());
  const refresh=async()=>{await page.reload();await $("#question:enabled").waitFor();};
  const go=async()=>{await page.goto(new URL("chat/",base).href);await $("#question:enabled").waitFor();};
  await go();
  return {ctx,page, $, go, send, open, close, pick, tidy, read, confirm, refresh, shot, calls, errors, visits,
    hold(){held=new Promise(resolve=>{resume=resolve;});},release(){resume();held=null;}};
}
async function flow(browser,width,locale) {
  const a=await setup(browser,width,locale);
  const {ctx,page,$,open,close,pick,send,tidy,read,confirm,refresh,shot,calls,errors}=a;
  try {
    await tidy();await shot("welcome");
    await open();
    assert.equal(await $("#keep-history").isChecked(),false);
    assert.ok(await $("#history-empty").isVisible());
    await close();
    await send(q);await $("#refs").uncheck();await send("举一个例子");
    assert.equal(calls.length,2);
    assert.equal(calls[1].turns.length,1);
    await $("#clear").click();assert.equal(await $(".reply").count(),0);
    await send(marker);assert.deepEqual(calls[2].turns,[]);
    await $("#clear").click();assert.match(await send(pack),/100%/);
    await $("#local").click();await send(q);
    assert.equal(calls.length,3);
    await tidy();await open();await tidy();
    assert.equal(await $(".history-row").count(),4);
    assert.equal(await read(),null);
    await shot("list");
    await pick("10×10×10");
    assert.equal(await $(".packing-coordinates li").count(),8);
    assert.equal(calls.length,3);
    assert.match(await send("改成件数优先"),/27.*37/);
    assert.equal(calls.length,3);
    await open();
    await $(".history-open").filter({hasText:q}).last().click();
    assert.equal(await $(".reply").count(),2);
    assert.equal(await $(".reply b").count(),0);
    assert.equal(await $("#refs").isChecked(),false);
    assert.match(await $(".reply a").first().getAttribute("href"),/#kernel$/);
    assert.doesNotMatch(await $(".reply").first().innerText(),/24/);
    await send("继续");
    assert.equal(calls.length,4);
    assert.deepEqual(calls[3].turns.map(pair=>pair[0]),[q,"举一个例子"]);
    assert.ok(!JSON.stringify(calls[3]).includes(marker));
    await open();
    await $("#keep-history").check();
    const stored=await read();
    assert.equal(JSON.parse(stored).length,4);
    await close();
    await send("secret=private12345");
    assert.equal(calls.length,4);
    assert.ok(!(await read()).includes("private12345"));
    await refresh();
    assert.equal(await $(".reply").count(),0);
    await open();assert.ok(await $("#keep-history").isChecked());
    await shot("saved");await tidy();
    await pick("10×10×10");
    assert.equal(await $(".reply").count(),2);
    assert.equal(await $(".reply").last().locator(".packing-coordinates li").count(),27);
    assert.match(await send("为什么？"),/1120/);
    await send("聊点其他话题");
    assert.equal(calls.length,5);
    assert.deepEqual(calls[4].turns,[]);
    await open();await $(".history-open").filter({hasText:q}).last().click();
    assert.equal(await $("#local").getAttribute("aria-pressed"),"true");
    assert.match(await $(".reply").innerText(),/纵轴/);
    assert.match(await send("举个例子"),/阅读原文|Read source/);
    assert.equal(calls.length,5);
    await open();await pick(marker);
    assert.equal(await $(".reply").count(),1);
    await send("接着刚才的话");
    assert.deepEqual(calls.at(-1).turns.map(pair=>pair[0]),[marker]);
    await page.evaluate(()=>{
      localStorage.setItem("other-site-state","preserve");
      localStorage.setItem("qiyu-browser-v1","active");
    });
    await open();
    page.once("dialog",d=>d.dismiss());
    await $(".history-delete").first().click();
    assert.equal(await $(".history-row").count(),4);
    confirm();await $(".history-delete").first().click();
    assert.equal(await $(".history-row").count(),3);
    assert.equal(await $(".reply").count(),0);
    assert.ok(!(await read()).includes(marker));
    confirm();await $("#history-erase").click();
    assert.equal(await $(".history-row").count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem("other-site-state")),"preserve");
    assert.equal(await page.evaluate(()=>localStorage.getItem("qiyu-browser-v1")),"active");
    await page.evaluate(()=>localStorage.removeItem("qiyu-browser-v1"));
    assert.deepEqual(JSON.parse(await read()),[]);
    await close();
    await send(callName);
    await open();confirm();await $("#keep-history").uncheck();
    assert.equal(await read(),null);
    assert.equal(await $(".history-row").count(),1);
    await close();await refresh();await open();
    assert.equal(await $(".history-row").count(),0);
    assert.deepEqual(errors,[]);
    console.log(width,locale,"new, switch, resume online/notes/packing, opt-in reload, no sensitive text, delete/clear/disable, no overflow OK");
  } catch(e) {await shot("failed");throw e;}
  finally{await ctx.close();}
}
async function faults(browser) {
  for (const fault of ["quota","denied","missing"]) {
    const {ctx,send,open,close,pick,calls,errors,$}=await setup(browser,360,"zh-CN",fault);
    try {
      await send(callName);await $("#clear").click();
      if (fault==="missing") assert.ok(!await $("#history").isVisible());
      else {
        await open();
        await $("#keep-history").click();
        assert.ok(!await $("#keep-history").isChecked());
        assert.ok(await $("#history-notice").isVisible());
        await close();await open();await pick(callName);
        assert.equal(await $(".reply").count(),1);
      }
      assert.deepEqual(errors,[]);assert.equal(calls.length,1);
      console.log(fault,"chat still works, no extra requests");
    } finally {await ctx.close();}
  }
}
async function switching(browser) {
  const a=await setup(browser,390,"zh-CN");
  const {ctx,page,$,send,open,close,pick,confirm,calls,read,errors}=a;
  try {
    await send(callName);await open();await $("#keep-history").check();await close();
    await $("#clear").click();await send(marker);
    a.hold();
    const request=page.waitForRequest(r=>r.url().endsWith("/v1/chat") && r.method()==="POST");
    await $("#question").fill("迟到的回复");await $("#submit").click();await request;
    await open();confirm();await pick(callName);a.release();
    await send("接着讲");
    assert.deepEqual(calls.at(-1).turns.map(p=>p[0]),[callName]);
    assert.equal(await $(".reply").count(),2);
    assert.ok(!(await read()).includes("迟到的回复"));
    await $("#question").fill("尚未发出的草稿");
    await open();page.once("dialog",d=>d.dismiss());
    await $(".history-open").filter({hasText:marker}).click();
    await close();assert.equal(await $("#question").inputValue(),"尚未发出的草稿");
    const second=await ctx.newPage();
    second.on("pageerror",err=>errors.push(err.message));
    await second.goto(new URL("chat/",base).href);
    await second.locator("#history").click();
    second.once("dialog",d=>d.accept());
    await second.locator(".history-row").filter({hasText:callName}).locator(".history-delete").click();
    await page.waitForFunction(()=>!document.querySelector(".reply"));
    assert.equal(await $("#question").inputValue(),"尚未发出的草稿");
    assert.equal((await $("#history-count").innerText()).trim(),"1");
    await $("#submit").click();await $(".reply").waitFor();
    assert.deepEqual(calls.at(-1).turns,[]);
    assert.ok(!(await read()).includes(callName));
    await second.waitForFunction(()=>document.querySelectorAll(".history-row").length===2);
    second.once("dialog",d=>d.accept());
    await second.locator("#keep-history").uncheck();
    await page.waitForFunction(()=>document.getElementById("history-count").hidden);
    await send("全新问题");assert.equal(await read(),null);
    assert.deepEqual(errors,[]);
    console.log("delayed reply, cancelled switch, drafts, cross-tab deletion and opt-out OK");
  } finally {await ctx.close();}
}
async function bounds(browser) {
  const {ctx,page,$,send,open,close,pick,confirm,refresh,read,calls,errors,tidy}=await setup(browser,390,"zh-CN");
  try {
    await open();await $("#keep-history").check();await close();
    await page.evaluate(()=>{
      const submit=text=>{
        document.getElementById("question").value=text;
        document.getElementById("compose").requestSubmit();
      };
      for(let n=1;n<=21;n++) {
        document.getElementById("clear").click();
        submit("容器"+n+"x10x10，25个1x1x1，体积优先");
      }
      for(let i=0;i<41;i++)submit("为什么？");
    });
    assert.equal(calls.length,0);
    const all=JSON.parse(await read());
    assert.equal(all.length,20);assert.equal(all[0].rows.length,40);
    assert.match(all[0].title,/容器21x/);assert.match(all.at(-1).title,/容器2x/);
    await refresh();await open();await tidy();await pick("容器21x");
    assert.equal(await $(".reply").count(),40);
    assert.match(await send("还剩多少空间"),/2075/);
    assert.equal(calls.length,0);
    // A corrupt saved record cannot create a link or overwrite the copy silently.
    all[0].rows[0].note={path:"https://example.org/"};
    await page.evaluate(([k,raw])=>localStorage.setItem(k,raw),[key,JSON.stringify(all)]);
    await refresh();await open();
    assert.ok(await $("#history-notice").isVisible());
    assert.equal(await $(".history-row").count(),0);
    assert.equal(await read(),JSON.stringify(all));
    confirm();await $("#history-erase").click();
    assert.equal(await read(),null);assert.deepEqual(errors,[]);
    console.log("20 chats, last 40 turns, retained inventory, corrupted storage OK");
  } finally {await ctx.close();}
}
(async()=>{
  const browser=wk?await require("playwright").webkit.launch({headless:true}):await launch();
  try {
    for (const [width,locale] of [[390,"zh-CN"],[320,"zh-CN"],[320,"en-US"],[1280,"zh-CN"]])
      await flow(browser,width,locale);
    await faults(browser);
    await switching(browser);
    await bounds(browser);
  } finally {await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
