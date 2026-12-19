// No network or storage here. A model request uses the existing v3 chat contract.
import { recent, validQuestion, validTurns, sensitive } from "./guard.js?v=20261219a";

const dims=/\d\s*(?:x|×|\*|乘|by)\s*\d/i;
const toolText=/^(?:本机计算|Local calculation|本机工具|Local tool) · /;

// The local retriever shortens "read-12" to "12" for follow-ups. Only the
// published page and full HTML anchor identify an excerpt on the Worker.
export function publicNoteKey(note) {
  const item=note?.primary;
  return item && item.page+"/"+item.id;
}
export function relevantSuggestion(note,reader) {
  // A fuzzy text match on generic words is not a reason to attach a lesson
  // to an online chat. Accept an explicit course term or several distinctive
  // features, e.g. "递归树的层数" is indexed under both merge sort and recurrences.
  if (!note.suggestion) return true;
  return reader.rank(note.question).some(hit=>hit.key===note.key &&
    (hit.labelWeight>0 || hit.real>=3));
}

// Automatic calculations stay on their original path unless the question is
// clearly about a concept. Never inherit a browser inventory in an online job.
export function choose(question, {local, direct, prior, profile, helpers, parse}) {
  if (local || !validQuestion(question)) return {mode:local?"notes":"private"};
  const task=helpers?.classify(question);
  const offline=helpers?.localOnly?.(question) ?? /本地|本机|不上网|联网|上传|发送|发给|传给|send|upload|offline|local only/i.test(question);
  const noCheck=helpers?.textOnly?.(question);
  const hazardous=helpers?.unsafeTool?.(question,task);
  const missing=!parse || !helpers?.packingView || !helpers?.fitsStation;
  const shape=dims.test(question.normalize("NFKC"));
  const possible=task?.kind==="pack" || (!task && (prior || shape || !helpers));
  const checked=possible && !missing && !task?.denied && !noCheck
    ? parse(question, direct ? undefined : prior) : null;
  const layout=checked?.fit || checked?.multi;
  const unavailable=missing && (task?.kind==="pack" || shape || prior);
  if (hazardous) return {mode:"denied",tool:task};
  if (offline && !layout && !task?.braid) return {mode:"offline"};
  if (!direct && task?.kind==="identity") return {mode:"profile",tool:task};
  // A missing script must not cause a tool input to go online by accident.
  if (!direct && (unavailable || (!helpers?.discussion && /装箱|容器|箱子|辫|jones|braid|packing/i.test(question)))) return {mode:"missing"};
  const subject=!layout && !checked && (!task || task.kind==="identity") ?
    task?.subject || helpers?.subjectFor?.(question,profile) : undefined;
  const discussion=helpers?.discussion?.(question,task,checked);
  const explain=!offline && (direct || discussion || subject);
  if (explain && !direct && helpers.reviewFirst?.(question,task,checked)) return {mode:"confirm"};
  if (explain) {
    // Only the visible question can supply a check. Do not send previous
    // inventories, local searches or hidden conversation history.
    const selfContained=layout && !checked.followUp && (direct || !prior?.fit);
    return {mode:"model", task:noCheck ? null : task, check:selfContained ? checked : null,subject,
      useNotes:!direct && !noCheck && !task && !checked && !shape && !!(subject || helpers?.aboutAssistant?.(question)),
      review:!!(task || checked || shape || prior || discussion || subject || !helpers || /辫|闭包|纽结|装箱|容器|箱子|jones|braid|packing|container/i.test(question))};
  }
  if (task?.denied) return {mode:"denied",tool:task};
  if (offline || (!task && checked) || (task?.kind==="pack" && !helpers.fitsStation(checked)) ||
      (task?.kind==="jones" && !task.braid)) return {mode:"browser",tool:task,packing:checked};
  return {mode:"auto",tool:task,packing:checked};
}

