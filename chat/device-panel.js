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
    $("device-probe").textContent=tr("测试连接","Test connection");
    $("device-probe").hidden=!site;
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
    $("device-code").readOnly=busy;
    if(!site)say(tr("设备模块加载失败，请刷新。","Reload to load the device module."),true);
  }
  async function run(action,operation="local"){
    if(busy)return;
    const activating=operation==="activate", testing=operation==="probe";
    let sent=false;
    busy=true;confirmForget=false;paint();
    say(activating || testing ? tr("正在测试连接，未发送邀请码…","Testing the connection without a code…")
      : tr("正在处理…","Working…"));
    try {
      await action(()=>{
        sent=true;
        $("device-code").value="";
        say(tr("正在确认授权…","Checking access…"));
      });
    }
    catch(err) {
      if(err.message==="closed")return;
      if(!testing)data=undefined;
      const again=activating&&!sent
        ? tr("邀请码未发送。换个网络后再点“激活”。","Code not sent. Change networks and tap Activate again.")
        : testing
          ? tr("请换个网络后再测试，不用输入邀请码。","Try another network. No code needed.")
          : tr("请换个网络后点“检查授权”或“刷新余额”，保留本站数据。","Try another network, then check access or refresh. Keep site data.");
      say(({
        storage:tr("无法保存设备密钥。请使用普通浏览窗口，并允许本站存储。","Use a regular window with site storage enabled."),
        sign:tr("浏览器无法签名。请用原浏览器的普通窗口重试。","Could not sign. Retry in a regular window of the original browser."),
        denied:tr("尚未授权。请检查邀请码是否已用过、过期或被撤销。","No access. Check whether the code was used, expired or revoked."),
        inactive:tr("已连通，当前浏览器尚未授权。若刚才断网，请用原邀请码激活。","Connected. This browser has no access. After a connection failure, use the original code."),
        interrupted:tr("已恢复连接，未查到授权。请用原邀请码再激活一次。","Back online, but no access found. Activate with the original code."),
        slow:tr("操作太频繁，请等一分钟再试。","Please wait a minute before trying again."),
        clock:tr("验证未通过。请检查手机日期和时间是否准确。","Verification failed. Check the date and time on this device."),
        forbidden:tr("服务拒绝了连接。请从本站的原始链接打开此页。","Connection refused. Open this page on the original website."),
        network:tr("连不上问答服务。","Cannot reach the Q&A service. ")+again,
        timeout:tr("连接问答服务超时。","Q&A connection timed out. ")+again,
        service:tr("问答服务暂时不可用。请稍后再试。","The service is unavailable. Please try again later."),
        reply:tr("服务返回异常。请重新打开本页再检查授权。","Unexpected service response. Reopen this page and check access.")
      })[err.message]||tr("浏览器未能完成操作。请在普通窗口打开本站后重试。","Try again in a regular browser window."),true);
    }finally{busy=false;paint();}
  }
  async function refresh(code,onSend){
    data=await site.check(code,onSend);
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
  $("device-probe").onclick=()=>run(async()=>{
    await site.probe();
    const route=site.isRelay?.()?tr("新加坡中转","Singapore relay"):tr("原有入口","Original endpoint");
    say(route+" · "+(site.active()?tr("问答接口已连通，可刷新余额。","Connected. Refresh your quota.")
      :site.pending()?tr("问答接口已连通。先检查授权，尚未授权再输入原码。","Connected. Check access before re-entering your code.")
      :tr("问答接口已连通，可以输入邀请码。","Connected. You can enter your code."))+
      tr(" 实际模型见每条回复下方。"," See each reply for the model used."));
  },"probe");
  $("device-check").onclick=()=>run(()=>refresh());
  $("device-form").addEventListener("submit",e=>{
    e.preventDefault();
    const code=$("device-code").value.trim().replace(/^DQ[- ]?/i,"").replace(/[-\s]/g,"").toLowerCase();
    if(!/^[0-9a-f]{32}$/.test(code))return say(tr("请输入完整的一次性邀请码。","Enter the complete single-use code."),true);
    $("device-code").blur();
    run(onSend=>refresh(code,()=>{
      // Do not submit a code from a closed dialog (for example after a slow probe).
      if(!$("privacy").open || !$("device-code").value)throw Error("closed");
      onSend();
    }),"activate");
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
