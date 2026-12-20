// Local workerd + SQLite/WebSocket. No production connections, chat logs or model downloads.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {build}=require("esbuild");
const {Miniflare,convertV4MiniflareOptions}=require("miniflare");
const {randomBytes,createHash}=require("node:crypto");
const {mkdtempSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const path=require("node:path");
const digest=s=>createHash("sha256").update(s).digest("hex");
const origin="https://dongqiyu829.github.io";
const edition=require("../../learn/ask/passages.json").edition;
const lesson={lang:"zh",edition,mode:"ask",key:"l06/kernel",question:"啥叫做核空间？用通俗易懂的方式解释解释"};
const chat={lang:"zh",question:"给它写一句晚安台词",turns:[["猫叫豆包","你好豆包！"]]};
const harness=async (t)=>{
  const compiled=await build({stdin:{resolveDir:__dirname,contents:
    'import app,{StudyDesk as Parent} from "./worker.mjs";'+
    'export class StudyDesk extends Parent { '+
    'fixture(change) {const d=this.day(); this.kv.put("counts",{...d,...change});}'+
    'async stored(){return JSON.stringify([...(await this.ctx.storage.list())]);}'+
    'expire(){const k="browser-grants-v1";this.kv.put(k,this.kv.get(k).map(r=>r.expires?{...r,expires:1}:r))}'+
    'constructor(ctx,env){ super(ctx,{...env,AI:{ run:async(model,r)=>{'+
    'const q=r.messages.at(-1).content;'+
    'if (q==="daily") throw Object.assign(Error(),{code:3036});'+
    'if (q==="busy") throw Object.assign(Error(),{status:429,code:3040});'+
    'if (q==="partial") return {choices:[{finish_reason:"length",message:{content:"partial text"}}]};'+
    'if (q==="invalid") return {response:"https://example.org"};'+
    'if (q==="给它写一句晚安台词" && (r.messages.map(m=>m.role).join("/")!=="system/user/assistant/user"||r.messages[1].content!=="猫叫豆包")) throw Error("lost context");'+
    'return {response:"核心是把所有被映射到零的输入放在一起。晚安，豆包！",usage:{prompt_tokens:81,completion_tokens:13}};'+
    '}}});}}; export default {fetch:(req,env)=>app.fetch(req,{...env,BURST:{limit:async()=>({success:true})}})};'},
    bundle:true,platform:"browser",external:["cloudflare:workers"],format:"esm",write:false});
  const dir=mkdtempSync(path.join(tmpdir(),"chat-test-")),owner=randomBytes(32).toString("hex"),key=randomBytes(32).toString("hex");
  const mf=new Miniflare({...convertV4MiniflareOptions({name:"chat-local",script:compiled.outputFiles[0].text,
    modules:true,compatibilityDate:"2026-11-15",host:"127.0.0.1",port:0,bindings:{SERVER_KEY:owner},
    durableObjects:{GUIDE:{className:"StudyDesk",useSQLite:true}},cf:false,durableObjectsPersist:dir,
    outboundService:()=>{throw Error("test must stay offline");}}),resourcePersistencePath:dir,telemetry:{enabled:false},enableDevRegistry:false});
  t.after(async()=>{await mf.dispose();rmSync(dir,{force:true,recursive:true});});
  await mf.ready;
  const ns=await mf.getDurableObjectNamespace("GUIDE");
  const desk=ns.get(ns.idFromName("public-study-v1"));
  const endpoint="http://localhost/v1/";
  const post=(name,obj,headers={Origin:origin})=>mf.dispatchFetch(endpoint+name,{
    method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(obj)
  });
  const send=async(obj=chat)=>await(await post("chat",obj)).json();
  const admin=async(data={action:"status"})=>(await post("owner",data,{Authorization:"Bearer "+owner})).json();
  const connect=async(feature,hold,expected="verified",onProbe)=>{
    const auth={Authorization:"Bearer "+key};
    await admin({action:"invite",fingerprint:digest(key).slice(0,16)});
    assert.equal((await(await post("pair",{action:"register"},auth)).json()).state,"paired");
    const s=(await mf.dispatchFetch(endpoint+"node",{headers:{Upgrade:"websocket",...auth}})).webSocket;
    const frames=[];s.accept();
    const ready=new Promise(ok=>s.addEventListener("message",({data})=>{
      if(data==="ready")return ok();
      if(!data.startsWith("{"))return;
      const frame=JSON.parse(data);
      const reply=x=>s.send(JSON.stringify({id:frame.id,...x}));
      if(frame.type==="probe") {
        if(onProbe && frames.verified)return onProbe(()=>reply({type:"here"}),s,frame.id);
        return reply({type:"here"});
      }
      frames.push(frame);
      if(frame.type==="chat" && hold) return hold(reply);
      reply({text:frame.question==="fail"?"SKIP":frame.type==="chat"?"豆包，晚安。":"生成保证存在，线性无关保证在给定基下的坐标唯一。"});
    }));
    s.send(JSON.stringify({type:"ready",feature,engine:"qwen35-9b",build:3,ac:true}));await ready;
    assert.equal((await(await post("pair",{action:"selfcheck"},auth)).json()).state,expected);
    Object.defineProperties(frames,{
      verified:{value:expected==="verified"},
      ping:{value:()=>new Promise(resolve=>{
        function pong({data}){if(data==="pong"){s.removeEventListener("message",pong);resolve()}}
        s.addEventListener("message",pong);s.send("ping");
      })}
    });
    return frames;
  };
  return {post,send,admin,connect,desk,mf,endpoint};
};
test("Fresh verified v3 extends the probe only. Timings stay on the owner endpoint", {timeout:15000},async t=>{
  const {admin,send,connect,post,desk}=await harness(t);
  const diag=()=>admin({action:"diagnostics"});
  assert.equal((await post("owner",{action:"diagnostics"},{})).status,403);
  assert.equal((await post("owner",{action:"diagnostics"})).status,404);
  const ids=[];
  const frames=await connect("chat-v3",undefined,"verified",(here,s,id)=>{
    ids.push(id);
    s.send(JSON.stringify({type:"here",id:"invalid-receipt"}));
    setTimeout(()=>{here();here()},2100);
  });
  await frames.ping();
  const r=await send();
  assert.equal(r.via,"station");assert.equal(r.left,29);
  assert.equal(frames.filter(x=>x.type==="chat").length,1);
  assert.ok(!("recent" in r) && !("probeMs" in r));
  const {policy,recent}=await diag();
  assert.equal(policy,"probe-c2");
  assert.equal(recent[0].kind,"selfcheck");assert.equal(recent[0].probeMs,1800);
  assert.equal(recent[1].outcome,"unmatched-id");
  const last=recent.at(-1);
  assert.equal(last.kind,"chat");assert.equal(last.probeMs,3000);
  assert.equal(last.answerAgeMs,null);
  assert.equal(last.outcome,"answered");
  assert.ok(last.heartMs>=0 && last.heartMs<=45000);
  assert.ok(last.hereMs>=1800 && last.hereMs<3000);
  assert.ok(last.hereMs<=last.dispatchMs && last.dispatchMs<=last.sentMs && last.sentMs<=last.replyMs);
  assert.equal((await admin()).nodeRetryAt,null);
  for(const x of [ids[0],"invalid-receipt",chat.question,chat.turns[0][0],r.text]){
    assert.ok(!(await desk.stored()).includes(x));
    assert.ok(!JSON.stringify(recent).includes(x));
  }
});
test("A verified v3 reply extends only the next fresh probes on its own connection", {timeout:18000},async t=>{
  const {admin,send,connect,desk}=await harness(t);
  let count=0;
  const frames=await connect("chat-v3",undefined,"verified",here=>{
    if(++count===1)here();else setTimeout(here,2403);
  });
  const first=await send();
  assert.equal(first.via,"station");
  await desk.fixture({chatNodeAfter:0});
  const next=await send();
  assert.equal(next.via,"station");assert.equal(next.left,28);
  assert.equal(frames.filter(x=>x.type==="chat").length,2);
  const {recent}=await admin({action:"diagnostics"});
  const [check,initial,extended]=recent;
  assert.equal(check.kind,"selfcheck");
  assert.equal(initial.probeMs,1800);assert.equal(initial.answerAgeMs,null);
  assert.equal(extended.heartMs,null);assert.equal(extended.probeMs,3000);
  assert.equal(extended.answerAgeMs,extended.at-initial.at-initial.endMs);
  assert.ok(extended.hereMs>=1800 && extended.hereMs<3000);
  assert.equal(extended.outcome,"answered");
  assert.ok(!("answerAgeMs" in next) && !("lastAnswerAt" in next));
  const state=await admin();
  assert.equal(state.chat.gpuAnswers,2);assert.equal(state.chat.cloud,0);
  assert.ok(!("lastAnswerAt" in state) && !("answerAgeMs" in state));
  assert.ok(!(await desk.stored()).includes("lastAnswerAt"));
  await connect("chat-v3");
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await send()).via,"station");
  const replaced=(await admin({action:"diagnostics"})).recent.at(-1);
  assert.equal(replaced.probeMs,1800);assert.equal(replaced.answerAgeMs,null);
});
test("Invalid chat output and a cloud answer cannot refresh the v3 window",async t=>{
  const {admin,send,connect,desk}=await harness(t);
  await connect("chat-v3");
  assert.equal((await send({...chat,question:"fail"})).via,"cloud");
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await send()).via,"station");
  const recent=(await admin({action:"diagnostics"})).recent;
  assert.equal(recent.at(-2).outcome,"invalid-result");
  assert.equal(recent.at(-1).probeMs,1800);assert.equal(recent.at(-1).answerAgeMs,null);
});
test("Delayed here is observable after timeout and cannot reopen the pending slot", {timeout:14000},async t=>{
  const {admin,send,connect}=await harness(t);
  let delayed;
  const frames=await connect("chat-v3",undefined,"verified",here=>{delayed=here});
  const r=await send();assert.equal(r.via,"cloud");assert.equal(r.left,29);
  const before=await admin();
  assert.ok(before.nodeRetryAt>Date.now());assert.equal(before.fallbacks,1);
  delayed();
  let recent;
  for(let n=0;n<50;n++){
    recent=(await admin({action:"diagnostics"})).recent;
    if(recent.at(-1)?.outcome==="late-here")break;
    await new Promise(r=>setTimeout(r,20));
  }
  const [expired,late]=recent.slice(-2);
  assert.equal(expired.probeMs,1800);assert.equal(expired.heartMs,null);
  assert.equal(expired.outcome,"probe-timeout");
  assert.equal(late.outcome,"late-here");assert.ok(late.hereMs>=expired.endMs);
  assert.equal(frames.filter(x=>x.type==="chat").length,0);
  assert.deepEqual((await admin()).chat,before.chat);
  assert.equal((await admin()).nodeRetryAt,before.nodeRetryAt);
  await admin({action:"revoke"});
  assert.deepEqual((await admin({action:"diagnostics"})).recent,[]);
});
test("four cloud pairs, two on v3, published citations only, shared hard ceiling",async t=>{
  const {post,send,admin,desk,connect}=await harness(t);
  const note={lang:"zh",key:"l06/kernel",edition,question:"这就是整个纵轴吗？",
    turns:[["第一句","您好"],["第二句","你好"],["映射","投影"],["核空间","原点"]]};
  for(const payload of [{...note,key:"missing"},{...note,edition:"stale"},{...note,passage:"fake"}])
    assert.equal((await post("chat",payload)).status,400);
  const cloud=await send(note);
  assert.equal(cloud.turnsUsed,4);assert.equal(cloud.key,note.key);
  await desk.fixture({cloud:95,chatCloud:60});
  assert.equal((await send(note)).via,"cloud");
  assert.equal((await send(note)).state,"budget");
  assert.equal((await(await post("explain",lesson)).json()).state,"budget");
  const v3=await connect("chat-v3");
  const local=await send(note);
  assert.equal(local.turnsUsed,2);assert.equal(local.via,"station");
  assert.deepEqual(JSON.parse(v3.at(-1).history),note.turns.slice(-2));
  assert.match(v3.at(-1).question,/被送到零/);
  assert.equal((await admin()).cloud,96);
  assert.doesNotMatch(await desk.stored(),/整个纵轴|第一句|被送到零/);
});
test("A short local reference is rejected, the public anchor reaches the paired node",async t=>{
  const {post,send,connect}=await harness(t);
  const v3=await connect("chat-v3");
  const numeric={lang:"zh",edition,question:"为什么可以一次计数？",turns:[]};
  assert.equal((await post("chat",{...numeric,key:"a06/12"})).status,400);
  const full=await send({...numeric,key:"a06/read-12"});
  assert.equal(full.key,"a06/read-12");
  assert.equal(full.via,"station");
  assert.match(v3.at(-1).question,/跨区间逆序对/);
});
test("one GPU, a second network goes directly to cloud, no same-visitor queue",async t=>{
  const {send,admin,desk,connect}=await harness(t);
  let signal,reply;
  const started=new Promise(resolve=>signal=resolve);
  await connect("chat-v3",fn=>{reply=fn;signal()});
  const gpu=send();
  await started;
  assert.equal((await admin()).nodeBusy,true);
  assert.equal((await send()).state,"busy");
  const cloud=await desk.explain(digest("visitor-two"),chat,true);
  assert.equal(cloud.via,"cloud");
  reply({text:"晚安，豆包！"});
  assert.equal((await gpu).via,"station");
  assert.equal((await admin()).nodeBusy,false);
  assert.equal((await admin()).chat.accepted,2);
});
test("chat only accepts bounded messages, never mixes with study or stores text",async t=>{
  const {post,send,admin,desk,mf,endpoint}=await harness(t);
  for(const obj of [null,[],{},lesson,{...chat,system:"x"},{...chat,lang:"fr"},{...chat,turns:[["x"]]},
    {...chat,turns:Array(5).fill(["a","b"])}, {...chat,turns:[["x","api_key=exposure"]]},
    ...["","<start_of_turn>","私密 mail@example.org","hf_"+"x".repeat(44)," ".repeat(4),"a".repeat(401),
      "手机 132 0000 0000","123456789", "Bearer "+randomBytes(20).toString("hex"),"x".repeat(5000)].map(question=>({...chat,question}))])
    assert.equal((await post("chat",obj)).status,400);
  assert.equal((await post("chat",chat,{Origin:"https://other.invalid"})).status,403);
  assert.equal((await post("explain",chat)).status,400);
  const pre=await mf.dispatchFetch(endpoint+"chat",{method:"OPTIONS",headers:{Origin:origin}});
  assert.equal(pre.status,204);
  const raw=await post("chat",chat);
  assert.equal(raw.headers.get("Cache-Control"),"private, no-store");
  const result=await raw.json();
  assert.equal(result.via,"cloud");assert.equal(result.left,29);assert.equal(result.cached,false);
  assert.equal(result.engine,"gemma4");assert.equal((await send()).left,28);
  assert.equal((await send({...chat,question:"partial"})).truncated,true);
  assert.equal((await send({...chat,question:"invalid"})).state,"local");
  assert.deepEqual((await admin()).measured,{calls:2,input:162,output:26});
  const saved=JSON.stringify(await desk.stored());
  assert.doesNotMatch(saved,/给它|豆包|晚安|invalid|partial|127\.0\.0\.1/);
  for(let i=4;i<30;i++)assert.equal((await send()).left,29-i);
  assert.equal((await send()).state,"limit");
  assert.equal((await(await post("explain",lesson)).json()).left,4);
  await desk.fixture({chatCloud:72,cloud:72,chatVisitors:{}});
  assert.equal((await send()).state,"budget");
  assert.equal((await(await post("explain",lesson)).json()).via,"cloud");
});
test("v2 stays course-only, v3 receives bounded chat, cloud 429 or exhaustion never disables ready GPU",async t=>{
  const {send,admin,desk,connect}=await harness(t);
  const v2=await connect("qa-v2");
  assert.equal((await send()).via,"cloud");assert.equal(v2.length,1);
  assert.equal((await send({...chat,question:"busy"})).state,"throttled");
  assert.equal((await send()).left,28);
  await desk.fixture({retryCloud:0});
  assert.equal((await send({...chat,question:"daily"})).state,"daily");
  assert.equal((await send()).state,"daily");
  const v3=await connect("chat-v3"),count=(await admin()).cloud;
  const first=await send();
  assert.equal(first.via,"station");assert.equal(first.left,26);assert.equal(first.engine,"qwen35-9b");
  const frame=v3.at(-1);assert.equal(frame.type,"chat");
  assert.deepEqual(Object.keys(frame).sort(),["history","id","lang","question","type"]);
  assert.deepEqual(JSON.parse(frame.history),chat.turns);
  assert.equal((await send()).state,"cooldown");
  assert.equal((await admin()).cloud,count);
  await desk.fixture({chatNodeAfter:0,chatCloud:72,cloud:96});
  assert.equal((await send()).via,"station");
  await desk.fixture({chatNodeAfter:0,chatWindow:Array(6).fill(Date.now())});
  assert.equal((await send()).state,"cooldown");
  await desk.fixture({chatNodeAfter:0,chatWindow:[],chatCloud:0,cloud:0,cloudSpent:false});
  const before=(await admin()).chat;
  const back=await send({...chat,question:"fail"});
  assert.equal(back.via,"cloud");assert.equal(back.left,24);
  const after=(await admin()).chat;
  assert.equal(after.node,before.node+1);assert.equal(after.cloud,before.cloud+1);
  assert.equal(after.gpuAnswers,2);
  await desk.fixture({chatNode:90,node:90});
  assert.equal((await send()).via,"cloud");
  await admin({action:"pause"});assert.equal((await send()).state,"paused");
});

