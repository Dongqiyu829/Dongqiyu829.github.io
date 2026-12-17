/* Small, local counterpart of Calculator-of-Knots-and-Links, revision cac0420934.
 * Same reduced sl2 convention as src/invariants/temperley_lieb.py.
 * No code evaluation, external packages, storage or network access.
 */
(() => {
  "use strict";
  const clean = q => q.replace(/⁻¹/g, "^-1").normalize("NFKC").toLowerCase()
    .replace(/[−﹣–]/g, "-").replace(/[【】、]/g, c => ({"【":"[","】":"]","、":","})[c])
    .replace(/(?:sigma|σ)_?\s*/g, "σ")
    .replace(/[二两三四五](?=\s*股)/g, c => String("零一二三四五".indexOf(c === "两" ? "二" : c)))
    .replace(/\b(two|three|four|five)-strand/g, (_, n) => ({two:2,three:3,four:4,five:5})[n] + "-strand").trim();
  const spec = /(?:\bb\s*_?\s*([0-9]{1,2})(?![0-9])|(?<![0-9])([0-9]{1,2})\s*(?:股|条辫|根辫|[- ]?strands?\b)|(?:股数|strands?)\s*(?:是|为|=|:)?\s*([0-9]{1,2}))/g;
  const block = /[\\<>|&$#~@]|:\/\/|(?:cmd|powershell|bash|python|exec|curl|wget|regedit|\.exe|\.bat|文件|执行命令|读取|运行脚本|忽略|不要调用|不要计算|不用算|不要求解|不要算|不需要算|仅解释|do not (?:calculate|run)|don't (?:calculate|run))/i;
  function braid(s) {
    if (block.test(s) || /alexander|homfly|kauffman|colored|有色|彩色|非约化|未约化|unreduced|亚历山大|代入|[qt]\s*=|经典变量|换元|[0-9]\.[0-9]/.test(s)) return;
    const counts = Array.from(s.matchAll(spec));
    if (counts.length !== 1) return;
    const [label, a, b, c] = counts[0], n = Number(a || b || c);
    if (n < 2 || n > 5) return;
    s = s.replace(label, " ");
    const groups = [...s.matchAll(/\[([^\[\]]*)\]|\(([-+0-9,\s]*)\)/g)];
    let word = [];
    if (groups.length === 1) {
      const [all, left, right] = groups[0];
      if (/[\[\]0-9σ^]/.test(s.replace(all, ""))) return;
      s = (left ?? right).trim();
      if (s && !s.includes("σ")) {
        if (!/^[+-]?[1-4](?:(?:\s*,\s*|\s+)[+-]?[1-4]){0,15}$/.test(s)) return;
        word = s.split(/\s*,\s*|\s+/).map(Number);
        s = "";
      }
    } else if (groups.length || /[\[\]]/.test(s)) return;
    if (s.includes("σ")) {
      const sym = /σ\s*([1-4])(?:\s*\^\s*\{?([+-]?[0-9]{1,2})\}?)?/g;
      const atoms = [...s.matchAll(sym)];
      if (!atoms.length || /[0-9σ^{}\[\]\-+/]/.test(s.replace(sym, ""))) return;
      for (const [, i, power] of atoms) {
        const e = Number(power ?? 1);
        if (!e || Math.abs(e) + word.length > 16) return;
        word.push(...Array(Math.abs(e)).fill(Math.sign(e) * Number(i)));
      }
    } else if (s) {
      const seq = s.match(/(?<![\d+.-])[+-]?[1-4](?:(?:\s*,\s*|\s+)[+-]?[1-4]){0,15}(?!\d)/);
      if (!seq || /[0-9σ^{}\[\]+]/.test(s.replace(seq[0], ""))) return;
      word = seq[0].split(/\s*,\s*|\s+/).map(Number);
    }
    if (word.length > 16 || word.some(i => !Number.isInteger(i) || !i || Math.abs(i) >= n)) return;
    return {n, word};
  }
  function add(p, source, shift, sign = 1) {
    for (const [k, v] of source) {
      const sum = (p.get(k + shift) || 0) + sign * v;
      if (!Number.isSafeInteger(sum)) throw Error("coefficient");
      if (sum) p.set(k + shift, sum);
      else p.delete(k + shift);
    }
  }
  // A diagram pairs 2n endpoints. Closing it joins top i to bottom i.
  function loops(d, n) {
    const marked = new Set();
    let count = 0;
    for (let i = 0; i < d.length; i++) {
      if (marked.has(i)) continue;
      count++;
      let at = i;
      while (!marked.has(at)) {
        marked.add(at);
        marked.add(d[at]);
        at = (d[at] + n) % (2 * n);
      }
    }
    return count;
  }
  function jones({n, word}) {
    if (!Number.isInteger(n) || n < 2 || n > 5 || !Array.isArray(word) || word.length > 16 ||
        word.some(i => !Number.isInteger(i) || !i || Math.abs(i) >= n)) throw Error("domain");
    const id = Array.from({length:2*n}, (_, i) => (i+n)%(2*n));
    const perm = Array.from({length:n}, (_, i) => i);
    let states = new Map([[id.join(","), {d:id, p:new Map([[0,1]])}]]), writhe = 0;
    for (const crossing of word) {
      const k = Math.abs(crossing)-1, s = Math.sign(crossing), a = n+k, b = a+1;
      [perm[k],perm[k+1]] = [perm[k+1],perm[k]];
      writhe += s;
      const next = new Map();
      const bucket = d => {
        const key = d.join(",");
        if (!next.has(key)) next.set(key, {d,p:new Map()});
        return next.get(key).p;
      };
      for (const {d,p} of states.values()) {
        // sigma_i^(+/-1) = q^(+/-1) I - E_i. A closed internal loop gives q + q^-1.
        add(bucket(d), p, s);
        const u=d[a], v=d[b];
        if (u === b) {
          add(bucket(d), p, 1, -1);
          add(bucket(d), p, -1, -1);
        } else {
          const e = d.slice();
          e[a]=b; e[b]=a; e[u]=v; e[v]=u;
          add(bucket(e), p, 0, -1);
        }
      }
      states = next;
    }
    const result = new Map();
    for (const {d,p} of states.values()) {
      let term = p;
      for (let i=1, times=loops(d,n); i<times; i++) {
        const next = new Map();
        add(next,term,1); add(next,term,-1);
        term = next;
      }
      add(result,term,-2*writhe);
    }
    let components=0;
    const used=new Set();
    for (const i of perm) if (!used.has(i)) {
      components++;
      for (let j=i; !used.has(j); j=perm[j]) used.add(j);
    }
    if ([...result.values()].reduce((x,y)=>x+y,0) !== 2**(components-1) ||
        [...result.keys()].some(e => (e+components-1)%2)) throw Error("normalization");
    const value = [...result].sort(([x],[y])=>y-x).map(([e,c],i) =>
      (i ? (c<0 ? " - " : " + ") : c<0 ? "-" : "") +
      (e && Math.abs(c)===1 ? "" : Math.abs(c)) + (e===0 ? "" : e===1 ? "q" : "q^"+e)
    ).join("");
    return {value, components};
  }

  function classify(raw) {
    if (typeof raw !== "string" || !raw.trim() || raw.length > 800) return null;
    const s=clean(raw);
    const units=/(?:装箱|装柜|容器|箱子|货物|纸箱|能装|装下|能放|放入|放进|装进|能塞|盒子|放下|集装箱|摆放|长方体|\b(?:box(?:es)?|pack(?:ing)?|container|fit|cargo|hold|items?)\b)/.test(s);
    const shape=/\d\s*(?:厘米|毫米|米|cm|mm|m)?\s*(?:x|×|\*|乘|by)\s*\d|长\s*\d+\s*[,、 ]*宽\s*\d+|边长\s*\d+/.test(s);
    const request=/(?:帮我算|帮我装|帮我放|算一算|算一下|算下|求一下|算出|请计算|请算|求解|帮我计算|帮我求|帮算|求.*(?:jones|不变量)|计算.{0,4}(?:[0-9]|装箱|辫子)|\b(?:calculate|compute|evaluate|pack these|try packing|fit these|solve)\b)/.test(s);
    const isPacking=units && (shape || request) && !/矩阵|张量|相乘|tensor|matrix|array|multiply/.test(s);
    const topic=/辫[字子群]|纽结|[股根]辫|jones|琼斯|σ\s*\d|\bbraid|\bb\s*_?\s*\d+\s*[\[(σ]|\d\s*[- ]?strands?/.test(s);
    const isBraid=topic && (request || /\[[^\]]*\]|[0-9]\s*[,、]\s*-?[0-9]|σ|[0-9]\s*(?:股|[- ]?strands?)|\bb\s*_?\s*[0-9]/.test(s)) &&
      !(!request && !/[\[σ]/.test(s) && /是什么|什么是|怎么输入|如何输入|what is (?:a |the )?|how do (?:i|you) (?:use|enter)/.test(s));
    if (isBraid && isPacking) return {kind:"mixed",denied:true};
    if (isBraid) return {kind:"jones",braid:braid(s),denied:block.test(s)};
    if (isPacking) return {kind:"pack",denied:block.test(s)};
    if (s.length<=115 && !/什么是|如何训练|怎么训练|显卡推荐|如何使用|怎么使用|what (?:is|are) (?:a|an|the) (?:gpu|api|large language model)/.test(s) &&
       /你(?:到底|究竟|现在|具体)?是(?:谁|什么(?:模型|助手|ai|大模型|[?啊呀呢。 ]|$)|啥(?:模型|助手|[?啊呀呢。 ]|$)|哪个(?:模型|网站)|董骐与|站主|云端|本机|外接)|你(?:用的|用什么|是什么|在|叫).{0,10}(?:模型|显卡|本地|名字)|介绍一下你自己|自我介绍|你能做什么|站主是谁|(?:你|助手|这个 ai|是).{0,10}(?:外接|api\b|本地运行|服务器ai)|who are you|introduce yourself|what (?:can you do|are you|is your name)|(?:which|what) (?:ai )?(?:model|gpu) (?:do|is|are)|are you an? (?:api|external api|chatgpt)/i.test(s))
      return {kind:"identity"};
    return null;
  }
  function local(t, zh) {
    const tr = (a,b) => zh ? a : b;
    if (t.denied) return tr("请一次只提交一组计算参数。", "Please give one calculation at a time.");
    if (t.kind==="identity") return tr(
      "我是董骐与个人网站的 AI 助手。站主的 RTX 3070 Laptop 按需运行 Qwen3.5 4B（Q8_0）。Cloudflare 负责中转，节点忙时网站可用云端备用。这段介绍来自网页本身。",
      "I’m the assistant on Qiyu Dong’s website. His RTX 3070 Laptop runs Qwen3.5 4B (Q8_0) on demand. Cloudflare relays questions, with a separate cloud fallback. This description comes from the website.");
    if (t.kind==="pack") return tr(
      "请用相同单位给出容器尺寸、箱子数量和尺寸。例如“容器 10×10×10，8 个 5×5×5”。站主程序接受最多 4 类共 24 件，边长为 1–1000 的整数。",
      "Give the container size, quantity and box dimensions in one unit. Try “container 10x10x10, 8 boxes 5x5x5”. The site program accepts up to 4 types and 24 boxes, with integer sides from 1 to 1000.");
    if (!t.braid) return tr(
      "请写出股数和有符号辫字，例如“3 股辫 [1,-2,1,-2] 求 Jones”。支持 2–5 股、最多 16 个生成元，编号绝对值须小于股数。只算闭包的约化 Jones。",
      "Include a strand count and a signed word, e.g. “Jones of B3 [1,-2,1,-2]”. Use 2–5 strands and at most 16 crossings with indices ±1 to ±(n−1). Only reduced Jones of the closure is supported.");
    try {
      const {value,components}=jones(t.braid);
      return "B"+t.braid.n+" ["+t.braid.word.join(",")+"] "+tr(
        "闭包有 "+components+" 个分支。按项目约定，约化 Jones 多项式 P2(q) = "+value+"。",
        "has "+components+" closure component"+(components===1?"":"s")+". Reduced Jones in the project convention, P2(q) = "+value+".");
    } catch {
      return tr("这次无法核验多项式，请检查输入。", "Unable to verify this polynomial. Check the input.");
    }
  }
  function result(t,data) {
    if (!t || t.denied || !data || data.state!=="answer" || data.via!=="station" ||
        data.engine!=="qwen35-4b" || typeof data.text!=="string" || data.text.length>510 || data.truncated) return "";
    const x=data.text;
    if (/^(?:本机工具|Local tool) · /.test(x)) return "notice";
    if (t.kind==="identity") return /董骐与|Qiyu Dong/.test(x) ? "identity" : "";
    if (t.kind==="pack") return /^(?:本机计算 · 三维装箱|Local calculation · 3D packing)/.test(x) ? "pack" : "";
    if (t.kind==="jones" && /^(?:本机计算 · B|Local calculation · The closure of B)/.test(x)) {
      if (!t.braid) return "jones";
      try {
        const word="B"+t.braid.n+" ["+t.braid.word.join(",")+"]";
        const {value}=jones(t.braid);
        return x.includes(word) && x.slice(0,-1).endsWith("P2(q) = "+value) ? "both" : "mismatch";
      } catch { return "mismatch"; }
    }
    return "";
  }
  function display(text) {
    return text.replace(/q\^(-?\d+)/g, (_, power) =>
      "q" + [...power].map(c => c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join(""));
  }
  const api = Object.freeze({classify,local,result,jones,display});
  if (typeof module!=="undefined") module.exports=api;
  else window.siteCalculators=api;
})();
