// Browser → intercepted Worker origin → real local workerd + SQLite. Fake inference.
// No authentication data from the user's browser or production environment.
const {launch,path}=require("../../learn/algorithms/scripts/test-utils.cjs");
const {randomBytes,createHash}=require("node:crypto");
const assert=require("node:assert/strict");

module.exports=async (t,{post,admin,desk},site)=>{
  const base=new URL(site);
  assert.ok(["localhost","127.0.0.1"].includes(base.hostname));
  const relay="https://qa-sg.dongqiyu.cn:10443/v1/";
  const origin="https://dongqiyu829.github.io";
  const webkit=process.env.DEVICE_WEBKIT==="1";
  const browser=webkit ? await require("playwright").webkit.launch({headless:true}) : await launch();
  t.after(()=>browser.close());
  const errors=[], calls=[];
  const issue=async()=>{
    const raw=randomBytes(16).toString("hex");
    const digest=createHash("sha256").update("qiyu-invite-v1|"+raw).digest("hex");
    const grant=await admin({action:"device-invite",digest});
    assert.equal(grant.state,"issued");
    return {slot:grant.slot,code:"DQ-"+raw.match(/.{4}/g).join("-").toUpperCase()};
  };
  async function open(width,blocked=false) {
    const ctx=await browser.newContext({locale:"zh-CN",viewport:{width,height:width<600?680:890},
      isMobile:width<600,hasTouch:width<600,serviceWorkers:"block"});
    const p=await ctx.newPage();
    p.setDefaultTimeout(webkit?24000:9000);
    p.on("pageerror",e=>errors.push(e.message));
    const fault={unreachable:false,drop:false};
    if(width<600)await p.addInitScript(()=>Object.defineProperty(AbortSignal,"timeout",{value:undefined}));
    if(blocked)await p.addInitScript(()=>Object.defineProperty(window,"indexedDB",{value:null}));
    await ctx.route("**/*",async r=>{
      const q=r.request(),url=q.url();
      if(url.startsWith(base.origin+"/"))return r.continue();
      if(url==="https://ai.dongqiyu.cn/v1/device" && fault.unreachable){
        if(q.method()==="POST"){assert.deepEqual(q.postDataJSON(),{action:"probe"});assert.equal(q.headers()["x-site-device"],"probe");}
        return r.abort("failed");
      }
      if(!url.startsWith(relay)){errors.push("extra origin");return r.abort();}
      const method=q.method(),name=url.slice(relay.length);
      const cors={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST",
        "Access-Control-Allow-Headers":"Content-Type, X-Site-Device"};
      if(method==="OPTIONS")return r.fulfill({status:204,headers:cors});
      if(!["device","explain","chat"].includes(name)||method!=="POST"){errors.push("bad route");return r.abort();}
      const h=q.headers(),body=q.postDataJSON();
      if(h.cookie||h.authorization||h.referer)errors.push("unexpected headers");
      const signature=h["x-site-device"];
      if(body.action==="probe"){
        assert.equal(signature,"probe");assert.deepEqual(body,{action:"probe"});
        if(fault.unreachable){ calls.push({name,action:body.action});return r.abort("failed"); }
      }
      const res=await post(name,body,{Origin:origin,...(signature?{"X-Site-Device":signature}:{})});
      const json=await res.json();
      calls.push({name,action:body.action,signed:!!signature&&signature!=="probe",state:json.state,left:json.left,scope:json.scope});
      if(body.action==="activate"&&fault.drop){fault.drop=false;return r.abort("failed");}
      return r.fulfill({status:res.status,headers:cors,json});
    });
    const go=async path=>{const res=await p.goto(new URL(path,base).href);assert.equal(res.status(),200);};
    await go("chat/index.html#device");
    const $=s=>p.locator(s);
    await $("#privacy").waitFor();
    const click=s=>$(s).click();
    const draw=async name=>{
      assert.ok(await p.evaluate(()=>document.querySelector("#device-title").getBoundingClientRect().top >=
        document.querySelector(".dialog-top").getBoundingClientRect().bottom-1),"Device heading hidden by sticky header");
      assert.equal(await p.evaluate(()=>[document.documentElement,document.querySelector("#privacy"),document.querySelector("#device")]
        .every(n=>n.scrollWidth<=n.clientWidth+1)),true);
      if(process.env.DEVICE_SHOTS)await p.screenshot({path:path.join(process.env.DEVICE_SHOTS,name+"-"+width+".png")});
    };
    const activate=async code=>{
      await $("#device-code").fill(code);
      await click("#activate");
    };
    const send=async question=>{
      await $("#question").fill(question);
      await click("#submit");
    };
    const remaining=async (c,l)=>p.getByText(new RegExp("聊天 "+c+" / 300.*课程 "+l+" / 50")).waitFor();
    const reject=async()=>$("#device-status[data-error='true']").waitFor();
    return {p,$,go,click,draw,activate,send,remaining,reject,fault};
  }
  const a=await open(1120);
  await a.draw("register");
  await a.click("#device-more");
  await a.click("#device-create");
  await a.p.locator("#public-id:not(:empty),#device-status[data-error=true]").first().waitFor();
  assert.equal(await a.$("#device-status").getAttribute("data-error"),"false",await a.$("#device-status").textContent());
  const id=await a.$("#public-id").textContent();
  assert.match(id,/^[a-f0-9]{64}$/);
  assert.equal(calls.length,0);
  const grant=await admin({action:"device-grant",id});
  await a.click("#device-check");
  await a.remaining(300,50);
  await a.draw("owner");
  await a.p.reload();
  await a.remaining(300,50);
  await a.click("#close");
  await a.send("今天写点什么好？");
  await a.p.getByText(/本设备余 299/).waitFor();
  assert.equal(calls.at(-1).scope,"device");

  // Same browser, different entry points. Read operations spend no quota.
  for (const home of [false,true]) {
    await a.go(home?"index.html":"learn/ask/index.html");
    await a.click("#coach-toggle");
    const input=a.$(home?"#guide-input":"#question");
    const before=calls.length;
    await input.fill((await issue()).code);
    if(home)await input.press("Enter");
    else await input.press("Control+Enter");
    await a.$("#device-hint").waitFor();
    assert.equal(await input.inputValue(),"");
    assert.equal(calls.length,before);
    await input.fill("为什么归并时能一次数出好几个逆序对？");
    if(home)await input.press("Enter");
    else await a.click('#ask button[type="submit"]');
    await a.p.getByText(home?/本设备今日剩 48/:/本设备今日剩 49/).first().waitFor();
    assert.equal(calls.at(-1).name,"explain");
    assert.equal(calls.at(-1).scope,"device");
  }
  const online=a.p.waitForResponse(r=>r.url()===relay+"chat"&&r.request().method()==="POST");
  await a.$("#guide-input").fill("容器 10×10×10，8 个 5×5×5 能装下吗？");
  await a.$("#guide-input").press("Enter");
  await online;
  assert.equal(calls.at(-1).left,298);
  assert.ok(calls.some(c=>c.action==="probe"));
  for(const c of calls) {
    if(c.action==="probe") {
      assert.equal(c.name,"device");assert.equal(c.signed,false);assert.equal(c.state,"reachable");
    } else {
      assert.equal(c.signed,true,"every non-probe action on the trusted browser must be signed");
    }
  }
  await a.go("chat/index.html#device");
  await a.remaining(298,48);

  // Depleting either bucket must leave the other usable, on the same page.
  for(const lessonsFirst of [true,false]) {
    const key="device:"+id;
    await desk.fixture({chatVisitors:{[key]:299},visitors:{[key]:49}});
    await a.go("index.html");
    await a.click("#coach-toggle");
    const submit=async isLesson=>{
      const input=a.$("#guide-input");
      await input.fill(isLesson?"为什么归并时能一次数出好几个逆序对？":"容器 10×10×10，8 个 5×5×5 能装下吗？");
      const waiting=a.p.waitForResponse(r=>r.url()===relay+(isLesson?"explain":"chat")&&r.request().method()==="POST");
      await input.press("Enter");
      await waiting;
      assert.equal(calls.at(-1).left,0);
    };
    await submit(lessonsFirst);
    await a.p.locator("#coach-notice").filter({hasText:lessonsFirst?/课程留在本机/:/聊天额度已用完/}).waitFor();
    assert.equal(await a.$("#coach-toggle").isEnabled(),true);
    const latest=calls.length;
    const again=a.$("#guide-input");
    await again.fill(lessonsFirst?"为什么基既要生成，又要线性无关？":"容器 9×9×9，8 个 4×4×4 能装下吗？");
    await again.press("Enter");
    await a.$("#conversation").getByText(lessonsFirst?/课程额度已用完/:/聊天额度已用完/).first().waitFor();
    assert.equal(calls.length,latest,"Exhausted bucket should stay local");
    await submit(!lessonsFirst);
    await a.$("#coach-toggle:disabled").waitFor();
    assert.deepEqual(calls.slice(-2).map(c=>c.name),lessonsFirst?["explain","chat"]:["chat","explain"]);
  }
  await a.go("chat/index.html#device");
  await a.remaining(0,0);

  const b=await open(320);
  await b.click("#device-probe");
  await b.p.getByText(/问答接口已连通/).waitFor();
  assert.equal(await b.p.evaluate(()=>localStorage.getItem("qiyu-browser-v1")),null);
  assert.equal(calls.at(-1).signed,false);
  await b.draw("invite");
  const invite=await issue(), before=calls.length;
  await b.click("#close");
  await b.send(invite.code);
  await b.$("#device-code").waitFor();
  assert.equal(calls.length,before);
  assert.equal(await b.$("#messages").innerText(),"");
  b.fault.unreachable=true;
  await b.activate(invite.code);
  await b.reject();
  assert.match(await b.$("#device-status").textContent(),/邀请码未发送/);
  assert.equal(await b.$("#device-code").inputValue(),invite.code);
  assert.deepEqual(calls.slice(before).map(c=>c.action),["probe"]);
  assert.ok((await admin({action:"devices"})).entries.find(r=>r.slot===invite.slot)?.expires);
  await b.draw("unreachable");
  b.fault.unreachable=false;
  b.fault.drop=true;
  await b.click("#activate");
  await b.remaining(300,50);
  assert.deepEqual(calls.slice(before).map(c=>c.action),["probe","probe","activate","check"]);
  await b.draw("mobile");
  assert.ok(!b.p.url().includes(invite.code));
  assert.equal(await b.$("#device-code").inputValue(),"");
  const flags=await b.p.evaluate(()=>[localStorage.getItem("qiyu-browser-v1"),sessionStorage.length]);
  assert.deepEqual(flags,["active",0]);
  assert.ok(!(await desk.stored()).includes(invite.code.toLowerCase().slice(3).replace(/-/g,"")));
  await b.p.reload(); await b.remaining(300,50);
  await b.$("#device-probe").click();
  await b.p.getByText(/已连通，可刷新余额/).waitFor();
  await b.remaining(300,50);

  const c=await open(390);
  await c.activate(invite.code);await c.reject();
  assert.equal(calls.at(-1).state,"untrusted");
  await c.click("#close");await c.send("我想读一本小说");
  await c.p.getByText(/本网络余 29/).waitFor();
  assert.equal(calls.at(-1).signed,false);

  assert.equal((await admin({action:"device-remove",slot:grant.slot})).state,"removed");
  await a.click("#device-check");await a.reject();
  assert.equal(await a.$("#device-form").isVisible(),true);
  await b.click("#device-check");await b.remaining(300,50);
  await b.click("#device-forget");await b.click("#device-forget");
  await b.p.getByText("本机密钥已移除。").waitFor();
  assert.equal(await b.p.evaluate(()=>localStorage.getItem("qiyu-browser-v1")),null);
  const locked=await open(375,true);
  const fresh=await issue();
  const count=calls.length;
  await locked.activate(fresh.code);await locked.reject();
  assert.equal(calls.length,count);
  assert.ok((await admin({action:"devices"})).entries.find(r=>r.slot===fresh.slot)?.expires);
  assert.deepEqual(errors,[]);
};
