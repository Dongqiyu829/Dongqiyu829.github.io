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
  const connect=async(feature,hold)=>{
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
      if(frame.type==="probe")return reply({type:"here"});
      frames.push(frame);
      if(frame.type==="chat" && hold) return hold(reply);
      reply({text:frame.question==="fail"?"SKIP":frame.type==="chat"?"豆包，晚安。":"生成保证存在，线性无关保证在给定基下的坐标唯一。"});
    }));
    s.send(JSON.stringify({type:"ready",feature,engine:"qwen35-9b",build:3,ac:true}));await ready;
    assert.equal((await(await post("pair",{action:"selfcheck"},auth)).json()).state,"verified");
    return frames;
  };
  return {post,send,admin,connect,desk,mf,endpoint};
};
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
