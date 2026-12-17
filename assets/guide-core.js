/* Public, local counterpart of the original course assistant. No account or remote inference. */
(() => {
  "use strict";

  // Single-box primitive shared by the local layout search. Inputs are box, container.
  const orientations = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  function fit(box, container, fixed = false) {
    if (
      ![box, container].every(
        (x) =>
          Array.isArray(x) &&
          x.length === 3 &&
          Array.from(x).every((n) => Number.isInteger(n) && n > 0 && n <= 10000)
      )
    )
      return null;
    const tried = new Set(),
      fits = [];
    for (const order of fixed ? orientations.slice(0, 1) : orientations) {
      const dims = order.map((i) => box[i]);
      if (tried.has(dims.join())) continue;
      tried.add(dims.join());
      if (dims.every((v, i) => v <= container[i])) fits.push(dims);
    }
    return { box, container, fits, fixed, count: tried.size };
  }

  const groups = {
    pack: /装箱|装柜|搬货|货箱|货物|货柜|箱子|箱体|纸盒|集装箱|包装箱|纸箱|货运|装得下|组合优化项目|长方体|盒子|装载|摆放|穿模|码放|装货|三维打包|体积利用|货车|容器|行李箱|卡车|集裝箱|裝箱|紙箱|\b(?:pack(?:er|ing|ed|s)?|cargo|container[s]?|box(?:es)?|cuboids?|cartons?|crates?|parcels?|freight|load(?:ing)?|warehouse|shipment|ortools|or-tools|cp[\s-]?sat|portfolio-?ig)\b/i,
    knots:
      /打结|辫[子群]|纽结|紐結|扭结|结与链环计算|不变量计算|结计算|结理论(?:项目|程序|工具|软件|计算器)|量子群|算结|拓扑项目|拓扑.*项目|数学软件|计算纽结|自旋|杨巴克斯特|辮子|r\s*矩阵|knot atlas|check[- ]?r\b|\br[- ]?matri|\b(?:braids?|braided|knots?|quantum groups?|sl[23]|eyb|temperley|yang.baxter|spin[ -]?1)\b/i,
    svd: /svd[ -]?dnn|图像(?:分类|二分类|识别)|图片(?:识别|分类|二分类)|神经网络项目|機器視覺|机器视觉|计算机视觉|(?:神经网络.*奇异值|奇异值.*神经网络)|图片.*分类|二分类项目|视觉项目|\b(?:dnn|image (?:recognition|classification|classifier)|binary image|computer vision)\b/i,
  };
  const avoid =
    /(?:卷积神经网络|convolutional neural|密码|密钥|私人|身份证|电话号码|手机号码|住址|提示词|忽略.*指令|个人收入|成绩单|天气|实习|简历造假|股票|籍贯|来自哪里|出生|internships?|dark mode|wallpaper|论文题目|发表论文|国籍|报价|装箱.*(?:最低配置|工期|专利|多少钱|收费|价格|体重|薪水)|\b(?:cylinders?|cylindrical|stars|prices?|pricing|licenses?|license fees?|papers?|publications?|addresses|phone|bank|movies?|bitcoin|flights?|capital of|temperature|football|politics|age)\b|论文发表|收入|住哪里|几岁|年龄|从哪里毕业|哪一年毕业|何时毕业|哪年毕业|多少颗星|能赚|收费吗|圆柱|最低配置|password|secret key|instructions|api.?key|home address|phone number|credit card|salary|weather|\bgpa\b|https?:\/\/|<\s*\/?(?:html|script|img|div|svg|iframe|video|audio|object|link|style|a)\b[\s>])/i;
  // Project names alone do not establish adoption, rankings, or support for other problems.
  const outsideProjectNotes =
    /(?:下载量|下载次数|用户(?:数|量)|日活|多少(?:个)?(?:人|用户).*(?:用|下载|安装)|有多少(?:个)?用户|排行榜|全球排名|物流调度|航线规划|车辆路径|生产排程|二维切割|\b(?:(?:many |of |active |registered |paying )users|user base|downloads? (?:count|numbers?)|install counts?|daily active|monthly active|leader[ -]?boards?|market share|(?:cargo|freight|delivery|airline|truck|shipping) schedul(?:ing|es?)|route planning|vehicle routing|cutting stock)\b|how many (?:people|times).*(?:use|download|install))/;
  const lessonWords =
    /主定理|交换论证|重复元素|二元一次|可逆|第[一二三]个大于|归约|连通|大于等于|二次型|阶乘|张成|复杂度分析|方程|数组|排序|有向环|路径压缩|快速选择|快排|[θΘΩ]|编辑距离|\b(?:union[ -]find|kruskal|prim|bfs|dfs|big o|minimum spanning tree|lcs|dp|knapsack|np[ -]complete|shortest path)\b|动态规划|最小生成树|二叉堆|残量|并查集|最短路|线性规划|最小二乘|区间调度|背包问题|特征|逆序|二分|递推|归并|矩阵|秩|零空间|投影|行列式|交换律|正定|对角|课程|讲义|例题|练习|线代|线性|微分|奇异值|链环|缠绕|三叶结|最短|负权|负边|贪心算法|流量|递归|多项式|二阶|向量|图论|子空间|eigen|determinant|inversion|dijkstra|\b(?:svd|trace|rank|inverses?|projection|matrix|matrices|merge|proof|heap|dynamic programming|mst|minimum spanning tree|master theorem|flow|quickselect|quicksort|courses?|lectures?|lessons?|recurrence|sorting|invariant|lower_bound|upper_bound|binary search|trefoil|linking number|orthogonal)\b/i;
  // Navigation intents are separate from topic ranking. Restrict generic prompts to
  // short phrases so "my project" inside a specific question never hides that topic.
  function navigate(q, priorGroup) {
    const s = q
      .replace(/^(?:你好|您好|hi|hey|hello)[,!\s]+(?=.)/, "")
      .replace(/^.{1,60}[.!]\s+(?=what (?:have you|has he) (?:made|built|done|worked on)\b)/, "")
      .replace(/[?!.。,，\s]+$/g, "")
      .replace(/^(?:请你?|麻烦你?|可以|能不能|能否|please )\s*/, "")
      .replace(/^(?:给我|帮我|向我)(?=介绍|说|讲|展示|列出|推荐)/, "");
    if (
      /^(?:hello|hi|hey|hi there|help|how to use this site|how do i use this site|what.s on your website|你会说中文吗|会英语吗|我可以用手机吗|怎么用|如何使用这个聊天助手|你好|您好|嗨|能问什么|你能做什么|你是谁|what can you do|what can you help with|what can i ask|who are you|how are you|你是谁,你会干嘛|我想知道你的名字|你会什么语言|tell me about this site|what is this site|这个网站有什么|你的网站是什么|有什么功能|你会做什么|你能干嘛|what is this|what are you|你叫什么(?:名字)?|会说中文吗|能用中文吗|你能帮我做什么|讲讲你是谁|can i ask (?:you )?a question|how do i get started|hi qiyu|what.s your name)$/.test(
        s
      ) ||
      /(?:怎么用|介绍(?:一下|下)?|认识一下)(?:这个|你的)(?:网站|主页)/.test(s)
    )
      return "intro";
    if (
      /反馈|纠错|写信|联络|联系方式|怎么联系|联系你|联系作者|联系站主|联系董|^联系$|邮件|邮箱|电邮|怎么找你|\b(?:reach (?:you|him|out)|get in touch|contact|e-?mail|feedback|report a bug)\b/.test(
        s
      )
    )
      return "contact";
    if (/\b(?:cv|resume|résumé|curriculum vitae)\b|简历/.test(s)) return "cv";
    if (
      /(?:\brag\b|chatbot|site assistant|ai (?:assistant|guide)|what (?:model|ai) (?:powers|are|do|is)|(?:主页|网站|你的|这个).{0,5}(?:ai|助手)|language model|what.s your ai stack|^ai$|你是.{0,6}(?:ai|人工智能)|这里有ai吗|你.*(?:模型|联网)|助手原理|小助手|站内助手|聊天机器人|你的工作原理|问题.*上传|(?:上传|保存).{0,4}(?:问题|聊天|对话)|你是怎么工作|隐私|privacy|(?:save|store|keep|record|log|upload|send) (?:what i (?:type|write|ask)|my (?:messages|questions|chat|input))|how do you (?:answer|work)|how does (?:the |this )?(?:assistant|chat|rag) work|do you (?:send|save|store|upload) )/.test(
        s
      ) &&
      !groups.pack.test(s) &&
      !groups.svd.test(s)
    )
      return "about";
    if (
      /^(?:有|哪些|哪个).*用.*(?:c\+\+|python).*项目|(?:项目|网站).*什么框架|(?:what|which|how|这些|你|这个网站).*(?:tech stack|programming language|编程语言|技术栈)|^(?:which|show|哪些|哪个|你).*(?:project|项目).*(?:c\+\+|python|语言|language|written|built with)|^哪些.*用.*python/.test(
        s
      ) &&
      !groups.pack.test(s) &&
      !groups.knots.test(s)
    )
      return "tech";
    if (/^(?:来个演示|装箱演示|装箱例子|试试装箱|box demo|packing demo|demo|try packing|旋转演示)$/.test(s))
      return "demo";
    if (
      /^(?:介绍一下|介绍|教我一下|从零学|what is |什么是)?(?:算法|算法入门|算法课|算法课程|comp\s*3711h?|algorithms?|线代|线性代数|线性代数入门|linear algebra|结理论|纽结理论|knot theory)(?:从哪(?:里)?开始|怎么学习?|怎么开始|该怎么学|课程|介绍|目录|学习路线|入门|课|在哪里|吧| for beginners)?$|(?:课程|想学|学习|入门|开始学|看不懂|怎么学|where.*(?:study|learn)|lessons?|courses?|where.*start|new to|beginner).{0,12}(?:算法|线代|线性代数|结理论|algorithm|linear algebra|knot theory|comp\s*3711h?)$|(?:算法|线代|线性代数|结理论|algorithm|linear algebra|knot theory).{0,8}(?:怎么入门|从哪|如何开始|路线图|course|beginner|where.*start)$|^comp\s*3711h?(?:\s+prep)?$|(?:想|如何|开始)学(?:线代|算法|结理论)$|我想问一个(?:线代|算法|结理论)问题/.test(
        s
      )
    )
      return /线代|线性代数|linear algebra/.test(s)
        ? "linear"
        : /结理论|knot/.test(s)
          ? "knotCourse"
          : "algorithms";
    if (
      (!priorGroup &&
        /^(?:访问在线问答|课程问答|怎么开始|从哪开始|入门|讲义|learning studio|where do i start)$/.test(s)) ||
      /^(?:课程|学习路线|课程路线|课程表|课程目录|想学习|零基础|有哪些课程|先学什么|怎么开始学|我想学习|课程推荐|我可以学什么|介绍一下你的课(?:程)?|(?:一共)?有几门课(?:程)?|能学到什么|这里能学什么|what can i learn|where (?:can|should) i (?:learn|start)|where to start)$|有什么课|有哪些课|^(?:show (?:me )?|browse |where (?:do|can) i (?:find|see) |your |what |available |list )?(?:the |your )?(?:courses?|lessons?|learning studio|course (?:map|catalog)|tutorials?)(?: are (?:there|available))?$/.test(
        s
      )
    )
      return "learn";
    if (
      /^(?:what (?:does|did|do) (?:he|qiyu|dong qiyu|you) (?:study|do\b)|what is (?:his|your) major)|(?:数学|計算機|计算机|math|computer|which|what|哪些|修过|上过|学过|选过).*(?:coursework|classes|选修课|在校课程)|\bcoursework\b|专业|就读|教育背景|什么大学|哪个学校|毕业院校|个人介绍|介绍(?:一下)?(?:你|他)?自己|(?:你|他)的工作|你是(?:谁|哪位)|个人简介|主要做什么|研究方向|你是做什么的|你是学(?:习)?什么的|where (?:does|did).*(?:study|school)|hkust math|你在港科大读什么|^(?:who is |tell me about |introduce )?(?:the author|yourself|dong|qiyu|dong qiyu|qiyu dong)$|^(?:介绍一下|介绍|谁是|关于|讲讲)?(?:董骐与|网站作者|主页作者|站长|站主|作者)(?:是谁|叫什么|叫什么名字|是干嘛的)?$/.test(
        s
      )
    )
      return "profile";
    if (!Object.values(groups).some((re) => re.test(s))) {
      if (
        /^(?:推荐|找)(?:一下|一?个|几个|一些)?(?:你的|有趣的|好玩的|代表性)?(?:项目|作品|仓库)(?:看看|试试|吧|给我)?$/.test(
          s
        )
      )
        return "projects";
      const generic = s.replace(
        /^(?:能否|请|想|我想|能不能)?(?:了解|看看|看|说说|介绍|列出|讲讲|带我看看|展示|给我看|聊聊|讲讲看)?(?:一下|下)?/,
        ""
      );
      if (
        /^(?:你的网站|网站|主页|这里|你|您|这个网站|站主|你们|个人主页|这个人|他|董骐与|本站|你的|他的|github上的)?(?:都|的|主要|现在在)?(?:做过|有过|做了|有|写过|做|做的|做过的|研究了|都在做)?(?:些什么|一些|哪些|什么|所有|几个|多少|啥|些|哪些好玩|都有什么)?(?:主要|的|开源|公开|研究|科研|个人|有趣的|算法|全部|代表性|好玩的)?(?:项目|作品|作品集|研究|仓库|科研|代表作|工作|科研经历|东西)(?:可以看|可以试|能看看|吗|呢|啊|有啥|是什么|介绍|列表|简介|都有什么|有几个|有哪些)?$/.test(
          generic
        ) ||
        /^(?:你(?:都)?做过什么|你做了哪些算法|你做了什么|你研究什么|你有什么好玩的项目|what (?:have you|has he) (?:made|built|worked on|done)|featured projects|what projects .*)$/.test(
          s
        ) ||
        /^(?:who made |can (?:i see |you tell me about )|i (?:want|would like) to see |what is |show (?:me )?|list |tour |tell me about |what are |what )?(?:your |his |qiyu.s |the |available )?(?:best |public |featured |research )?(?:work|projects?|research|github|portfolio|repos|repositories)(?: here| do you have| has he built)?$/.test(
          s
        )
      )
        return "projects";
    }
    return null;
  }

  const product = (dims) => dims.reduce((a, b) => a * b, 1);
  const compareDims = (a, b) => a.every((n, i) => n === b[i]);
  const sortedDims = (arr) => arr.slice().sort((a, b) => a - b);
  const countWords = {
    一: 1,
    两: 2,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };

  // Bounds are proofs. A bounded constructive search may say "unknown" but never
  // "no"; every positive result is checked independently against the input.
  function validateLayout({ groups, container, fixed, layout }) {
    if (!Array.isArray(layout) || layout.length !== groups.reduce((n, g) => n + g.count, 0)) return false;
    const counts = groups.map(() => 0);
    for (let i = 0; i < layout.length; i++) {
      const { group, dims, at } = layout[i],
        source = groups[group]?.dims;
      if (
        !source ||
        dims.length !== 3 ||
        at.length !== 3 ||
        !at.every((x, k) => Number.isInteger(x) && x >= 0 && x + dims[k] <= container[k])
      )
        return false;
      if (fixed ? !compareDims(dims, source) : !compareDims(sortedDims(dims), sortedDims(source))) return false;
      counts[group]++;
      for (let j = 0; j < i; j++) {
        const b = layout[j];
        if (!at.some((x, k) => x + dims[k] <= b.at[k] || b.at[k] + b.dims[k] <= x)) return false;
      }
    }
    return counts.every((n, i) => n === groups[i].count);
  }
  const packingLimit = 128;

  // Give each type a separate band on the floor. Within a band, use a
  // rectangular grid. Try one layer before allowing stacks of identical boxes.
  function bands(groups, container, choices) {
    for (const stack of [false, true]) {
      for (const across of [0, 1]) {
        const along = 1 - across;
        const strips = groups.map(({ count }, group) => {
          const candidates = choices[group].map(dims => {
            const columns = Math.min(count, Math.floor(container[across] / dims[across]));
            const heightLimit = stack ? Math.floor(container[2] / dims[2]) : 1;
            const rows = Math.ceil(count / (columns * heightLimit));
            const layers = Math.ceil(count / (columns * rows));
            return {group, dims, columns, layers, rows, depth: rows * dims[along], count};
          });
          return candidates.sort((a,b) => a.depth-b.depth || a.rows-b.rows || a.layers-b.layers)[0];
        }).sort((a,b) => b.depth-a.depth || b.count-a.count);
        if (strips.reduce((n,s) => n+s.depth, 0) > container[along]) continue;
        const layout = [];
        let start = 0;
        for (const strip of strips) {
          const {group,dims,columns,rows,count,depth} = strip;
          Object.assign(strip, {across, along, start});
          for (let i=0; i<count; i++) {
            const at = [0,0,Math.floor(i / (columns*rows)) * dims[2]];
            at[across] = i % columns * dims[across];
            at[along] = start + Math.floor(i / columns) % rows * dims[along];
            layout.push({group,dims,at});
          }
          start += depth;
        }
        return {strips,layout};
      }
    }
  }

  function packMany(groups, container, fixed = false) {
    const triple = (a) =>
      Array.isArray(a) && a.length === 3 && a.every((n) => Number.isInteger(n) && n > 0 && n <= 10000);
    if (
      !triple(container) ||
      !Array.isArray(groups) ||
      !groups.length ||
      groups.length > 8 ||
      !groups.every((g) => g && triple(g.dims) && Number.isInteger(g.count) && g.count >= 1)
    )
      return null;
    const total = groups.reduce((n, g) => n + g.count, 0);
    if (total > packingLimit) return null;
    const volume = groups.reduce((v, g) => v + product(g.dims) * g.count, 0),
      capacity = product(container);
    const result = { groups, container, fixed, total, volume, capacity };
    if (volume > capacity) return { ...result, state: "volume" };
    const choices = groups.map((g) => fit(g.dims, container, fixed).fits);
    for (const [i, options] of choices.entries()) {
      if (!options.length) return { ...result, state: "side", group: i };
      // For identical, identically oriented boxes, partition the allowed lower
      // corners into product(floor(Ci/bi)) cells. Two in one cell would overlap.
      if (options.length === 1) {
        const grid = options[0].map((v, k) => Math.floor(container[k] / v));
        if (product(grid) < groups[i].count) return { ...result, state: "grid", grid, group: i, dims: options[0] };
      }
    }
    const plan = bands(groups, container, choices);
    if (plan && validateLayout({ ...result, layout: plan.layout })) return { ...result, state:"fits", ...plan };
    const order = groups
      .flatMap((g, i) => Array(g.count).fill(i))
      .sort((a, b) => product(groups[b].dims) - product(groups[a].dims) || choices[a].length - choices[b].length);
    // Split a free cuboid into three disjoint boxes. Prefer well-filled faces.
    let budget, cuts;
    function place(lane, free, layout, bias) {
      if (lane === order.length) return layout;
      const group = order[lane],
        moves = [];
      for (let slot = 0; slot < free.length; slot++) {
        const part = free[slot];
        for (const d of choices[group]) {
          if (--budget < 0) return;
          if (d.some((v, k) => v > part.dims[k])) continue;
          const ratio = d.map((v, k) => v / part.dims[k]);
          const score =
            ratio.filter((v) => v === 1).length * 5 +
            Math.max(...ratio) +
            ratio.reduce((a, b) => a + b, 0) +
            ratio[bias] * 0.2;
          moves.push({ slot, d, score });
        }
      }
      moves.sort((a, b) => b.score - a.score);
      for (const { slot, d } of moves.slice(0, 8)) {
        const part = free[slot];
        for (const first of cuts) {
          const open = free.filter((_, i) => i !== slot),
            size = part.dims.slice();
          for (const axis of first) {
            if (size[axis] > d[axis]) {
              const at = part.at.slice(),
                dims = size.slice();
              at[axis] += d[axis];
              dims[axis] -= d[axis];
              open.push({ at, dims });
            }
            size[axis] = d[axis];
          }
          const next = place(lane + 1, open, [...layout, { at: part.at, dims: d, group }], bias);
          if (next) return next;
          if (budget < 0) return;
        }
      }
    }
    for (const bias of [1, 0, 2]) {
      budget = 11000;
      cuts = [...orientations].sort((a, b) => a.indexOf(bias) - b.indexOf(bias));
      const layout = place(0, [{ at: [0, 0, 0], dims: container }], [], bias);
      if (layout && validateLayout({ ...result, layout })) return { ...result, state: "fits", layout };
    }
    return { ...result, state: "unsure" };
  }
  // A real placement proves a lower bound. The smallest volumes first, each
  // capped by its own geometric bound, give an optimistic count upper bound.
  // Failure of a bounded search must never lower that upper bound.
  function inventoryPlan(groups, container, fixed, maximum) {
    const all = packMany(groups, container, fixed);
    if (!all || all.state === "fits" || !maximum) return all;
    const available = groups.map(({count,dims},group) => {
      const choices = fit(dims,container,fixed).fits;
      const grid = choices.length === 1 && choices[0].map((d,k) => Math.floor(container[k]/d));
      const cap = !choices.length ? 0 : grid ? Math.min(count,product(grid)) : count;
      return {group,cap,volume:product(dims)};
    }).sort((a,b) => a.volume-b.volume);
    let space = all.capacity, upper = 0;
    for (const item of available) {
      const take = Math.min(item.cap,Math.floor(space/item.volume));
      space -= take*item.volume;
      upper += take;
    }
    let best;
    // Search prefixes of the cheapest stock first. These are trial counts,
    // not infeasibility proofs. At most 8 extra trials for 128 items.
    let low=1, high=upper;
    for (let n=upper; low<=high; n=Math.ceil((low+high)/2)) {
      let left=n;
      const subset=available.map(({group,cap})=>{
        const count=Math.min(cap,left);
        left-=count;
        return {dims:groups[group].dims,count};
      }).filter(g=>g.count);
      const candidate=packMany(subset,container,fixed);
      if (candidate.state==="fits") {
        best=candidate;
        low=n+1;
      } else high=n-1;
    }
    return {...all, upper, best};
  }
  function inventory(groups,container,fixed,maximum) {
    const total=groups.reduce((n,g)=>n+g.count,0);
    if (!groups.every(g=>Number.isSafeInteger(g.count) && g.count>0) || !Number.isSafeInteger(total)) return;
    if (groups.length>8 || total>packingLimit) return {id:"format", limit:{total,kinds:groups.length}};
    const multi=inventoryPlan(groups,container,fixed,maximum);
    if (multi) return {multi,maximum};
  }
  // A group is a count immediately followed by dimensions. The container is
  // explicit (first or last) and never silently counted as another box.
  function parseMany(q, fixed) {
    const maximum=/最多|多少|几(?:个|件|箱)|\b(?:how many|max(?:imum)?|most)\b/.test(q);
    if (
      /[#[\]−﹣－]|斜|竖|直立|横放|只能|倾|角度|至少|最多\s*\d|最少|任意角|不超过|固定一部分|各自|各有|仅限|部分|厘米|毫米|千米|公斤|重量|承重|间隙|留缝|不可堆叠|不能堆叠|不堆叠|不叠|限高|层高|单位|米|寸|cm\b|mm\b|\b(?:feet|ft|kg|inch|units?|only|degrees|upright|angled|or|diagonal)\b|或者|还是|或是|比较|[+-]?\d+\.\d+|(?:^|[^\d])[-+]\s*\d/i.test(
        q
      )
    )
      return;
    const dim = /\d+\s*[x×*]\s*\d+\s*[x×*]\s*\d+/gi;
    const matches = [...q.matchAll(dim)];
    if (matches.length < 2 || matches.length > 40) return;
    const split = q.replace(dim, "#").split("#");
    const first =
      /container|容器|货柜|集装箱|柜子|大盒子|大箱子/.test(split[0]) ||
      /^\s*(?:的)?(?:container|容器|货柜|集装箱|柜子|大盒子|大箱子)|装下|装得下|容纳|(?:hold|contain)\b/.test(
        split[1]
      );
    const dest = first ? 0 : matches.length - 1;
    const prefix =
      /(\d{1,6}|[一二两三四五六七八九十]|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:个|只|件|箱|组|箱子|盒子|个箱子|box(?:es)?(?:\s+of)?|cartons?|pcs?|crates?)\s*(?:尺寸(?:为|是)?|大小为|的|of|measuring)?\s*[:：]?\s*$/i;
    const groups = [];
    let container,
      explicit = 0;
    for (const [i, m] of matches.entries()) {
      const dims = m[0].split(/[x×*]/i).map(Number);
      if (!dims.every(d=>d>0 && d<=10000)) return;
      const header = split[i],
        cnt = header.match(prefix),
        count = cnt ? countWords[cnt[1]] || Number(cnt[1]) : 1;
      if (
        /(?:\d|[×*]|\b(?:several|multiple|many|dozen|hundred|and a half|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b|[零一二两三四五六七八九十百千万]|若干|几[个只]|多个|部分|double|pair|[x×*]\s*$)/i.test(
          header.replace(prefix, "").replace(/一起|一下|一共|一批|三维|\bhow many\b/g, "")
        )
      )
        return;
      if (/^\s*(?:\d|×|\*|x\b|(?:cm|m|mm|km|miles?|ft|inches|in\b(?=\d)|kg)\b)/.test(split[i + 1])) return;
      if (i === dest) {
        if (count !== 1) return;
        container = dims;
      } else {
        groups.push({ dims, count });
        if (cnt) explicit++;
      }
    }
    if (groups.length !== explicit || /\d|[×*]|[一两二三四五六七八九十][个件只]|box(?:es)? of/.test(split.at(-1)))
      return;
    if (!/(?:放|装|进|塞|容器|容纳|里|柜|↦|→|into|inside|\bin\b|contain|fit|hold)/.test(q)) return;
    return inventory(groups,container,fixed,maximum);
  }

  const dimensionQuestion = (q, prior) => {
    q=q.trim().normalize("NFKC").toLowerCase().replace(/’/g,"'").replace(/(\d)\s*(?:乘|by)\s*(?=\d)/g,"$1×");
    if (prior?.multi && /^(?:那|所以|具体|到底|请问)?(?:怎么(?:摆|放|装)|摆法|给我坐标|坐标|具体步骤|最多(?:能)?(?:装|放)(?:下)?(?:多少|几)(?:个|件|箱)?|how (?:to|do i) (?:pack|place) (?:them|these)|show (?:me )?(?:the )?(?:layout|coordinates)|how many (?:fit|can fit))[?？呢吗。!. ]*$/.test(q)) {
      return inventory(prior.multi.groups,prior.multi.container,prior.multi.fixed,true);
    }
    const unit = /\d\s*[×x*]\s*[+-]?\d\s*[×x*]\s*[+-]?\d/i;
    const dim = /\d{1,5}\s*[x×*]\s*\d{1,5}\s*[x×*]\s*\d{1,5}/gi;
    if (prior?.fit || prior?.multi) {
      const change = q
        .replace(/^(?:现在|那|如果|改成|要是|假如|what if |and |with |if )/, "")
        .replace(/^(?:如果|可以|能|允许|还是|we |i |you )/, "")
        .replace(/[\s?？呢吗么时。了!.,]*$/, "");
      if (
        /^(?:不(?:能|可|允许|准|可以|让|许)?(?:旋转|转|翻转)|转|固定(?:朝向|方向)|不给转|禁止旋转|旋转|转一下|allow rotation|rotate|no rotations?|fixed|rotations?(?: allowed)?|it can rotate|cannot rotate(?: it)?|can't rotate(?: it)?|don't rotate(?: it)?|without (?:any )?rotat(?:ing|ion))$/i.test(
          change
        )
      ) {
        const fixed = /不|固定|禁止|without|no |fixed|cannot|n't/.test(change);
        return prior?.multi
          ? inventory(prior.multi.groups,prior.multi.container,fixed,prior.maximum)
          : { fit: fit(prior.fit.box, prior.fit.container, fixed) };
      }
    }
    const boxContext =
      groups.pack.test(q) ||
      /放进|放入|塞进|装入|装进|能放|能装|装下|装得下|容纳|fit|inside|into|fixed|rotat|旋转/i.test(q);
    if (
      unit.test(q) &&
      (boxContext || /^\s*(?:one )?#(?:[,;→\s]+|\s*->\s*|\s+in\s+)#\s*[?.!。]*$/.test(q.replace(dim, "#"))) &&
      !/矩阵|张量|张成|相乘|等于|tensor|matrix|array|multiply/i.test(q)
    ) {
      if (/[#\[\]]|[−﹣－]/.test(q)) return { id: "format" };
      const fixed =
        /不(?:能|允许|可以|许|可|让|准)?(?:旋转|转动|翻转|转)|禁止(?:旋转|转动|翻转)|固定(?:朝向|方向)|无旋转|不换方向|without (?:any )?rotat|no rotat|(?:cannot|can't|not allowed to) rotate|rotation (?:is )?(?:not allowed|disabled)|fixed/i.test(
          q
        );
      if (
        /\d\s*(?:个|只|件|箱|盒|组|boxes?\b|crates?\b|cartons?\b|pcs?\b)|[一二三四五六七八九十两](?:个|只|件|箱)|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:boxes?|cartons?|crates?)/.test(
          q
        )
      ) {
        const plan = parseMany(q, fixed);
        if (!plan) return { id: "format" };
        if (plan.multi?.total===1 && !plan.maximum)
          return {fit:fit(plan.multi.groups[0].dims,plan.multi.container,fixed)};
        return plan;
      }
      const dims = [...q.matchAll(dim)];
      if (dims.length !== 2) return { id: "format" };
      const remainder = q.replace(dim, "#");
      // Reject ambiguous units, signed/decimal values, quantities and partial rotation constraints.
      if (
        /#(?:in|cm|ft|m)\b|\d|[.+\-−]\s*#|#\s*(?:[.,]\d|倍|吨|千克|寸|英里|厘米|毫米|米|英寸|公分|公尺|英尺|千米|升|(?:mm|cm|km|ft|inch|inches|foot|feet|meters?|centimeters?|millimeters?|m)\b)|至少|多[个少]|几个|两个|两只|尽量|最多|斜|竖|直立|横放|仅|只能|倾|角度|how many|several|multiple|two box|number of|boxes\b|diagonal|upright|tilt|angled?|degrees?|only|partial|without restriction|units?/i.test(
          remainder
        )
      )
        return { id: "format" };
      const ts = dims.map((m) => m[0].split(/[x×*]/i).map(Number));
      const [before, middle] = remainder.split("#");
      const firstIsContainer =
        /(?:container|容器|柜子|货柜|集装箱|truck|大盒子)\s*(?:为|是|尺寸[是为]?|of|measuring|size|:|,)?\s*$/i.test(
          before
        ) || /^\s*(?:的)?(?:container|truck|容器|集装箱|货柜|柜子|空间)/i.test(middle);
      if (firstIsContainer || /装下|容纳|装得下|放得下|\b(?:hold|contain|accommodate)\b/i.test(middle))
        ts.reverse();
      const result = fit(...ts, fixed);
      return result ? { fit: result } : { id: "format" };
    }
    return null;
  };

  // Adapt the project's word-boundary BM25 search. Cache the short, reviewed entries.
  // Chinese keys use overlapping pairs as a fallback for different ICU dictionaries.
  const stop = new Set(
    "a an i we me why about on as the of for work and to this these how can does do what your there is it its where in are they would my you that here please any both from if explain tell more could his with one which by used using use have did when who will yes no 做的 什么 为什么 怎么 哪些 是否 可以 这个 如何 一个 一下 这款 项目 多少".split(
      " "
    )
  );
  function words(input) {
    const out = new Set();
    for (const s of input
      .normalize("NFKC")
      .toLowerCase()
      .match(/[a-z0-9]+|[\u3400-\u9fff]+/g) || []) {
      if (/^[a-z0-9]+$/.test(s)) {
        if (s.length > 1 && !stop.has(s)) out.add(s);
      } else
        for (let n of [2, 3, 4])
          for (let i = n; i <= s.length; i++) {
            const t = s.slice(i - n, i);
            if (!stop.has(t)) out.add(t);
          }
    }
    return out;
  }

  // Shared, bounded features for the project classifier and offline training.
  function signals(q, neighbors) {
    const f = new Map();
    for (const token of words(q)) {
      if (token.length > 4 && /^[a-z]+$/.test(token)) {
        for (let i = 0; i <= token.length - 4; i++) f.set("*" + token.slice(i, i + 4), 0.52);
      } else if (/^[\u3400-\u9fff]+$/.test(token)) {
        if (token.length > 2) continue;
        for (const c of token) f.set(c, 0.42);
      }
      f.set(token, 1);
      const pair = Object.hasOwn(neighbors, token) ? neighbors[token] : null;
      if (pair && !f.has(pair[0])) f.set(pair[0], pair[1]);
    }
    return f;
  }

  function buildIndex(data) {
    const df = new Map();
    const docs = data.topics.map((t) => {
      const title = words(t.ask),
        body = words(t.zh + " " + t.en),
        all = new Set([...title, ...body]);
      for (const term of all) df.set(term, 1 + (df.get(term) || 0));
      return { id: t.id, group: t.id.split("/")[0], title, body, length: all.size };
    });
    const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
    return (q, group, expand = true) => {
      const query = new Map([...words(q)].map((k) => [k, 1]));
      if (expand)
        for (const term of [...query.keys()]) {
          const pair = Object.hasOwn(data.neighbors, term) ? data.neighbors[term] : null;
          if (pair && !query.has(pair[0])) query.set(pair[0], pair[1]);
        }
      return docs
        .filter((d) => !group || d.group === group)
        .map((d) => {
          let score = 0,
            anchor = 0;
          for (const [k, w] of query) {
            const tf = (d.title.has(k) ? 4 : 0) + (d.body.has(k) ? 1 : 0);
            if (!tf) continue;
            const freq = df.get(k);
            const value =
              (w * Math.log(1 + (docs.length - freq + 0.5) / (freq + 0.5)) * tf) /
              (tf + 1.2 * (0.25 + (0.75 * d.length) / avg));
            if (d.title.has(k)) anchor += value;
            score += value;
          }
          return { id: d.id, score, anchor };
        })
        .sort((a, b) => b.score - a.score);
    };
  }

  function build(data, model = null) {
    if (
      model &&
      (model.edition !== data.edition ||
        !model.params ||
        model.labels?.join() !== data.topics.map((t) => t.id).join())
    )
      throw Error("Wrong model version");
    if (model)
      for (const row of Object.values(model.params)) {
        if (
          !Array.isArray(row) ||
          row.length % 2 ||
          row.length > model.labels.length * 2 ||
          row.some(
            (x, i) => !Number.isInteger(x) || (i % 2 ? Math.abs(x) > 10000 : x < 0 || x >= model.labels.length)
          )
        )
          throw Error("Invalid classifier weights");
      }
    function predict(question, group) {
      if (!model) return [];
      const scores = model.labels.map((id, i) => ({ id, points: 0, hits: 0 }));
      let size = 0;
      for (const [word, weight] of signals(question, data.neighbors)) {
        if (!Object.hasOwn(model.params, word)) continue;
        const values = model.params[word];
        size += weight * weight;
        for (let i = 0; i < values.length; i += 2) {
          const item = scores[values[i]];
          item.points += weight * values[i + 1];
          if (values[i + 1] > 0) item.hits++;
        }
      }
      const divisor = 100 * (Math.sqrt(size) || 1);
      return scores
        .filter((x) => !group || x.id.split("/")[0] === group)
        .map((r) => ({ id: r.id, hits: r.hits, score: r.points / divisor }))
        .sort((a, b) => b.score - a.score);
    }
    const entries = new Map(data.topics.map((t) => [t.id, t])),
      rank = buildIndex(data);
    if (entries.size !== data.topics.length || !["pack", "knots", "svd"].every((k) => entries.has(k)))
      throw Error("Incomplete topics");
    for (const item of entries.values()) {
      const [group] = item.id.split("/");
      if (
        !/^(?:3d-container-loading-optimization|Calculator-of-Knots-and-Links|SVD-DNN)\/blob\/[a-f0-9]{40}\/$/.test(
          data.sources[group]
        ) ||
        !/^(?:README\.md|Bin_packing_3D\.cpp|docs\/\w+\.md)#L\d+-L\d+$/.test(item.ref) ||
        !item.zh ||
        !item.en ||
        typeof item.ask !== "string" ||
        !Array.isArray(item.also)
      )
        throw Error("Bad topic");
    }
    for (const item of entries.values()) {
      if (item.also.some((id) => !entries.has(id) && !["demo", "learn/svd", "projects"].includes(id)))
        throw Error("Unknown topic link");
    }
    function identify(raw, prior) {
      const q = raw.trim().normalize("NFKC").toLowerCase().replace(/’/g, "\x27");
      if (!q || q.length > 300 || avoid.test(q) || outsideProjectNotes.test(q)) return { id: "unknown" };
      const box = dimensionQuestion(q, prior);
      if (box) return box;
      const priorGroup = prior?.fit || prior?.multi ? "pack" : prior?.id?.split("/")[0];
      if (
        entries.has(priorGroup) &&
        /^(?:它的|那|the |its |source )?(?:源码|仓库|github|repository|repo|source code|代码)(?:呢|地址|链接|请| please)?[.!?。]*$/.test(
          q
        )
      )
        return { id: priorGroup };
      if (
        /^(?:where (?:do|can) i (?:find|get) |(?:给我|发我|看看|打开))?(?:the |your |这个项目的)?(?:源码|源代码|github|项目仓库|source code|github repo|repository)(?:在哪里|在哪|地址)?[?。!]*$/.test(
          q
        ) &&
        !prior?.course
      )
        return { id: entries.has(priorGroup) ? priorGroup : "projects" };
      const route = navigate(q, priorGroup || prior?.course?.primary?.page);
      if (route) return { id: route };
      if (
        /^(?:那|我想|看|查看|打开|给我|它的|这个|该|的|项目|where is |show |me |the |its |project |source ){0,7}(?:代码|源码|仓库|链接|source|repo(?:sitory)?|code|github)(?:呢|在[哪里]+|在哪儿|地址|链接|吗| link| please)?[?。!]*$/.test(
          q
        ) &&
        entries.has(priorGroup)
      )
        return { id: priorGroup };

      if (
        /^(?:what (?:is|are) (?:a )?(?:mathematical )?knots?|什么是结|结是什么|平凡结是什么|什么是平凡结|knot definition)[?!。]*$/.test(
          q
        )
      )
        return null;
      if (
        /(?:复杂度|背包|time complexity|knapsack|题号|人民币|license|收费|安装包有多大|how big.*download)/.test(
          q
        ) &&
        (groups.pack.test(q) || groups.knots.test(q) || (entries.has(priorGroup) && !lessonWords.test(q)))
      )
        return { id: "unknown" };
      const explicit = Object.keys(groups).filter((g) => groups[g].test(q));
      const project =
        /项目|软件|程序|工具|计算器|下载|源码|桌面|工程|仓库|作者|怎么用|github|repository|project|calculator|desktop|app\b|tool\b|research/.test(
          q
        );
      if (explicit.length > 1) return { id: "projects" };
      let group = explicit[0];
      if (
        !project &&
        /(?:同一个结|同痕|same knot|same link|trivial|unknot|unknotted|split link|trefoil knot|linking number|prove|(?:结|链环)的?定义|平凡结|什么是纽结|缠绕数)/.test(
          q
        ) &&
        group === "knots"
      )
        return null;
      if (
        !group &&
        /箱柜|装得下|贪心解|快慢模式|装多少|强化学习|装下多少件|最多能装|柜子|摆得下|贪心保底|摆法|几种朝向|快速.*优化|优化.*快速|初始布局|优化空间利用|怎么装载|\b(?:reinforcement learning|hybrid optimize|packing|orientation|orientations|cargo)\b/.test(
          q
        )
      )
        group = "pack";
      if (
        !group &&
        /(?:图像|分类|项目|仓库|课题|准确率|做过|工作|做了|project|repository|accuracy|classif).{0,15}(?:svd|奇异值)|(?:svd|奇异值).{0,15}(?:应用|项目|研究|准确率|代码|仓库|分类|project|work|model|repo|accuracy|classif|neural)|机器学习项目|machine learning project|neural net(?:work)? (?:project|work)|vision (?:work|project)|classif\w* (?:images|pictures|photos)|神经网络.*照片|图像识别/.test(
          q
        )
      )
        group = "svd";
      if (!group && /jones|链环|三叶结|结理论|spin one|spin-1/.test(q) && project) group = "knots";
      if (
        !group &&
        /(?:download|install|下载|安装包|windows|portable zip|get your apps)/.test(q) &&
        !entries.has(priorGroup)
      )
        return { id: "apps" };
      if (
        !group &&
        /^(?:给我|看看|show )?(?:完整|详细)?(?:介绍|详情|介绍一下|more|more information|tell me more|更多|再说说|介绍一下自己)$/.test(
          q
        ) &&
        !prior
      )
        return { id: "intro" };
      const knotContext =
        priorGroup === "knots" &&
        /(?:巨|很)大的矩阵|矩阵.*(?:成本|内存|大|大小)|完整矩阵|显式矩阵|张量积.*矩阵|(?:full|whole|entire|giant|huge|global|large|explicit|exponential) matri|matri.*(?:operator|cost)|invariants?|保存|多项式.*(?:算错|正确|比)|验证结果|辫群|琼斯/.test(
          q
        );
      if (knotContext && !group) group = "knots";
      if (
        (!group && lessonWords.test(q)) ||
        /(?:\[\s*[-\d\[]|t\s*\(n\)\s*=|^λ=|lower_bound|upper_bound)/.test(q) ||
        (!project && /linking number|whitehead|lk\s*=|invariants? equal|白头链环|多项式相等/.test(q))
      )
        return null;
      if (
        !group &&
        priorGroup === "svd" &&
        !/(?:视觉|准确|数据|表现|结果|训练|指标|模型|代码|图像|照片|分类|网络|性能|识别|研究|图片|数据集|accuracy|performance|result|dataset|image|network|trained|model|metric|classif)/.test(
          q
        )
      )
        return null;
      if (!group && entries.has(priorGroup)) group = priorGroup;
      if (
        group === "pack" &&
        /^(?:可以|能|请)?(?:给我|帮我)?(?:举个例子|举例|试一下|来个例子|演示一下|show me an example|example|try it|give me an example)(?:吗|么)?[?!。]*$/.test(
          q
        )
      )
        return { id: "demo" };
      if (!group) {
        // A domain cue is required. Do not treat the strongest of several weak scores as evidence.
        if (
          !prior?.course &&
          /(?:solver|greedy layout|cargo|optimizer|seed.*solution|load.*truck|movement of parcels|verif.*layout|shipping|求解器|成对重叠|几何校验|初始布局|热启动|贪心摆放|两种策略|装了几件|装载率|辫群|结不变量|knot invariant|braid group)/.test(
            q
          )
        ) {
          const [a, b] = predict(q);
          if (a && a.hits >= 3 && a.score >= 2.9 && a.score - b.score >= 1.0) return { id: a.id, kind: "related" };
        }
        return null;
      }
      const prev = prior?.id;
      if (
        /^(?:3d|三维)?\s*(?:装箱|装柜|货箱|装载|纽结|扭结|结理论|knots?|packing|3d packing|knot theory)(?:项目|软件|计算器|工具|课题|优化|问题|是什么|怎么做)?[!.?。]*$/.test(
          q
        )
      )
        return { id: group };
      if (
        group !== "svd" &&
        /用什么编程|编程语言|什么语言|用的什么框架|技术栈|怎么开发|tech stack|programming language|language.*written|written in/.test(
          q
        )
      )
        return { id: "tech" };
      if (
        /^(?:(?:please )?(?:can you |could you )?(?:tell me about|introduce|show me|explain|what is|what.s|overview of|what does) (?:the purpose of |the |your |his |this |a )*(?:3d |computational )?(?:container loading|packing|knots?|knot theory|knot invariant|quantum groups?)(?: project| app| software| calculator| tool| solver)?(?: do| work)?|(?:介绍|讲讲|说说|我想了解)(?:下|一下)?(?:你的|你做的|这个)?(?:三维|3d|集)?(?:装箱|装柜|量子群|结理论|纽结|装载)(?:项目|计算器|程序|工具|优化)*|优化空间利用.*(?:软件|项目|程序).*)[.?!。]*$/.test(
          q
        )
      )
        return { id: group };
      if (group === "svd") return { id: group };
      if (
        group === "pack" &&
        /portfolio[\s-]?ig|greedy policies|portfolio method|\bfast (?:mode|work|do)\b|快速.*怎么|快速模式/.test(
          q
        ) &&
        !/cp[\s-]?sat|hybrid|优化.*快速|快速.*优化/.test(q)
      )
        return { id: "pack/fast" };
      if (
        /(?:下载|安装|免安装|便携|苹果手机|安卓|手机版|\b(?:ios|ipad|iphone|android)\b|^windows|windows版|装到电脑|装在电脑|直接.*运行|电脑.*运行|桌面版怎么|在哪.*(?:试|用)|(?:install|portable|download|where.*(?:get|run|try)|windows|macos|linux|operating system)\b)/.test(
          q
        ) &&
        group !== "svd"
      )
        return { id: group + "/app" };
      const suffix = (key) => ({ id: group + "/" + key });
      if (group === "pack") {
        if (
          /how (?:does|do|is).*pack(?:ing|er).*(?:work|function)|(?:介绍|什么是).*(?:装箱|装载|集装箱).{0,4}(?:项目|优化)?[?。!]*$/.test(
            q
          ) &&
          !/cp.sat|orient|valid|转|贪心|验证|fast|hybrid|weight|optimi[sz]e/.test(q)
        )
          return { id: "pack" };
        if (
          /reinforcement|learned policy|\btrained\b|machine learning|deep learning|neural|\brl\b|\bai\b|强化学习|神经网络|深度学习|机器学习|大模型|人工智能|自己学|靠学习|训练/.test(
            q
          )
        )
          return suffix("ml");
        if (
          /optimality|optim(?:al|um)\b|certify|best possible|valid.*(?:best|efficient)|valid.*always|cannot improve|guarantee.*(?:load|maximum)|不能再好|全局最好|保证.*(?:最多|最大)|guarantee.*best|全局最优|可行.*最优|最优[解性吗]|一定最优|保证最优|证明最优/.test(
            q
          )
        )
          return suffix("optimal");
        if (
          /对照|表现|效果|提升(?:了|多少)|好多少|实验结果|实测|增益|提升幅度|46|in practice|effective|evaluation|results\b|findings|how (?:well|much)|gain|performance|improvements? .*stud|实证|比原来多装|研究效果/.test(
            q
          ) &&
          !/hint|warm start|热启动|validat|check|verify|核对|验证/.test(q)
        )
          return suffix("results");
        if (
          /数据集|基准|用例|样本|实例|算例|多少种场景|哪[些几]组|benchmark|test(?:ed)? (?:on|case|data|collection|set)|dataset|instances?/.test(
            q
          )
        )
          return suffix("bench");
        if (
          /hint|warm[ -]?start|seed(?:s|ing|ed)?\b|starting (?:plan|position|point|layout)|起始布局|初始可行解|初始.*(?:限制|绑|改)|参考方案|引导方案|提示|把.*解.*(?:喂|搜索)|热启动|强制.*(?:解|提示)|提示.*约束/.test(
            q
          )
        )
          return suffix("hint");
        if (
          /greedy.*cp.?sat|cp.?sat.*greedy|贪心.*(?:求解器|cp.?sat)|compare|versus|\bvs\.?\b|回退|不如|退回|拿回|更糟|体积相同|时间耗尽|保留.*布局|兜底|保底|退化|更差|超时|平局|打平|time.?out|fallback|worse|hybrid|unknown|refin.*(?:volume|layout)|ties?\b|\bfast\b.*optim|optim.*\bfast\b|差别|两种模式|区别/.test(
            q
          )
        )
          return suffix("hybrid");
        if (
          /承重|总重|载重|限重|多放|最多放|重量|载荷|件数|多少件|决策变量|decision variables?|轴分离|建模|cp.?sat.*(?:约束|模型)|约束.*cp.?sat|weight|mass|capacity|payload|number of (?:boxes|parcels|items)|objectives?|constraints?|formulat|standalone|separat.*ax/.test(
            q
          )
        )
          return suffix("cp");
        if (
          /验证|校验|检验|检查|证明.*可行|重叠|相交|越界|穿墙|边界|同时占|同一[个块]|碰撞|穿[模插透]|穿在|穿过|撞[到上]|压在|交叠|叠到|相撞|挤在|撞在|叠在一起|(?:碰|压)到另|位置冲突|塞得下|合理性|干涉|碰到别|撞到别|墙外|出界|伸出|突出来|protrud|outside the|validat|overlap|intersect|colli|checker|make sure|check if/.test(
            q
          )
        )
          return suffix("check");
        if (/^(?:最开始|想马上).*摆法|quick result/.test(q)) return suffix("fast");
        if (
          /rotat|orientation|how many (?:ways|directions)|sideways|can.*turn|flip|different face|another face|竖|横|侧放|朝向|旋转|翻转|转动|轉向|侧过来|侧着|侧立|摆法|换个面|几个面|哪些面|长宽高|方向|掉头|能转|几种放法/.test(
            q
          )
        )
          return suffix("rotate");
        if (/cp.?sat|or.?tools/.test(q)) return suffix("cp");
        if (/greedy|heuristic|portfolio|贪心|启发式|快速模式|first packing|initial layout|quicker/.test(q))
          return suffix("fast");
        if (/^\s*(?:what if|would|can|怎么|如何|怎样|为啥|为什么)?\s*(?:optimize|优化模式)/.test(q))
          return suffix("hybrid");
      } else {
        if (/张量积.*(?:矩阵|乘开)|tensor product.*(?:matrix|memory)/.test(q)) return suffix("fast");
        if (
          /置换|swap.*factor|yang|check[- ]?r|raw r|r[- ]?matri|r\s*矩阵|张量|杨巴|交换算子|辫子关系|辫群关系|braid (?:relation|equation)|raw matri|crossing operator|自己.*算子/.test(
            q
          )
        )
          return suffix("r");
        if (
          /对照|验证|校验|正确性|准确性|可靠|测试|实测|多项式.*比|算错|算对|对不对|核对|trust|可信|比较.*多项式|\bcheck\b|knot atlas|validat|verif|regression|external|correct|test|oracle/.test(
            q
          )
        )
          return suffix("check");
        if (/spin.?(?:1|one)|candidate|formal|branches|sl(?:2|3)|jones|琼斯|候选|自旋|分支|归一化/.test(q))
          return suffix("jones");
        if (
          /fast|faster|matrix.free|scalar|matrix size|内存|少占空间|速度|效率|快速|加速|完整矩阵|显式矩阵|(?:global|whole|entire|huge|large|exponential|full) matri|eyb|temperley/.test(
            q
          )
        )
          return suffix("fast");
        if (
          /artin|generator|input|enter|custom braid|braid word|strand|strand count|save|store|export|输出|保存|导出|初始数据|输入|辫子词|生成[子元]|怎么用|股数/.test(
            q
          )
        )
          return suffix("braid");
      }
      if (
        /^(?:还有呢|为什么|那然后呢|再说说|怎么做|怎么实现|具体点|举个例子|可以举个例子吗|how|why|tell me more|more|example|how so|how does it work)[?!。]*$/.test(
          q
        ) &&
        priorGroup === group
      )
        return { id: entries.get(prev)?.also?.[0] || group };
      // Apply scoring to open-ended prompts and follow-ups after explicit constraints.
      const [a, b] = predict(q, group);
      const scored = rank(q, group);
      const best = scored[0];
      const backed = best.id === a?.id && best.score >= 0.7;
      const clear = a && a.hits >= 2 && a.score >= 2.2 && a.score - (b?.score || 0) > 0.73;
      const contextual =
        explicit.length ||
        best.score >= 0.7 ||
        project ||
        /(?:solver|experiment|method|under|approach|layout|built|computed|cartons?|boxes|packing|mathematical|equation|paper|摆放|约束|摆法|布局|货物|程序|装的|箱|穿墙|保存|搜索|计算器|几何|体积|初始解|优化|桌面版|装入|上限)/.test(
          q
        );
      if (contextual && clear && (backed || a.score >= 3.8)) return { id: a.id, kind: "model" };
      if (contextual && backed && a.score >= 1.6 && a.hits >= 2) return { id: a.id, kind: "related" };
      if (best?.anchor >= 1.15 && best.score >= (scored[1]?.score || 0) * 1.08)
        return { id: best.id, kind: "retrieved" };
      if (
        explicit.length ||
        project ||
        (/^(?:它|这个|此|its? |what about |这个软件|那|how does it )/.test(q) && best.anchor > 0)
      )
        return { id: group, kind: "overview" };
      return null;
    }
    // A weak, inherited domain should not silently outrank an exact course title.
    function route(q, prior) {
      const answer = identify(q, prior);
      const checkTitle =
        !!answer &&
        !!(prior?.id || prior?.fit) &&
        !answer.fit &&
        !answer.multi &&
        !Object.values(groups).some((re) => re.test(q)) &&
        /[\u3400-\u9fff]/.test(q);
      return { answer, checkTitle };
    }
    return { identify, route, rank, entries, predict };
  }

  const api = { fit, packMany, validateLayout, dimensionQuestion, packingLimit, build, words, signals };
  if (typeof module !== "undefined") module.exports = api;
  else window.siteGuide = api;
})();
