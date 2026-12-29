// Real browser, locally intercepted AI. Never send test chats or keys to providers.
const {launch,path,fs}=require("../../learn/algorithms/scripts/test-utils.cjs");
const assert=require("node:assert/strict");
const base=new URL(process.argv[2]||"http://127.0.0.1:8194/");
if(!["127.0.0.1","localhost","dongqiyu829.github.io"].includes(base.hostname))throw Error("Unexpected host");
const api="https://qa-sg.dongqiyu.cn:10443/v1/chat";
const url=p=>new URL(p,base).href;
async function check(browser,width,locale){
  const ctx=await browser.newContext({locale,viewport:{width,height:width<380?660:845},isMobile:width<600,hasTouch:width<600});
  const page=await ctx.newPage(),errors=[],calls=[],external=[];
  page.setDefaultTimeout(8000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.url().startsWith(base.origin)&&r.status()>=400)errors.push(r.url()+" "+r.status());});
  let mode="station";
  await ctx.route("**/*",async route=>{
    if(await require("./probe-stub.cjs").handle(route,base.origin))return;
    const rq=route.request();
    if (rq.url().startsWith(base.origin+"/")) return route.continue();
    if (rq.url()!==api){external.push(rq.url());return route.abort();}
    if(rq.method()==="OPTIONS")return route.fulfill({status:204,headers:{"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"Content-Type"}});
    const q=rq.postDataJSON();calls.push(q);
    if(mode==="offline")return route.abort();
    if(mode==="slow")await new Promise(r=>setTimeout(r,650));
    const ok=["normal","station","slow"].includes(mode);
    const result={state:ok?"answer":mode,via:mode==="station"?"station":"cloud",cached:false,
      engine:mode==="station"?"qwen35-9b":"gemma4",left:mode==="limit"?0:22,reset:Date.now()+120000,
      text:mode==="slow"?"LATE":"豆包在窗边。<b>hello</b>",key:q.key,turnsUsed:q.turns.length};
    return route.fulfill({status:mode==="429"?429:200,json:result,headers:{"Access-Control-Allow-Origin":base.origin}}).catch(()=>{});
  });
  const $=s=>page.locator(s), go=async p=>{const r=await page.goto(url(p));assert.equal(r.status(),200);};
  const shot=async label=>{ if(process.env.CHAT_SHOTS)await page.screenshot({path:path.join(process.env.CHAT_SHOTS,label+"-"+width+".png")});};
  const tidy=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
    [...document.querySelectorAll("#thread,.diagram,#compose,main")].every(e=>e.scrollWidth<=e.clientWidth+2)),"overflow at "+width);};
  const ask=async q=>{
    const n=await $(".reply").count();
    await $("#question").fill(q);await $("#submit").click();
    await $(".reply").nth(n).waitFor();
    await tidy();
    return $(".reply").nth(n).innerText();
  };
  await go("projects/assistant/index.html");
  await shot("architecture");await tidy();
  for(let i=0;i<16;i++){
    for(const [j,name] of ["ai","visitor","gpu","cloud"].entries())await $("#"+name).setChecked(!!(i&(1<<j)));
    const who=(i&3)!==3?"local":i&4?"station":i&8?"cloud":"local";
    assert.equal(await $("#station.active").count(),+(who==="station"));
    assert.equal(await $("#fallback.active").count(),+(who==="cloud"));
    assert.match(await $("#usage").innerText(),who==="cloud"?/1/:/0/);
  }
  assert.equal(calls.length,0);
  const before=await $("h1").innerText();await $("#lang").click();assert.notEqual(await $("h1").innerText(),before);
  await tidy();await $(".action").click();
  await $("#question:enabled").waitFor();
  await shot("chat");await tidy();
  assert.equal(calls.length,0);
  const storage=()=>page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,location.href]));
  const first=await storage();
  await $("#ideas button").first().click();
  assert.equal(calls.length,0);
  const q="啥叫做核空间？用通俗易懂的方式解释解释";
  assert.match(await ask(q),/Qwen3\.5 9B/);
  assert.equal(calls[0].key,"l06/kernel");
  assert.deepEqual(Object.keys(calls[0]).sort(),["edition","key","lang","question","turns"]);
  assert.equal(await $(".reply b").count(),0);
  assert.ok((await $(".reply a").getAttribute("href")).endsWith("#kernel"));
  await $(".reply summary").click();await shot("answer");await tidy();
  await $("#refs").uncheck();
  mode="normal";
  for(let i=1;i<=6;i++) {
    assert.match(await ask("请续写一行"+i),/Gemma 4/);
    assert.equal(calls[i].turns.length,Math.min(i,4));
    assert.equal(calls[i].key,undefined);
  }
  assert.equal(calls.at(-1).turns[0][0],"请续写一行2");
  assert.equal(await storage(),first);
  await $("#clear").click();
  await $("#local").click();
  await ask(q);assert.match(await $(".reply").innerText(),/纵轴/);
  await $("#online").click();
  assert.equal(await $("#question").inputValue(),"");
  assert.equal(await $(".reply").count(),0);
  await ask("secret=private12345");
  assert.equal(calls.length,7);
  await $("#refs").check();
  mode="offline";assert.match(await ask(q),/纵轴/);assert.equal(calls.at(-1).turns.length,0);
  const last=calls.length;
  await $(".reply").last().getByRole("button",{name:/检查连接与额度|Check connection/}).click();
  await $("#device-probe").waitFor();await $("#close").click();
  assert.equal(calls.length,last);
  mode="429";assert.match(await ask(q),/稍后|later/);
  mode="slow";await $("#question").fill("later");
  await Promise.all([page.waitForRequest(r=>r.url()===api && r.method()==="POST"),$("#submit").click()]);
  await $("#clear").click();await page.waitForTimeout(750);
  assert.equal(await $(".reply").count(),0);
  await $("#about").click();await $("dialog[open]").waitFor();await $("#close").click();
  mode="limit";await ask(q);const n=calls.length;await ask(q);
  assert.equal(calls.length,n);assert.equal(await storage(),first);
  await page.reload();await $("#question:enabled").waitFor();assert.equal(await $(".reply").count(),0);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log(width,locale,"16 routes, notes, context, clear/abort, sensitive input, offline, 429, limit, no text stored: OK");
  await ctx.close();
}
(async()=>{
  const browser=await launch();
  try{
    for(const [width,lang] of [[320,"zh-CN"],[390,"en-US"],[1280,"zh-CN"]])await check(browser,width,lang);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