async function makeDevice(post) {
  const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
  const pub=Buffer.from(await crypto.subtle.exportKey("raw",pair.publicKey)).toString("base64url");
  async function header(path,data,time=Date.now()) {
    const nonce=randomBytes(16).toString("hex");
    const bytes=Buffer.from(["qiyu-device-v1","POST","/v1/"+path,time,nonce,JSON.stringify(data)].join("\n"));
    const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},pair.privateKey,bytes);
    return {Origin:origin,"X-Site-Device":["v1",time,nonce,pub,Buffer.from(sig).toString("base64url")].join(".")};
  }
  const use=async(path,data)=> (await post(path,data,await header(path,data))).json();
  return {id:digest(pub),header,use,check:()=>use("device",{action:"check"}),
    claim:code=>use("device",{action:"activate",code})};
}
test("Mobile connection probe uses the same preflight and never grants access or runs a model",async t=>{
  const {admin,post,desk,mf,endpoint}=await harness(t);
  const headers={Origin:origin,"X-Site-Device":"probe"};
  const data={action:"probe"};
  const initial=await desk.stored();
  const res=await post("device",data,headers);
  assert.equal(res.status,200);
  assert.match(res.headers.get("Cache-Control"),/no-store/);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"),origin);
  const reply=await res.json();
  assert.deepEqual(Object.keys(reply).sort(),["state","time"]);
  assert.equal(reply.state,"reachable");
  assert.ok(Math.abs(Date.now()-reply.time)<5000);
  for(const [path,body,h] of [
    ["device",data,{...headers,Origin:"https://invalid.example"}],
    ["device",data,{Origin:origin}],
    ["device",{...data,code:"a".repeat(32)},headers],
    ["device",{action:"check"},headers],["device",{action:"activate",code:"0".repeat(32)},headers],
    ["explain",lesson,headers],["chat",chat,headers]
  ])assert.equal((await post(path,body,h)).status,403);
  assert.equal(await desk.stored(),initial);
  const stream=async (parts,h=headers)=>{
    const body=new ReadableStream({start(c){
      for(const part of parts)c.enqueue(typeof part==="string"?Buffer.from(part):part);
      c.close();
    }});
    return mf.dispatchFetch(endpoint+"device",{method:"POST",headers:{"Content-Type":"application/json",...h},body,duplex:"half"});
  };
  const json=JSON.stringify(data);
  assert.equal((await stream([json.slice(0,4),json.slice(4)," ".repeat(1024-json.length)])).status,200);
  assert.equal((await stream([json,"界".repeat(336)])).status,400);
  assert.equal((await stream(['{"action":"',Buffer.from([0xff]),'"}'])).status,400);
  assert.equal((await stream([])).status,400);
  const user=await makeDevice(post),code=randomBytes(16).toString("hex");
  const issued=await admin({action:"device-invite",digest:digest("qiyu-invite-v1|"+code)});
  const claim={action:"activate",code};
  const activated=await stream([JSON.stringify(claim)],await user.header("device",claim));
  assert.equal((await activated.json()).slot,issued.slot);
  assert.equal((await user.check()).chat,300);
});
test("Browser invite is single-use, expires, and is independent of server pairing",async t=>{
  const {admin,post,desk,connect}=await harness(t);
  await connect("chat-v3");
  const a=await makeDevice(post),b=await makeDevice(post);
  const code=randomBytes(16).toString("hex"), invite={action:"device-invite",digest:digest("qiyu-invite-v1|"+code)};
  assert.equal((await post("owner",invite)).status,404);
  assert.equal((await a.check()).state,"untrusted");
  assert.equal((await post("device",{action:"activate",code})).status,403);
  assert.equal((await a.use("device",{action:"device-grant",id:a.id})).state,"untrusted");
  const receipt=await admin(invite);
  assert.equal(receipt.state,"issued");
  assert.equal((await admin(invite)).state,"duplicate");
  assert.equal((await a.claim(randomBytes(16).toString("hex"))).state,"untrusted");
  const race=await Promise.all([a.claim(code),b.claim(code)]);
  assert.deepEqual(race.map(x=>x.state).sort(),["active","untrusted"]);
  const [win,lose]=race[0].state==="active"?[a,b]:[b,a];
  assert.equal((await win.check()).slot,receipt.slot);
  assert.equal((await lose.check()).state,"untrusted");
  assert.equal((await win.claim(code)).state,"active");
  const list=await admin({action:"devices"});
  assert.equal(list.entries.length,1);
  assert.ok(!JSON.stringify(list).includes(invite.digest));
  const saved=await desk.stored();
  assert.ok(!saved.includes(code)&&!saved.includes(invite.digest));
  assert.equal((await admin({action:"device-remove",slot:receipt.slot})).state,"removed");
  assert.equal((await win.use("chat",chat)).state,"untrusted");
  assert.equal((await win.claim(code)).state,"untrusted");
  const retired=randomBytes(16).toString("hex");
  await admin({...invite,digest:digest("qiyu-invite-v1|"+retired)});
  await desk.expire();
  assert.equal((await b.claim(retired)).state,"untrusted");
  assert.equal((await admin({action:"devices"})).entries.length,0);
  const status=await admin();
  assert.ok(status.connected&&status.paired&&status.verified);
  assert.equal(status.chat.accepted,0);
});
test("Only a current signed request for its path and payload can spend a device allowance",async t=>{
  const {admin,post,desk,send}=await harness(t);
  const a=await makeDevice(post),b=await makeDevice(post);
  const list=await admin({action:"device-grant",id:a.id});
  assert.equal(list.state,"active");
  assert.equal((await admin({action:"device-grant",id:a.id})).slot,list.slot);
  assert.equal((await b.use("chat",chat)).state,"untrusted");
  assert.equal((await post("chat",chat,{Origin:origin,"X-Site-Device":"true"})).status,403);
  assert.equal((await post("chat",{...chat,scope:"device"})).status,400);
  const h=await a.header("chat",chat);
  assert.equal((await post("chat",chat,{...h,Origin:"https://untrusted.invalid"})).status,403);
  assert.equal((await post("chat",{...chat,question:"another"},h)).status,403);
  assert.equal((await post("explain",chat,h)).status,403);
  assert.equal((await post("chat",chat,await a.header("chat",chat,Date.now()-300000))).status,403);
  const first=await (await post("chat",chat,h)).json();
  assert.equal(first.scope,"device");assert.equal(first.left,299);
  assert.equal((await (await post("chat",chat,h)).json()).state,"untrusted");
  assert.equal((await send()).left,29);
  assert.equal((await a.use("explain",lesson)).left,49);
  assert.equal((await (await post("explain",lesson)).json()).left,4);
  const status=await a.check();
  assert.deepEqual([status.chat,status.lesson,status.limits.chat,status.limits.lesson],[299,49,300,50]);
  assert.equal((await admin()).cloud,4);
  assert.doesNotMatch(await desk.stored(),/私密|猫叫|投影|晚安|hello/i);
});
test("300 chats and 50 lessons per browser. Preserve station cooling, daily cloud limits and ordinary access",async t=>{
  const {admin,desk,post,connect,send}=await harness(t);
  const dev=await makeDevice(post),other=await makeDevice(post);
  for (const x of [dev,other])await admin({action:"device-grant",id:x.id});
  const frames=await connect("chat-v3");
  const key="device:"+dev.id;
  await desk.fixture({node:120,chatNode:90,cloud:96,chatCloud:72,chatVisitors:{[key]:299},visitors:{[key]:49}});
  assert.equal((await send()).state,"budget");
  let answer=await dev.use("chat",chat);
  assert.deepEqual([answer.via,answer.scope,answer.limit,answer.left],["station","device",300,0]);
  assert.equal((await dev.use("chat",chat)).state,"limit");
  assert.equal((await other.use("chat",chat)).state,"cooldown");
  await desk.fixture({chatNodeAfter:0});
  answer=await dev.use("explain",lesson);
  assert.deepEqual([answer.via,answer.limit,answer.left],["station",50,0]);
  assert.equal((await dev.use("explain",lesson)).state,"limit");
  const untouched=await other.check();
  assert.deepEqual([untouched.chat,untouched.lesson],[300,50]);
  assert.equal((await admin()).cloud,96);
  assert.deepEqual((await admin()).trustedNode,{chat:1,lesson:1});
  assert.equal(frames.length,3);
  assert.ok(!JSON.stringify(frames).includes(dev.id));
  await desk.fixture({day:0});
  assert.equal((await dev.check()).chat,300);assert.equal((await dev.check()).lesson,50);
  assert.equal((await send()).left,29);
});