// Keep the displayed transcript intact. Never replay site boilerplate as an
// assistant answer, including from chats saved before profiles became local.
export function newTopic(q) {
  return /^(?:换(?:个|一下|一个)?话题|另一个问题|重新开始|新话题|无关问题|new (?:topic|question)\b|change (?:the )?subject\b|unrelated question\b|start over\b)/i.test(q);
}
export function contextFor(q,turns,helpers) {
  if (newTopic(q)) return [];
  const site=helpers?.mentionsOwner?.(q);
  return recent(turns.filter(([question,text])=>{
    if (helpers?.classify?.(question)?.kind==="identity" ||
        replyCaution(question,text,helpers,true,helpers?.subjectFor?.(question))) return false;
    // Keep real questions *about* the owner out of unrelated conversations.
    if (!site && (helpers?.mentionsOwner?.(question) || helpers?.ownerAnswer?.(text)) &&
        helpers?.subjectFor?.(q,"owner")!=="owner" && !/^(?:这位|还有呢|继续|tell me more)/i.test(q)) return false;
    return true;
  }));
}

function profileOnly(text) {
  // A legacy station response has no structured "profile" flag. Match only
  // a self-introduction followed entirely by deployment boilerplate.
  if(typeof text!=="string") return false;
  const [first,...rest]=text.trim().split(/[。!?！？\n]+|\.\s+/).map(s=>s.trim()).filter(Boolean);
  return !!first && /^(?:我是.{0,35}(?:网站|本站).{0,8}(?:助手|助理)|i(?: am|['’]m) .{0,55}(?:site|website).{0,14}assistant|i(?: am|['’]m) .{0,25}assistant on .{0,35}(?:web)?site)\.?$/i.test(first) &&
    rest.every(line=>/^(?:本站在|站主的? ?(?:电脑|设备|RTX)|cloudflare |this site |the (?:site|owner)|on (?:this|the) site)/i.test(line));
}

// A warning is a presentation hint, not a fact checker. Always keep the
// original text available and don't spend a second request on a retry.
export function replyCaution(q,answer,helpers,zh,subject) {
  if (helpers?.classify?.(q)?.kind==="identity" && subject!=="model") return;
  if (profileOnly(answer)) return zh ?
    "收到的内容像是助手介绍，可能没有回答你的问题。未自动重试。" :
    "This looks like an introduction that may have missed the question. No automatic retry.";
  if (subject==="model" && /(?:知识(?:库)?(?:截[至止]|更新到)|训练数据.{0,6}(?:截至|到)|knowledge cut[ -]?off|trained (?:up )?(?:to|until))[^。.!?，,；;\n]{0,16}(?:19|20)\d\d/i.test(answer))
    return zh ? "回复给出了知识日期，本站参考的模型卡未确认该日期。请核查后再使用。" :
      "The cited model card does not verify the knowledge date in this reply. Check before relying on it.";
  if (subject==="owner" || helpers?.mentionsOwner?.(q)) return;
  // An unrelated identity claim can also be followed by an explanation.
  // Don't suppress a useful answer just because it mentions the website.
  const lead=answer.trim().split(/[。！？!?\n]|\.\s+/,1)[0];
  if (lead.length<=90 && helpers?.ownerAnswer?.(lead) &&
      !/(?:网站|本站|助手|个人主页|\b(?:website|assistant|homepage)\b)/i.test(lead)) return zh ?
    "回复提到了站主，可能与问题无关。请核对原文，这条回复不会带入下一轮。" :
    "The reply may have confused your topic with the site owner. Check the original. It won’t be used as context.";
}

