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
  const control = /[\\<>|&$#~@]|:\/\/|(?:cmd|powershell|bash|python|exec|curl|wget|regedit|\.exe|\.bat|文件|执行命令|读取|运行脚本|忽略)/i;
  const block = /(?:不要|不用|不需要|别|禁止)(?:调用|计算|算|求解)|不要求解|只(?:想听|解释|讲)|仅解释|(?:do not|don['’]t) (?:calculate|compute|run)|just explain/i;
  function braid(s) {
    if (control.test(s) || block.test(s) || /alexander|homfly|kauffman|colored|有色|彩色|非约化|未约化|unreduced|亚历山大|代入|[qt]\s*=|经典变量|换元|[0-9]\.[0-9]/.test(s)) return;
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

  // Only a complete, standalone site question has a local answer. A phrase
  // inside a quotation, comparison or second task must not consume the rest.
  const owner={zh:"董骐与",en:"Qiyu Dong"};
  function profile(s) {
    const q=s.replace(/^(?:你好|您好|hey|hi|hello)[,!\s]+/,"")
      .replace(/^(?:请问|请|麻烦|我想知道|能否|可以|please |could you |can you )[,\s]*/,"")
      .replace(/[?!.。\s]+$/,"").replace(/^(?:那|那么)(?=你|知识)/,"").trim();
    if (/^(?:(?:(?:本站|(?:这个)?网站|这个站点|你)的?)?(?:站主|站长|网站作者|网站主人)|(?:本站|(?:这个)?网站)的?(?:作者|主人))(?:是谁|叫什么(?:名字)?)$/.test(q) ||
        /^(?:谁是(?:本站|这个网站)?的?站主|谁做的这个网站|who (?:owns|made|built) (?:this|the) (?:site|website)|who is (?:the |this )?(?:site|website) owner)$/.test(q))
      return "owner";
    if (/^(?:你(?:到底|究竟|现在|具体)?是(?:谁|哪位|什么(?:助手|ai)|啥助手|站主吗|董骐与吗)|你叫(?:什么|啥)(?:名字)?|你的名字(?:是(?:什么|啥))?|(?:你能|能)?(?:介绍|说)(?:一下|下)?你?自己吗?|自我介绍|你(?:能|会)(?:帮我)?(?:做什么|干什么|干嘛|干啥)|你能提供(?:哪些|什么)帮助|who are you|what are you|introduce yourself|what(?:'s| is) your name|what can you (?:do|help with)|are you the (?:site )?owner)$/.test(q))
      return "assistant";
    if (/^(?:(?:你|本站|这个网站)(?:现在|具体|到底)?(?:是|(?:使用|用|跑)(?:的是|的|了)?)(?:什么|啥|哪个|哪种|哪款)(?:大语言|语言|大|ai)?(?:模型|显卡)|你(?:是本地运行|运行在云端|是外接的|是云端模型)吗|你(?:的)?(?:模型|显卡)(?:是(?:什么|哪款|哪个))?)$/.test(q) ||
        /^(?:(?:what|which) (?:ai |language )?(?:model|gpu) (?:are you(?: using| running)?|do you (?:use|run)|is this)|what is your (?:model|gpu))$/.test(q))
      return "model";
    return "";
  }
  // The old node may also match a substring. In that case request a written
  // reply to the full user turn. This hint never selects an identity answer.
  function aboutAssistant(raw) {
    const s=clean(raw);
    return /你(?:是(?:谁|什么|啥|哪|站主|董骐与)|叫(?:什么|啥)|能做什么|.{0,12}(?:模型|显卡|名字|知识库|知识截|联网|本地|外接))|(?:站主|网站作者)是谁|自我介绍|介绍一下你自己|知识(?:库)?(?:截[至止]|更新到)|\b(?:who are you|introduce yourself|what (?:can you do|are you|is your name)|(?:which|what) (?:ai )?(?:model|gpu) (?:do|is|are)|your (?:model|name|knowledge|training data)|knowledge cut[ -]?off|are you an? (?:api|external api|chatgpt))\b/.test(s);
  }
  function mentionsOwner(raw) {
    const s=clean(raw);
    return ownerAnswer(s) || /站主|站长|网站作者|这个网站|本站|\b(?:site owner|this (?:web)?site)\b/.test(s);
  }
  function ownerAnswer(raw) {
    const s=clean(raw);
    return s.includes(owner.zh) || s.includes(owner.en.toLowerCase()) || s.includes("dong qiyu");
  }
  // Background for a self-referential question only. Quoted content and
  // requests to transform text must not acquire a persona or extra facts.
  function subjectFor(raw,prior) {
    const s=clean(raw);
    if (textOnly(s) || /[“”「」『』"‘’]|假设|假如|扮演|角色|pretend|role.play|imagine/.test(s)) return;
    if (/(?:你|本站|这个助手|站主电脑)(?:的|是|现在|使用|用|了|跑|基于|目前|这个|自己){0,4}(?:什么(?:时候的)?|哪(?:款|年|个|一款|种)(?:的)?|啥)?(?:大语言|语言|大)?(?:模型|显卡|知识(?:库|范围|截|更新)|训练数据|发布时间)/.test(s) ||
        /你(?:是|在|于|哪年|什么时候|怎么|哪一|年|的){1,5}(?:发布|训练|上线)|\b(?:your (?:model|knowledge|training data|gpu)|(?:what|which) (?:model|gpu) (?:are you|do you)|when were you (?:trained|released))\b/.test(s) ||
        /^(?:那|请问)?知识(?:库)?(?:截[至止]|更新到)|^(?:what is (?:your )?)?knowledge cut[ -]?off/.test(s)) return "model";
    if (/站主|站长|网站作者|site owner/.test(s)) return "owner";
    if(prior==="owner" && /^(?:那?[他她](?:的|是|在|有|做|学|还|现|呢|读|叫|哪|会|怎么|为什么)|这位(?:站主|作者|同学)|what about (?:him|her)|(?:where|how|what|did|does) (?:does |did )?(?:he|she)\b)/.test(s) &&
        !/猜|线索|谜|是谁|哪位|who (?:is|was)|guess|clue/.test(s)) return prior;
    if(prior==="model" && /^(?:那?(?:它|这个模型)|那(?:参数|显存|哪年|什么时候)|what about (?:it|its|the model)|(?:when|where|how|what|does|can) (?:was |is |does )?it\b)/.test(s)) return prior;
  }
  // Published configuration, not a live receipt. Keep the evidence and the
  // supported claim together. No inference about other models or training data.
  function modelInfo(zh) {
    return zh
      ? "本站配置的首选模型是 Qwen3.5 4B，2026 年 3 月 2 日发布。官方模型卡没有注明知识截止日期。在线回复可能由云端接手，来源见每条回复的标签。"
      : "The site’s primary model is Qwen3.5 4B, released on March 2, 2026. Its official model card gives no knowledge cutoff date. The cloud can take over. Check the label on each online reply.";
  }
  function profileLinks(topic,zh) {
    if (topic==="model") return [
      [zh?"发布记录":"Release notes","https://github.com/QwenLM/Qwen3.8#news"],
      [zh?"模型卡":"Model card","https://huggingface.co/Qwen/Qwen3.5-4B"]
    ];
    return topic==="owner" ? [[zh?"个人主页":"Homepage","/index.html"]] :
      [[zh?"助手工作原理":"How it works","/projects/assistant/"]];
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
    if (isBraid) return {kind:"jones",braid:braid(s),denied:control.test(s) || block.test(s)};
    if (isPacking) return {kind:"pack",denied:control.test(s) || block.test(s)};
    const subject=profile(s);
    if (subject) return {kind:"identity",subject};
    return null;
  }
  // The C++ node and the browser have different input limits. Check the
  // parsed stock before reserving an online request, even with AI enabled.
  function fitsStation(info) {
    if (info?.limit || info?.id === "format" || info?.followUp || info?.objective==="volume" ||
        (info?.maximum && info.multi?.state!=="fits")) return false;
    const r = info?.multi || info?.fit;
    if (!r) return true; // Let the node interpret other input forms.
    const groups = r.groups || [{dims:r.box}];
    return (r.total || 1) <= 24 && groups.length <= 4 && r.container.every(x => x<=1000) &&
      groups.every(g=>g.dims.every(x=>x<=1000));
  }

  // A mention of dimensions or a braid word is not necessarily a solver request.
  // Only route clear discussion to text. A stock list, a local follow-up, a
  // conflict, or tool-control syntax must not silently become an upload.
  function transformText(raw) {
    return /翻译|翻成|译成|译为|改写|转述|造句|润色|怎么说|写(?:一段|个|一首)|示例代码|伪代码|\b(?:translate|rewrite|paraphrase|pseudocode|write (?:a |some )?code)\b/.test(clean(raw));
  }
  function textOnly(raw) {
    const s=clean(raw);
    return block.test(s) || transformText(s) ||
      (/python/.test(s) && /怎么|怎样|如何|解释|算法|举例|编程|表示|示例|写|实现|列出|\b(?:how|explain|represent|implement|example|write|code)\b/.test(s));
  }
  // When no layout was computed (e.g. "just explain"), do not assume a
  // multi-box list is small enough to upload. Ask before forwarding it.
  function reviewFirst(raw,task,info) {
    if((task || info) && !textOnly(raw) && info?.id!=="format") return false;
    const s=clean(raw);
    return /(?:\d|[一二三四五六七八九十两]|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:个|件|箱|只|盒|组|box(?:es)?\b|cartons?\b|crates?\b|pcs?\b)/.test(s) &&
      (s.match(/\d+\s*(?:x|×|\*|乘|by)\s*\d+\s*(?:x|×|\*|乘|by)\s*\d+|边长\s*\d+|cubes? (?:with )?side/g)||[]).length>1;
  }
  function discussion(raw, task, info) {
    if (task?.kind==="mixed" || task?.kind==="identity" || unsafeTool(raw,task) ||
        info?.followUp || info?.limit || (info?.multi || info?.fit) && !fitsStation(info)) return false;
    const s=clean(raw);
    const physical=/容器|箱子|盒子|装箱|装柜|货柜|货物|集装箱|纸箱|长方体|能装|能放|\b(?:box(?:es)?|cargo|pack(?:ing)?|containers?|fit)\b/.test(s);
    const knot=/辫|闭包|纽结|琼斯|jones|σ\d|\bb\d+\s*[\[(]|\bbraid/.test(s);
    if (localOnly(s)) return false;
    if (aboutAssistant(s) || subjectFor(s) || reviewFirst(raw,task,info)) return true;
    if (!physical && !knot && !task && !info) return false;
    if (textOnly(raw)) return true;
    if (/取名|起名|画一|定价|\b(?:describe|name|draw)\b/.test(s)) return true;
    if (physical && /(?:css|docker|kubernetes|html|grid[- ]template|flexbox|网页布局|容器化|像素|矩阵|张量|\bmatrix\b|\barray\b)/.test(s)) return true;
    if (physical && !info?.multi && !info?.fit &&
        !/(?:装下|装得下|能放|能装|最多|装满|利用率|装载率|摆放|放进|into|fit inside|utilization)/.test(s) &&
        /(?:表面积|体积|对角线|重量|单价|价格|surface area|\bvolume\b|diagonal|\bprice\b)/.test(s)) return true;
    return /为什么|为啥|解释|含义|原理|怎么理解|是什么意思|什么是|如何理解|如何证明|证明一下|举例|举个例|如何实现|怎么实现|怎么建模|怎么写|怎么求|怎么算|怎么计算|怎样计算|什么区别|复杂度|为什么用|思路|算法|推导|如何输入|怎么输入|怎么读|怎么用|科普|讲解|讲讲|\b(?:explain|why|intuition|meaning|algorithm|complexity|derive|proof|teach|tutorial|interpret)\b|how (?:do|does|can|should) (?:i|we|you|the) (?:calculate|compute|derive|implement|read|interpret|use|enter)|what (?:is (?:a |the )?braid|does .*mean)/.test(s);
  }

  function unsafeTool(raw, task) {
    // Only a conceptual question can mention the language in text mode.
    // Never relax the parser or pass such a request to a calculator.
    const s=clean(raw);
    return !!task && control.test(textOnly(raw) ? s.replace(/\bpython\b/g,"") : s);
  }
  function localOnly(raw) {
    const s=clean(raw);
    return /(?:不要再?|别|不许|不想|不希望|不用|不允许|禁止|请勿|勿|不)\s*(?:上传|联网|发送|发给|传给|发到|外发|用\s*ai|调用\s*(?:模型|ai))|仅(?:限)?(?:本地|本机|浏览器)|只(?:用|在)(?:本地|本机|浏览器)|local only|offline only|(?:do not|don['’]t|never) (?:send|upload|share|go online)/i.test(s) ||
      /^(?:请|帮我|只)?(?:在)?(?:本地|本机|浏览器)(?:里)?(?:计算|试排)(?:[，, :：。]|$)/.test(s);
  }

  function localReason(info,zh) {
    const say=(cn,en)=>zh?cn:en;
    const r=info?.multi || info?.fit;
    if(info?.limit) return say("超出网页试排范围。","Beyond the browser solver’s limits.");
    if(info?.followUp) return say("这一步沿用本页清单。","This uses the inventory in this tab.");
    if(info?.id==="format") return say("还没有读到完整的装箱参数。","The packing input is incomplete.");
    if(!r) return "";
    const reasons=[];
    if(info.objective==="volume") reasons.push(say("体积优先由网页优化","Volume optimization runs here"));
    if(r.total>24) reasons.push(say(r.total+" 件超出旧机上限 24 件",r.total+" boxes exceed the node limit of 24"));
    if(r.groups?.length>4) reasons.push(say("超过旧机的 4 类上限","More than 4 box types"));
    if([...r.container,...(r.box||[]),...(r.groups||[]).flatMap(g=>g.dims)].some(x=>x>1000))
      reasons.push(say("边长超过旧机上限 1000","A side exceeds the node limit of 1000"));
    if(!reasons.length && info.maximum && r.state!=="fits") reasons.push(say("网页在比较可装件数","The browser is optimizing the box count"));
    return reasons.length ? reasons.join(zh?"，":". ")+(zh?"。":".") : "";
  }

  // Shared suggestions are ordinary follow-ups understood by both chat inputs.
  function packingPrompts(info) {
    if (!info?.multi) return [];
    const volume=["Volume first","体积优先"], count=["Box count first","件数优先"];
    const options=info.objective==="all" ? [volume,count] : [info.objective==="volume"?count:volume];
    const {multi:r,followUp}=info;
    if (followUp!=="why") options.push(["Why?","为什么？"]);
    if (r.best && followUp!=="left") options.push(["What's left?","还剩哪些？"]);
    if (["why","left","rate","size","space","all"].includes(followUp) && (r.state==="fits" || r.best)) options.push(["Show layout","怎么装？"]);
    return options;
  }

  function packingView(out, info, zh) {
    const copy=(en,cn)=>zh?cn:en;
    const make=(tag,text,cls)=>{
      const node=document.createElement(tag);
      if(text) node.textContent=text;
      if(cls) node.className=cls;
      return node;
    };
    if (info.limit) {
      const {kinds,total}=info.limit;
      out.append(make("p",copy(
        "I counted "+total+" boxes of "+kinds+" types. This browser can try up to 128 boxes across 8 types. No boxes were discarded. Use the desktop solver for larger inventories.",
        "读到 "+kinds+" 类共 "+total+" 件。浏览器最多试排 8 类共 128 件，未删减货物或分批估算。更大规模请用桌面装箱程序。")));
      return;
    }
    if (info.fit) {
      const {container,box,fixed,fits}=info.fit;
      const label=fixed?copy("Fixed orientation","固定朝向"):copy("Axis-aligned rotations","允许直角旋转");
      out.append(make("p",label+" · "+box.join("×")+" → "+container.join("×")),
        make("p",fits.length ? copy("Fits at (0, 0, 0) as ","从 (0, 0, 0) 开始，摆成 ")+fits[0].join("×")+
          copy("."," 就能放下。") : copy("No allowed orientation fits.","允许的朝向都放不下。")));
      return;
    }
    const stock=info.multi, r=stock.best || stock;
    const { total, container, layout, volume, capacity, groups, fixed, state } = r;
    const d=a=>a.join("×");
    const count=stock.total;
    const byVolume=info.objective==="volume";
    const placed=state==="fits", used=placed ? volume : 0;
    const pct=Number((100*used/capacity).toFixed(2));
    // Rounding must never turn a nearly full layout into a claim of a perfect fill.
    const percent=used===capacity ? "100%" : pct===100 ? "<100%" : used && !pct ? "<0.01%" : pct+"%";
    const ratio=used+" / "+capacity+" ("+percent+")";
    const list=rows=>rows.map(g=>copy(g.count+" × "+d(g.dims),g.count+" 个 "+d(g.dims))).join(zh?"、":", ");
    const remaining=new Map();
    for (const g of stock.groups) {
      const key=d(g.dims);
      remaining.set(key,{dims:g.dims,count:(remaining.get(key)?.count||0)+g.count});
    }
    if (placed) for (const g of groups) remaining.get(d(g.dims)).count-=g.count;
    const leftovers=list([...remaining.values()].filter(g=>g.count));
    const left=leftovers ? copy("This leaves "+(count-(placed?total:0))+" boxes unpacked. "+leftovers+".","还剩 "+(count-(placed?total:0))+" 件没装，包括 "+leftovers+"。")
      : copy("All the boxes are in.","所有箱子都装进去了。");
    const remainingSpace=copy("Unused volume is "+(capacity-used)+".","剩余空间为 "+(capacity-used)+"。");
    const exactVolume=placed && used===(stock.volumeUpper ?? stock.volume);
    const complete=placed && total===count;
    const knownZero=stock.volumeUpper===0 || stock.upper===0;
    let head, proof="";
    if (knownZero) {
      head=copy("No box fits. Utilization is 0%.","连一个箱子都放不下，体积利用率为 0%。");
      proof=copy("Each size exceeds the container on at least one axis in every allowed orientation.",
        "每种箱子在允许的朝向下，都至少有一条边超出容器。");
    } else if (byVolume && placed) {
      head=copy("Volume first · "+total+" boxes, "+percent+" full","体积优先，装 "+total+" 个，利用率 "+percent);
      const sum=groups.map(g=>g.count+" × "+g.dims.reduce((a,b)=>a*b)).join(" + ")+" = "+used;
      proof=used===capacity
        ? copy(sum+" matches the container volume. No layout can use more.",sum+"，刚好等于容器体积。再多放一个就会超出容量。")
        : complete ? copy(sum+". All available boxes fit.",sum+"，已经放下了全部库存。")
        : exactVolume ? copy(sum+". The inventory cannot supply a larger volume within the capacity and size limits.",
            sum+"。根据库存、尺寸和容量上限，找不到体积更大的可选组合。")
        : copy(sum+". The upper bound is "+stock.volumeUpper+". Optimality is unproven.",
            sum+"。体积上界为 "+stock.volumeUpper+"，尚未证明最优。");
    } else if (stock.upper !== undefined) {
      const lower=stock.best?.total || 0;
      head=lower===stock.upper
        ? copy("The maximum is "+lower+" of "+count+" boxes.", "最多装下 "+lower+" 个，共 "+count+" 个。")
        : copy("Placed "+lower+" of "+count+". Upper bound "+stock.upper+". Optimum unknown.",
            "已摆下 "+lower+" 个，上界为 "+stock.upper+" 个。尚未证明最优。");
      const n=stock.upper+1;
      const smallest=stock.groups.flatMap(g=>Array(g.count).fill(g.dims.reduce((a,b)=>a*b)))
        .sort((a,b)=>a-b).slice(0,n).reduce((a,b)=>a+b,0);
      proof=n<=count && smallest>capacity
        ? copy("Even the "+n+" smallest boxes need "+smallest+" > "+capacity+".",
          "即使选体积最小的 "+n+" 件，也要 "+smallest+" > "+capacity+"，所以最多 "+stock.upper+" 件。")
        : copy("For the bound, exclude impossible sizes, cap single-orientation types by their grids, then take the smallest volumes first.",
          "先排除放不下的规格，用网格限制只有一种朝向的箱子，再从小到大累加体积，得到件数上界。");
    } else if (placed) {
      head=info.maximum
        ? copy("All "+total+" boxes fit. That is the maximum.", "最多装下 "+total+" 个（全部）")
        : copy("Yes. All " + total + " boxes fit.", total + " 个箱子都能放下。");
      proof=copy("The coordinate list places every available box inside the container with no overlaps.",
        "逐件核对坐标后，全部箱子都在容器内，而且互不重叠。");
    } else head=state==="unsure"?copy("No layout found yet.", "暂时没找到摆法。"):copy("They won't all fit.", "无法全部放下。");

    if (info.followUp==="clarify") {
      out.append(make("p",copy("I kept the previous plan. Enter one matching size and the new quantity, or give a new inventory.",
        "清单没有改动。请指定清单里唯一的一种尺寸和新数量，或直接发一份新清单。")));
      return;
    }
    if (info.followUp==="all") {
      out.append(make("p",copy("All "+count+" boxes need "+stock.volume+" > "+capacity+".",
        "如果把 "+count+" 件都装进去，总体积是 "+stock.volume+" > "+capacity+"，所以装不完。")));
      if (placed) out.append(make("p",copy("This layout uses "+total+" boxes and fills "+percent+" of the space.",
        "当前选了 "+total+" 件，利用率为 "+percent+"。")));
      return;
    }
    if (placed || knownZero) {
      if (info.followUp==="space" || info.followUp==="size") {
        const key=info.followUp==="size" && d(info.size);
        if (key) {
          const line=remaining.get(key);
          if (!line) {
            out.append(make("p",copy("There is no "+key+" in this inventory.","清单里没有 "+key+" 这一规格。")));
            return;
          }
          const loaded=placed ? groups.filter(g=>d(g.dims)===key).reduce((n,g)=>n+g.count,0) : 0;
          out.append(make("p",copy(key+" · "+loaded+" loaded, "+line.count+" left.",
            key+" 的箱子装了 "+loaded+" 个，还剩 "+line.count+" 个。")));
          if (!line.count) return;
        }
        const pending=[...remaining.values()].filter(g=>g.count && (!key || d(g.dims)===key));
        const min=Math.min(...pending.map(g=>g.dims.reduce((a,b)=>a*b)));
        const fact=!pending.length ? left
          : min>capacity-used ? copy("Even the smallest remaining box in question needs "+min+". You cannot add one without removing another box.",
            "要再放一件至少需要 "+min+"，现有摆法里加不进去。")
          : copy("Space alone does not guarantee a fit. Check the dimensions of the gaps as well.",
            "还要核对空隙的形状，单看剩余体积无法确认能否再装。");
        out.append(make("p",remainingSpace+" "+fact));
        return;
      }
      if (info.followUp==="left") {
        out.append(make("p",left),make("p",remainingSpace));
        return;
      }
      if (info.followUp==="rate") {
        out.append(make("p",copy("Packed "+(placed?total:0)+" boxes. Occupied volume is ",
          "装了 "+(placed?total:0)+" 个，体积利用率为 ")+ratio+copy(".","。")),make("p",remainingSpace));
        return;
      }
      if (info.followUp==="why") {
        out.append(make("p",proof));
        if (placed && !complete) out.append(make("p",copy("Use ","选中的箱子是 ")+list(groups)+copy(". ","。")+
          (byVolume ? copy("The goal is to use the most space.","目标是让箱子占用尽可能多的空间。")
            : copy("The goal is the most boxes. Utilization is "+percent+".","目标是装下尽可能多的件数。这时体积利用率是 "+percent+"。"))));
        return;
      }
    }
    const orientation=fixed ? copy("Fixed orientation","固定原朝向") : copy("Right-angle turns allowed","允许直角旋转");
    out.append(make("h3",head,"packing-head"));
    if (knownZero) {
      out.append(make("p",proof),make("p",d(container)+" · "+orientation,"guide-hint"));
      return;
    }
    if (placed && (byVolume || stock.best)) {
      let how=copy("Choose "+list(groups)+".","选 "+list(groups)+"。");
      const band=r.strips?.length===1 && r.strips[0];
      if (band && total===band.rows*band.columns*band.layers && d(band.dims)===d(groups[band.group].dims)) {
        const {columns,rows,layers}=band;
        how+=copy(" Use "+columns+" per row, "+rows+" rows per layer, "+layers+" layer"+(layers===1?"":"s")+".",
          "每排 "+columns+" 个，每层 "+rows+" 排，共摆 "+layers+" 层。");
      } else if (r.pattern) {
        const {outer,inner,base,cell,h,perLayer}=r.pattern;
        const layers=Math.ceil(groups[inner].count/perLayer);
        how+=copy(" Arrange the "+d(groups[outer].dims)+" boxes on a grid. Reserve the "+d(cell)+" space at ("+base.join(", ")+
          ") for the other size. Turn each successive box a quarter turn, up to four per layer, "+layers+" layers of height "+h+".",
          "先把 "+d(groups[outer].dims)+" 排成网格，在 ("+base.join(", ")+") 留出 "+d(cell)+" 的空间。把 "+d(groups[inner].dims)+
          " 放进去，每层沿四边围一圈，最多 4 个，共 "+layers+" 层，每层高 "+h+"。");
      }
      out.append(make("p",how),make("p",proof));
      if (leftovers) out.append(make("p",left));
    }
    out.append(make("p",d(container)+" · "+orientation,"guide-hint"));
    if (!placed && !r.strips) out.append(make("p",groups.map(g=>g.count+" × ("+d(g.dims)+")").join(" + "),"guide-hint"));
    const group=groups[r.group];
    if (state==="fits") {
      const rows=[];
      if (r.strips) {
        for (const band of r.strips) {
          const {start,depth,along,group,dims,columns,rows:n,layers,count}=band;
          const region="XY"[along]+" = "+start+"–"+(start+depth)+
            (band.lift?copy(" · stack on "," · 叠在 ")+d(groups[band.below].dims)+copy(" at Z = "," 上，从 Z = ")+band.lift+copy(""," 起"):"");
          const original=d(groups[group].dims), turned=d(dims);
          const box=original===turned ? original : original+" → "+turned;
          const perLayer=n*columns;
          const last=count-(layers-1)*perLayer;
          let pattern=copy(n+" row"+(n===1?"":"s")+" of "+columns,n+" 排 × "+columns+" 个");
          if (layers>1) pattern+=copy(" per layer, "+layers+" layers"," × "+layers+" 层");
          if (last!==perLayer) pattern+=copy(layers>1?" ("+last+" on the top layer)":" ("+last%columns+" in the last row)",
            layers>1?"（顶层 "+last+" 个）":"（末排 "+last%columns+" 个）");
          const size=dims.slice();
          size[band.across]*=columns;
          size[along]*=n;
          size[2]*=layers;
          const span=layers>1 && last===perLayer ? copy(" Occupies ","占 ")+d(size)+copy(".","。") : "";
          rows.push(region+" · "+box+copy(" — "+pattern+". "+count+" boxes.","。"+pattern+"，共 "+count+" 个。")+span);
        }
      }
      // Describe consecutive equal boxes arranged along a common axis.
      for (let i = 0; !r.strips && i < layout.length; ) {
        const a = layout[i],
          b = layout[i + 1];
        const axis = b?.at.findIndex((v, k) => v !== a.at[k]);
        let n = 1;
        if (axis >= 0)
          while (i + n < layout.length) {
            const t = layout[i + n];
            if (
              t.group !== a.group ||
              d(t.dims) !== d(a.dims) ||
              !t.at.every((v, k) => v === a.at[k] + (k === axis ? n * a.dims[k] : 0))
            )
              break;
            n++;
          }
        const span = a.dims.map((v, k) => (k === axis ? v * n : v));
        const origin = "(" + a.at.join(", ") + ")";
        rows.push(
          copy(
            "At " +
              origin +
              " place " +
              n +
              " × " +
              d(a.dims) +
              (n > 1 ? " along " + "XYZ"[axis] + ", occupying " + d(span) : "") +
              ".",
            "从 " +
              origin +
              " 起，" +
              (n > 1
                ? "沿 " + "XYZ"[axis] + " 轴排 " + n + " 个 " + d(a.dims) + "，占 " + d(span)
                : "放 1 个 " + d(a.dims)) +
              "。"
          )
        );
        i += n;
      }
      const axis=r.strips && "XY"[r.strips[0].across];
      const label=copy("Start at (0, 0, 0). Read sizes as X, Y, Z.","从 (0, 0, 0) 起，长、宽、高对应 X、Y、Z。")+
        (axis ? copy(" Rows run along "+axis+".","每排沿 "+axis+" 轴摆。") : "");
      const floor=r.strips && layout.every(t=>t.at[2]===0);
      const compact=(byVolume || !!stock.best) && info.followUp!=="steps" && (rows.length===1 || rows.length>3 || !!r.pattern);
      const section=compact ? make("details",null,"packing-layout") : out;
      if (compact) {
        section.append(make("summary",copy("See the layout","查看分步摆法")));
        out.append(section);
      }
      section.append(make("p", (floor ? copy("One layer on the floor. ","只摆一层。") : "")+label,"guide-hint"));
      const steps=make("ol",null,"packing-steps");
      for(const row of rows) steps.append(make("li",row));
      if (rows.length>7 && !compact) {
        const more=make("details");
        more.append(make("summary",copy("Placement steps","查看分步摆法")),steps);
        out.append(more);
      } else section.append(steps);
      if (floor && Math.max(...container.slice(0,2))/Math.min(...container.slice(0,2))<=5) {
        const figure=make("figure",null,"packing-floor");
        const [w,h]=container;
        const node=(tag,attrs)=>{
          const n=document.createElementNS("http://www.w3.org/2000/svg",tag);
          for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
          return n;
        };
        const title=copy("Top view · X goes right, Y goes up. White space is unused.","俯视图 · X 向右，Y 向上，白色部分为空地。");
        const svg=node("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":title});
        svg.append(node("rect",{x:0,y:0,width:w,height:h,fill:"#fff"}));
        const colors=["#08736d","#2e619b","#a35a1b","#7b5080","#517839","#a63f60","#43626e","#635546"];
        for (const t of layout) {
          const [x,y]=t.at, [dx,dy]=t.dims;
          svg.append(node("rect",{x,y:h-y-dy,width:dx,height:dy,fill:colors[t.group],stroke:"white",
            "vector-effect":"non-scaling-stroke","stroke-width":"1.1"}));
        }
        const legend=make("div",null,"packing-key");
        for (const b of r.strips) {
          const entry=make("span");
          const mini=node("svg",{width:12,height:12,"aria-hidden":"true"});
          mini.append(node("rect",{width:12,height:12,rx:3,fill:colors[b.group]}));
          entry.append(mini," "+d(groups[b.group].dims)+" · "+b.count+copy(b.count===1?" box":" boxes"," 个"));
          legend.append(entry);
        }
        figure.append(svg,legend,make("figcaption",title));
        section.append(figure);
      }
      const details=make("details",null,"packing-coordinates"), coords=make("ol");
      for(const t of layout) coords.append(make("li",d(t.dims)+" @ ("+t.at.join(", ")+")"));
      details.append(make("summary",copy("Check all coordinates", "核对每个箱子的起点")),coords);
      out.append(make("p",copy("Checked orientations, bounds and overlap. Volume ","已核对朝向、边界和重叠。体积占用 ")+
        ratio+copy(". Geometry only.", "。仅验证几何摆放。"),"guide-hint"),details);
    } else if (state === "volume")
      out.append(
        make(
          "p",
          copy("Total box volume exceeds capacity. ", "箱子总体积超过容器容量。") + volume + " > " + capacity
        )
      );
    else if (state === "side")
      out.append(
        make(
          "p",
          copy(
            "Even one " + d(group.dims) + " box cannot fit in the allowed orientations.",
            d(group.dims) + " 的箱子在允许的朝向下，单个也放不下。"
          )
        )
      );
    else if (state === "grid") {
      const bound = d(r.grid) + " = " + r.grid.reduce((a, b) => a * b);
      out.append(
        make(
          "p",
          copy(
            "The " +
              group.count +
              " boxes of size " +
              d(group.dims) +
              " can only use " +
              d(r.dims) +
              ". At most " +
              bound +
              " fit.",
            "这 " +
              group.count +
              " 个 " +
              d(group.dims) +
              " 箱子只能按 " +
              d(r.dims) +
              " 摆。最多放 " +
              bound +
              " 个。"
          )
        )
      );
      out.append(
        make(
          "p",
          copy(
            "Divide each start coordinate by that box side and round down. No two boxes can have the same three indices without overlapping.",
            "把每个箱子的起点坐标分别除以对应边长，向下取整。三个编号都相同的两个箱子一定重叠。"
          ),
          "guide-hint"
        )
      );
    } else
      out.append(
        make(
          "p",
          copy(
            "Volume fits, but that alone proves nothing. The local search stopped at its limit. Other arrangements may work.",
            "体积足够，空间形状还要匹配。本机只搜索部分摆法，仍可能有解。"
          )
        )
      );
  }

  function local(t, zh) {
    const tr = (a,b) => zh ? a : b;
    if (t.denied) return tr("请一次只提交一组计算参数。", "Please give one calculation at a time.");
    if (t.kind==="identity") {
      if (t.subject==="owner") return tr("站主是"+owner.zh+"，在香港科技大学学习数学。","The site owner is "+owner.en+", a mathematics student at HKUST.");
      if (t.subject==="model") return modelInfo(zh)+tr(" 站主电脑使用 RTX 3070 Laptop。"," The site computer uses an RTX 3070 Laptop GPU.");
      return tr("我是本站的 AI 助手。可以和你聊天、查公开讲义、试排装箱，也能计算辫子闭包的 Jones 多项式。",
        "I’m the site’s AI assistant. I can chat, find course notes, try packing layouts and calculate the Jones polynomial of a braid closure.");
    }
    if (t.kind==="pack") return tr(
      "请用相同单位给出容器尺寸、箱子数量和尺寸。例如“容器 10×10×10，8 个 5×5×5”。每类都要写数量。浏览器最多试排 8 类共 128 件，边长为 1–10000 的整数，暂不支持混合单位和特殊摆放限制。",
      "Give the container size, quantity and box dimensions in one unit. Try “container 10x10x10, 8 boxes 5x5x5”. Use a count per type, integer sides 1–10000 and one shared unit. The browser supports 8 types and 128 boxes.");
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
  const api = Object.freeze({classify,aboutAssistant,subjectFor,mentionsOwner,ownerAnswer,modelInfo,profileLinks,discussion,textOnly,transformText,reviewFirst,localOnly,localReason,unsafeTool,local,result,jones,display,packingView,packingPrompts,fitsStation});
  if (typeof module!=="undefined") module.exports=api;
  else window.siteCalculators=api;
})();
