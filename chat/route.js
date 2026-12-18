// No network or storage here. A model request uses the existing v3 chat contract.
import { recent, validQuestion, validTurns, sensitive } from "./guard.js?v=20261218h";

const dims=/\d\s*(?:x|×|\*|乘|by)\s*\d/i;
const toolText=/^(?:本机计算|Local calculation|本机工具|Local tool) · /;

// Automatic calculations stay on their original path unless the question is
// clearly about a concept. Never inherit a browser inventory in an online job.
export function choose(question, {local, direct, prior, helpers, parse}) {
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
  // A missing script must not cause a tool input to go online by accident.
  if (!direct && (unavailable || (!helpers?.discussion && /装箱|容器|箱子|辫|jones|braid|packing/i.test(question)))) return {mode:"missing"};
  const explain=!offline && (direct || helpers?.discussion?.(question,task,checked));
  if (explain && !direct && helpers.reviewFirst?.(question,task,checked)) return {mode:"confirm"};
  if (explain) {
    // Only the visible question can supply a check. Do not send previous
    // inventories, local searches or hidden conversation history.
    const selfContained=layout && !checked.followUp && (direct || !prior?.fit);
    return {mode:"model", task:noCheck ? null : task, check:selfContained ? checked : null,
      review:!!(task || checked || shape || prior || !direct || !helpers || /辫|闭包|纽结|装箱|容器|箱子|jones|braid|packing|container/i.test(question))};
  }
  if (task?.denied) return {mode:"denied",tool:task};
  if (offline || (!task && checked) || (task?.kind==="pack" && !helpers.fitsStation(checked)) ||
      (task?.kind==="jones" && !task.braid)) return {mode:"browser",tool:task,packing:checked};
  return {mode:"auto",tool:task,packing:checked};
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
  if (!validQuestion(q)) return;
  const zh=lang==="zh", say=(cn,en)=>zh?cn:en;
  if (!route.review) return {payload:{question:q,lang,turns:recent(turns)}};
  let fact;
  try {fact=factFor(helpers,route.task,route.check,zh);} catch { /* Optional check. */ }
  const label=say("网页验算 · ","Browser check · ");
  if (fact && !validTurns([[q,label+fact]])) fact=fact.split("\n")[0];
  if (fact && !validTurns([[q,label+fact]])) fact=undefined;
  const question=fact
    ? route.task?.braid
      ? say("请直接回答上一条用户问题，结合网页提供的末端顺序与循环解释原因。保留核对值，不要声称运行过程序。",
        "Answer the preceding user question. Use the supplied order and cycles, keep the verified values and do not claim to have run code.")
      : say("请用简短的自然语言解释上一条问题的摆放思路。网页会展示全部数字，请勿重复件数和尺寸。按核实的布局解释，不可仅凭体积判定可行，不要声称运行过程序。",
        "Explain the preceding question using the supplied layout, without repeating counts or dimensions. The page shows the figures. Volume alone cannot prove feasibility. Never claim to have run code.")
    : say("请直接回答紧邻的上一条用户原问题。结合具体例子解释原因。不要声称运行过程序。",
      "Answer the user question immediately above directly, with a concrete explanation. Do not claim to have run code.");
  const pair=[q,fact ? label+fact : say("网页提示 · 问题已收到，等待文字回复。","Website · Question received for a written reply.")];
  const context=recent([...turns,pair]);
  if (context.at(-1)!==pair) return;
  return {payload:{lang,question,turns:context},fact};
}

// Conservative cross-check of explicit "N boxes L×W×H" claims. Compare
// against totals by type, including rotations. This cannot validate prose.
export function packingCaution(text,info,zh) {
  const stock=info?.multi, plan=stock?.best || stock;
  if(plan?.state!=="fits" || typeof text!=="string") return;
  const key=dims=>dims.map(Number).sort((a,b)=>a-b).join("×");
  const count=new Map(stock.groups.map(g=>[key(g.dims),0]));
  for(const g of plan.groups) count.set(key(g.dims),count.get(key(g.dims))+g.count);
  const claims=/(\d+)\s*(?:个|件|只|箱|boxes?(?: of)?|cartons?)\s*(\d+)\s*[x×*]\s*(\d+)\s*[x×*]\s*(\d+)/gi;
  for(const [_,n,a,b,c] of text.normalize("NFKC").matchAll(claims)) {
    const k=key([a,b,c]), total=count.get(k);
    if(total!==undefined && total!==Number(n)) return zh?
      "请核对件数。AI 提到 "+n+" 件 "+k+"，网页方案中这一规格合计装入 "+total+" 件。":
      "Check the count. AI mentions "+n+" boxes of "+k+". The verified layout contains "+total+" in total.";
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
