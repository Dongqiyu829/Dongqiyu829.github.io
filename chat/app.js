import { recent, validQuestion, length, sensitive } from "./guard.js?v=20261219a";
import { choose, contextFor, newTopic, modelRequest, toolReceipt, textReply, packingCaution, replyCaution, publicNoteKey, relevantSuggestion } from "./route.js?v=20261219a";

const $ = id => document.getElementById(id);
const input = $("question"), feed = $("messages"), thread = $("thread");
const api = "https://qa-sg.dongqiyu.cn:10443/v1/chat";
let zh = /^zh/i.test(navigator.language), local = false, pending, library, previous, turns = [];
let left, reset, packingPrevious, profile, archive, direct=false, seeded="";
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
function updateDirect() {
  const btn=$("direct");
  btn.hidden=local;
  btn.disabled=!!pending;
  btn.setAttribute("aria-pressed",String(direct));
  btn.textContent=tr("直问 AI","Ask AI");
  btn.title=tr("本条直接请 AI 回答，发送后恢复自动","Ask AI for this message only");
  const hint=$("route-hint");
  hint.hidden=local || !direct;
  hint.textContent=reviewDraft() ? tr("复核仅发送原题和相关上下文，不带上次答案。可能由同一模型回答，发送后使用聊天额度。",
    "Recheck omits the last answer. The same model may reply. Sending uses chat quota.") :
    tr("仅本条。经 Cloudflare 发送本题，可能附网页验算摘要。旧机忙时转云端，使用聊天额度。",
    "This message only. Cloudflare relays the question and any check summary to the site computer or cloud. Uses chat quota.");
}
function reviewDraft() {
  return direct && seeded && seeded===input.value.trim() && !!feed.lastElementChild?.querySelector("[data-recheck]");
}
$("direct").onclick=()=>{
  if(pending || local) return;
  direct=!direct;
  if (!direct && seeded && input.value===seeded) input.value="";
  seeded="";
  updateDirect();
  resize();
  input.focus();
};
function showFact(reply,fact) {
  if(!fact) return;
  const panel=el("details","","verified-check");
  panel.open=true;
  panel.append(el("summary",tr("网页验算","Browser check")),el("p",fact));
  reply.append(panel);
}
// Sources are fixed by the site, never read from a saved reply or a model.
function showProfile(reply,subject,extra=false,open=false) {
  const api=window.siteCalculators;
  if(!api?.profileLinks || !subject) return;
  const refs=el("small","","route-info");
  if(extra) refs.append(el("span",api.modelInfo(zh)),el("br"));
  for(const [title,url] of api.profileLinks(subject,zh)) {
    const a=el("a",title+" ↗");
    a.href=url;
    a.target="_blank";
    a.rel="noopener noreferrer";
    if(refs.lastChild?.tagName==="A") refs.append(" · ");
    refs.append(a);
  }
  if (!extra) {reply.append(refs);return;}
  const details=el("details","","model-sources");
  details.open=open;
  details.append(el("summary",tr("本站模型资料与出处","Site model and sources")),refs);
  reply.append(details);
}
// Show any inventory before sending. A changed quantity is already in the new
// stock list, so appending the edit instruction would apply it twice.
function visibleReview(info,question) {
  const seed=info?.multi && info.followUp && packingSeed(info,!zh);
  if(!seed) return question;
  const ask=info.followUp==="change" ? tr("请解释这份清单应该怎么摆。","Explain the layout for this inventory.") : question;
  const q=seed+tr("。",". ")+ask;
  return validQuestion(q) ? q : question;
}
function showLayout(reply,info) {
  const check=el("details","","packing-check");
  check.append(el("summary",tr("查看浏览器独立试排","Check the browser’s own layout")));
  window.siteCalculators.packingView(check,info,zh);
  reply.append(check);
}
function showResponse(reply,body,warning) {
  if (!body) return;
  const p=el("p",body,"reply-text");
  if (!warning) {reply.append(p);return;}
  const panel=el("details","","ai-caution");
  panel.append(el("summary",tr("查看 AI 原回复","Read the original AI reply")),p);
  reply.append(el("p",warning,"count-warning"),panel);
}
function showComment(reply,comment) {
  if(!comment) return;
  const panel=el("details","","ai-comment");
  const origin=comment.via==="station"?tr("站主设备","Site computer"):tr("云端","Cloud");
  panel.append(el("summary",origin+tr(" · AI 文字回复，未经程序核验"," · AI text, not verified by the solver")),el("p",comment.text));
  reply.append(panel);
}
function suggestModel(reply,question,info,verify=false) {
  if(!question || !validQuestion(question) || local || window.siteCalculators?.localOnly(question) ||
      device?.isInvite(question) || (left===0 && reset>Date.now())) return;
  const recheck=!verify && !!reply.querySelector(".reply-text") &&
    !/(?:助手介绍|Assistant profile|网页介绍|Site profile)/.test(reply.querySelector(".source")?.textContent);
  const offer=el("button",recheck?tr("请 AI 复核","Ask AI to recheck"):
    verify?tr("让 AI 解释","Ask AI to explain"):tr("改为直问 AI","Ask AI instead"),"ask-model");
  offer.type="button";
  offer.dataset.action=verify?"explain":"retry";
  if (recheck) offer.dataset.recheck="true";
  offer.title=tr("先填入问题，确认发送才会联网","Review in the input before sending");
  offer.onclick=()=>{
    if(pending || input.value.trim() || local || reply!==feed.lastElementChild) return;
    seeded=visibleReview(info,question);
    input.value=seeded;
    direct=true;
    updateDirect();
    resize();
    input.focus();
  };
  const bar=reply.querySelector(".packing-actions") || el("div","","route-actions");
  bar.append(offer);
  if(!bar.parentNode) reply.append(bar);
}
function routeHint(reply,info) {
  const msg=window.siteCalculators?.localReason?.(info,zh);
  if(msg) reply.append(el("small",msg,"route-info"));
}
function resize() {
  $("count").textContent = length(input.value) + " / " + (local ? 300 : 400);
  input.style.height = "";
  if (input.scrollHeight > input.clientHeight) input.style.height = input.scrollHeight + "px";
  $("submit").disabled = !pending && !input.value.trim();
  for (const btn of feed.querySelectorAll(".packing-actions button,.ask-model")) btn.disabled=!!input.value.trim();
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
  $("ref-text").textContent=tr("查讲义","Notes");
  $("refs").setAttribute("aria-label",tr("参考公开讲义","Use course notes"));
  updateDirect();
  $("refs").disabled = !!pending;
  $("submit").textContent = pending ? tr("停止","Stop") : local ? tr("查找","Search") : tr("发送 ↑","Send ↑");
  $("notice").textContent = local ? tr("问题留在本机。切换模式会另开对话，可在历史中找回。","Questions stay here. Switch back via History.") :
    tr("在线请求经 Cloudflare 转发，最多附最近 4 轮。大单和体积优先默认本页试排。请勿输入隐私。","Online requests send up to 4 turns via Cloudflare. Large or volume-first layouts stay here by default. No private data.");
  $("heading").textContent=tr("隐私与额度","Privacy & limits");
  $("about").textContent=device?.active()?tr("受信 · 额度","Device quota"):tr("隐私与额度","Privacy & limits");
  $("close").textContent=tr("知道了","Close");
  $("explain").replaceChildren(...[
    tr("在线发送时会传出问题和语言，最多附带当前对话的最近 4 轮完整问答，合计不超过 1,800 字节。站主设备最多接收其中 2 轮。查看本地历史不会发送这些内容。","Online sends include your question, language and up to four recent pairs (1,800 bytes total). The site GPU receives up to two. Older context is dropped."),
    tr("单独问助手、站主或本站使用的模型时，网页可直接介绍，不发请求或扣次数。这些固定介绍不会当成聊天记录转发。明确的追问可附相关的公开资料。输入「换个话题」开始新问题时，前面的问答仍可阅读，不再发送。","Standalone profile questions can be answered on this page without using quota. Profile cards stay out of online history. Related questions can include relevant public facts. Start a message with “New topic” to leave earlier turns on screen but out of the next requests."),
    tr("「直问 AI」只对本条有效，要求文字回复。点击「让 AI 解释」先将原题或清单放回输入框。确认发送后才使用聊天额度。网页可将本题和公开资料或简短验算作为一轮上下文，再请模型解读。请以已核对的坐标和多项式为准。旧机忙或离线时可能由云端回答，显示的来源以本次回执为准。","Ask AI requests a written reply for one message. Review the filled question before sending. This question and a public site fact or brief check may use one context turn. Trust checked coordinates and polynomials over generated text. Normal chat limits and cloud fallback apply."),
    tr("装箱请用相同单位的整数边长。站主 C++ 程序支持 4 类共 24 件，边长 1–1000。自动模式下，体积优先、切换目标、装箱追问及较大的清单由本页试排，最多 8 类共 128 件、边长 1–10000，不发给站主或云端，不扣聊天次数。Jones 计算支持 2–5 股、最多 16 个生成元。普通问题勾选参考讲义时，浏览器会在匹配时附一段公开讲义的编号与版本。模型可能答错，请对照原文。取消勾选只影响新检索，换话题可点新对话。","Packing uses whole units. The site computer handles up to 24 boxes across 4 types, sides 1–1000. In automatic mode, volume-first requests, layout follow-ups and larger lists stay in this browser with no chat charge, up to 128 boxes across 8 types, sides 1–10000. Jones takes 2–5 strands and up to 16 crossings. Other requests can include one matching public note ID and edition. Check AI answers against the source. Turn it off to skip new retrieval, or start a new chat to clear context."),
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
  direct=false;seeded="";
  turns=[];
  profile=undefined;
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
input.oninput=()=>{seeded="";updateDirect();resize();};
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
  const matches=result.filter(item=>item.primary && (local || relevantSuggestion(item,library.reader)));
  if (matches.length===1 && (result.length===1 || window.siteCalculators?.aboutAssistant?.(q))) return matches[0];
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
function packingSeed(info,english=false) {
  const stock=info?.multi;
  if (!stock) return;
  if (english) return "Container "+stock.container.join("x")+", "+stock.groups.map(g=>g.count+" boxes "+g.dims.join("x")).join(", ")+
    (stock.fixed?", fixed orientation":"")+(info.objective==="volume"?", volume first":info.objective==="count"?", box count first":"");
  const list=stock.groups.map(g=>g.count+"个"+g.dims.join("x")).join(",");
  return "容器"+stock.container.join("x")+","+list+(stock.fixed?",固定朝向":"")+
    (info.objective==="volume"?",体积优先":info.objective==="count"?",件数优先":"");
}
// Repeated questions stay visible in the archive. Keep only the latest
// answer to a consecutive repeat in the small outbound context window.
function withoutRepeat(context,q) {
  return context.at(-1)?.[0]===q ? context.slice(0,-1) : context;
}
function addTurn(context,q,answer) {
  return recent([...withoutRepeat(context,q),[q,answer]]);
}
function restoreChat(chat) {
  fresh(chat.local);
  $("refs").checked=chat.refs;
  let last;
  for(const entry of chat.rows) {
    const {q,label,body,kind,note,answer}=entry;
    if (newTopic(q)) {turns=[];previous=profile=packingPrevious=undefined;}
    const reply=el("div","","reply");
    feed.append(el("p",q,"ask"),reply);
    reply.append(el("span",label,"source"));
    showFact(reply,entry.fact);
    const api=window.siteCalculators;
    const oldProfile=/(?:助手介绍|Assistant profile|网页介绍|Site profile)/.test(label);
    profile=!local && (oldProfile || answer) ?
      api?.classify?.(q)?.subject || api?.subjectFor?.(q,profile) : undefined;
    const caution=entry.warning || (!oldProfile && answer && replyCaution(q,answer,api,zh,profile));
    showResponse(reply,body,caution);
    if (oldProfile) showProfile(reply,profile);
    else if (profile==="model") showProfile(reply,profile,true,!!caution);
    if (kind==="packing" || kind==="checked" || (kind==="sent" && entry.fact)) {
      let info;
      try {
        const parse=window.siteGuide?.dimensionQuestion;
        const prior=packingPrevious || (entry.base ? parse?.(entry.base) : undefined);
        info=parse?.(q,kind==="sent"?undefined:prior);
      } catch {}
      packingPrevious=kind!=="sent" && (info?.multi || info?.fit) ? info : undefined;
      if ((packingPrevious || info?.limit) && window.siteCalculators?.packingView) {
        if(kind==="checked") showLayout(reply,info);
        else window.siteCalculators.packingView(reply,info,zh);
      } else if(kind==="sent") {
        if ((info?.multi || info?.fit) && window.siteCalculators?.packingView) showLayout(reply,info);
      } else reply.append(el("p",entry.summary || tr("请重新输入完整装箱清单。","Enter the full inventory again.")));
    } else packingPrevious=undefined;
    showComment(reply,entry.comment);
    if (note) {
      const source={...note,question:q,primary:note};
      previous=caution ? undefined : source;
      renderReference(source,reply,!answer);
    } else if (!oldProfile) previous=undefined;
    if (kind==="packing" || kind==="reset") turns=[];
    else if (!local && !oldProfile) {
      if (caution || /AI 复核|AI recheck/.test(label)) turns=withoutRepeat(turns,q);
      if (answer && !caution) turns=addTurn(contextFor(q,turns,api),q,answer);
    }
    if(entry.truncated) reply.append(el("small",tr("已达单次输出上限。","Output limit reached.")));
    last=reply;
  }
  if(last && packingPrevious?.multi) offerPackingChoices(last,packingPrevious);
  const tail=chat.rows.at(-1);
  if (tail?.offer || (tail?.kind==="sent" && !tail.fact && !toolReceipt({text:tail.answer})))
    suggestModel(last,tail.q,packingPrevious,!!packingPrevious || tail.offer==="explain");
  $("welcome").hidden=true;
  update();
  showLast();
  if(last?.offsetHeight>thread.clientHeight) last.scrollIntoView({block:"start",behavior:"instant"});
}
function canLeaveChat() {
  if (pending) return confirm(tr("要停止等待并切换对话吗？已发送的请求可能仍会计次。","Stop waiting and switch chats? Sent requests may still count."));
  return !input.value.trim() || confirm(tr("放弃未发送的内容并切换对话？","Discard the unsent draft and switch chats?"));
}
function remember(question,reply,kind,answer,note,truncated,base,fact,comment) {
  if (!archive || sensitive(question) || !validQuestion(question)) return;
  const label=(reply.querySelector(".source")?.textContent||"").split(" · ")
    .filter(s=>!/(?:本设备余|本网络余|left on this)/.test(s)).join(" · ");
  const warning=reply.querySelector(".count-warning")?.textContent;
  const body=kind==="packing" ? "" : warning ? answer : [...reply.querySelectorAll(":scope > p")].map(p=>p.textContent).join("\n");
  const summary=reply.querySelector(".packing-head")?.textContent;
  const offer=reply.querySelector(".ask-model")?.dataset.action;
  archive.record({q:question,label,body,kind,answer,base,fact,comment,warning,offer,note:noteSnapshot(note),summary,truncated:!!truncated},local,$("refs").checked);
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
    offline:tr("这条消息要求只在本地处理，未发送。","You requested local handling. Nothing was sent."),
    denied:tr("无法处理混合指令或操作命令。请单独提问。","Ask one question without commands."),
    unverified:tr("未收到可核对的文字回答或工具结果。","No verifiable text or calculator reply received."),
    noModel:tr("旧机只返回了工具提示，没有生成文字解释。请换个说法。","The node returned a tool message rather than a written answer. Try rephrasing."),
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
  const helpers=window.siteCalculators, parse=window.siteGuide?.dimensionQuestion;
  if(newTopic(question)) {turns=[];previous=profile=packingPrevious=undefined;}
  if (direct && !local && packingPrevious?.multi && validQuestion(question) &&
      !helpers?.localOnly?.(question) && !helpers?.textOnly?.(question)) {
    const reviewed=visibleReview(parse?.(question,packingPrevious),question);
    if (reviewed!==question) {
      seeded=reviewed;
      input.value=reviewed;
      resize();
      status(tr("已填入上次清单，尚未发送。请核对后再点发送。","Review the filled inventory, then send. Nothing sent yet."));
      return;
    }
  }
  const route=choose(question,{local,direct,prior:packingPrevious,profile,helpers,parse});
  // Only the unchanged, manually resubmitted draft can request a second look.
  // The disputed reply remains on screen, never in the next model request.
  if (reviewDraft() && route.mode==="model") {
    route.recheck=true;
    route.review=true;
    route.useNotes=!!previous?.primary && !route.task && !route.check;
  }
  const {mode,tool,packing}=route;
  const blocked=mode==="private" || mode==="denied" || mode==="offline";
  const unavailable=mode==="missing", textMode=mode==="model";
  const browserOnly=mode==="browser" || unavailable || mode==="confirm" || mode==="profile";
  const requested=!local && !blocked && !tool && !browserOnly && $("refs").checked &&
    !helpers?.transformText?.(question) && (!route.review || route.useNotes);
  const shouldSend=!local && !blocked && !browserOnly && !(left===0 && reset>started);
  const base=packing?.followUp ? packingSeed(packingPrevious) : undefined;
  // Build only from this input and the eligible online turns. A checked plan
  // is local unless this message explicitly requested model interpretation.
  // A challenged answer is no longer evidence, even if the retry fails.
  const prior=route.recheck ? withoutRepeat(turns,question) : turns;
  const context=contextFor(question,prior,helpers);
  if (turns.length && !context.length) previous=undefined;
  const interpretation=textMode ? modelRequest(question,context,lang,route,helpers) : null;
  pending=ac;
  direct=false;seeded="";
  packingPrevious=undefined;
  feed.querySelector(".packing-actions")?.remove();
  feed.querySelector(".route-actions")?.remove();
  const user=el("p",question,"ask");
  feed.append(user); $("welcome").hidden=true;
  input.value="";
  status(mode==="profile" ? "" : browserOnly ? tr("正在本页试排…","Checking a layout…") :
    shouldSend ? tr("正在准备回答…","Preparing an answer…") : tr("正在查讲义…","Checking notes…"));
  update();showLast();
  let timer, data, note, reason=blocked?mode:local?"empty":shouldSend?"local":"limit";
  try {
    if (!browserOnly && !blocked && (local || requested || (!shouldSend && !tool && !textMode))) {
      try {note=await findNote(question,ac.signal);}catch{reason="missing";}
    }
    if(ac.signal.aborted) return;
    if(shouldSend) {
      const payload=textMode ? interpretation?.payload : {question,lang,turns:context};
      if (!payload) {reason="private";return;}
      if(note) Object.assign(payload,{edition:library.edition,key:publicNoteKey(note)});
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
      const init={method:"POST",headers,
        body:JSON.stringify(payload),credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:ac.signal};
      const res=await (device?.post ? device.post("/v1/chat",init) : fetch(api,init));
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
        (!note||data.key===publicNoteKey(note));
      const api = window.siteCalculators;
      const routedTool=success && data.via==="station" && toolReceipt(data);
      // An old node may return a parameter hint even for a request for text.
      // Never label a tool receipt as model inference, or a cloud guess as C++.
      const special=success && tool && !blocked ? api.result(tool,data) : "";
      const unexpected=success && toolReceipt(data) && (textMode || data.via!=="station");
      const matched=unexpected ? "" : special;
      const calculatorFollowUp=routedTool && !tool && !textMode;
      profile=route.subject;
      if(shouldSend) turns=context;
      const solved=packing && (packing.multi || packing.fit || packing.limit);
      if (packing?.multi || packing?.fit) packingPrevious=packing;
      let kind="other", onlineAnswer, offer;
      const fact=interpretation?.fact;
      // Retain a genuine text response even when automatic recognition chose
      // a solver. Keep it separate from calculations and future online turns.
      const comment=success && tool && !matched && textReply(data) ?
        {via:data.via,text:data.text} : undefined;
      if(unexpected) reason=data.via==="station"?"noModel":"unverified";
      if (mode==="profile") {
        profile=tool.subject;
        reply.append(el("span",tr("网页介绍 · 未发送问题 · 不扣次数","Site profile · no request or quota used"),"source"),
          el("p",api.local(tool,zh)));
        showProfile(reply,profile);
        offer="retry";
      } else if (mode==="confirm") {
        reply.append(el("span",tr("清单留在本页","Inventory kept here"),"source"),
          el("p",tr("这份清单尚未发送。要让模型解释，点「改为直问 AI」核对原题，再发送。",
            "Nothing sent. Select Ask AI instead to review the list, then send.")));
        offer="retry";
      } else if (unavailable) {
        reply.append(el("span",tr("装箱工具未加载","Packing tool unavailable"),"source"),
          el("p",tr("请刷新后重试。本次没有发送问题或扣次数。","Refresh to retry. No question sent or quota used.")));
        offer="retry";
      } else if (solved && matched!=="pack") {
        kind="packing";
        const origin=!shouldSend
          ? tr("浏览器计算 · 未发送问题 · 不扣次数","Browser calculation · no request or quota used")
          : tr("浏览器计算 · 未收到可核对的站主装箱结果","Browser calculation · no confirmed station layout");
        reply.append(el("span",origin,"source"));
        if(!shouldSend) routeHint(reply,packing);
        else if(matched==="notice") reply.append(el("small",tr("旧机仅返回参数提示，下面是本页试排。","The node returned input help only. The following layout is local."),"route-info"));
        helpers.packingView(reply,packing,zh);
        if (shouldSend && Number.isInteger(data?.left))
          reply.append(el("small",quotaText()));
        previous=null;
        turns=[];
        offer="explain";
      } else if (packing?.id==="format" && !tool) {
        kind="reset";
        reply.append(el("span",tr("输入提示","Input help"),"source"),el("p",api.local({kind:"pack"},zh)));
        previous=null;
        turns=[];
        offer="retry";
      } else if(tool && !blocked && (!matched || matched==="mismatch")) {
        const notice=matched==="mismatch"
          ? tr("两端计算结果不一致，请核对输入和约定。","The calculations disagree. Check the input and convention.")
          : !shouldSend
            ? tr("这次没有发送在线请求。","No online request sent.")
          : success && data.via==="cloud"
            ? tr("本次转到云端，未收到站主电脑的结果。","This request reached the cloud. No result from the site computer.")
            : tr("没有收到站主电脑的可核对结果。","No confirmed result from the site computer.");
        const fallback=api.local(tool,zh);
        const origin=tool.kind==="jones" && tool.braid ? tr("浏览器计算","Browser calculation") : tr("输入提示","Input help");
        reply.append(el("span",origin,"source"),el("p",api.display(fallback)),el("small",notice));
        // Local fallback is never sent as a prior station answer.
        previous=null;
        offer=tool.braid?"explain":"retry";
      } else if(success && !unexpected) {
        kind=solved && matched==="pack" ? "checked" : "sent";
        onlineAnswer=data.text;
        const models={"gemma4":"Gemma 4","qwen35-4b":"Qwen3.5 4B","qwen35-9b":"Qwen3.5 9B","gemma3-4b":"Gemma 3 4B"};
        const label=data.via==="station"?tr("站主设备","Site GPU"):tr("云端","Cloud");
        const engines={
          pack:tr("C++ 装箱程序","C++ packing"),
          both:tr("Jones 计算器 · 浏览器复核一致","Jones · browser verified"),
          jones:tr("Jones 计算器","Jones calculator"),
          notice:tr("参数检查","Input check")
        };
        const detail=matched || calculatorFollowUp
          ? [tr("站主设备","Site computer"),engines[matched] || tr("计算工具","Calculator")]
          : [label, Object.hasOwn(models,data.engine)?models[data.engine]:""];
        if (textMode) detail.push(route.recheck?tr("AI 复核","AI recheck"):tr("AI 解读","AI reply"));
        const used=data.turnsUsed-(route.review?1:0);
        if (used>0)detail.push(tr("参考 "+used+" 轮","Used "+used+" prior turn"+(used===1?"":"s")));
        if(Number.isInteger(data?.left))detail.push(quotaText());
        reply.append(el("span",detail.filter(Boolean).join(" · "),"source"));
        showFact(reply,fact);
        const warning=packingCaution(data.text,route.check,zh) ||
          (!matched && !calculatorFollowUp && replyCaution(question,data.text,api,zh,profile));
        if (fact && !warning) reply.append(el("small",tr("以下为 AI 解释，数字以网页验算为准。","AI explanation follows. Rely on the checked figures above."),"model-note"));
        showResponse(reply,api && (matched || calculatorFollowUp) ? api.display(data.text) : data.text,warning);
        if (profile==="model") showProfile(reply,profile,true,!!warning);
        if (!fact) offer="retry";
        if (matched || calculatorFollowUp) offer=matched==="notice"?"retry":"explain";
        if (solved && matched==="pack") showLayout(reply,packing);
        if(data.truncated)reply.append(el("small",tr("已达单次输出上限。可以追问「继续」。","Output limit reached. Ask me to continue.")));
        turns=warning ? withoutRepeat(context,question) : addTurn(context,question,data.text);
        previous=warning ? undefined : note;
      } else {
        const label=note?tr("本机检索","Local notes"):tr("提示","Notice");
        reply.append(el("span",route.recheck ? label+tr(" · AI 复核未完成"," · AI recheck incomplete") : label,"source"));
        if(!local||!note)reply.append(el("p",failText(reason)));
        if(profile==="model") showProfile(reply,profile,true,true);
        if(reason==="network" || reason==="timeout") {
          const test=el("button",tr("检查连接与额度","Check connection & quota"));
          test.type="button";test.onclick=openQuota;
          reply.append(test);
        }
        if(!local && !note && !blocked) {
          const btn=el("button",tr("只在本机查讲义","Search locally"));
          btn.type="button";
          btn.onclick=()=>{fresh(true);input.value=question;resize();$("compose").requestSubmit();};
          reply.append(btn);
        } else previous=note;
      }
      if (fact && (!success || unexpected)) showFact(reply,fact);
      if(route.check && helpers?.packingView) showLayout(reply,route.check);
      if(unexpected && Number.isInteger(data?.left)) reply.append(el("small",quotaText()));
      showComment(reply,comment);
      if(note)renderReference(note,reply,!success);
      if (packingPrevious?.multi && !unavailable) offerPackingChoices(reply,packingPrevious);
      if(offer) suggestModel(reply,question,packing,offer==="explain");
      feed.append(reply);
      pending=null;
      if (!blocked && !tool?.denied && !unavailable) remember(question,reply,kind,onlineAnswer,note,onlineAnswer && data?.truncated,base,fact,comment);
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
