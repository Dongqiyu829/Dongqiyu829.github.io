import { recent, validQuestion, length, sensitive } from "./guard.js?v=20261218f";

const $ = id => document.getElementById(id);
const input = $("question"), feed = $("messages"), thread = $("thread");
const api = "https://qiyu-study-guide.1520027980.workers.dev/v1/chat";
let zh = /^zh/i.test(navigator.language), local = false, pending, library, previous, turns = [];
let left, reset, packingPrevious, archive;
const device=window.siteDevice;
function quotaText() {
  return device?.active() ? tr("本设备余 "+left+" / 300 次",left+" / 300 left on this device")
    : tr("本网络余 "+left+" 次",left+" left on this network");
}
const tr = (cn,en) => zh ? cn : en;
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const status = message => { $("status").textContent = message; };
const showLast = () => { thread.scrollTop = thread.scrollHeight; };
function resize() {
  $("count").textContent = length(input.value) + " / " + (local ? 300 : 400);
  input.style.height = "";
  if (input.scrollHeight > input.clientHeight) input.style.height = input.scrollHeight + "px";
  $("submit").disabled = !pending && !input.value.trim();
  for (const btn of feed.querySelectorAll(".packing-actions button")) btn.disabled=!!input.value.trim();
}
function update() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = tr("AI 对话","AI chat") + " · Dong Qiyu";
  $("lang").textContent = tr("EN","中文");
  $("project").textContent = tr("工作原理","How it works");
  $("notes").textContent = tr("课程问答","Lessons");
  $("online").textContent = tr("在线聊天","AI chat");
  $("local").textContent = tr("本地查讲义","Local notes");
  $("online").setAttribute("aria-pressed",String(!local));
  $("local").setAttribute("aria-pressed",String(local));
  $("clear").textContent = tr("新对话","New chat");
  archive?.update();
  thread.setAttribute("aria-label",tr("对话","Conversation"));
  $("title").textContent = local ? tr("想复习哪一节？","Which topic shall we revisit?") :
    tr("今天想聊什么？","What’s on your mind?");
  $("intro").textContent = local ? tr("查找站内的中文讲义，点开出处即可回到原文。","Search this site’s Chinese lesson notes on your device.") :
    tr("可以聊日常、问课程，也能直接给尺寸试装箱，或输入辫字计算 Jones 多项式。","Chat, ask about lessons, or give box dimensions or a braid word to run a calculation.");
  $("ideas").replaceChildren();
  const ideas = local ?
    [["什么是核空间？","What is a null space?"],["为什么逆序对可以一次数好几个？","How do we count inversions?"],["二分查找的不变量是什么？","Binary search invariant"]] :
    [["用投影解释核空间","Explain null space using a projection"],["容器 10×10×10，8 个 5×5×5 能装下吗？","Can a 10×10×10 container hold 8 boxes 5×5×5?"],["求 3 股辫 [1,-2,1,-2] 的 Jones 多项式","Jones of B3 [1,-2,1,-2]"]];
  for (const idea of ideas) {
    const btn = el("button",tr(...idea));
    btn.type="button";
    btn.onclick=()=>{ input.value=btn.textContent; input.focus(); resize(); };
    $("ideas").append(btn);
  }
  $("label").textContent = tr("你的问题","Your question");
  input.placeholder = local ? tr("输入课程问题，内容只在本机处理…","Search notes on this device…") :
    tr("写下问题，或接着上句话聊…","Ask a question or follow up…");
  $("ref-label").hidden=local;
  $("ref-text").textContent=tr("参考公开讲义","Use course notes");
  $("refs").disabled = !!pending;
  $("submit").textContent = pending ? tr("停止","Stop") : local ? tr("查找","Search") : tr("发送 ↑","Send ↑");
  $("notice").textContent = local ? tr("问题留在本机。切换模式会另开对话，可在历史中找回。","Questions stay here. Switch back via History.") :
    tr("在线请求经 Cloudflare 转发，最多附最近 4 轮。本页试排不上传。请勿输入隐私。","Online requests send up to 4 turns via Cloudflare. Browser-only packing stays here. No private data.");
  $("heading").textContent=tr("隐私与额度","Privacy & limits");
  $("about").textContent=device?.active()?tr("受信 · 额度","Device quota"):tr("隐私与额度","Privacy & limits");
  $("close").textContent=tr("知道了","Close");
  $("explain").replaceChildren(...[
    tr("在线发送时会传出问题和语言，最多附带当前对话的最近 4 轮完整问答，合计不超过 1,800 字节。站主设备最多接收其中 2 轮。查看本地历史不会发送这些内容。","Online sends include your question, language and up to four recent pairs (1,800 bytes total). The site GPU receives up to two. Older context is dropped."),
    tr("装箱请用相同单位的整数边长。站主 C++ 程序支持 4 类共 24 件，边长 1–1000。体积优先、切换目标、装箱追问及较大的清单由本页试排，最多 8 类共 128 件、边长 1–10000，不发给站主或云端，不扣聊天次数。Jones 计算支持 2–5 股、最多 16 个生成元。普通问题勾选参考讲义时，浏览器会在匹配时附一段公开讲义的编号与版本。模型可能答错，请对照原文。取消勾选只影响新检索，换话题可点新对话。","Packing uses whole units. The site computer handles up to 24 boxes across 4 types, sides 1–1000. Volume-first requests, layout follow-ups and larger lists stay in this browser with no chat charge, up to 128 boxes across 8 types, sides 1–10000. Jones takes 2–5 strands and up to 16 crossings. Other requests can include one matching public note ID and edition. Check AI answers against the source. Turn it off to skip new retrieval, or start a new chat to clear context."),
    tr("默认在此标签页暂存对话，刷新或关闭即清除。打开「历史」可选择在本浏览器保留、查看或删除。查看历史不会发出聊天请求。继续在线提问时，只附本对话内符合条件的近期问答。本站后端不保存聊天正文。Cloudflare 会处理在线请求，请勿输入隐私。删除历史无法撤回已发送的内容。","History lasts until you close or reload this tab by default. Open History to keep or delete chats in this browser. Opening a chat sends nothing. Continuing online shares only recent eligible replies from that conversation. Our backend does not store chat text. Cloudflare processes requests. Avoid sensitive data. Deleting history cannot recall a request."),
    tr("访客同一网络每天 30 次聊天、5 次课程问答。受信浏览器分别为 300 和 50 次。北京时间 08:00 重置。派发失败仍计次，后端切换只计一次。本站后端仅保存受信公钥摘要、授权记录和限额信息。","Visitors share 30 chats and 5 lesson requests per network. Trusted browsers get 300 and 50. Limits reset at 00:00 UTC. Dispatch counts once even on failover or failure. Device access uses a public key digest, a grant and quota records.")
  ].map(t=>el("p",t)));
  resize();
}
function cancel() {
  if (pending) pending.abort();
  pending = null;
}
function fresh(mode) {
  archive?.start();
  cancel();
  local=mode;
  turns=[];
  previous=undefined;
  packingPrevious=undefined;
  input.value="";
  feed.replaceChildren();
  $("welcome").hidden=false;
  status("");
  update();
  thread.scrollTop=0;
}
$("lang").onclick=()=>{zh=!zh;update();};
$("clear").onclick=()=>{fresh(local);input.focus();};
$("local").onclick=()=>{if(!local)fresh(true);};
$("online").onclick=()=>{if(local)fresh(false);};
function openQuota() {
  if(!$("privacy").open)$("privacy").showModal();
  $("privacy").scrollTop=0;
  window.devicePanel?.();
}
$("about").onclick=openQuota;
window.addEventListener("site-device-change",()=>{left=reset=undefined;update();});
window.addEventListener("site-quota",({detail})=>{left=detail.chat;reset=detail.reset;update();});
$("close").onclick=()=>$("privacy").close();
input.oninput=resize;
input.addEventListener("keydown",e=>{
  if (e.key!=="Enter" || e.isComposing || e.keyCode===229 || e.shiftKey || matchMedia("(pointer:coarse)").matches) return;
  e.preventDefault();
  if (!pending) $("compose").requestSubmit();
});