test("Exhausted visitor pools, bounded station restart and revoked key replay",async t=>{
  const {admin,post,connect,desk,send}=await harness(t);
  const a=await makeDevice(post);
  const visitor=await admin({action:"device-grant",id:a.id});
  const formatted="DQ-"+randomBytes(16).toString("hex").match(/.{4}/g).join("-");
  assert.equal((await post("chat",{...chat,question:formatted})).status,400);
  assert.equal((await post("explain",{...lesson,question:"解释核空间 "+formatted})).status,400);
  const initial=await a.header("chat",chat);
  assert.equal((await(await post("chat",chat,initial)).json()).left,299);
  assert.equal((await admin({action:"device-remove",slot:visitor.slot})).state,"removed");
  await admin({action:"device-grant",id:a.id});
  assert.equal((await(await post("chat",chat,initial)).json()).state,"untrusted");
  for(let i=0;i<30;i++)assert.equal((await send()).left,29-i);
  for(let i=0;i<5;i++)assert.equal((await(await post("explain",lesson)).json()).left,4-i);
  assert.equal((await send()).state,"limit");
  assert.equal((await(await post("explain",lesson)).json()).state,"limit");
  await desk.fixture({node:120,chatNode:90,cloud:96,chatCloud:72});
  await connect("chat-v3");
  assert.equal((await admin()).reserveChecks,1);
  const used=await a.use("chat",chat);
  assert.deepEqual([used.via,used.left],["station",298]);
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await a.use("explain",lesson)).left,49);
  assert.equal((await admin()).cloud,96);
  await desk.fixture({reserveChecks:5});
  await connect("chat-v3");
  assert.equal((await admin()).reserveChecks,6);
  const blocked=await connect("chat-v3",null,"unavailable");
  assert.deepEqual(blocked,[]);
  assert.equal((await admin()).verified,false);
  assert.equal((await admin()).cloud,96);
});

