(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const site=window.siteDevice;
  const tr=(zh,en)=>document.documentElement.lang.startsWith("zh")?zh:en;
  let data, busy=false, confirmForget=false;
  function say(msg="",error=false) {
    $("device-status").textContent=msg;
    $("device-status").dataset.error=String(error);
  }
  function paint(){
    const active=site?.active(), pending=site?.pending();
    $("device-title").textContent=active?tr("受信设备 · 此浏览器","Trusted browser"):tr("受信设备","Trusted device");
    $("device-help").textContent=active
      ?tr("每天 300 次聊天、50 次课程问答。北京时间 08:00 重置，仍受站主设备和云端总量限制。","300 chats and 50 lesson requests daily. Resets at 00:00 UTC. Service limits still apply.")
      :tr("每个浏览器用一个邀请码。激活后每天可用 300 次聊天、50 次课程问答。密钥保存在此浏览器，清除网站数据后须重新激活。","One code per browser. Get 300 chats and 50 lesson requests daily. Clearing site data removes the key and requires a new code.");
    $("device-form").hidden=!!active || !site;
    $("code-label").textContent=tr("一次性邀请码","Single-use code");
    $("activate").textContent=tr("激活","Activate");
    $("device-check").hidden=!(active || pending);
    $("device-check").textContent=active?tr("刷新余额","Refresh quota"):tr("检查授权","Check access");
    $("device-forget").hidden=!(active || pending);
    $("device-forget").textContent=confirmForget?tr("确认移除","Confirm removal"):tr("移除此浏览器","Forget browser");
    $("device-manual").hidden=!!active || !site;
    $("device-more").textContent=tr("站主直接登记","Owner registration");
    $("device-about").textContent=tr("生成公开识别码，由站主在自己的管理工具里登记。此操作不会发起问答。","Generate a public ID for the owner's local tool. This does not start a chat.");
    $("device-create").textContent=tr("显示本机识别码","Show browser ID");
    $("device-meter").hidden=!active || !data || data.reset<=Date.now();
    const meter=$("device-meter");
    meter.replaceChildren();
    if(!meter.hidden) {
      const pair=[tr("聊天 ","Chat ")+data.chat+" / 300",tr("课程 ","Lessons ")+data.lesson+" / 50"];
      meter.append(document.createTextNode(tr("今日剩余","Remaining")));
      for(const item of pair) {
        const value=document.createElement("span");
        value.textContent=item;
        meter.append(value);
      }
    }
    for(const button of $("device").querySelectorAll("button"))button.disabled=busy;
    if(!site)say(tr("设备模块加载失败，请刷新。","Reload to load the device module."),true);
  }
  async function run(action){
    if(busy)return;
    busy=true;confirmForget=false;paint();say(tr("正在处理…","Working…"));
    try { await action(); }
    catch(err) {
      data=undefined;
      say(({
        storage:tr("浏览器不能保存设备密钥。请使用普通窗口，并允许本站存储。","Use a regular window with site storage enabled."),
        denied:tr("尚未授权。请检查邀请码是否已用过、过期或被撤销。","No access. Check whether the code was used, expired or revoked."),
        slow:tr("操作太频繁，请稍后重试。","Please wait a minute before trying again."),
        clock:tr("请求未通过验证，请检查系统时间并刷新。","Check your clock and reload the page.")
      })[err.message]||tr("暂时无法确认，请稍后点“检查授权”或刷新余额。","Could not confirm. Check access or refresh again later."),true);
    }finally{busy=false;paint();}
  }
  async function refresh(code){
    data=await site.check(code);
    $("device-code").value="";
    $("public-id").textContent="";
    $("device-manual").open=false;
    say(tr("已验证 · 编号 ","Verified · ID "));
    const slot=document.createElement("bdi");
    slot.textContent=data.slot;
    $("device-status").append(slot);
    window.dispatchEvent(new CustomEvent("site-quota",{detail:data}));
  }
  $("device-create").onclick=()=>run(async()=>{
    $("public-id").textContent=await site.publicId();
    say(tr("登记后点“检查授权”。","After registration, tap Check access."));
  });
  $("device-check").onclick=()=>run(()=>refresh());
  $("device-form").addEventListener("submit",e=>{
    e.preventDefault();
    const code=$("device-code").value.trim().replace(/^DQ[- ]?/i,"").replace(/[-\s]/g,"").toLowerCase();
    if(!/^[0-9a-f]{32}$/.test(code))return say(tr("请输入完整的一次性邀请码。","Enter the complete single-use code."),true);
    $("device-code").value="";
    run(()=>refresh(code));
  });
  $("device-forget").onclick=()=>{
    if(!confirmForget) {
      confirmForget=true;paint();
      say(tr("只移除本机密钥。下次需新码，原记录可由站主撤销。","This removes only this key. Rejoining requires a new code. The owner can revoke the old record."),true);
      return;
    }
    run(async()=>{
      await site.forget();
      data=undefined;$("public-id").textContent="";
      say(tr("本机密钥已移除。","This browser’s key was removed."));
    });
  };
  $("privacy").addEventListener("close",()=>{
    $("device-code").value="";$("public-id").textContent="";$("device-manual").open=false;
    confirmForget=false;say();
  });
  window.addEventListener("site-device-change",()=>{data=undefined;paint();});
  window.devicePanel=()=>{
    paint();
    if(site?.active())run(()=>refresh());
  };
})();
