// Real page and isolated history. Intercept all AI calls before they leave
// the browser. Use the production request decoders with synthetic answers.
const assert=require("node:assert/strict");
const {launch,path}=require("../../learn/algorithms/scripts/test-utils.cjs");
const {chatJob,chatTask}=require("./chat.mjs");
const courses=require("../../learn/ask/passages.json");
const catalog=new Map(courses.pages.flatMap(p=>p.items.map(it=>[
  p.id+"/"+it.id,{version:courses.edition,zh:it.topic+"\n"+it.text}
])));
const base=new URL(process.argv[2]||"http://127.0.0.1:8873/");
assert.ok(["localhost","127.0.0.1","dongqiyu829.github.io"].includes(base.hostname));
const wk=process.env.TOPIC_WEBKIT==="1", key="qiyu-chat-history-v1";
const legacy="我是本站的 AI 助手。本站在站主的设备上运行模型。Cloudflare 中转请求。";
const onTopic="发布日标记了模型何时推出，无法据此确定训练资料覆盖到哪一天。";
const mixed="你用的模型什么时候发布？知识库更新到哪一天？";
const stale="请判断这是谁写的小说。";
const bad="董骐与。";
const shift="换个话题，用三句话概括这本书。";
const named="请介绍一下你自己。";
const lesson="你是谁？请用投影解释核空间。";
const translation="Translate ‘who are you’ into French.";
const archive=(q,a,label)=>({q,label,body:a,answer:a,kind:"sent"});
async function flow(browser,width,locale){
  const ctx=await browser.newContext({locale,isMobile:width<600,hasTouch:width<600,
    viewport:{width,height:width<360?672:844},serviceWorkers:"block"});
  const calls=[],errors=[],seen=[];
  let text=onTopic,cloud=false,unavailable=false;
  await ctx.route("**/*",async route=>{
    if(await require("./probe-stub.cjs").handle(route,base.origin))return;
    const request=route.request(),url=new URL(request.url());
    if(request.method()==="GET" && url.origin===base.origin)return route.continue();
    if(url.origin!=="https://qa-sg.dongqiyu.cn:10443" || url.pathname!=="/v1/chat"){
      errors.push("unexpected "+request.method()+" "+url.pathname);return route.abort();
    }
    const headers={"Access-Control-Allow-Origin":base.origin,"Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST"};
    if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
    const input=request.postDataJSON(),job=chatJob(input,catalog),msg=job&&chatTask(job,"chat-v3");
    if(!msg)errors.push("unusable v3 payload");
    calls.push(input);
    seen.push(msg?.message);
    if(unavailable)return route.fulfill({headers,status:503,json:{state:"busy"}});
    return route.fulfill({headers,json:{state:"answer",via:cloud?"cloud":"station",
      engine:cloud?"gemma4":"qwen35-4b",left:10,reset:Date.now()+600000,
      text,turnsUsed:cloud?input.turns.length:msg?.turnsUsed,key:input.key}});
  });
  const page=await ctx.newPage(),$=s=>page.locator(s);
  page.setDefaultTimeout(wk?20000:12000);
  page.on("pageerror",e=>errors.push(e.message));
  const shot=async name=>{
    if(process.env.TOPIC_SHOTS)await page.screenshot({path:path.join(process.env.TOPIC_SHOTS,
      [base.hostname,wk?"wk":"edge",name,locale,width].join("-")+".png")});
  };
  const tidy=async()=>{
    assert.ok(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      ".reply,.controls,#messages,#thread,#compose,#ask,.calculator-reply,.plus-result"
    )].every(e=>!e.clientWidth||e.scrollWidth<=e.clientWidth+2)),"overflow");
  };
  const ask=async(q,count=1)=>{
    const n=calls.length,row=$(".reply").nth(await $(".reply").count());
    if(q)await $("#question").fill(q);
    await $("#submit").click();await row.waitFor();
    assert.equal(calls.length-n,count,q);
    assert.equal(await $("#direct").getAttribute("aria-pressed"),"false");
    await tidy();return row;
  };
  const reopen=async()=>{await $("#history").click();await $(".history-open").first().click();await $(".reply").last().waitFor();};
  const home=async q=>{
    await $("#guide-input").fill(q);await $("#guide-input").press("Enter");
    await $("#conversation .said").filter({hasText:q}).waitFor();
  };
  try{
    await page.goto(new URL("chat/",base).href);
    await $("#question:enabled").waitFor();
    const profile=await ask(named,0);
    assert.match(await profile.innerText(),/未发送问题|no request/);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    await ask("站主是谁？",0);
    const card=await ask("你用的是什么模型？",0);
    assert.equal(await card.locator("a").count(),2);
    assert.ok((await card.innerText()).includes("Qwen"));
    await shot("local");
    const answer=await ask("那它什么时候发布的？");
    assert.equal(calls.at(-1).turns.length,1);
    assert.match(calls.at(-1).turns[0][1],/Qwen/);
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/董骐与|Qiyu Dong/);
    assert.equal(await answer.locator(".reply-text").innerText(),onTopic);
    assert.doesNotMatch(await answer.locator(".source").innerText(),/参考|prior turn/);
    await $("#clear").click();
    text="这条船在向南航行。";
    const story="小船向南，接着讲故事。",prior=[[story,text]];
    await ask(story);
    await ask("你叫什么名字？",0);
    const next="那它要去哪里？";
    await ask(next);
    assert.deepEqual(calls.at(-1).turns,prior);
    await ask("你能做什么？",0);
    await $("#clear").click();await reopen();
    await ask("再写一段。");
    assert.deepEqual(calls.at(-1).turns,[...prior,[next,text]]);
    await $("#clear").click();
    text="A translation.";
    const quote="把“你是谁？请解释核空间。”翻成英文。";
    await ask(quote);
    assert.equal(calls.at(-1).key,undefined);
    assert.equal(calls.at(-1).turns.at(-1)[0],quote);
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/董骐与|Qwen|Qiyu/);
    await $("#clear").click();
    text=onTopic;
    const merge=await ask("为什么归并时能一次数出好几个逆序对？");
    assert.equal(calls.at(-1).key,"a06/read-12");
    assert.match(seen.at(-1).question,/跨区间逆序对/);
    assert.ok(await merge.locator("a[href$='#read-12']").count());
    await $("#clear").click();await reopen();
    await ask("再举个例子");
    assert.equal(calls.at(-1).key,"a06/read-8");
    await $("#clear").click();
    await ask("你是根据哪些条件判断的？");
    assert.equal(calls.at(-1).key,undefined);
    await $("#clear").click();
    await ask(lesson);
    assert.match(calls.at(-1).key,/^l06\//);
    assert.equal(JSON.parse(seen.at(-1).history).at(-1)[0],lesson);
    await $("#refs").uncheck();
    const released=await ask(mixed);
    assert.equal(calls.at(-1).key,undefined);
    assert.equal(calls.at(-1).turns.at(-1)[0],mixed);
    assert.equal(await released.locator(".reply-text").innerText(),onTopic);
    assert.equal(await released.locator(".ai-comment").count(),0);
    assert.equal(await released.locator(".model-sources a").count(),2);
    assert.ok(await released.locator(".model-sources a").first().isHidden());
    await released.locator(".model-sources summary").click();
    assert.match(await released.locator(".model-sources").innerText(),/Qwen/);
    await released.locator(".model-sources summary").click();
    await shot("mixed");
    text=legacy;
    const unexpected=await ask("为什么你的模型有时会答错？");
    assert.match(await unexpected.innerText(),/介绍|introduction/);
    assert.ok(await unexpected.locator(".reply-text").isHidden());
    await unexpected.locator("summary").first().click();
    assert.equal(await unexpected.locator(".reply-text").innerText(),legacy);
    text=bad;
    const suspect=await ask(stale);
    assert.ok(!JSON.stringify(calls.at(-1)).includes(legacy));
    assert.ok(await suspect.locator(".reply-text").isHidden());
    await shot("caution");
    text="新回答";
    await $("#clear").click();await reopen();
    assert.ok(await $(".reply").last().locator(".reply-text").isHidden());
    const retry=$(".reply").last().locator(".ask-model");
    assert.match(await retry.innerText(),/复核|recheck/i);
    const beforeRetry=calls.length;
    await retry.click();
    assert.equal(calls.length,beforeRetry);
    assert.equal(await $("#question").inputValue(),stale);
    await ask(null);
    assert.match(calls.at(-1).question,/独立复核|recheck/i);
    assert.equal(calls.at(-1).turns.at(-1)[0],stale);
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/董骐与|Cloudflare|站主的设备/);
    await ask("接着说。");
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/董骐与|Cloudflare|站主的设备/);
    await ask(shift);
    assert.deepEqual(calls.at(-1).turns,[]);
    await $("#clear").click();await reopen();
    await ask("再来一段。");
    assert.deepEqual(calls.at(-1).turns,[[shift,text]]);
    const initial=text;
    text="复核后的回答。";
    await $(".reply").last().locator(".ask-model").click();
    await ask(null);
    assert.equal(calls.at(-1).turns.at(-1)[0],"再来一段。");
    assert.match(calls.at(-1).question,/独立复核|recheck/i);
    assert.deepEqual(calls.at(-1).turns.slice(0,-1),[[shift,initial]]);
    await $("#clear").click();await reopen();
    await ask("接下来呢？");
    assert.deepEqual(calls.at(-1).turns,[[shift,initial],["再来一段。",text]]);
    for (const fail of [false,true]) {
      await $("#clear").click();
      text="旧回答里的错误假设。";
      const original=await ask("这是谁的作品？");
      await original.locator(".ask-model").click();
      assert.match(await $("#route-hint").innerText(),/同一模型|same model/);
      unavailable=fail;
      text=bad;
      const second=await ask(null);
      assert.doesNotMatch(JSON.stringify(calls.at(-1)),/错误假设/);
      assert.match(await second.locator(".source").innerText(),/AI 复核|AI recheck/);
      if(!fail)assert.equal(await second.locator(".ai-caution").count(),1);
      text="没有足够的信息。";
      unavailable=false;
      await ask("请再看看。");
      assert.deepEqual(calls.at(-1).turns,[]);
      await $("#clear").click();await reopen();
      await ask("还缺什么信息？");
      assert.deepEqual(calls.at(-1).turns,[["请再看看。",text]]);
    }
    await $("#clear").click();
    const more=await ask("你是谁？",0);
    const n=calls.length;
    await more.locator(".ask-model").click();
    assert.equal(calls.length,n);
    assert.equal(await $("#question").inputValue(),"你是谁？");
    text="A regular answer without the site owner's name.";
    const explicit=await ask(null);
    assert.equal(await explicit.locator(".reply-text").innerText(),text);
    assert.equal(calls.at(-1).turns.at(-1)[0],"你是谁？");
    text="Qui êtes-vous ?";
    await ask(translation);
    assert.equal(calls.at(-1).turns.length,1);
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/Qwen|Dong|董骐与/);
    cloud=true;text="My knowledge cutoff was early 2025.";
    const unverified=await ask("When was your model trained? What is your knowledge cutoff?");
    assert.match(await unverified.locator(".source").innerText(),/Gemma 4/);
    assert.ok(await unverified.locator(".reply-text").isHidden());
    assert.ok(await unverified.locator(".model-sources a").first().isVisible());
    await shot("cloud");
    const count=calls.length;
    const existing=JSON.stringify([{id:"a".repeat(24),time:Date.now(),title:"Legacy chat",local:false,refs:false,
      rows:[archive("你是谁？",legacy,"站主设备 · 助手介绍"),archive(stale,bad,"站主设备 · Qwen3.5 4B")]}]);
    await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,existing]);
    await page.reload();await $("#question:enabled").waitFor();await reopen();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),existing);
    assert.equal(await $(".reply").count(),2);
    assert.ok((await $(".reply").first().innerText()).includes(legacy));
    assert.equal(calls.length,count);
    await ask("继续说说这段故事。");
    assert.deepEqual(calls.at(-1).turns,[]);
    cloud=false;text=onTopic;
    await page.goto(new URL("#ask",base).href);
    await $("#coach-toggle").waitFor();
    const k=calls.length;
    await home(named);
    await home(mixed);
    assert.match(await $("#conversation").innerText(),/模型卡/);
    assert.match(await $("#conversation").innerText(),/未发送问题/);
    await home(quote);
    assert.doesNotMatch(await $("#conversation").innerText(),/Qwen|董骐与/);
    await home(lesson);
    assert.ok(await $("#conversation a[href*='06-inverse-rank-nullspace.html#']").count()>0);
    await $("#coach-toggle").click();
    await home("What model do you use?");
    assert.equal(await $("#conversation .refs a").count(),2);
    assert.equal(calls.length,k);
    await home(mixed);await $("#conversation .calculator-reply strong").waitFor();
    assert.equal(calls.length,k+1);
    assert.equal(calls.at(-1).turns.length,1);
    assert.equal(calls.at(-1).turns[0][0],mixed);
    assert.ok((await $("#conversation").innerText()).includes(text));
    assert.ok(await $("#conversation .model-sources a").first().isHidden());
    await $("#conversation .model-sources summary").click();
    assert.ok(await $("#conversation .model-sources a").first().isVisible());
    await $("#conversation .model-sources summary").click();
    await tidy();await shot("home");
    await $("#guide-direct").click();
    await home("你是谁？");await $("#conversation .calculator-reply strong").waitFor();
    assert.equal(calls.length,k+2);
    assert.equal(calls.at(-1).turns[0][0],"你是谁？");
    assert.deepEqual(errors,[]);
    console.log(width,locale,"profile, follow-up, mixed notes, quotations, context, old history, direct, home, cloud OK",calls.length,"mock requests");
  }catch(e){
    await shot("error");
    console.error("Width",width,locale,"calls",calls.length,errors, "latest payload",JSON.stringify(calls.at(-1))?.slice(0,230));
    throw e;
  }finally{await ctx.close();}
}
(async()=>{
  const browser=wk?await require("playwright").webkit.launch({headless:true}):await launch();
  try{for(const [w,lang] of [[390,"zh-CN"],[320,"en-US"],[1280,"zh-CN"]])await flow(browser,w,lang);}
  finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