test("Ordinary station access stays available after device usage, chat cloud cap and credential checks",async t=>{
  const {admin,post,mf,endpoint,connect,desk,send}=await harness(t);
  const a=await makeDevice(post);
  const preflight=await mf.dispatchFetch(endpoint+"device",{method:"OPTIONS",headers:{Origin:origin}});
  assert.equal(preflight.status,204);
  assert.match(preflight.headers.get("Access-Control-Allow-Headers"),/X-Site-Device/i);
  const outsider=await mf.dispatchFetch(endpoint+"device",{method:"OPTIONS",headers:{Origin:"https://invalid.example"}});
  assert.equal(outsider.status,403);
  await admin({action:"device-grant",id:a.id});
  const pub={...lesson,mode:"teach"};
  delete pub.question;
  assert.equal((await a.use("explain",pub)).left,49);
  const copy=await a.use("explain",pub);
  assert.ok(copy.cached);
  assert.equal(copy.left,49);
  assert.equal((await (await post("explain",pub)).json()).left,5);
  await desk.fixture({chatCloud:72,cloud:72});
  assert.equal((await a.use("chat",chat)).state,"budget");
  assert.equal((await a.check()).chat,300);
  await connect("chat-v3");
  await desk.fixture({node:118,chatNode:89,cloud:96});
  assert.equal((await a.use("chat",chat)).via,"station");
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await a.use("explain",lesson)).via,"station");
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await send()).via,"station");
  assert.equal((await (await post("explain",lesson)).json()).via,"station");
  await desk.fixture({chatNodeAfter:0});
  assert.equal((await send()).state,"budget");
  assert.equal((await (await post("explain",lesson)).json()).state,"budget");
  assert.equal((await admin()).cloud,96);
});

test("At most 32 invite or browser entries. Expired invites free up their slots",async t=>{
  const {admin,desk}=await harness(t);
  const invite=()=>admin({action:"device-invite",digest:randomBytes(32).toString("hex")});
  for(let i=0;i<32;i++)assert.equal((await invite()).state,"issued");
  assert.equal((await invite()).state,"full");
  const records=await admin({action:"devices"});
  assert.equal(records.entries.length,32);
  assert.equal((await admin({action:"device-remove",slot:records.entries[0].slot})).state,"removed");
  assert.equal((await invite()).state,"issued");
  await desk.expire();
  assert.equal((await invite()).state,"issued");
  assert.equal((await admin({action:"devices"})).entries.length,1);
});

// Opt in to a real browser with a local site + workerd. No live model requests.
if(process.env.SITE_DEVICE_TEST) {
  test("Trusted browser registration, cross-page allowances and revocation",async t=>{
    await require("./device-browser.cjs")(t,await harness(t),process.env.SITE_DEVICE_TEST);
  });
}