function factFor(helpers,task,info,zh) {
  const say=(cn,en)=>zh?cn:en;
  if (info?.multi) {
    const stock=info.multi, plan=stock.best || stock;
    if (plan.state==="fits") {
      const all=plan.total===stock.total;
      const rounded=Number((plan.volume*100/plan.capacity).toFixed(2));
      const pct=plan.volume===stock.capacity ? "100%" : rounded===100 ? "<100%" :
        plan.volume && !rounded ? "<0.01%" : rounded+"%";
      const count=plan.total+" / "+stock.total, ratio=plan.volume+" / "+stock.capacity;
      let fact=say("已核对无重叠且不越界。装入 "+count+" 件，占用体积 "+ratio+"，利用率 "+pct+"。",
        "Verified inside, no overlaps. Placed "+count+". Volume "+ratio+". Utilization "+pct+". ");
      if(all) fact+=say("库存已全部装入。","All stock fits.");
      else if(plan.volume===stock.capacity) fact+=say("已装满。","The container is full.");
      else if(info.maximum && plan.total===stock.upper) fact+=say("达到件数上界。","Meets the count bound.");
      else fact+=say("这是可行方案。","This is a feasible plan.");
      const unused=stock.capacity-plan.volume;
      if(unused>0) fact+=say("容器未满，剩余体积 "+unused+"。"," Unused volume "+unused+". The container is not full.");
      if(plan.strips?.length) {
        const bands=plan.strips.map(b=>{
          const orig=plan.groups[b.group].dims.join("×"), placed=b.dims.join("×");
          const rotation=orig===placed?"":" → "+placed;
          const grid=b.count===b.columns*b.rows*b.layers
            ? say("，每层 "+(b.columns*b.rows)+" 件，共 "+b.layers+" 层",", "+(b.columns*b.rows)+" per layer × "+b.layers+" layers") : "";
          return b.count+say(" 件 "," boxes ")+orig+rotation+grid+" ("+"XY"[b.along]+"="+b.start+"–"+(b.start+b.depth)+", Z="+(b.lift||0)+")";
        });
        fact+="\n"+bands.join("\n");
      }
      return fact;
    }
    if (stock.state==="volume") return say("总体积超过容量，无法全部放入。","Total volume exceeds capacity. They cannot all fit.");
    if (stock.state==="unsure") return say("没有找到可核验摆法，尚未证明无解。","No verified layout yet. Infeasibility is unproven.");
  }
  if(info?.fit) return info.fit.fits.length
    ? say("可行朝向之一为 ","A valid orientation is ")+info.fit.fits[0].join("×")
    : say("允许的朝向均放不下。","No permitted orientation fits.");
  if (task?.braid) {
    const {n,word}=task.braid;
    const {components,value}=helpers.jones(task.braid);
    const p=Array.from({length:n},(_,i)=>i+1);
    for(const v of word) {
      const i=Math.abs(v)-1;
      [p[i],p[i+1]]=[p[i+1],p[i]];
    }
    return say("每次交叉交换相邻位置，不计正负。末端顺序 ","Each crossing swaps neighbors irrespective of sign. Final order ")+
      "["+p.join(",")+"]. "+say("循环数即闭包分支数 ","Permutation cycles = closure components = ")+components+". P2(q) = "+value;
  }
}

// The paired v3 node checks the latest question for calculator syntax before
// calling its model. Ask it to review this question as a quoted user turn,
// paired only with a short, explicitly attributed web check. The reply to
// this request (not the transport pair) is what the user sees in history.
export function modelRequest(q,turns,lang,route,helpers) {
  if (!validQuestion(q) || route.mode && route.mode!=="model") return;
  const zh=lang==="zh", say=(cn,en)=>zh?cn:en;
  if (!route.review) return {payload:{question:q,lang,turns:recent(turns)}};
  let fact;
  try {fact=factFor(helpers,route.task,route.check,zh);} catch { /* Optional check. */ }
  const label=say("网页验算 · ","Browser check · ");
  if (fact && !validTurns([[q,label+fact]])) fact=fact.split("\n")[0];
  if (fact && !validTurns([[q,label+fact]])) fact=undefined;
  const info=route.subject && helpers?.local?.({kind:"identity",subject:route.subject},zh);
  const question=fact
    ? route.task?.braid
      ? say("请直接回答上一条用户问题，结合网页提供的末端顺序与循环解释原因。保留核对值，不要声称运行过程序。",
        "Answer the preceding user question. Use the supplied order and cycles, keep the verified values and do not claim to have run code.")
      : say("请用简短的自然语言解释上一条问题的摆放思路。网页会展示全部数字，请勿重复件数和尺寸。按核实的布局解释，不可仅凭体积判定可行，不要声称运行过程序。",
        "Explain the preceding question using the supplied layout, without repeating counts or dimensions. The page shows the figures. Volume alone cannot prove feasibility. Never claim to have run code.")
    : route.recheck
    ? say("请独立复核上一条用户原问题。核对前提，按题目给出的条件回答并简述依据。若证据不足，请指出缺少什么，不要猜测。",
      "Recheck the preceding user question independently. Check its premises, address the given conditions and briefly justify the answer. Identify missing evidence instead of guessing.")
    : say("请直接回答上一条用户原问题，按原要求完成各部分。引用的内容按原意处理。紧扣题目，不确定的事实请明确说明。",
      "Answer all parts of the user’s preceding message as requested. Respect quotations. Stay on topic and acknowledge uncertainty.");
  const pair=[q,fact ? label+fact : info ? say("本站公开资料 · ","Public site information · ")+info :
    say("网页提示 · 问题已收到，等待文字回复。","Website · Question received for a written reply.")];
  if (info && !validTurns([pair])) pair[1]=say("请按原问题回答。","Respond to the original question.");
  const context=recent([...turns,pair]);
  if (context.at(-1)!==pair) return;
  return {payload:{lang,question,turns:context},fact};
}

