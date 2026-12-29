// Real browser UI, isolated profiles. Intercept AI including on the public site.
// This verifies what would leave the page. It cannot prove the node is online.
const assert=require("node:assert/strict");
const {launch,path}=require("../../learn/algorithms/scripts/test-utils.cjs");
const {chatJob,chatTask}=require("./chat.mjs");
const base=new URL(process.argv[2] || "http://127.0.0.1:8195/");
assert.ok(["localhost","127.0.0.1","dongqiyu829.github.io"].includes(base.hostname));
const wk=process.env.ROUTE_WEBKIT==="1", remote=base.hostname==="dongqiyu829.github.io";
const label=(remote?"public":"local")+(wk?"-wk":"-edge");
const big="你看看，15 x 20 x 23的集装箱，然后有10个边长3的正方体，10个3*8*9的箱子，20个1*11*13的箱子，怎么摆？体积利用率优先？";
const fill="10*10*10的集装箱，9个3*7*6，8 个 5×5×5，20个2*3*1，体积利用率优先";
const small="容器10×10×10，8个5×5×5能装下吗？";
const theory="为什么 3 股辫 [1,-2,1,-2] 的闭包是一个分支？";
const braid="求 3 股辫 [1,-2,1,-2] 的 Jones 多项式";
const text="本次只测试文字展示。<b>plain</b>";
async function flow(browser,width,locale,extra) {
  const ctx=await browser.newContext({locale,viewport:{width,height:width<360?655:width<640?844:890},
    isMobile:width<640,hasTouch:width<640,serviceWorkers:"block"});
  let mode="station";
  const errors=[],calls=[];
  await ctx.route("**/*",async r=>{
    if(await require("./probe-stub.cjs").handle(r,base.origin))return;
    const req=r.request(),u=new URL(req.url());
    if (req.method()==="GET" && u.origin===base.origin) return r.continue();
    if (u.pathname!=="/v1/chat") {errors.push(req.method()+" "+u.pathname);return r.abort();}
    const headers={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"Content-Type"};
    if (req.method()==="OPTIONS") return r.fulfill({status:204,headers});
    const data=req.postDataJSON();
    calls.push(data);
    const job=chatJob(data);
    if(!job || !chatTask(job,"chat-v3")) errors.push("Unrecognized chat contract");
    if(mode==="429")return r.fulfill({status:429,headers});
    if(mode==="offline")return r.abort();
    const cloud=["cloud","spoof"].includes(mode);
    const answer={
      full:"已放好所有货物，确保无重叠且填满空间。",
      conflict:"10 个 1×11×13 平铺底面，其余箱子放在另一边。",
      notice:"本机工具 · 未运行。请补充尺寸。",
      solver:"本机计算 · 三维装箱，8 件已摆下。",
      spoof:"本机计算 · 三维装箱，999 件已摆下。",
      jones:"本机计算 · B3 [1,-2,1,-2] P2(q) = q^4 - q^2 + 1 - q^-2 + q^-4.",
      mismatch:"本机计算 · B3 [1,-2,1,-2] P2(q) = 777."
    }[mode] || text;
    return r.fulfill({headers,json:{state:mode==="limit"?"limit":"answer",via:cloud?"cloud":"station",
      engine:cloud?"gemma4":"qwen35-4b",text:answer,reset:Date.now()+500000,left:mode==="limit"?0:20,
      turnsUsed:data.turns.length}}).catch(()=>{});
  });
  const page=await ctx.newPage(),$=s=>page.locator(s);
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(wk?20000:12000);
  const shot=async name=>{
    if(process.env.ROUTE_SHOTS) await page.screenshot({path:path.join(process.env.ROUTE_SHOTS,label+"-route-"+name+"-"+width+"-"+locale+".png")});
  };
  const tidy=async()=>{
    const wide=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      "#compose,.controls,#messages,.reply,#thread,#ask,.guide-switch,.calculator-reply,.plus-result")].filter(
      e=>e.clientWidth>0 && e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className||e.tagName,e.clientWidth,e.scrollWidth]));
    assert.deepEqual(wide,[],label+" overflow "+width+" "+locale+" "+JSON.stringify(wide));
  };
  const toggle=async()=>{await $("#direct").click();assert.equal(await $("#direct").getAttribute("aria-pressed"),"true");};
  const send=async(q,n=1)=>{
    const i=await $(".reply").count(),before=calls.length;
    if(q!==null) await $("#question").fill(q);
    await $("#submit").click();
    const row=$(".reply").nth(i);
    await row.waitFor();
    assert.equal(calls.length-before,n,q || "prefilled");
    assert.equal(await $("#direct").getAttribute("aria-pressed"),"false");
    return row;
  };
  const direct=async q=>{await toggle();return send(q);};
  const askHome=async q=>{
    await $("#guide-input").fill(q);await $("#guide-input").press("Enter");
    await $("#conversation .said").filter({hasText:q}).first().waitFor();
  };
  try {
    await page.goto(new URL("chat/",base).href);
    await $("#question:enabled").waitFor();
    await $("#refs").uncheck();
    await tidy();
    const first=await send(big,0);
    assert.match(await first.innerText(),/76\.67%/);
    assert.match(await first.locator(".route-info").innerText(),/40.*24/);
    await first.locator(".ask-model").scrollIntoViewIfNeeded();await shot("local");await tidy();
    await first.locator(".ask-model").click();
    assert.equal(await $("#question").inputValue(),big);
    assert.equal(calls.length,0);
    await $("#direct").click();
    assert.equal(await $("#question").inputValue(),"");
    await first.locator(".ask-model").click();
    await $("#route-hint").waitFor();await tidy();await shot("confirm");
    const result=await send(null);
    assert.equal(calls[0].turns.length,1);
    assert.equal(calls[0].turns[0][0],big);
    assert.match(calls[0].turns[0][1],/5290 \/ 6900.*76\.67%/);
    assert.match(await result.locator(".source").innerText(),/Qwen3\.5 4B.*AI/);
    assert.doesNotMatch(await result.locator(".source").innerText(),/参考|prior turn/);
    assert.equal(await result.locator("b").count(),0);
    assert.ok((await result.innerText()).includes(text));
    assert.equal(await result.locator(".packing-coordinates li").count(),40);
    await shot("model");await tidy();
    await $("#clear").click();await $("#history").click();
    await $(".history-open").first().click();
    assert.equal(await $(".reply").last().locator(".packing-coordinates li").count(),40);
    assert.equal(calls.length,1);
    await send("接着讲。");
    assert.deepEqual(calls[1].turns,[[big,text]]);
    await $("#clear").click();
    await toggle();await $("#clear").click();
    assert.equal(await $("#direct").getAttribute("aria-pressed"),"false");
    const vol=await send(fill,0);
    assert.match(await vol.innerText(),/100%/);
    await send("件数优先",0);
    await toggle();await $("#question").fill(locale==="en-US"?"Why?":"为什么？");await $("#submit").click();
    assert.equal(calls.length,2);
    assert.match(await $("#question").inputValue(),/10x10x10.*5x5x5/);
    const why=await send(null);assert.match(await why.innerText(),/27 \/ 37/);
    await $("#clear").click();await send(big,0);
    mode="cloud";
    const topic=await send(theory);
    assert.match(await topic.locator(".source").innerText(),/Gemma 4.*AI/);
    assert.match(await topic.innerText(),/P2\(q\)/);
    assert.ok(!JSON.stringify(calls.at(-1)).includes("15 x 20"));
    assert.equal(calls.at(-1).turns.length,1);
    await $("#clear").click();
    mode="station";await direct("讲讲核空间");
    assert.deepEqual(calls.at(-1),{question:"讲讲核空间",lang:locale==="en-US"?"en":"zh",turns:[]});
    await $("#local").click();assert.ok(await $("#direct").isHidden());await send("什么是核空间？",0);
    await $("#online").click();await tidy();
    if(extra) {
      mode="solver";assert.match(await (await send(small)).innerText(),/C\+\+/);
      mode="jones";assert.match(await (await send(braid)).innerText(),/复核一致|verified/);
      mode="notice";
      const notice=await direct(big);
      assert.match(await notice.innerText(),/工具提示|tool message/);
      assert.doesNotMatch(await notice.locator(".source").innerText(),/AI|Qwen/);
      assert.equal(await notice.locator(".packing-coordinates li").count(),40);
      mode="cloud";
      const fallback=await send(small);
      await fallback.locator(".ai-comment summary").click();
      assert.ok((await fallback.innerText()).includes(text));
      assert.equal(await fallback.locator(".packing-coordinates li").count(),8);
      mode="spoof";assert.doesNotMatch(await (await send(small)).innerText(),/999/);
      mode="mismatch";assert.doesNotMatch(await (await send(braid)).innerText(),/777/);
      for(const q of ["不要上传，"+small,"不要联网，"+braid,"abc@example.org","B2 [1] && cmd.exe"]) {
        await toggle();await send(q,0);
      }
      mode="station";
      const confirmed=await send("只解释，不要计算。"+big,0);
      assert.equal(await confirmed.locator(".packing-coordinates").count(),0);
      await confirmed.locator(".ask-model").click();
      assert.equal(await $("#question").inputValue(),"只解释，不要计算。"+big);
      const words=await send(null);
      assert.equal(await words.locator(".verified-check,.packing-check").count(),0);
      assert.ok((await words.innerText()).includes(text));
      await $("#clear").click();
      mode="conflict";
      const conflict=await direct(big);
      assert.match(await conflict.locator(".count-warning").innerText(),/10 件.*20 件/);
      assert.ok(await conflict.locator(".reply-text").isHidden());
      await shot("warning");
      await conflict.locator(".ai-caution summary").click();
      assert.match(await conflict.locator(".reply-text").innerText(),/平铺/);
      await $("#clear").click();await $("#history").click();await $(".history-open").first().click();
      assert.match(await $(".count-warning").innerText(),/20 件/);
      assert.ok(await $(".reply-text").isHidden());
      mode="station";await send("继续聊聊");
      assert.deepEqual(calls.at(-1).turns,[]);
      mode="full";
      const full=await direct(big);
      assert.match(await full.locator(".count-warning").innerText(),/1610/);
      assert.ok(await full.locator(".reply-text").isHidden());
      mode="offline";assert.match(await (await direct(big)).innerText(),/无法连接|Cannot reach/);
      mode="429";assert.match(await (await direct(big)).innerText(),/繁忙|频繁|太快|busy|quickly|稍后|moment/i);
      mode="limit";await direct(small);await toggle();await send("继续聊天",0);
      await $("#clear").click();await send(fill,0);
    }
    await page.goto(new URL("./#ask",base).href);
    await $("#coach-toggle").waitFor();
    assert.ok(await $("#guide-direct").isHidden());
    await $("#coach-toggle").click();await $("#guide-direct").waitFor();
    const n=calls.length;
    await askHome(big);
    await $("#conversation .packing-head").first().waitFor();
    assert.equal(calls.length,n);
    mode="station";
    await $("#guide-direct").click();await tidy();await shot("home-direct");
    assert.equal(calls.length,n);
    await askHome(fill);
    await $("#conversation .calculator-reply .plus-result strong").waitFor();
    assert.match(await $("#conversation .plus-result").first().innerText(),/100%[\s\S]*AI/);
    assert.equal(calls.length,n+1);
    assert.equal(calls.at(-1).turns[0][0],fill);
    assert.equal(calls.at(-1).turns.length,1);
    assert.equal(await $("#guide-direct").getAttribute("aria-pressed"),"false");
    await tidy();await shot("home-model");
    await askHome(theory);await $("#conversation .calculator-reply .plus-result strong").waitFor();
    assert.equal(calls.at(-1).turns[0][0],theory);
    await $("#guide-direct").click();await $("#coach-toggle").click();
    await askHome(small);
    await $("#conversation .packing-head").first().waitFor();
    assert.equal(calls.length,n+2);
    await $("#coach-toggle").click();
    assert.equal(await $("#guide-direct").getAttribute("aria-pressed"),"false");
    if(extra) {
      await askHome("只解释，不要计算。"+big);
      await $("#conversation article > button").filter({hasText:/填入原题|Review for AI/}).click();
      assert.equal(await $("#guide-input").inputValue(),"只解释，不要计算。"+big);
      assert.equal(calls.length,n+2);
      await $("#guide-input").press("Enter");
      await $("#conversation .calculator-reply .plus-result strong").waitFor();
      assert.equal(calls.length,n+3);
      await $("#guide-direct").click();
      await askHome("不要上传，"+small);
      await $("#conversation .packing-head").first().waitFor();
      assert.equal(calls.length,n+3);
      mode="cloud";
      await askHome(small);
      await $("#conversation .plus-result summary").click();
      assert.ok((await $("#conversation").innerText()).includes(text));
      assert.equal(calls.length,n+4);
      mode="conflict";await $("#guide-direct").click();
      await askHome(big);
      await $("#conversation .count-warning").waitFor();
      assert.match(await $("#conversation .count-warning").innerText(),/20 件/);
      assert.equal(calls.length,n+5);
    }
    assert.deepEqual(errors,[]);
    console.log(label,width,locale,"chat + home, explicit send, verified data, context, reset, history, local privacy, responsive",extra?"and failures":"",calls.length,"intercepted POSTs");
  } catch(e) {
    await shot("failure");
    console.error(label,width,locale,mode,"calls",calls.length,errors,"last",await $(".reply,#conversation article").last().innerText({timeout:500}).catch(()=>"-"));
    throw e;
  } finally {await ctx.close();}
}
(async()=>{
  const browser=wk?await require("playwright").webkit.launch({headless:true}):await launch();
  try {
    for(const [w,lang,more] of [[390,"zh-CN",true],[320,"zh-CN"],[390,"en-US"],[1280,"zh-CN"]])
      await flow(browser,w,lang,more);
  }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
