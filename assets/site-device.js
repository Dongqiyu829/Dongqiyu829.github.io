/* Shared by the guide, course reader and chat. Guests never create a key.
   Web Crypto private keys stay non-exportable in the site's IndexedDB. */
(() => {
  "use strict";
  const url="https://qiyu-study-guide.1520027980.workers.dev/v1/device";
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
    const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},entry.key,bytes);
    return ["v1",time,nonce,entry.pub,base64(sig)].join(".");
  }
  async function headers(path,data){
    const h={"Content-Type":"application/json"};
    if(state()==="active"){
      const entry=await browserKey();
      h["X-Site-Device"]=await sign(entry,path,data);
    }
    return h;
  }
  async function check(code) {
    const entry=await browserKey(!!code);
    const data=code?{action:"activate",code}:{action:"check"};
    const signature=await sign(entry,"/v1/device",data);
    const res=await fetch(url,{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",
      referrerPolicy:"no-referrer",signal:AbortSignal.timeout(14000),
      headers:{"Content-Type":"application/json","X-Site-Device":signature},body:JSON.stringify(data)});
    if(!res.ok)throw Error(res.status===429?"slow":res.status===403?"clock":"network");
    const result=await res.json();
    if(result.state==="active" && /^[a-f0-9]{16}$/.test(result.slot) && Number.isSafeInteger(result.reset) &&
       result.limits?.chat===300 && result.limits?.lesson===50 &&
       Number.isInteger(result.chat) && result.chat>=0 && result.chat<=300 &&
       Number.isInteger(result.lesson) && result.lesson>=0 && result.lesson<=50) {
      if(state()!=="active")mark("active");
      return result;
    }
    if(result.state==="untrusted"){rejected();throw Error("denied");}
    throw Error("network");
  }
  function rejected(){ if(state()==="active")mark("pending"); }
  async function forget(){
    await storage("delete");
    mark(null);
  }
  window.siteDevice=Object.freeze({active:()=>state()==="active",pending:()=>state()==="pending",
    isInvite:q=>invitePattern.test(q),
    check,headers,forget,rejected,publicId:async()=>(await browserKey(true)).id});
})();