async function findNote(q, signal) {
  if (q.length > 300 || !window.courseQuestions) return;
  if (!library) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, 4500);
    signal.addEventListener("abort", abort, {once:true});
    try {
      const res = await fetch("../learn/ask/passages.json?v=20261215b&ui=20261217b",{signal:controller.signal,credentials:"omit"});
      if (!res.ok) throw Error();
      const data = await res.json();
      library={reader:window.courseQuestions.create(data),edition:data.edition};
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort",abort);
    }
  }
  const result=library.reader.ask(q,{previous});
  if (result.length===1 && result[0].primary) return result[0];
}
function renderReference(note,reply,open) {
  const item=note.primary;
  const path=item.path || library.reader.pages.get(item.page).path;
  const link=el("a",tr("阅读原文 ↗","Read source ↗"));
  link.href="../learn/"+path+"#"+encodeURIComponent(item.id);
  link.target="_blank";
  link.rel="noopener noreferrer";
  const details=document.createElement("details");
  details.open=open;
  details.ontoggle=()=>{if(details.open && reply===feed.lastElementChild)showLast();};
  details.append(el("summary",tr("讲义 · ","Notes · ")+item.topic),el("p",item.text),link);
  reply.append(details);
}
// Keep reviewable history separate from the small online context window.
// A restored note uses its saved public excerpt, with no request on selection.
function noteSnapshot(note) {
  if (!note?.primary) return;
  const {key,page,id,topic,text}=note.primary;
  return {key,page,id,topic,text,path:library.reader.pages.get(page).path,
    next:note.next||"",input:note.input||"",example:!!note.example};
}
// A short, local-only seed still identifies the inventory if its original
// question has rolled off the 40-turn history. Reuse the validated parser.
function packingSeed(info) {
  const stock=info?.multi;
  if (!stock) return;
  const list=stock.groups.map(g=>g.count+"个"+g.dims.join("x")).join(",");
  return "容器"+stock.container.join("x")+","+list+(stock.fixed?",固定朝向":"")+
    (info.objective==="volume"?",体积优先":info.objective==="count"?",件数优先":"");
}
function restoreChat(chat) {
  fresh(chat.local);
  $("refs").checked=chat.refs;
  let last;
  for(const entry of chat.rows) {
    const {q,label,body,kind,note,answer}=entry;
    const reply=el("div","","reply");
    feed.append(el("p",q,"ask"),reply);
    reply.append(el("span",label,"source"));
    if(body) reply.append(el("p",body));
    if (kind==="packing" || kind==="checked") {
      let info;
      try {
        const parse=window.siteGuide?.dimensionQuestion;
        const prior=packingPrevious || (entry.base ? parse?.(entry.base) : undefined);
        info=parse?.(q,prior);
      } catch {}
      packingPrevious=info?.multi || info?.fit ? info : undefined;
      if ((packingPrevious || info?.limit) && window.siteCalculators?.packingView) {
        let parent=reply;
        if(kind==="checked") {
          parent=el("details","","packing-check");
          parent.append(el("summary",tr("查看浏览器独立试排","Check the browser’s own layout")));
          reply.append(parent);
        }
        window.siteCalculators.packingView(parent,info,zh);
      } else reply.append(el("p",entry.summary || tr("请重新输入完整装箱清单。","Enter the full inventory again.")));
    } else packingPrevious=undefined;
    if (note) {
      previous={...note,question:q,primary:note};
      renderReference(previous,reply,!answer);
    } else previous=undefined;
    if (kind==="packing" || kind==="reset") turns=[];
    else if(!local && answer) turns=recent([...turns,[q,answer]]);
    if(entry.truncated) reply.append(el("small",tr("已达单次输出上限。","Output limit reached.")));
    last=reply;
  }
  if(last && packingPrevious?.multi) offerPackingChoices(last,packingPrevious);
  $("welcome").hidden=true;
  update();
  showLast();
  if(last?.offsetHeight>thread.clientHeight) last.scrollIntoView({block:"start",behavior:"instant"});
}
function canLeaveChat() {
  if (pending) return confirm(tr("要停止等待并切换对话吗？已发送的请求可能仍会计次。","Stop waiting and switch chats? Sent requests may still count."));
  return !input.value.trim() || confirm(tr("放弃未发送的内容并切换对话？","Discard the unsent draft and switch chats?"));
}
function remember(question,reply,kind,answer,note,truncated,base) {
  if (!archive || sensitive(question) || !validQuestion(question)) return;
  const label=(reply.querySelector(".source")?.textContent||"").split(" · ")
    .filter(s=>!/(?:本设备余|本网络余|left on this)/.test(s)).join(" · ");
  const body=kind==="packing" ? "" : [...reply.querySelectorAll(":scope > p")].map(p=>p.textContent).join("\n");
  const summary=reply.querySelector(".packing-head")?.textContent;
  archive.record({q:question,label,body,kind,answer,base,note:noteSnapshot(note),summary,truncated:!!truncated},local,$("refs").checked);
}
function failText(state) {
  return ({
    paused:tr("在线服务已暂停。","Online service is paused."),
    budget:tr("可用的在线生成额度已用完。","No online generation budget remains."),
    limit:tr("今日聊天次数已用完，北京时间 08:00 重置。","Daily chat limit reached. Resets at 00:00 UTC."),
    untrusted:tr("设备授权无效，请到“隐私与额度”检查授权。未扣次数。","Check this browser’s access in Privacy & limits. No charge."),
    proof:tr("设备验证失败，请检查浏览器存储和系统时间。未扣次数。","Check site storage and the system clock. No quota used."),
    invite:tr("请在“隐私与额度”里输入邀请码。未发送到模型。","Enter a code under Privacy & limits. It was not sent to a model."),
    daily:tr("云端今天的免费额度已用完。","Today’s free cloud allowance is exhausted."),
    busy:tr("正在处理其他问题，请稍后再试。","Busy with other questions. Please try later."),
    throttled:tr("请求较多，请稍后再试。","Requests are temporarily limited. Please try later."),
    cooldown:tr("设备正在休息，请稍后再试。","The site GPU is cooling down. Try later."),
    stopped:tr("已停止等待。","Stopped waiting."),
    private:tr("可能含隐私或特殊标记，未发送。","Possible sensitive data or control text. Kept on device."),
    missing:tr("讲义索引暂时无法加载。","The notes could not be loaded."),
    empty:tr("没有找到直接对应的讲义。试着换一个具体的课程概念。","No direct match. Try a specific course topic."),
    network:tr("无法连接问答服务。请测试连接或换个网络，已激活的设备无需重新输入邀请码。","Cannot reach the Q&A service. Test the connection or try another network. No new code is needed for an activated browser."),
    timeout:tr("未能及时收到回答。","Timed out waiting for a response.")
  })[state] || tr("这次没有收到可用的在线回答。","No usable AI response this time.");
}
function offerPackingChoices(reply,info) {
  const prompts=window.siteCalculators?.packingPrompts?.(info);
  if (!prompts?.length) return;
  const bar=el("div","","packing-actions");
  for (const [en,cn] of prompts) {
    const btn=el("button",tr(cn,en));
    btn.type="button";
    btn.onclick=()=>{
      if (pending || input.value.trim() || packingPrevious!==info) return;
      input.value=btn.textContent;
      resize();
      $("compose").requestSubmit();
    };
    bar.append(btn);
  }
  reply.append(bar);
}
function stop() {
  cancel();
  status(tr("已停止等待。先前发出的请求可能已计次。","Stopped. A sent request may still count."));
  update();
}
$("compose").addEventListener("submit", async event=>{
  event.preventDefault();
  if(pending) return stop();
  const question=input.value.trim(), lang=zh?"zh":"en";
  if(!question) return;
  if(device?.isInvite(question)) {
    input.value="";resize();status(failText("invite"));openQuota();return;
  }
  if(local ? question.length>300 : length(question)>400) {
    status(tr("请缩短到限制以内再发送。","Please shorten your message."));
    return;
  }
  const ac=new AbortController(), started=Date.now();
  pending=ac;
  const helpers=window.siteCalculators;
  const tool=local ? null : helpers?.classify?.(question);
  const blocked=!local && !validQuestion(question);
  // Keep a browser-only layout and its placement/rotation follow-ups out of the online history.
  const parse=window.siteGuide?.dimensionQuestion;
  const packing=!local && !blocked && !tool?.denied && (tool?.kind==="pack" || (!tool && (packingPrevious || !helpers || /\d\s*(?:x|×|\*|乘|by)\s*\d/i.test(question))))
    ? parse?.(question, packingPrevious) : null;
  const unavailable=!local && !blocked && (!parse || !helpers?.packingView || !helpers?.fitsStation) &&
    (tool?.kind==="pack" || packing || (!helpers && /\d\s*(?:x|×|\*|乘|by)\s*\d/i.test(question)));
  const browserOnly=unavailable || (!tool && !!packing) || (tool?.kind==="pack" && !helpers.fitsStation(packing));
  const requested=!local && !tool && !browserOnly && $("refs").checked;
  const shouldSend=!local && !blocked && !browserOnly && !tool?.denied && !(left===0 && reset>started);
  const base=packing?.followUp ? packingSeed(packingPrevious) : undefined;
  packingPrevious=undefined;
  feed.querySelector(".packing-actions")?.remove();
  const user=el("p",question,"ask");
  feed.append(user); $("welcome").hidden=true;
  input.value="";
  status(browserOnly ? tr("正在本页试排…","Checking a layout…") :
    shouldSend ? tr("正在准备回答…","Preparing an answer…") : tr("正在查讲义…","Checking notes…"));
  update();showLast();
  let timer, data, note, reason=blocked?"private":local?"empty":shouldSend?"local":"limit";
  try {
    if (!browserOnly && (local || requested || (!shouldSend && (!tool || blocked)))) {
      try {note=await findNote(question,ac.signal);}catch{reason="missing";}
    }
    if(ac.signal.aborted) return;
    if(shouldSend) {
      const payload={question,lang,turns:recent(turns)};
      if(note) Object.assign(payload,{edition:library.edition,key:note.key});
      status(note ? tr("已找到讲义，正在生成…","Found a note. Generating…") : tr("正在生成回答…","Generating…"));
      timer=setTimeout(()=>{reason="timeout";ac.abort();},45000);
      let headers;
      try {
        if(!device) {
          let saved;
          try { saved=localStorage.getItem("qiyu-browser-v1"); } catch {}
          if(saved==="active") throw Error("device");
        }
        headers=device?await device.headers("/v1/chat",payload):{"Content-Type":"application/json"};
      }
      catch { reason="proof";return; }
      if(ac.signal.aborted)return;
      const res=await fetch(api,{method:"POST",headers,
        body:JSON.stringify(payload),credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:ac.signal});
      if(res.ok) {
        data=await res.json();
        if(data?.state==="untrusted")device?.rejected();
        const cap=data?.scope==="device" ? 300 : 30;
        if (Number.isInteger(data?.left) && data.left>=0 && data.left<=cap &&
            Number.isSafeInteger(data.reset) && data.reset>Date.now() && data.reset<started+90000000) {
          left=data.left;reset=data.reset;
        }
        reason=data?.state;
      } else if(res.status===429) reason="throttled";
      else if(res.status===403 && device?.active())reason="proof";
    }
  } catch {
    // One POST only. A timeout may still consume a server slot.
    if(!ac.signal.aborted && shouldSend)reason="network";
  } finally {
    clearTimeout(timer);
    if(pending===ac) {
      const reply=el("div","","reply");
      const success=data?.state==="answer" && ["station","cloud"].includes(data.via) &&
        typeof data.text==="string" && data.text.trim() && data.text.length<=1300 && !sensitive(data.text) &&
        (!note||data.key===note.key);
      const api = window.siteCalculators;
      const matched = success && tool ? api.result(tool,data) : "";
      const calculatorFollowUp = success && !tool && data.via==="station" && data.engine==="qwen35-4b" &&
        /^(?:本机计算|Local calculation|本机工具|Local tool) · /.test(data.text);
      const solved=packing && (packing.multi || packing.fit || packing.limit);
      if (packing?.multi || packing?.fit) packingPrevious=packing;
      let kind="other", onlineAnswer;
      if (unavailable) {
        reply.append(el("span",tr("装箱工具未加载","Packing tool unavailable"),"source"),
          el("p",tr("请刷新后重试。本次没有发送问题或扣次数。","Refresh to retry. No question sent or quota used.")));
      } else if (solved && matched!=="pack") {
        kind="packing";
        reply.append(el("span",!shouldSend
          ? tr("浏览器计算 · 未发送问题 · 不扣次数","Browser calculation · no request or quota used")
          : tr("浏览器计算 · 未收到可核对的站主装箱结果","Browser calculation · no confirmed station layout"),"source"));
        helpers.packingView(reply,packing,zh);
        if (shouldSend && Number.isInteger(data?.left))
          reply.append(el("small",quotaText()));
        previous=null;
        turns=[];
      } else if (packing?.id==="format" && !tool) {
        kind="reset";
        reply.append(el("span",tr("输入提示","Input help"),"source"),el("p",api.local({kind:"pack"},zh)));
        previous=null;
        turns=[];
      } else if(tool && !blocked && (!matched || matched==="mismatch")) {
        const notice=matched==="mismatch"
          ? tr("两端计算结果不一致，请核对输入和约定。","The calculations disagree. Check the input and convention.")
          : !shouldSend
            ? tr("这次没有发送在线请求。","No online request sent.")
          : success && data.via==="cloud"
            ? tr("本次转到云端，未收到站主电脑的结果。","This request reached the cloud. No result from the site computer.")
            : tr("没有收到站主电脑的可核对结果。","No confirmed result from the site computer.");
        const fallback=api.local(tool,zh);
        const origin=tool.kind==="identity" ? tr("网页介绍","Site profile") :
          tool.kind==="jones" && tool.braid ? tr("浏览器计算","Browser calculation") : tr("输入提示","Input help");
        reply.append(el("span",origin,"source"),el("p",api.display(fallback)),el("small",notice));
        // Local fallback is never sent as a prior station answer.
        previous=null;
      } else if(success) {
        kind=solved && matched==="pack" ? "checked" : "sent";
        onlineAnswer=data.text;
        const models={"gemma4":"Gemma 4","qwen35-4b":"Qwen3.5 4B","qwen35-9b":"Qwen3.5 9B","gemma3-4b":"Gemma 3 4B"};
        const label=data.via==="station"?tr("站主设备","Site GPU"):tr("云端","Cloud");
        const engines={
          pack:tr("C++ 装箱程序","C++ packing"),
          both:tr("Jones 计算器 · 浏览器复核一致","Jones · browser verified"),
          jones:tr("Jones 计算器","Jones calculator"),
          notice:tr("参数检查","Input check"),
          identity:tr("助手介绍","Assistant profile")
        };
        const detail=matched || calculatorFollowUp
          ? [tr("站主设备","Site computer"),engines[matched] || tr("计算工具","Calculator")]
          : [label, Object.hasOwn(models,data.engine)?models[data.engine]:""];
        if (data.turnsUsed>0)detail.push(tr("参考 "+data.turnsUsed+" 轮","Used "+data.turnsUsed+" prior turn"+(data.turnsUsed===1?"":"s")));
        if(Number.isInteger(data?.left))detail.push(quotaText());
        reply.append(el("span",detail.filter(Boolean).join(" · "),"source"),el("p",api && (matched || calculatorFollowUp) ? api.display(data.text) : data.text));
        if (solved && matched==="pack") {
          const check=el("details","","packing-check");
          check.append(el("summary",tr("查看浏览器独立试排","Check the browser’s own layout")));
          helpers.packingView(check,packing,zh);
          reply.append(check);
        }
        if(data.truncated)reply.append(el("small",tr("已达单次输出上限。可以追问「继续」。","Output limit reached. Ask me to continue.")));
        turns=recent([...turns,[question,data.text]]);
        previous=note;
      } else {
        reply.append(el("span",note?tr("本机检索","Local notes"):tr("提示","Notice"),"source"));
        if(!local||!note)reply.append(el("p",failText(reason)));
        if(reason==="network" || reason==="timeout") {
          const test=el("button",tr("检查连接与额度","Check connection & quota"));
          test.type="button";test.onclick=openQuota;
          reply.append(test);
        }
        if(!local && !note) {
          const btn=el("button",tr("只在本机查讲义","Search locally"));
          btn.type="button";
          btn.onclick=()=>{fresh(true);input.value=question;resize();$("compose").requestSubmit();};
          reply.append(btn);
        } else previous=note;
      }
      if(note)renderReference(note,reply,!success);
      if (packingPrevious?.multi && !unavailable) offerPackingChoices(reply,packingPrevious);
      feed.append(reply);
      pending=null;
      if (!blocked && !tool?.denied && !unavailable) remember(question,reply,kind,onlineAnswer,note,onlineAnswer && data?.truncated,base);
      status("");
      update();showLast();
      if (reply.offsetHeight>thread.clientHeight) reply.scrollIntoView({block:"start",behavior:"instant"});
    }
  }
});
function resetHistory(otherTab) {
  const draft=otherTab ? input.value : "";
  fresh(local);
  if (draft) {input.value=draft;resize();}
}
archive=window.createChatHistory?.({tr,el,sensitive,validQuestion,restore:restoreChat,reset:resetHistory,canLeave:canLeaveChat});
$("history").hidden=!archive;
input.disabled=false;
update();
if (location.hash==="#device")openQuota();
