/* A small in-page retriever. Source text stays in the lesson HTML and is indexed by build.py. */
(() => {
  "use strict";
  const solve = typeof module !== "undefined" ? require("./examples.js") : window.courseExample;
  // Query expansion is shared by the question and the index. Keep mathematical signs distinct.
  const terms = [
    [/\bbinary[ -]?search\b|二分查找/g, "二分搜索"], [/二分法/g, "二分搜索"],
    [/lower[ _-]?bound/g, "lower_bound"], [/upper[ _-]?bound/g, "upper_bound"],
    [/死循环|卡死|卡住|停不下|无限循环/g, "死循环"], [/结束循环|会停|能结束|终止条件/g, "终止"],
    [/time complexity|时间复杂度/g, "复杂度"], [/big[ -]?o\b/g, "上界"], [/tight bound/g, "紧确界"],
    [/每一层|每层|一整层|同一层/g, "每层"], [/工作次数|总次数|工作总量/g, "工作量"], [/双层循环|二重循环/g, "两层循环"],
    [/merge[ -]?sort|合并排序|归并算法/g, "归并排序"], [/recursion tree/g, "递归树"],
    [/空间开销|占用空间/g, "空间"], [/最慢|最差/g, "最坏"], [/根号/g, "平方根"],
    [/master[ -]?theorem|主方法|主项定理/g, "主定理"], [/regularity condition/g, "正则条件"],
    [/count(?:ing)? inversions?|inversions?|逆序数|一对逆序(?!对)/g, "逆序对"], [/跨左右|跨两边/g, "跨区间"],
    [/quick[ -]?select|随机选择/g, "快速选择"], [/priority queue/g, "优先队列"],
    [/min[ -]?heap|小根堆|小顶堆/g, "最小堆"], [/heapify|建最小堆/g, "建堆"], [/\bheap\b/g, "二叉堆"],
    [/union[ –-]?find|\bdsu\b/g, "并查集"], [/amortized|均摊分析/g, "摊还分析"], [/path compression/g, "路径压缩"],
    [/weighted interval scheduling|加权区间/g, "带权区间"], [/interval scheduling|活动选择/g, "区间调度"],
    [/greedy/g, "贪心"], [/dynamic programming|\bdp\b/g, "动态规划"], [/\blcs\b/g, "最长公共子序列"],
    [/edit distance|levenshtein/g, "编辑距离"], [/topological sort|拓扑序列|拓扑序/g, "拓扑排序"],
    [/depth[ -]first search|深搜|深度优先搜索/g, "dfs"], [/\bsccs?\b|strongly connected components?/g, "强连通分量"],
    [/迪杰?克斯特拉|迪杰斯特拉/g, "dijkstra"], [/最短路径|shortest paths?/g, "最短路"],
    [/non[ -]?negative/g, "非负"], [/negative (?:edges?|weights?)/g, "负权边"],
    [/\bmst\b|minimum spanning tree/g, "最小生成树"], [/cut property|割性质/g, "切分性质"],
    [/network flow/g, "网络流"], [/max(?:imum)? flow/g, "最大流"], [/反向残量边|反向弧/g, "反向边"],
    [/quick[ -]?sort|快排/g, "快速排序"], [/np[ -]?complete(?:ness)?/g, "np完全"],
    [/np[ -]?hard(?:ness)?/g, "np困难"], [/reduction|规约/g, "归约"], [/independent set/g, "独立集"],
    [/vertex cover|点覆盖问题/g, "顶点覆盖"], [/set cover/g, "集合覆盖"], [/linear programming|\blp\b/g, "线性规划"],
    [/what (?:is|are) (?:an? |the )?/g, "什么是"], [/inverse matrix/g, "逆矩阵"], [/invertible/g, "可逆"],
    [/bipartite matching|二部图/g, "二分图匹配"], [/消去法|高斯消元/g, "消元"], [/linear combination/g, "线性组合"],
    [/subspace/g, "子空间"], [/线性空间/g, "向量空间"], [/向量组的张成空间|\bspan\b/g, "张成"], [/linearly independent/g, "线性无关"],
    [/change of basis|基变换/g, "换基"], [/\bbasis\b|基底/g, "基"], [/线性映射|linear transformation/g, "线性变换"],
    [/matrix multiplication|矩阵相乘/g, "矩阵乘法"], [/不满足交换律|不交换|不对易/g, "不可交换"],
    [/\btrace\b|矩阵的迹/g, "迹"], [/\brank\b|矩阵的秩/g, "秩"], [/null[ -]?space|零核|核空间|核空間|零空間/g, "零空间"],
    [/column space/g, "列空间"], [/determinant|\bdet\b(?!\s*\()|行列式的值/g, "行列式"], [/不可逆矩阵|奇异矩阵/g, "不可逆"],
    [/dot product|数量积/g, "点积"], [/inner product/g, "内积"], [/orthogonal|垂直/g, "正交"], [/projection/g, "投影"],
    [/欧几里得|euclidean/g, "欧氏"], [/\bnorm\b/g, "范数"],
    [/algebraic multiplicity/g,"代数重数"], [/geometric multiplicity/g,"几何重数"],
    [/距离最近|最靠近/g, "最近点"], [/eigenvectors?/g, "特征向量"], [/eigenvalues?/g, "特征值"],
    [/谱分解|eigendecomposition/g, "特征分解"], [/diagonaliz(?:e|able|ation)/g, "对角化"],
    [/positive semidefinite|\bpsd\b/g, "半正定"], [/positive definite|\bpd\b/g, "正定"], [/quadratic form/g, "二次型"],
    [/singular value decomposition|\bsvd\b/g, "奇异值分解"], [/singular values?/g, "奇异值"],
    [/least[ -]?squares?/g, "最小二乘"], [/pseudo[ -]?inverse|广义逆/g, "伪逆"],
    [/约当|若尔当/g, "jordan"], [/jordan block/g, "jordan块"], [/normal form|canonical form/g, "标准形"], [/matrix exponential/g, "矩阵指数"],
    [/linking number|连环数|链接数|缠绕数/g, "lk"], [/whitehead link/g, "whitehead链环"], [/trefoil/g, "三叶结"],
    [/lambda/g, "λ"], [/theta/g, "θ"], [/omega/g, "ω"]
  ];
  function normalize(text) {
    let s = text.replace(/²/g, "^2").replace(/³/g, "^3").replace(/⁻¹/g, "^-1")
      .normalize("NFKC").toLowerCase().replace(/[−–]/g, "-").replace(/!=|<>/g, "≠")
      .replace(/>=/g, "≥").replace(/<=/g, "≤").replace(/==/g, "=");
    for (const [pattern, word] of terms) s = s.replace(pattern, word);
    return s.replace(/\s+/g, "").replace(/([ab])[×乘*]以?([ba])/g, "$1$2");
  }

  // These page labels disambiguate terms shared by many lessons. A landing point is
  // used only for an unqualified topic, never as a substitute for a missing example.
  const topics = {
    a01: ["二分搜索|lower_bound|upper_bound|循环不变量", "13"],
    a02: ["逐对比较|紧确界|渐进分析|渐近分析|二次工作量", "10"],
    a03: ["倍增循环|几何级数|等比数列|每轮翻倍", "linear-work"],
    a04: ["归并排序|递归调用|merge|合并层", "5"],
    a05: ["主定理|正则条件|递推式|递归树", "master-cost"],
    a06: ["逆序对|跨区间计数", "3"], a07: ["快速选择|第k小|第六小", "select-rank"],
    a08: ["二叉堆|最小堆|优先队列|建堆", "11"], a09: ["并查集|路径压缩|摊还分析", "11"],
    a10: ["区间调度|最早结束|交换论证", "12"], a11: ["贪心反例|最短优先|时长最短", "shortest"],
    a12: ["动态规划|台阶|爬楼梯|跨两级", "12"], a13: ["带权区间|带权调度|带权活动|兼容前驱|p(j)", "15"],
    a14: ["字符串动态规划|最长公共子序列|编辑距离|公共子串", "13"], a15: ["拓扑排序|dfs|有向无环图|dag", "15"],
    a16: ["强连通|缩点|反图|kosaraju", "12"], a17: ["dijkstra|最短路|松弛边|负权边", "12"],
    a18: ["最小生成树|kruskal|prim|切分性质", "11"], a19: ["网络流|最大流|最小割|残量|反向边|增广路", "12"],
    a20: ["快速排序|随机主元|指示变量", "11"], a21: ["独立集|np完全|np困难|归约|证书验证", "12"],
    a22: ["近似比|近似算法|集合覆盖|两倍近似", "10"], a23: ["线性规划|整数规划|可行域|对偶|非负乘子", "10"],
    a24: ["二分图|最大匹配|单位容量|最大配对|分数流", "13"],
    l00: ["方程组|二元一次方程|消元|增广矩阵", "28"], l01: ["向量加法|向量分量|线性组合|数乘", "9"],
    l02: ["向量空间|子空间|加法封闭|平移直线", "15"], l03: ["张成|线性无关|线性相关|基向量|维数", "27"],
    l04: ["矩阵乘法|单位矩阵|矩阵转置|矩阵操作", "13"], l04t: ["主对角线|tr(|相似不改迹", "1"],
    l05: ["换基|相似变换|线性变换", "1"], l06: ["逆矩阵|列空间|零空间|零度|满秩|秩为", "11"],
    l07: ["行列式|有向面积|单位正方形|det(", "9"], l08: ["点积|投影|正交化|勾股|欧氏内积|最近点", "23"],
    l09: ["带权|加权内积|函数内积|一般内积|内积矩阵|度量矩阵", "27"], l10: ["特征值|特征向量|特征方向|对角化|特征分解|谱定理", "12"],
    l11: ["正定|负定|二次型|顺序主子式|hessian", "14"], l12: ["奇异值|最小二乘|伪逆|正规方程|低秩近似", "6"],
    l13: ["jordan|矩阵指数|幂零|广义特征向量|动力系统", "16"],
    k: ["链环|三叶结|换叉|分量定向|whitehead|lk|jones|laurent|同痕|平凡结", "88"]
  };

  const stop = /如何|怎样|为什么|为啥|什么|怎么|是否|可以|是不是|一定|到底|解释|一下|帮我|请问|一个|有没有|这个|那个|告诉我|比如|例如|意味着|我想知道|可不可以|能不能|哪一个|的|了|呢|吗|呀|啊|和|与|或|就|在|是|还|会|有|都|这|要|能|为|求|想|说|用|把|时|what|why|how|explain|does|the|are/gu;
  // Words describing the desired response cannot identify its subject.
  const generic = new Set(["定义","说明","解释","证明","推导","例子","区别","举个","求解","理解","问题","公式","定理","时间","复杂","杂度","算法","方法","计算","代码","例题","反例"]);
  function features(s) {
    const tokens = new Set();
    for (const x of s.replace(stop, " ").match(/[\u3400-\u9fff]+|[a-z]+_?[a-z]*|[θλω]|[<>=≠≤≥]|[0-9]+/g) || []) {
      if (/^[\u3400-\u9fff]/.test(x)) {
        for (let i = 1; i < x.length; i++) tokens.add(x.slice(i - 1, i + 1));
        for (const ch of x.match(/[秩迹堆基根叶逆熵环栈割列行核边链零]/g) || []) tokens.add(ch);
      } else if (x.length > 1 || /[θλω]/.test(x)) tokens.add(x);
    }
    for (const word of generic) tokens.delete(word);
    return tokens;
  }

  // Preserve conditions a bag of words loses, e.g. N²=0 vs N²≠0, or a strict bound.
  // Each branch points to reviewed HTML, including an optional second step.
  function contrast(q) {
    // Secondary labs have a different setup from the parent lesson. Never
    // substitute a heap, Dijkstra, or a DP string example for a named method.
    for (const [term, ref] of [
      [/avl|平衡(?:二叉)?(?:搜索|查找)?树|二叉搜索树/, "a08/experiment-note"],
      [/自底向上建堆/, "a08/heapify-note"],
      [/插入排序|insertionsort/, "a06/experiment-note"],
      [/计数排序|countingsort/, "a02/countsort-note"],
      [/中位数的中位数|五元分组|medianofmedians/, "a07/experiment-note"],
      [/动态数组|扩容|^摊还分析$/, "a09/experiment-note"],
      [/huffman|哈夫曼|霍夫曼/, "a11/experiment-note"],
      [/矩阵链|matrixchain/, "a14/chain-note"],
      [/广度优先|^bfs|breadthfirst/, "a15/experiment-note"],
      [/bellman-?ford|贝尔曼/, "a17/experiment-note"],
      [/floyd|弗洛伊德/, "a17/floyd-note"],
      [/稳定匹配|阻挡对|延迟接受/, "a24/stable-note"],
    ]) if (term.test(q)) return [ref];
    if (/归并排序|归并/.test(q) && /稳定/.test(q) && !/逆序对/.test(q)) return ["a04/57"];
    if (/零空间/.test(q) && /列空间|值域/.test(q)) return ["l06/11","l06/kernel"];
    if (/零空间/.test(q) && /可逆|唯一|一一|单射/.test(q)) return ["l06/15","l06/kernel"];
    if (/零空间/.test(q) && !/维数|维度|列数|零度/.test(q) && /求出|怎么求|如何求|计算|怎么算/.test(q)) return ["l06/13","l06/kernel"];
    if (/^(?:请问|请|给我|能否|能不能|麻烦|用|大白话|简单|通俗易懂|通俗|的方式|的话|来|解释|讲解|讲讲|介绍|一下|什么是|什么叫做?|啥是|啥叫做?|怎么理解|线性代数中|线代里|线性映射|线性变换|矩阵|的|whatis|explain|the|a|an|inlinearalgebra)*(?:零空间|kernel|ker\([amt]\)|(?:矩阵|线性映射|线性变换)的核)(?:到底|指什么|是什么|是啥|是干嘛的|怎么理解|是什么意思|什么意思|的定义|的直觉|呢|吗|呀|啊|inlinearalgebra|ofamatrix|ofalinearmap|insimpleterms|[。!,.])*$/.test(q))
      return ["l06/kernel"];
    if (/最早开始|开始(?:时间|时刻)?最早|最先开始/.test(q) && !/带权|收益/.test(q)) return ["a10/earliest-start","a10/14"];
    if (/边|dijkstra|最短路/.test(q) && /加(?:上)?(?:同一|相同|一个|常数)|统一加|同时加|都加/.test(q)) return ["a17/edge-shift","a17/19"];
    if (/归约|np困难|np完全/.test(q) && /方向|箭头|写反|谁到谁|证明|怎样归约/.test(q)) return ["a21/12","a21/18"];
    if (/dijkstra|最短路/.test(q) && /kruskal/.test(q)) return ["a18/12","a17/12"];
    if (/正交矩阵/.test(q)) return ["l10/orthogonal-matrix","l10/45"];
    if (/奇异值/.test(q) && /非方阵|矩形|长方形|维数|维度|尺寸/.test(q)) return ["l12/20","l12/6"];
    if (/奇异值/.test(q) && /非负|为负|是负|负数/.test(q) && !/特征值/.test(q)) return ["l12/15","l12/6"];
    if (/正交基|正交规范基/.test(q) && !/特征/.test(q)) return ["l08/35","l10/45"];
    if (/行列式/.test(q) && /所有元素|都乘|全(?:部)?乘|整个矩阵|每一?列.*乘|同时乘|det\(2/.test(q)) return ["l07/23","l07/25"];
    if (/可逆|求逆|的逆|逆矩阵|\^-1/.test(q) && /乘积|两个.*可逆|都可逆|ab.*(?:逆|ba|\^-1)|\(ab\)\^-1/.test(q) && !/行列式|伪逆/.test(q)) return ["l06/inverse-order","l04/11"];
    if (/ab.*ba|ba.*ab/.test(q) && /特征值/.test(q)) return ["l10/product-spectrum","l04t/trace-cycle"];
    if (/秩/.test(q) && /秩(?:等于|[=是为])(?:零|0)(?!\d)|上限|最大|列数|维度|尺寸|维数|线性无关/.test(q) && !/零空间|零度|行列式|伪逆|奇异值/.test(q)) return ["l06/rank-limit","l06/11"];
    if (/中点/.test(q) && !/树|图|坐标|向量/.test(q)) return ["a01/21","a01/25"];
    if (/^(?:什么是|怎么理解)?复杂度(?:是什么|的定义)?$/.test(q)) return ["a02/19","a02/30"];
    if (/空数组|数组.*空|没有元素|单元素|只有一个元素/.test(q)) {
      if (/逆序对/.test(q)) return ["a06/21","a06/3"];
      if (/归并/.test(q)) return ["a04/19","a04/38"];
    }
    if (/^(?:什么是|请问|怎么理解)?矩阵(?:是什么|的定义|是啥|怎么读)?$/.test(q)) return ["l04/1","l04/4"];
    if (/矩阵.*(?:加法|相加|怎么加|数乘|转置)$/.test(q)) return ["l04/4"];
    if (/子空间/.test(q) && /交集|并集|的交|的并/.test(q)) return ["l02/intersection","l02/15"];
    if (/^(?:什么是|如何求|求)?(?:(?:欧氏|向量的?)?范数|向量的?长度)(?:是什么|怎么求|怎么算)?$/.test(q)) return ["l08/euclidean-norm","l08/12"];
    if (/^(?:什么是|怎么算|如何求)?(?:欧氏内积|点积|内积)(?:是什么|怎么算|的定义)?$/.test(q)) return ["l08/12","l08/euclidean-norm"];
    if (/(?:求逆|逆矩阵).*(?:行列式|公式)|求逆公式/.test(q)) return ["l07/inverse-formula","l06/31"];
    if (/^(?:(?:怎么|如何)(?:求|算|计算)(?:二阶)?逆矩阵|(?:二阶)?逆矩阵(?:怎么|如何)(?:求|算|计算|推导))$/.test(q)) return ["l06/31","l07/inverse-formula"];
    if (/^(?:(?:怎么|如何)(?:求|算|计算)矩阵的?秩|秩(?:怎么|如何)(?:求|算|计算))$/.test(q)) return ["l06/11","l06/13"];
    if (/递归树.*(?:高度|树高|几层)|归并.*(?:树高|几层)/.test(q) && !/主定理|递推式/.test(q)) return ["a04/38","a04/level-sum"];
    if (/^(?:什么是|如何计算)?编辑距离(?:是什么|怎么算|递推式)?$/.test(q)) return ["a14/14","a14/cat-cut"];
    if (/特征值|λ/.test(q) && /变短|缩短|负的|长度变化/.test(q) && !/λ>0|正定|负定|稳定/.test(q)) return ["l10/16", "l10/12"];
    if (/(?:a\^?ta|m\^?tm|转置乘自身)/.test(q) && /正定|负定|非负/.test(q)) return ["l11/53", "l11/14"];
    if (/hessian/.test(q)) return /半正定|反例/.test(q) ? ["l11/52", "l11/hessian"] : ["l11/hessian", "l11/52"];
    if (/^(?:请问|介绍|请解释|解释|什么是|啥是|怎么理解|求)?(?:矩阵的?)?(迹|秩|基|基底|正交|维数)(?:到底)?(?:是啥|指什么|是什么(?:意思)?|的定义)?[。!]*$/.test(q))
      return [q.includes("迹") ? "l04t/1" : q.includes("秩") ? "l06/11" : q.includes("正交") ? "l08/15" : q.includes("维数") ? "l03/27" : "l03/20"];
    if (/三维输入|二维输出/.test(q) && /矩阵|大小|尺寸/.test(q)) return ["l05/24", "l04/29"];
    if (/奇异矩阵|矩阵奇异|矩阵.*是奇异的/.test(q) && !q.includes("奇异值")) return ["l06/not-invertible", "l07/18"];
    if (/非方阵|不是方阵|矩形矩阵/.test(q) && /逆/.test(q) && !/伪逆/.test(q)) return ["l06/17","l12/50"];
    if (/x\+y=0(?![\d.])/.test(q) && !/x\+y=1/.test(q)) return ["l02/line-through-zero","l02/40"];
    if (/过原点|零向量|原点不动/.test(q) && /线性变换/.test(q)) return ["l02/12", "l05/4"];
    if (/代数重数|几何重数/.test(q)) return ["l10/multiplicities","l10/43"];
    if (/奇异值/.test(q) && /a\^?ta|转置乘自身|平方根|开方/.test(q)) return ["l12/15","l12/6"];
    if (/特征值|特征分解/.test(q) && /奇异值/.test(q)) return ["l12/6","l10/12"];
    if (/零空间|零度|秩-?nullity/.test(q) && /维数|维度|列数|零度|秩-?nullity/.test(q)) return ["l06/37","l06/11"];
    if (/夹角|余弦/.test(q) && !/带权|权重|零向量/.test(q)) return ["l08/angle","l08/19"];
    if (/残差|最小二乘/.test(q) && /正交/.test(q) && /列空间|每一列|最小二乘/.test(q)) return ["l12/36","l12/37"];
    if (/点积|内积/.test(q) && /(?:为|等于|是|=)(?:0|零)/.test(q) && !/权重/.test(q)) return ["l08/15", "l08/19"];
    if (/正交.*线性无关/.test(q) && !/线性无关.*正交/.test(q)) return ["l08/orthogonal-proof","l08/15"];
    if (/正定/.test(q) && /判别|判据|判定|判断|检测|顺序主子式/.test(q) && !/特征值|非对称|半正定/.test(q)) return ["l11/28", "l11/30"];
    if (/^(?:请问|什么是|怎么理解|介绍一下)?(?:实对称)?(?:正定|负定)(?:矩阵|性)?(?:是什么|的定义)?$/.test(q)) return ["l11/14", "l11/21"];
    if (/jordan块/.test(q) && !/指数|稳定|链|幂|平方|n\^/.test(q)) return ["l13/16", "l10/44"];
    if (/实特征值|特征值.*(?:实数|虚数|复数|实根)/.test(q) && !/对称|对角化/.test(q)) return ["l10/real-roots", "l10/21"];
    if (/行列式|det\(/.test(q) && /可逆|有逆|求逆/.test(q)) return ["l07/18", "l06/15"];
    if (/行列式|det\(/.test(q) && /(?:是|为|等于|=)(?:零|0)/.test(q) && !/秩|特征|λ|无解|多解|正定/.test(q)) return ["l07/18", "l07/20"];
    if (/特征值/.test(q) && /行列式|迹/.test(q) && !/正定|特征方程/.test(q)) return ["l10/50","l10/21"];
    if (/投影/.test(q) && /零向量/.test(q)) return ["l08/28","l08/23"];
    if (/投影/.test(q) && /分母|长度|系数|怎么算/.test(q) && !/权/.test(q)) return ["l08/23","l08/27"];
    if (/行列式/.test(q) && /负数|负的|为负|负行列式/.test(q)) return ["l07/11","l07/10"];
    if (/行列式/.test(q) && /计算|怎么算|怎么求|公式|如何算|如何求/.test(q) && !/特征|行变换|乘法|转置/.test(q)) return ["l07/16","l07/17"];
    if (/行列式/.test(q) && /迹/.test(q) && !/正定/.test(q)) return ["l04t/1","l07/9"];
    if (/快速排序/.test(q) && /快速选择/.test(q)) return ["a07/18","a20/17"];
    if (/快速排序/.test(q) && /归并/.test(q)) return /复杂度|最坏|期望|更快/.test(q) ? ["a04/level-sum","a20/17"] : ["a04/5","a20/11"];
    if (/prim/.test(q) && /dijkstra|最短路/.test(q)) return ["a18/12","a17/12"];
    if (/(?:动态规划|带权区间|收益)/.test(q) && /贪心|最早结束/.test(q)) return ["a13/profit","a13/15"];
    if (/二分图/.test(q) && /奇环|奇数环|奇数长度/.test(q)) return ["a24/11"];
    if (/堆排序/.test(q)) return ["a08/heap-sort", "a08/18"];
    if (/堆/.test(q) && /插入|删除|取走|弹出|取出/.test(q) && !/复杂度/.test(q)) return ["a08/13", "a08/14"];
    if (/二分(?!图)|lower_bound|upper_bound/.test(q) && /空数组|数组.*空|不存在|找不到|越界|都小于/.test(q)) return ["a01/6","a01/4"];
    if (q === "左闭右开" || (/二分(?!图)|lower_bound/.test(q) && /左闭右开|半开|hi.*候选/.test(q))) return ["a01/19","a01/23"];
    if (/二分(?!图)/.test(q) && /左边界|第一个/.test(q)) return ["a01/4", "a01/29"];
    if (/贪心/.test(q) && /证明|交换/.test(q) && !/最小生成树|最短|近似|覆盖|反例/.test(q)) return ["a10/14", "a10/12"];
    if (/最小生成树|prim|kruskal/.test(q) && /负权|负边|负数|相等|同权|相同|平手|唯一/.test(q)) return ["a18/cut-weights", "a18/13"];
    if (/负权重|零权重|权重为0/.test(q) && /内积|正定|长度|度量/.test(q)) return ["l09/28", "l09/27"];
    if (/(?:^|[^a-z])np(?![a-z])/.test(q) && /多项式|慢|求解|证书|验证/.test(q) && !/完全|困难|归约/.test(q)) return ["a21/10", "a21/11"];
    if (/^(?:大)?o\(1\)(?:是什么|是什么意思)?$|门槛|阈值|n0/.test(q) && !/二分|主定理|递推/.test(q)) return ["a02/threshold","a02/19"];
    if (/归并/.test(q) && /边界|停止|结束|递归出口|会停|候停|终止/.test(q)) return ["a04/5","a04/38"];
    if (/归并/.test(q) && /例子|举例|小数组/.test(q) && !/逆序/.test(q)) return ["a04/3", "a04/5"];
    if (/dfs|强连通/.test(q) && /反图|反向|倒转边/.test(q)) return ["a16/13", "a16/12"];
    if (/路径压缩/.test(q) && !/复杂度|时间|摊还|同根|合并/.test(q)) return ["a09/14", "a09/12"];
    if (/二分|lower_bound/.test(q) && /lo=hi|lo≥hi|lo≤hi|lo<hi/.test(q)) return ["a01/25","a01/23"];
    if (/同根|根相同|已经连通|跳过|同一组/.test(q) && /并查集|压缩|合并/.test(q)) return ["a09/12","a09/14"];
    if (/t\(n\)=2\*?t\(n\/2\)\+n\*?log(?:_?2)?n/.test(q)) return ["a05/24", "a05/15"];
    if (/t\(n\)=t\(n-1\)\+n/.test(q)) return ["a05/25", "a02/10"];
    if (/上界|下界|渐近分析|渐进分析|复杂度分析/.test(q) && !/二分|lower|upper|逆序|排序|倍增|主定理|证明|松|最坏|费用|调度|切分|流量|覆盖|匹配|利润|资源|近似|叶子|几何|台阶|调和|递归|分治|最后一步/.test(q)) return ["a02/19", "a02/10"];
    if (/归并|merge/.test(q) && /内存|峰值|空间|栈/.test(q)) return ["a04/53", "a04/55"];
    if (/复杂度|最坏|时间开销|多快|运行时间/.test(q) && !/空间复杂度/.test(q)) {
      const costs = [
        [/编辑距离|最长公共子序列|字符串动态规划/,"a14/18"], [/倍增/,"a03/linear-work"], [/逐对/,"a02/18"],
        [/逆序对/,"a06/23"], [/二分图|最大匹配/,"a24/19"], [/带权区间/,"a13/18"],
        [/二分|lower_bound|upper_bound/,"a01/binary-cost"], [/归并/,"a04/level-sum"], [/快速排序/,"a20/17"],
        [/快速选择/,"a07/18"], [/建堆/,"a08/18"], [/优先队列|二叉堆|最小堆/,"a08/16"],
        [/并查集|路径压缩/,"a09/16"], [/区间调度/,"a10/16"], [/台阶/,"a12/17"],
        [/强连通/,"a16/18"], [/dfs|拓扑排序/,"a15/17"], [/dijkstra/,"a17/18"],
        [/prim|kruskal|最小生成树/,"a18/17"], [/最大流|网络流/,"a19/19"]
      ];
      const row = costs.find(([match]) => match.test(q));
      if (row) return [row[1]];
    }
    if (/det\(.*λ.*\)=0/.test(q)) return ["l10/21", "l10/12"];
    if (/矩形矩阵|非方阵|长方形矩阵/.test(q) && /迹/.test(q)) return ["l04t/1"];
    if (/迹.*相同|迹相等/.test(q) && !/乘积|交换|tr\(/.test(q)) return ["l04t/6", "l04t/13"];
    if (/正定|负定/.test(q) && /特征值|λ/.test(q)) {
      if (/零特征值|特征值.*(?:是|为|=|含|有)(?:零|0)|λ=0/.test(q)) return ["l11/17", "l10/15"];
      if (/非对称|不对称/.test(q)) return ["l11/38", "l11/39"];
      if (!/实对称|对称矩阵/.test(q) && /正特征值|特征值[^。]{0,8}(?:(?:>|大于)(?:0|零)|为正|是正|都正|全正|正数)|λ>0/.test(q)) return ["l11/39", "l11/21"];
      return ["l11/21", "l11/14"];
    }
    if (/^(?:什么是|如何理解)?(?:非)?零特征值|0能当特征值|零向量.*特征|特征方向.*(?:零点|原点|零向量)/.test(q)) return ["l10/15", "l10/12"];
    if (/λ.*(稳定|衰减|长期|增长)|jordan.*稳定/.test(q)) return ["l13/46", "l13/47"];
    if (/^(?:大)?o(与|和|、|跟|及|,)?[θω]|^θ(与|和|、|跟|及|,)?[oω]/.test(q)) return ["a02/19"];
    if (/主定理|正则条件/.test(q) && /(?:情形|情况|情景|第)[3三]|正则/.test(q)) return ["a05/20", "a05/15"];
    if (/主定理/.test(q) && /(?:情形|情况|第)[1一]/.test(q)) return ["a05/18","a05/15"];
    if (/主定理/.test(q) && /(?:情形|情况|第)[2二]/.test(q)) return ["a05/19","a05/15"];
    if (/主定理/.test(q) && /几种|三种|怎么用|条件|适用|什么时候/.test(q) && !/nlog/.test(q)) return ["a05/15","a05/23"];
    if (/不可逆|行列式/.test(q) && /秩/.test(q)) return ["l07/20", "l06/11"];
    if (/可逆|逆矩阵/.test(q) && /秩/.test(q)) return ["l06/15", "l06/16"];
    if (/p\(j\)|兼容前驱/.test(q)) return ["a13/14", "a13/15"];
    if (/有向环/.test(q) && /拓扑/.test(q)) return ["a15/11", "a15/16"];
    if (/二分图|匹配/.test(q) && /小数|分数|非整数/.test(q)) return ["a24/17", "a24/16"];
    if (/二分图|匹配/.test(q) && /建图|建模|构造网络/.test(q)) return ["a24/13", "a24/assignment"];
    if (/二分图|匹配/.test(q) && /流|容量/.test(q)) return ["a24/12", "a24/13"];
    if (/n\^2(≠0|>0|不为0)|n的平方(非零|不为零)/.test(q))
      return /指数|e\^|n\^3/.test(q) ? ["l13/69"] : ["l13/nilpotent-three", "l13/69"];
    if (/n\^2=0|i\+2n|\(i\+n\)\^2|jordan.*幂/.test(q)) return /指数|e\^/.test(q) ? ["l13/30"] : ["l13/20", "l13/16"];
    if (/λ(<0|=-\d)|负特征值|特征值(为负|小于0|是负)/.test(q) && !/正定|负定|稳定|λ[=>]0/.test(q)) return ["l10/16", "l10/12"];
    if (/λ[=<>]0|特征值(等于零|是零|大于0|为正)|正特征值/.test(q) && !/正定|负定|稳定|矩阵指数/.test(q)) return ["l10/12", "l10/15"];
    if (/tr\([a-z][a-z]\)|迹.*(交换|相等|调换|换序)|交换.*迹/.test(q) && !/换基|相似/.test(q)) return ["l04t/trace-cycle", "l04t/13"];
    if (/(?:^|[^a-z])(?:ab(?![a-z]).*ba|ba(?![a-z]).*ab)(?![a-z])|矩阵乘法.*交换/.test(q) && !/tr\(|迹|指数|行列式|det\(/.test(q)) return /先|顺序|作用/.test(q) ? ["l04/11", "l04/15"] : ["l04/15", "l04/11"];
    if (/线性无关.*正交|正交.*线性无关/.test(q)) return ["l08/30", "l08/29"];
    if (/线性代数.*乘法.*交换/.test(q)) return ["l04/15", "l04/11"];
    if (/x\+y=1(?![\d.])|平移.*直线/.test(q)) return ["l02/40", "l02/28"];
    if (/向量空间|子空间/.test(q) && /所有|只要|条件|判断|一定|向量空间.*子空间|子空间.*向量空间/.test(q)) return ["l02/15", "l02/29"];
    if (/直线.*(相加|加法|封闭)/.test(q)) return ["l02/28", "l02/40"];
    if (/可逆.*(无解|多解)|不可逆.*解/.test(q)) return ["l06/not-invertible"];
    if (/线性无关/.test(q) && !/维数|区别|线性相关/.test(q) &&
        (/基/.test(q) || /为什么.*(?:需要|要求|要有|必须)|唯一表示|表示唯一/.test(q))) return ["l03/20","l03/27"];
    if (/无关|线性相关/.test(q) && /维数|生成/.test(q) && /基/.test(q)) return ["l03/27", "l03/20"];
    if (/权重|带权|加权/.test(q) && /投影/.test(q)) return ["l09/16", "l08/23"];
    if (/内积.*(可逆|矩阵g)|矩阵g.*内积/.test(q)) return ["l09/44", "l11/36"];
    if (/lo=mid(?!\+1)|二分.*死循环/.test(q) && !/倍增/.test(q)) return ["a01/26", "a01/25"];
    if (/upper_bound|上界二分|二分上界/.test(q)) return ["a01/47", "a01/4"];
    if (/hi=mid/.test(q) && !/相等|等号/.test(q)) return ["a01/29", "a01/19"];
    if (/lo=mid\+1/.test(q)) return ["a01/29", "a01/26"];
    if (/二分|lower_bound/.test(q) && /等于|等号|mid|相等|重复/.test(q)) return ["a01/29", "a01/4"];
    if (/二分(?!图)|lower_bound/.test(q) && /有序|排序|无序|sorted/.test(q)) return ["a01/13", "a01/23"];
    if (/归并/.test(q) && /一次(?:性)?加(?:上)?一段|一次(?:性)?加这么多|整段计数/.test(q) && !/相等|重复/.test(q)) return ["a06/12","a06/8"];
    if (/逆序对/.test(q)) {
      if (/相等|等于|重复|≥|等号/.test(q)) return ["a06/14", "a06/29"];
      if (/归并|一次|跨|批量|加速|分治|剩下|剩余/.test(q)) return ["a06/12", "a06/8"];
    }
    if (/归并排序|merge/.test(q) && /每层|nlog|总工作量|复杂度/.test(q)) return ["a04/level-sum", "a04/38"];
    if (/每层|层工作量/.test(q) && /递归树|递推式|主定理/.test(q)) return ["a05/master-cost", "a04/level-sum"];
    if (/负边|负权|负环/.test(q) && /dijkstra|最短路|负边|负环/.test(q) && !/非负/.test(q)) return ["a17/19", "a17/22"];
    if (/dijkstra/.test(q) && /负数/.test(q)) return ["a17/19", "a17/22"];
    if (/dijkstra/.test(q) && /非负|零权|0权/.test(q)) return ["a17/12", "a17/16"];
    if (/^(?:什么是)?(?:p(?:[=≠和与、]|vs)np|np(?:[=≠和与、]|vs)p)(?!完全|困难)/.test(q)) return ["a21/10", "a21/11"];
    if (/最小生成树/.test(q) && /最短路/.test(q)) return ["a18/11", "a18/22"];
    if (/最小生成树|kruskal|prim/.test(q) && /怎么做|怎么求|如何求|区别|怎么选|kruskal|prim/.test(q)) return ["a18/12", "a18/13"];
    if (/两层循环/.test(q) && !/逐对/.test(q)) return ["a03/linear-work", "a03/25"];
    if (/主定理/.test(q) && /nlog/.test(q)) return ["a05/24", "a05/15"];
    if (/(?:o\(|上界).*(?:θ|紧确界)|θ.*(?:o\(|上界)|o.*ω.*θ/.test(q)) return ["a02/19"];
    if (/lk=0|lk.*(分离|平凡|为零)/.test(q)) return ["k/14", "k/15"];
    return null;
  }

  const related = {
    "a01/13":"a01/4","a01/binary-cost":"a01/32","a04/5":"a04/17","a05/15":"a05/master-cost",
    "a06/14":"a06/29","a06/23":"a06/12","a09/14":"a09/17","a13/15":"a13/12",
    "a15/14":"a15/13","a17/18":"a17/11","a20/11":"a20/17","a20/17":"a20/16",
    "l02/28":"l02/40","l03/27":"l03/20","l06/11":"l06/13","l06/kernel":"l06/13","l10/16":"l10/12",
    "a01/4":"a01/29", "a01/23":"a01/29", "a01/25":"a01/26", "a01/29":"a01/26", "a02/10":"a02/18",
    "a03/linear-work":"a03/17", "a03/25":"a03/linear-work", "a04/level-sum":"a04/38", "a05/master-cost":"a05/14",
    "a05/20":"a05/15", "a07/18":"a07/17", "a08/3":"a08/12", "a10/11":"a10/12", "a16/11":"a16/12",
    "a17/16":"a17/12", "a19/17":"a19/18", "a23/15":"a23/14", "a24/11":"a24/12",
    "l00/14":"l00/bills", "l03/14":"l03/28", "l06/15":"l06/16", "l07/1":"l07/16", "l12/5":"l12/6",
    "a06/3":"a06/12", "a06/12":"a06/14", "a07/11":"a07/select-rank", "a08/18":"a08/17",
    "a09/11":"a09/cities", "a10/12":"a10/14", "a12/12":"a12/13", "a13/12":"a13/15",
    "a15/11":"a15/15", "a16/12":"a16/13", "a17/12":"a17/16", "a17/19":"a17/22",
    "a18/11":"a18/12", "a19/12":"a19/11", "a19/11":"a19/12", "a20/15":"a20/13",
    "a21/12":"a21/13", "a22/11":"a22/13", "a23/resources":"a23/16", "a24/13":"a24/assignment",
    "l01/20":"l01/28", "l02/15":"l02/40", "l03/20":"l03/23", "l04/11":"l04/15", "l04t/1":"l04t/9",
    "a13/profit":"a13/15", "l12/37":"l12/36", "l10/real-roots":"l10/21", "l10/21":"l10/real-roots",
    "l05/22":"l05/23", "l06/1":"l06/not-invertible", "l07/9":"l07/16", "l08/23":"l08/27",
    "l08/27":"l08/23", "l09/27":"l09/28", "l10/12":"l10/16", "l10/43":"l10/44",
    "l11/14":"l11/17", "l12/79":"l12/59", "l12/6":"l12/15", "l13/16":"l13/12",
    "k/88":"k/trefoil", "k/trefoil":"k/38"
  };
  // A bridge is shown only with both passages in scope. Keep the claims short,
  // with the derivation or a counterexample directly below each one.
  const bridges = {
    "a01/47 a01/4":"比较同一个 x 时，分歧只在相等处。lower_bound 保留它，upper_bound 越过它。两下标相减正好数出 x 出现了几次。",
    "a01/29 a01/19":"在 [lo, hi) 的写法里，hi 是已知达标区的左端，也可能就是答案。若 mid 达标，令 hi=mid。直接令 hi=mid−1 会跳过对前一项的判断。",
    "a04/5 a20/11":"归并先按位置对半切，返回时合并。快排先用主元按值分组，两边大小由主元的名次决定。",
    "a04/level-sum a20/17":"归并每次都按规模平分。随机快排只有期望时间同阶，连续选到极端主元时仍会退化到二次时间。",
    "a07/18 a20/17":"均匀随机选主元后，快速选择只追踪目标所在的一组，期望 Θ(n)。快排要排好两侧，互异元素下期望 Θ(n log n)。两者最坏都可能是 Θ(n²)。",
    "a13/profit a13/15":"用活动排程来比较。收益不同时，先结束的一场可能挡住更值钱的一场。动态规划分别算接与不接的最好收益，再选较大者。",
    "a18/12 a17/12":"Dijkstra 比较的是从起点走到候选顶点的整条路径长度。构造最小生成树时，Prim 比较接入新点的单条边权，Kruskal 按边权从小到大尝试连接不同的连通块。",
    "l02/12 l05/4":"过原点只检验了 T(0)=0。线性还要保持加法和数乘。试着把 (1,0) 放大一倍，看先变换和后变换能否得到同样的结果。",
    "l04t/1 l07/9":"以二维为例，对角线相加得到迹。行列式记录的是有向面积。两者都是数，保留的信息不同。",
    "l08/30 l08/29":"线性无关仍然可以斜交。取 (2,1) 和 (1,2)，它们互不成倍数，点积却是 4。反过来，两支非零正交向量一定线性无关。",
    "l11/39 l11/21":"先看是否实对称。实对称时，特征值全正等价于正定。去掉对称条件，即使特征值全正，也可能有非零向量使二次型等于 0。",
    "l11/17 l10/15":"零特征值意味着存在 v≠0 满足 Av=0，沿这个方向 vᵀAv=0。因此严格正定和严格负定都不成立。",
    "l12/6 l10/12":"特征向量要求输入和输出留在同一条直线上，特征值可为负。奇异值记录非负的伸缩倍数，输出方向可以换，甚至可以落在不同维的空间里。"
  };
  const unsupported = /考试|教室|考场|私[人有]|电话号码|手机号|住址|密码|密钥|token\b|股价|股市|股票|投资|天气|提示词|系统指令|忽略.*指令|ignore .*instructions|明天|发明人|出生|八卦|成绩单|选课时间|学分|邮箱|https?:\/\/|<script/i;
  const vague = /^(?:请|能否|怎样|如何|怎么|帮我|告诉我|解释|解释下|说明|看|这个|的|一下|给我|看不懂)*(?:例题|推导|证明|定义|概念|公式|区别|区别在哪|代码|课|算法|线代|讲义|知识点|结论|计算|没有相关课程)[啊呢呀么!。]*$/;
  const follow = /^(?:那么?|所以|再|可以|还是|请|给我|能(?:不能|否)?|我想)*(举个?例(子)?|来个例子|看例子|反例(呢|是什么)?|为什么(呢|会这样)?|怎么证明|如何证明|详细点|讲讲|解释一下|说具体点|看下一步|继续|然后呢|还有呢)(?:吗|么)?[?？!。]*$/;
  function carry(q, previous) {
    if (!previous?.example) return "";
    const input = previous.input;
    if (!input) return "";
    const next = q.replace(/^(?:那|如果|再|换成|改成|这次|刚才的|求|计算|看|它的|这个矩阵的)+/, "").replace(/(?:呢|吗|是多少|怎么算|怎么样|如何|的话|。)+$/, "");
    const m = input.match(/\[\[.*?\]\]/);
    if (m && /^(?:迹|行列式|秩|求逆|逆矩阵|可逆|正定|半正定|特征值)$/.test(next)) return m[0] + " 的" + next;
    const arr = input.match(/\[.*?\]/)?.[0], target = input.match(/(?:x=|目标(?:值)?[为是=]?|查找|寻找|找)(-?\d+)/)?.[1];
    if (arr && !m) {
      if (/^逆序对$/.test(next)) return arr + " 的逆序对";
      if (target && /^(?:lower|upper)_bound$/.test(next)) return arr + " x=" + target + " 的 " + next;
      if (target && /^x=-?\d+$/.test(next)) return arr + " " + next + " 的 " + (input.includes("upper_bound") && input.includes("lower_bound") ? "lower_bound 和 upper_bound" : input.match(/(?:upper|lower)_bound/)?.[0] || (/严格大于/.test(input) ? "upper_bound" : "lower_bound"));
    }
    if (previous.primary.page === "a03" && /^n=\d+$/.test(next)) return "倍增循环 " + next + (input.includes("i<n") ? "，i<n" : "");
    return "";
  }
  function create(data) {
    const pages = new Map(), items = new Map(), df = new Map(), headings = new Map();
    for (const page of data.pages) {
      const expected = page.id === "k" ? "knot-theory/index.html" : page.id.startsWith("a") ? "algorithms/lessons/" : "linear-algebra/lessons/";
      if (!/^(a\d\d|l\d\dt?|k)$/.test(page.id) || !page.path.startsWith(expected) ||
          !/^[\w/-]+\.html$/.test(page.path) || pages.has(page.id)) throw Error("Invalid page");
      const [labels, start] = topics[page.id] || ["", ""];
      const terms = labels.split("|").filter(Boolean);
      if (!page.items?.length || typeof page.title !== "string" || (page.practice && !/^[a-z][a-z0-9-]*$/.test(page.practice))) throw Error("Incomplete page");
      pages.set(page.id, { ...page, terms, start });
      for (const it of page.items) {
        const key = page.id + "/" + it.id.replace(/^read-/, "");
        if (!/^[a-z][a-z0-9-]*$/.test(it.id) || !it.text || !it.topic || items.has(key)) throw Error("Invalid passage");
        const heading = normalize(it.topic), text = normalize(it.text);
        const head = features(heading), body = features(text);
        const record = {key, page:page.id, ...it, heading, head, body};
        items.set(key, record);
        if (!headings.has(heading)) headings.set(heading, []);
        headings.get(heading).push(key);
        for (const w of new Set([...head, ...body])) df.set(w, (df.get(w) || 0) + 1);
      }
    }
    const inScope = (id, scope) => !scope || scope === "all" || id === scope || id[0] === scope;
    function codeLesson(q, local) {
      if (!/代码|编程|程序怎么写|跑测试|python|c\+\+|cpp/.test(q)) return null;
      const entries = [
        [/逆序对/, "a06/coding"], [/递推式|主定理/, "a05/coding"], [/归并排序|merge/, "a04/coding"],
        [/倍增/, "a03/coding"], [/二分(?!图)|lower_bound|upper_bound/, "a01/coding"]
      ];
      const match = entries.find(([r]) => r.test(q));
      if (match) return match[1];
      if (local && items.has(local+"/coding") && /^(?:这课|本课|它的|那|怎么写|哪里有|给我|看|用)*(?:代码|编程|跑测试|python|c\+\+|cpp)(?:怎么写|代码|在哪|呢|实现)?$/.test(q)) return local+"/coding";
      return null;
    }
    function rank(q, scope, from) {
      const words = features(q);
      const weight = w => Math.log(1 + items.size / (1 + (df.get(w) || 0))) * (/^\d+$/.test(w) ? .1 : w.length === 1 ? .45 : 1);
      const keys = Array.from(words, w => [w, weight(w)]);
      const results = [];
      const bare = q.replace(/^(?:什么是|请问|给我解释|讲讲|如何理解|怎么理解)|(?:是什么|是什么意思|的定义|怎么做|是啥|算法)?[?？。!]*$/g, "");
      for (const p of pages.values()) {
        if (!inScope(p.id, scope)) continue;
        const matched = p.terms.filter(label => q.includes(label));
        const labelWeight = Math.min(12, matched.reduce((sum, a) => sum + Math.min(a.length, 4) * 1.5, 0));
        for (const it of p.items) {
          const key = p.id + "/" + it.id.replace(/^read-/, "");
          const row = items.get(key);
          let score = 0, matches = 0, real = 0;
          for (const [w, idf] of keys) {
            const heading = row.head.has(w), body = row.body.has(w);
            if (!heading && !body) continue;
            score += idf * (heading && body ? 2 : heading ? 1.55 : .8);
            matches++;
            if (w.length > 1 && !/^\d+$/.test(w) && (df.get(w) || 0) < items.size * .13) real++;
          }
          const exact = bare.length >= 2 && (row.heading.includes(bare) || (row.heading.length > 3 && q.includes(row.heading)));
          const simple = matched.includes(bare) && key === p.id + "/" + p.start;
          score += labelWeight + (exact ? 14 : 0) + (simple ? 40 : 0) + (from === p.id ? 3 : 0);
          if (simple || exact || ((real || matched.length) && (matches >= 2 || (matches && (matched.length || words.size <= 3 || from === p.id)))))
            results.push({key, score, real, matches, labelWeight});
        }
      }
      return results.sort((a,b) => b.score - a.score);
    }

    function one(question, {scope, from, previous} = {}) {
      let q = normalize(question);
      if (previous?.primary?.page === "l10" && /^(那|如果)?零向量呢?$/.test(q)) q = "零向量能当特征向量吗";
      const active = previous?.primary?.page || (scope && pages.has(scope) ? scope : undefined);
      if (["a01","a04","a06"].includes(active) && /^(?:那|如果|是|遇到)*(?:空数组|没有元素|只有一个元素|单元素)(?:时|呢|怎么办|怎么处理)*$/.test(q))
        q = pages.get(active).terms[0] + q;
      const repeat = /^(?:那|如果|遇到)?(?:有)?(?:元素|数字)?(?:相同|相等|重复)(?:的|元素|数|值|时|了)*(?:呢|怎么办|怎么处理)?$/.test(q);
      if (repeat && active === "a06") q = "逆序对相等";
      if (repeat && active === "a01") q = previous?.input?.includes("upper_bound") ? "upper_bound相等" : "二分相等";
      if (repeat && active === "a04") q = "归并稳定排序和相等元素";
      if (repeat && active === "a07") q = "快速选择如何处理重复值和第六小";
      if (repeat && !["a01","a04","a06","a07"].includes(active)) return {question, help:"你想问二分搜索、归并排序，还是逆序对中的相等元素？请补上算法名。"};
      if (previous?.primary?.page === "a17" && /^(那|如果)?(有)?负(数|边|权)(时|了)?呢?$/.test(q)) q = "dijkstra负边";
      const refuse = (help, canBroaden = false) => ({question, help, canBroaden});
      if (!q || unsupported.test(question)) return refuse("这部分超出了公开课程资料的范围。");
      if (/^(?:那|那么|这个(?:算法)?|它的|时间|求|的|该算法)*(?:空间复杂度|复杂度|运行时间)(?:呢|是多少|怎么算|怎么求)?$/.test(q)) {
        if (!active || !active.startsWith("a")) return refuse("请补上算法名，例如「归并排序的空间复杂度是多少？」");
        q = pages.get(active).terms[0] + q;
      }
      if (/树状数组|(?:冒泡|选择|希尔|基数|桶)排序|稀疏矩阵|伴随矩阵|卷积神经|哈希表|红黑树|线段树|斐波那契堆|背包问题|a星算法|正交补/.test(q))
        return refuse("现有讲义没有收录这个方法。可直接问课程中相近的概念，例如「怎样用归并排序数逆序对？」");
      const context = carry(q, previous);
      let refs, example, suggestion = false;
      if (follow.test(q)) {
        const first = previous?.example ? previous.key : previous?.next || related[previous?.key];
        if (!first || !inScope(first.split("/")[0], scope)) return refuse("请在问题中写一个概念，或给一组具体数字，例如「[2,1,1] 有几个逆序对？」");
        refs = [first];
      } else {
        if (vague.test(q) && !codeLesson(q, active)) return refuse("请写出具体概念或卡住的那一步，例如「为什么要令 hi=mid？」");
        example = solve(context || question);
        if (example?.help) return refuse(example.help);
        const coded = codeLesson(q, active);
        const exact = headings.get(q.replace(/[。!]+$/, ""))?.filter(k => inScope(items.get(k).page, scope));
        if (example) refs = [example.ref, example.also].filter(Boolean);
        else if (exact?.length === 1) refs = exact;
        else if (coded) refs = [coded];
        else refs = contrast(q);
        if (!refs) {
          const best = rank(q, scope, from)[0];
          if (!best || best.score < 5.5 || (!best.labelWeight && best.matches === 1 && best.score < 9))
            return refuse("没找到足够直接的课程依据。试着补上概念名和具体条件。", !!scope && scope !== "all");
          refs = [best.key];
          suggestion = true;
        }
      }
      if (!inScope(refs[0].split("/")[0], scope)) {
        if (refs[1] && inScope(refs[1].split("/")[0], scope)) {
          refs = [refs[1]];
          if (example) example = {...example, ref:refs[0], also:undefined};
        }
        else return refuse("这个问题的出处在其他课程或课时中，超出了当前的检索范围。", true);
      }
      const next = refs[1] || (!example && related[refs[0]]);
      const more = next && inScope(next.split("/")[0], scope) ? items.get(next) : null;
      const primary = items.get(refs[0]);
      if (!primary) return refuse("引用已变动，请刷新后重试。");
      const bridge = more && !example && bridges[primary.key + " " + more.key];
      return {question, key:primary.key, primary, more, next:more?.key, example, bridge, context, suggestion,
        input:example ? normalize(context || question) : null, contrast:refs.length > 1};
    }

    // A request for plainer language often follows a question mark. Only
    // consume complete style clauses, never an additional substantive question.
    const style = /^(?:(?:请|可以|能不能|能否|帮我|给我|麻烦|再|用|以|更|尽量|说得|讲得|能|通俗|简单|浅显|直白|大白话|人话|小白|易懂|一点|点|的|地|方式|语言|来|说|讲|解释|描述|一下|下|一遍|清楚|吗|吧|呀|啊|呢)+|(?:please)?(?:explain(?:it|this)?(?:in)?|sayitin)?(?:simpleterms|plainenglish|simply|simplyplease|simplerterms|likeimfive))(?:[。.!！]*)$/i;
    function isStyle(s) {
      const x = s.replace(/\s+/g, "");
      return /通俗|直白|简单|浅显|大白话|人话|易懂|小白|simple|simply|plainenglish|likeimfive/i.test(x) && style.test(x);
    }
    function ask(question, options = {}) {
      if (question.length > 300) return [{help:"请把问题缩短到 300 个字符以内。"}];
      const parts = question.replace(/([\]］])\s*[;；,，]\s*(?=[\[［])/g, "$1,")
        .split(/(?:[?？；;\n]+|另外|顺便问(?:一下)?|还有一个问题)/).map(p => p.replace(/^[，,、\s]+|[，,、\s]+$/g, "")).filter(Boolean);
      if (!parts.length) return [{help:"请先写下问题。"}];
      if (parts.length === 1 && isStyle(parts[0]) && options.previous?.primary) {
        const prev = options.previous;
        if (prev.primary.page === "l06" && ["l06/11", "l06/13","l06/kernel"].includes(prev.key) && /零空间|核空间|kernel|null.?space/i.test(prev.question || ""))
          return [one("核空间", options)];
      }
      if (parts.length > 1 && parts.some(p => !isStyle(p))) {
        for (let i = parts.length - 1; i >= 0; i--) if (isStyle(parts[i])) parts.splice(i,1);
      }
      for (let i = 0; i < parts.length; i++) {
        const two = parts[i].split(/[，,。]/);
        if (two.length === 2 && two[0].trim() && two[1].trim() && isStyle(two[1])) parts[i] = two[0].trim();
      }
      // Keep a short qualifier with the preceding sentence. A separate out-of-scope
      // request must not cause the supported part to be silently dropped.
      if (parts.length === 2 && /(?:时|情况|怎么办)呢$/.test(parts[1]) && !unsupported.test(parts[1])) parts.splice(0, 2, parts.join("，"));
      const results = [];
      for (const part of parts.slice(0, 3)) {
        const previous = results.length ? results.at(-1) : options.previous;
        results.push(one(part, {...options, previous}));
      }
      if (parts.length > 3) results.push({help:"每次最多拆解三个问题，请把余下的单独发来。"});
      return results;
    }
    return {ask, pages, items, rank:(input, scope, from) => rank(normalize(input), scope, from)};
  }

  if (typeof module !== "undefined") module.exports = { create, normalize };
  else window.courseQuestions = { create };
})();