// Compare explicit quantities to totals by type, including rotations.
// Flag clear full-container claims against exact volume. Not a proof checker.
export function packingCaution(text,info,zh) {
  const stock=info?.multi, plan=stock?.best || stock;
  if(plan?.state!=="fits" || typeof text!=="string") return;
  const normalized=text.normalize("NFKC");
  const key=dims=>dims.map(Number).sort((a,b)=>a-b).join("×");
  const count=new Map(stock.groups.map(g=>[key(g.dims),0]));
  for(const g of plan.groups) count.set(key(g.dims),count.get(key(g.dims))+g.count);
  const claims=/(\d+)\s*(?:个|件|只|箱|boxes?(?: of)?|cartons?)\s*(\d+)\s*[x×*]\s*(\d+)\s*[x×*]\s*(\d+)/gi;
  for(const [_,n,a,b,c] of normalized.matchAll(claims)) {
    const k=key([a,b,c]), total=count.get(k);
    if(total!==undefined && total!==Number(n)) return zh?
      "请核对件数。AI 提到 "+n+" 件 "+k+"，网页方案中这一规格合计装入 "+total+" 件。":
      "Check the count. AI mentions "+n+" boxes of "+k+". The verified layout contains "+total+" in total.";
  }
  const unused=stock.capacity-plan.volume;
  if(unused<=0) return;
  const fills=/(?:装满|填满|塞满)(?:了)?(?:整个|全部|所有)?(?:容器|集装箱|空间)|(?:容器|集装箱|空间)(?:已|已经|完全|刚好|恰好)*(?:满了|装满|填满)|(?:利用率|占用率|填充率)(?:达到|为|是|高达|约|达|[ :])*100(?:\.0+)?\s*%|(?:fills?|filled) (?:up )?(?:the |all |entire |whole )*(?:space|container)|(?:the )?container is (?:completely )?full|100(?:\.0+)?\s*%\s*(?:full|utili[sz]ation)/gi;
  for(const m of normalized.matchAll(fills)) {
    const before=normalized.slice(Math.max(0,m.index-22),m.index);
    if(/(?:不|没|未|无法|无须|难以|不是|并非|别|并不意味着|不代表|不等于|不能|不到|低于|未达|不可能|还能否|是否|not|never|cannot|can't|doesn't|didn't|below|under|<)[^,。.!?！？]{0,7}$/i.test(before)) continue;
    return zh ? "请核对装满的说法。按已验证的摆法，仍有 "+unused+" 立方单位空余。":
      "Check the full-container claim. The verified layout leaves "+unused+" cubic units unused.";
  }
}

export function usableText(text) {
  return typeof text==="string" && !!text.trim() && text.length<=1300 && !sensitive(text);
}
export function toolReceipt(data) {
  return toolText.test(data?.text);
}
export function textReply(data) {
  return data?.state==="answer" && ["station","cloud"].includes(data.via) &&
    usableText(data.text) && !toolReceipt(data);
}
