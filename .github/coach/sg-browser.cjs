// Run on a local copy only. All requests outside the copy are intercepted.
// Tests transport selection, never model quality or geographic connectivity.
const { launch }=require("../../learn/algorithms/scripts/test-utils.cjs");
const assert=require("node:assert/strict");
const base=new URL(process.argv[2]);
assert.equal(base.hostname,"127.0.0.1");
const fresh="https://qa-sg.dongqiyu.cn:10443",legacy="https://ai.dongqiyu.cn";
(async()=>{
  const browser=await launch();
  try{
    for(const width of [390,1240]){
      const ctx=await browser.newContext({viewport:{width,height:864},isMobile:width<500,hasTouch:width<500,locale:"zh-CN",serviceWorkers:"block"});
      const page=await ctx.newPage();
      const events=[],errors=[];
      page.on("pageerror",e=>errors.push(e.name));
      let mode="online";
      await ctx.route("**/*",async r=>{
        const req=r.request(),u=new URL(req.url());
        if(u.origin===base.origin&&req.method()==="GET")return r.continue();
        if(![fresh,legacy].includes(u.origin)||u.search||!["/v1/device","/v1/chat","/v1/explain"].includes(u.pathname)){
          errors.push("unexpected network");return r.abort();
        }
        const headers={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"Content-Type, X-Site-Device"};
        if(req.method()==="OPTIONS")return r.fulfill({status:204,headers});
        assert.equal(req.method(),"POST");
        const body=req.postDataJSON(),h=req.headers();
        assert.ok(!h.authorization&&!h.cookie&&!h.referer);
        const isProbe=u.pathname==="/v1/device",relay=u.origin===fresh;
        events.push([relay?"sg":"old",u.pathname]);
        if(isProbe){
          assert.deepEqual(body,{action:"probe"});assert.equal(h["x-site-device"],"probe");
          if(mode==="both-down"||mode==="sg-down"&&relay)return r.abort();
          if(mode==="legacy-worker"&&relay)return r.fulfill({status:503,headers,json:{state:"local"}});
          if(mode==="sg-timeout"&&relay){
            await new Promise(done=>setTimeout(done,5400));
            return r.abort().catch(()=>{});
          }
          if(mode==="denied"||mode==="limit")return r.fulfill({status:mode==="limit"?429:403,headers,json:{state:"local"}});
          if(mode==="delay")await new Promise(done=>setTimeout(done,200));
          return r.fulfill({headers,json:{state:"reachable",time:Date.now()}});
        }
        if(mode==="lost")return r.abort();
        return r.fulfill({headers,json:{state:"answer",via:"station",engine:"qwen35-4b",text:"测试回复",left:20,reset:Date.now()+45000}});
      });
      const go=async()=>{
        const target=new URL("chat/index.html#device",base).href;
        if(page.url()===target)await page.reload();
        else await page.goto(target);
        await page.waitForFunction(()=>!!window.siteDevice?.post);
        events.length=0;
      };
      const call=()=>page.evaluate(async()=>{
        try{return (await window.siteDevice.post("/v1/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"question":"什么是线性无关？","lang":"zh","turns":[]}'})).ok}
        catch{return false}
      });
      await go();
      assert.equal(await call(),true);assert.equal(await call(),true);
      assert.deepEqual(events,[["sg","/v1/device"],["sg","/v1/chat"],["sg","/v1/chat"]]);
      await go();mode="sg-down";await page.click("#device-probe");
      await page.locator("#device-status").getByText(/原有入口/).or(page.locator("#device-status").filter({hasText:/原有入口/})).first().waitFor();
      assert.equal(await call(),true);
      assert.deepEqual(events,[["sg","/v1/device"],["old","/v1/device"],["old","/v1/chat"]]);
      for(mode of ["legacy-worker","sg-timeout"]){
        await go();
        const before=Date.now();
        assert.equal(await call(),true);
        if(mode==="sg-timeout")assert.ok(Date.now()-before>=4850,"wait for real 5 s timeout");
        assert.deepEqual(events,[["sg","/v1/device"],["old","/v1/device"],["old","/v1/chat"]]);
      }
      events.length=0;mode="lost";assert.equal(await call(),false);
      assert.deepEqual(events,[["old","/v1/chat"]],"a lost reply on the cached old path cannot be replayed");
      await go();mode="lost";assert.equal(await call(),false);
      assert.deepEqual(events,[["sg","/v1/device"],["sg","/v1/chat"]]);
      mode="online";assert.equal(await call(),true);assert.equal(events[2][1],"/v1/device");
      for(mode of ["limit","denied","both-down"]){
        await go();assert.equal(await call(),false);
        assert.deepEqual(events,mode==="both-down"?[["sg","/v1/device"],["old","/v1/device"]]:[["sg","/v1/device"]]);
      }
      await go();mode="delay";
      assert.equal(await page.evaluate(async()=>{
        const ac=new AbortController(),options={method:"POST",body:"{}",signal:ac.signal,headers:{"Content-Type":"application/json"}};
        const send=()=>window.siteDevice.post("/v1/explain",options).then(()=>true,()=>false);
        const both=Promise.all([send(),send()]);setTimeout(()=>ac.abort(),40);
        return (await both).every(x=>!x);
      }),true);
      assert.deepEqual(events,[["sg","/v1/device"]]);
      assert.deepEqual(errors,[]);
      console.log("PASS",width,"cold, cache, safe failover, no replay, quota, authentication, both down, cancellation");
      await ctx.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
