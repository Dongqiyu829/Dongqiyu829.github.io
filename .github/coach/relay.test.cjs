const test=require("node:test"),assert=require("node:assert/strict");
const {createHash,createHmac,generateKeyPairSync,randomBytes,sign}=require("node:crypto");
const {relayPeer,useStationProof}=require("./relay.mjs");
const sha=x=>createHash("sha256").update(x).digest("hex");
const now=()=>Math.floor(Date.now()/1000);
const random=()=>randomBytes(32).toString("hex");
function makeSigner(){
  const key=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const {x,y}=key.publicKey.export({format:"jwk"});
  const pinned=Buffer.concat([Buffer.from([4]),Buffer.from(x,"base64url"),Buffer.from(y,"base64url")]).toString("base64url");
  return {pinned,seal:(value)=>sign("sha256",Buffer.from(value),{key:key.privateKey,dsaEncoding:"ieee-p1363"}).toString("base64url")};
}
const stationKey=random();
function nodeProof(path,when=now(),key=stationKey){
  const nonce=randomBytes(16).toString("hex"),m=path==="/v1/node"?"GET":"POST";
  const proof=createHmac("sha256",Buffer.from(sha(key),"hex")).update(["qy-station-v1",m,path,when,nonce].join("\n")).digest("hex");
  return "Station1 "+when+"."+nonce+"."+proof;
}
function envelope(signer,{sec=now(),ip="192.0.2.9",path="/v1/chat",identity="",ticket="",bytes=Buffer.from("{}")}={}){
  const op=path==="/v1/node"?"GET":"POST";
  const sig=signer.seal(["qy-sg-v1",op,path,sec,ip,ticket,identity,sha(bytes)].join("\n"));
  const headers={"X-QA-Relay":"v1."+sec+"."+Buffer.from(ip).toString("base64url")+"."+sig};
  if(identity)headers["X-Site-Device"]=identity;
  if(ticket)headers.Authorization=ticket;
  const req=new Request("https://example.invalid"+path,{method:op,headers});
  return {req,bytes,verify:()=>relayPeer(req,signer.pinned,path,bytes)};
}
const node="/v1/node",pair="/v1/pair";
test("Envelope binds path, payload, user proof and visitor network. No client-supplied address override",async()=>{
  const g=makeSigner(),e=envelope(g),check=envelope(g,{ip:"2001:db8:ff::"});
  assert.equal(await e.verify(),"192.0.2.9");
  assert.equal(await check.verify(),"2001:db8:ff::");
  const {req,bytes}=e;
  req.headers.set("X-Forwarded-For","192.0.2.11");
  req.headers.set("CF-Connecting-IP","192.0.2.22");
  assert.equal(await e.verify(),"192.0.2.9");
  for(const p of [null,"",makeSigner().pinned,"not-a-point","x".repeat(87)])assert.equal(await relayPeer(req,p,"/v1/chat",bytes),undefined);
  for(const p of ["/v1/explain","/v1/owner","/v1/node","/v1/pair","/v1/device"])assert.equal(await relayPeer(req,g.pinned,p,bytes),undefined);
  assert.equal(await relayPeer(req,g.pinned,"/v1/chat",Buffer.from('{"s":false}')),undefined);
  req.headers.set("X-Site-Device","changed");assert.equal(await e.verify(),undefined);req.headers.delete("X-Site-Device");
  const fields=req.headers.get("X-QA-Relay").split(".");fields[2]=Buffer.from("192.0.2.11").toString("base64url");
  req.headers.set("X-QA-Relay",fields.join("."));assert.equal(await e.verify(),undefined);
  for(const s of [now()-180,now()+180])assert.equal(await envelope(g,{sec:s}).verify(),undefined);
  for(const bad of ["not-an-ip","a\nb:3","192.0.2.1,192.0.2.2"])assert.equal(await envelope(g,{ip:bad}).verify(),undefined);
});
test("Gateway private requests require fresh station form and exact selfcheck. No pairing and no owner",async()=>{
  const g=makeSigner();
  for(const path of [node,pair]){
    const bytes=path===pair?Buffer.from('{"action":"selfcheck"}'):Buffer.alloc(0);
    const e=envelope(g,{path,ticket:nodeProof(path),bytes});
    assert.equal(await e.verify(),"192.0.2.9");
    e.req.headers.set("Authorization",nodeProof(path));assert.equal(await e.verify(),undefined);
    for(const bad of ["","Bearer "+random(),"Station1 malformed"])assert.equal(await envelope(g,{path,bytes,ticket:bad}).verify(),undefined);
    assert.equal(await envelope(g,{path,bytes,ticket:nodeProof(path),identity:"probe"}).verify(),undefined);
  }
  for(const body of ['{"action":"register"}','{"action":"selfcheck","ticket":"extra"}','{"action":"pause"}'])
    assert.equal(await envelope(g,{path:pair,ticket:nodeProof(pair),bytes:Buffer.from(body)}).verify(),undefined);
  assert.equal(await envelope(g,{path:"/v1/owner",ticket:nodeProof(pair)}).verify(),undefined);
});
function memory(){
  const data=new Map([["paired",sha(stationKey)]]);
  return {data,get:k=>structuredClone(data.get(k)),put:(k,x)=>data.set(k,structuredClone(x))};
}
test("No cross-operation reuse, no races, no acceptance of stale or revoked assertions",async()=>{
  const kv=memory();
  for(const path of [node,pair]){
    const e=nodeProof(path);
    assert.equal(await useStationProof(kv,e,path===node?pair:node),false);
    assert.equal(await useStationProof(kv,e,"/v1/owner"),false);
    for(const bad of [nodeProof(path,now()-100),nodeProof(path,now()+100),nodeProof(path,now(),random()),"Bearer "+random()])assert.equal(await useStationProof(kv,bad,path),false);
    const all=await Promise.all(Array.from({length:12},()=>useStationProof(kv,e,path)));
    assert.equal(all.filter(Boolean).length,1);
    assert.equal(await useStationProof(kv,e,path),false);
    assert.ok(!JSON.stringify([...kv.data]).includes(e));
  }
  const revoked=useStationProof(kv,nodeProof(node),node);
  kv.data.delete("paired");assert.equal(await revoked,false);
  assert.equal(await useStationProof(kv,nodeProof(pair),pair),false);
});
test("Consumed proofs bounded across connection churn; no dropping a live nonce when full",async()=>{
  const kv=memory(),first=nodeProof(node);
  assert.equal(await useStationProof(kv,first,node),true);
  for(let i=1;i<64;i++)assert.equal(await useStationProof(kv,nodeProof(pair),pair),true);
  assert.equal(await useStationProof(kv,nodeProof(node),node),false);
  assert.equal(await useStationProof(kv,first,node),false);
  const data=kv.get("station-relay-use-v1");assert.equal(data.length,64);
  data[0].expires=Date.now()-1;kv.put("station-relay-use-v1",data);
  assert.equal(await useStationProof(kv,nodeProof(node),node),true);
  assert.equal(kv.get("station-relay-use-v1").length,64);
});
