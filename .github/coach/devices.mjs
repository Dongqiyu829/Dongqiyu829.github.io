// This list grants extra Q&A quota only. Station pairing and owner authorization
// have separate credentials and routes. No private key, raw code or IP is stored.
export const DEVICE_LIMITS = Object.freeze({chat:300, lesson:50});
const table="browser-grants-v1", day=86400000, skew=120000, slots=32;
const encoder=new TextEncoder();
const hex=buf=>Array.from(new Uint8Array(buf),v=>v.toString(16).padStart(2,"0")).join("");
const digest=async text=>hex(await crypto.subtle.digest("SHA-256",encoder.encode(text)));
const validId=id=>typeof id==="string" && /^[0-9a-f]{64}$/.test(id);
const decode=text=>Uint8Array.from(atob(text.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(text.length/4)*4,"=")),c=>c.charCodeAt(0));
const encode=buf=>btoa(String.fromCharCode(...buf)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");

// Verify the signature at the edge, before calling the Durable Object. The
// request path and the exact parsed payload are bound to a short-lived nonce.
export async function proof(header,path,data) {
  if(typeof header!=="string" || header.length>256)return;
  const m=/^v1\.(\d{13})\.([0-9a-f]{32})\.([A-Za-z0-9_-]{87})\.([A-Za-z0-9_-]{86})$/.exec(header);
  if(!m || Math.abs(Date.now()-Number(m[1]))>skew)return;
  try {
    const raw=decode(m[3]);
    if(raw[0]!==4 || encode(raw)!==m[3])return;
    const key=await crypto.subtle.importKey("raw",raw,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
    const message=["qiyu-device-v1","POST",path,m[1],m[2],JSON.stringify(data)].join("\n");
    const ok=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,decode(m[4]),encoder.encode(message));
    if(ok)return {id:await digest(m[3]),at:Number(m[1]),nonce:m[2]};
  } catch { return; }
}

function records(kv) {
  const entries=kv.get(table)||[];
  return entries.filter(r=>!r.expires || r.expires>Date.now());
}
export const hasActiveBrowser=kv=>records(kv).some(r=>!!r.id);
const summary=r=>({slot:r.slot,created:r.created,activated:r.activated||null,expires:r.expires||null,
  fingerprint:r.id?.slice(0,16)||null});
const newRecord=()=>({slot:hex(crypto.getRandomValues(new Uint8Array(8))),created:Date.now()});

// Only reached from the existing, authenticated owner route. Never return an
// invitation digest or any proof, even to the owner.
export function manageDevices(kv,data) {
  const list=records(kv);
  if(data.action==="devices")return {state:"devices",entries:list.map(summary),limits:DEVICE_LIMITS};
  if(data.action==="device-remove" && typeof data.slot==="string" && /^[a-f0-9]{16}$/.test(data.slot)) {
    const item=list.find(r=>r.slot===data.slot);
    if(!item)return {state:"missing"};
    kv.put(table,list.filter(r=>r!==item));
    // Keep recent nonces through the signature window even if the same key is
    // immediately granted again. Purge stale receipts on the next reservation.
    return {state:"removed",slot:item.slot};
  }
  const entry=newRecord();
  if(data.action==="device-grant" && validId(data.id)) {
    const old=list.find(r=>r.id===data.id);
    if(old)return {state:"active",...summary(old)};
    entry.id=data.id;
    entry.activated=entry.created;
  } else if(data.action==="device-invite" && validId(data.digest)) {
    if(list.some(r=>r.digest===data.digest))return {state:"duplicate"};
    entry.digest=data.digest;
    entry.expires=entry.created+day;
  } else return {state:"denied"};
  if(list.length>=slots)return {state:"full"};
  kv.put(table,[...list,entry]);
  return {state:entry.id?"active":"issued",...summary(entry)};
}

// Check and consume a proof without an await between the final check and the
// request reservation. Discard receipts after the signature can no longer pass.
export function acceptDevice(kv,p) {
  const now=Date.now();
  if(!p || Math.abs(now-p.at)>skew || !records(kv).some(r=>r.id===p.id))return false;
  const key="proofs:"+p.id;
  const recent=(kv.get(key)||[]).filter(([t])=>t+skew>=now);
  if(recent.length>=96 || recent.some(([,nonce])=>nonce===p.nonce))return false;
  kv.put(key,[...recent,[p.at,p.nonce]]);
  return true;
}

export async function deviceInfo(kv,p,data,readDay) {
  const denied={state:"untrusted"};
  if(!p || !validId(p.id) || !data || typeof data!=="object")return denied;
  const fields=Object.keys(data).sort().join(",");
  let code;
  if(data.action==="activate" && fields==="action,code" && typeof data.code==="string" &&
     /^[a-f0-9]{32}$/.test(data.code))code=await digest("qiyu-invite-v1|"+data.code);
  else if(data.action!=="check" || fields!=="action")return denied;
  if(Math.abs(Date.now()-p.at)>skew)return denied;
  // A retry from the same browser succeeds without consuming another code.
  const list=records(kv);
  let entry=list.find(r=>r.id===p.id);
  if(!entry && code) {
    entry=list.find(r=>r.digest===code);
    if(!entry)return denied;
    delete entry.expires;
    delete entry.digest;
    entry.id=p.id;
    entry.activated=Date.now();
    kv.put(table,list);
  }
  if(!entry)return denied;
  const d=readDay(), visitor="device:"+p.id;
  return {state:"active",slot:entry.slot,limits:DEVICE_LIMITS,reset:(d.day+1)*day,
    chat:Math.max(0,DEVICE_LIMITS.chat-(d.chatVisitors?.[visitor]||0)),
    lesson:Math.max(0,DEVICE_LIMITS.lesson-(d.visitors?.[visitor]||0))};
}
