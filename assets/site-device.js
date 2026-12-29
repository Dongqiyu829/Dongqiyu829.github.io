/* Shared by the guide, course reader and chat. Guests never create a key.
   Web Crypto private keys stay non-exportable in the site's IndexedDB. */
(() => {
  "use strict";
  const host="https://qa-sg.dongqiyu.cn:10443", previous="https://ai.dongqiyu.cn";
  // Only successful anonymous probes are remembered, in this page's memory.
  let current="", until=0, probing;
  const marker="qiyu-browser-v1", enc=new TextEncoder();
  const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
  const base64=buffer=>btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const invitePattern=/\b(?:dq[- ]?)?(?:[a-f0-9]{4}[- ]?){7}[a-f0-9]{4}\b/i;
  // Reject accidental pastes before the course reader or guide can echo them.
  document.addEventListener("submit",e=>{
    if (e.target.id!=="guide-form" && e.target.id!=="ask")return;
    const field=e.target.querySelector("#guide-input,#question");
    if(!field||!invitePattern.test(field.value))return;
    e.preventDefault();e.stopImmediatePropagation();
    field.value="";
    const msg=document.createElement("a");
    msg.id="device-hint";msg.href=e.target.id==="ask"?"../../chat/index.html#device":"chat/index.html#device";
    msg.textContent=document.documentElement.lang.startsWith("zh")?"邀请码未发送。前往激活受信设备 →":"Code kept private. Activate this browser →";
    document.getElementById(msg.id)?.remove();
    e.target.after(msg);
    field.addEventListener("input",()=>msg.remove(),{once:true});
  },true);
  document.addEventListener("keydown",e=>{
    if (e.target.id==="question" && e.target.form?.id==="ask" && (e.metaKey||e.ctrlKey) &&
        e.key==="Enter" && invitePattern.test(e.target.value)) {
      e.preventDefault();e.stopImmediatePropagation();e.target.form.requestSubmit();
    }
  },true);
  function state(){
    try { return localStorage.getItem(marker); } catch { return null; }
  }
  function mark(value) {
    if(value) localStorage.setItem(marker,value);
    else localStorage.removeItem(marker);
    window.dispatchEvent(new Event("site-device-change"));
  }
  window.addEventListener("storage",e=>{
    if(e.key===marker||!e.key)window.dispatchEvent(new Event("site-device-change"));
  });
  function storage(action,record) {
    return new Promise((resolve,reject)=>{
      let finished=false;
      const fail=()=>{finished=true;clearTimeout(timer);reject(Error("storage"));};
      const timer=setTimeout(fail,5000);
      const open=indexedDB.open(marker,1);
      open.onupgradeneeded=()=>open.result.createObjectStore("browser");
      open.onerror=open.onblocked=fail;
      open.onsuccess=()=>{
        const db=open.result;
        if(finished){db.close();return;}
        try {
          const tx=db.transaction("browser",action==="get"?"readonly":"readwrite");
          const store=tx.objectStore("browser");
          const req=action==="create"?store.add(record,"identity"):store[action]("identity");
          tx.onabort=tx.onerror=fail;
          tx.oncomplete=()=>{clearTimeout(timer);resolve(req.result);};
        } catch {fail();}
        finally {db.close();}
      };
    });
  }
  async function browserKey(create=false){
    try { return await readKey(create); }
    catch { throw Error("storage"); }
  }
  async function readKey(create){
    if(!window.isSecureContext || !crypto.subtle || !window.indexedDB)throw Error("storage");
    let entry=await storage("get");
    if(!entry && create) {
      const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
      const pub=base64(await crypto.subtle.exportKey("raw",pair.publicKey));
      const id=hex(await crypto.subtle.digest("SHA-256",enc.encode(pub)));
      // Multiple tabs can race on initial setup. Never overwrite a stored key.
      try { await storage("create",{key:pair.privateKey,pub,id}); } catch {}
      entry=await storage("get");
    }
    if(!entry?.key || entry.key.extractable!==false)throw Error("storage");
    if(create && !state()) {
      try { mark("pending"); } catch { throw Error("storage"); }
    }
    return entry;
  }
  async function sign(entry,path,data){
    const time=Date.now(),nonce=hex(crypto.getRandomValues(new Uint8Array(16)));
    const bytes=enc.encode(["qiyu-device-v1","POST",path,time,nonce,JSON.stringify(data)].join("\n"));
    try {
      const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},entry.key,bytes);
      return ["v1",time,nonce,entry.pub,base64(sig)].join(".");
    } catch { throw Error("sign"); }
  }
  async function headers(path,data){
    const h={"Content-Type":"application/json"};
    if(state()==="active"){
      const entry=await browserKey();
      h["X-Site-Device"]=await sign(entry,path,data);
    }
    return h;
  }
  // A probe follows the activation request's cross-origin path without sending
  // any key or code. Bound both the connection and the response body on Safari.
  async function request(endpoint,data,signature,timeout=16000){
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),timeout);
    let response;
    try {
      response=await fetch(endpoint+"/v1/device",{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",
        referrerPolicy:"no-referrer",signal:ctl.signal,
        headers:{"Content-Type":"application/json","X-Site-Device":signature},body:JSON.stringify(data)});
      if(response.ok)return await response.json();
    } catch {
      if(ctl.signal.aborted)throw Error("timeout");
      throw Error(response?"reply":"network");
    } finally { clearTimeout(timer); }
    if(response.status===429)throw Error("slow");
    if(response.status===403)throw Error(signature==="probe"?"forbidden":"clock");
    throw Error(response.status>=500?"service":"reply");
  }
  async function reach(endpoint,ms){
    const start=Date.now();
    const result=await request(endpoint,{action:"probe"},"probe",ms);
    if(result?.state!=="reachable" || !Number.isSafeInteger(result.time))throw Error("reply");
    if(result.time<start-120000 || result.time>Date.now()+120000)throw Error("clock");
    return endpoint;
  }
  function probe(){
    if(!probing)probing=(async()=>{
      current=""; until=0;
      try { current=await reach(host,5000); }
      catch(err) {
        // Only anonymous reachability can fail over. A rejection, bad proof,
        // clock skew or quota never authorizes another route.
        if(!["network","timeout","service"].includes(err.message))throw err;
        current=await reach(previous,7000);
      }
      until=Date.now()+75000;
      return current;
    })().finally(()=>{probing=undefined;});
    return probing;
  }
  function destination(){
    const now=Date.now();
    return current && now<until && now>=until-75000 ? current : probe();
  }
  async function post(path,init){
    if(!["/v1/chat","/v1/explain"].includes(path)||init.method!=="POST")throw Error("route");
    if(init.signal?.aborted)throw Error("cancelled");
    const endpoint=await destination();
    if(init.signal?.aborted)throw Error("cancelled");
    try {
      const response=await fetch(endpoint+path,{...init,credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer"});
      if(response.status>=500&&endpoint===current)until=0;
      return response;
    }catch(err) {
      // Delivery may already be committed. Recheck only on the next action.
      if(endpoint===current)until=0;
      throw err;
    }
  }
  async function check(code,onSend){
    const entry=await browserKey(!!code);
    const endpoint=await (code?probe():destination());
    const data=code?{action:"activate",code}:{action:"check"};
    const signature=await sign(entry,"/v1/device",data);
    onSend?.();
    let result;
    try {
      result=await request(endpoint,data,signature);
    } catch(err) {
      if(!code || !["network","timeout","reply","service"].includes(err.message)) throw err;
      // A receipt may be lost after the server commits. Never replay an invite.
      const lookup={action:"check"};
      result=await request(endpoint,lookup,await sign(entry,"/v1/device",lookup),8000);
      if(result?.state==="untrusted")throw Error("interrupted");
    }
    if(result?.state==="active" && /^[a-f0-9]{16}$/.test(result.slot) && Number.isSafeInteger(result.reset) &&
       result.limits?.chat===300 && result.limits?.lesson===50 &&
       Number.isInteger(result.chat) && result.chat>=0 && result.chat<=300 &&
       Number.isInteger(result.lesson) && result.lesson>=0 && result.lesson<=50) {
      try { if(state()!=="active")mark("active"); } catch { throw Error("storage"); }
      return result;
    }
    if(result?.state==="untrusted"){rejected();throw Error(code?"denied":"inactive");}
    throw Error("reply");
  }
  function rejected(){ if(state()==="active")mark("pending"); }
  async function forget(){
    await storage("delete");
    mark(null);
  }
  window.siteDevice=Object.freeze({active:()=>state()==="active",pending:()=>state()==="pending",
    isInvite:q=>invitePattern.test(q),
    check,probe,post,isRelay:()=>current===host,headers,forget,rejected,publicId:async()=>(await browserKey(true)).id});
})();
