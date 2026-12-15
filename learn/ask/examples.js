/* Bounded worked examples. No eval, code execution, model call or user storage. */
(() => {
  "use strict";
  const answer = (ref, result, steps, also) => ({ ref, result, steps, also });
  const help = message => ({ help: message });
  const integer = x => /^-?\d{1,5}$/.test(x) && Math.abs(+x) <= 10000;
  const show = n => n < 0 ? "(" + n + ")" : String(n);
  const list = (xs, sep = ", ") => "[" + xs.join(sep) + "]";
  function fraction(a, b) {
    if (b < 0) return fraction(-a, -b);
    let x = Math.abs(a), y = b;
    while (y) [x, y] = [y, x % y];
    return b === x ? String(a / x) : (a / x) + "/" + (b / x);
  }

  function inversions(a) {
    const pairs = [];
    for (let i = 0; i < a.length; i++) {
      for (let j = i + 1; j < a.length; j++) {
        if (a[i] > a[j]) pairs.push("(" + i + ", " + j + ")");
      }
    }
    const m = Math.floor(a.length / 2);
    const sorted = xs => xs.sort((x, y) => x - y);
    const left = sorted(a.slice(0, m)), right = sorted(a.slice(m));
    let i = 0, cross = 0;
    const counts = [];
    for (const v of right) {
      while (i < m && left[i] <= v) i++;
      cross += m - i;
      counts.push(m - i);
    }
    const steps = ["按从 0 开始的下标看，只数 i < j 且 a[i] > a[j] 的位置对。" +
      (pairs.length ? (pairs.length > 6 ? "前 6 对为 " : "符合的有 ") + pairs.slice(0, 6).join("、") + "。" : "没有符合的下标对。")];
    if (a.length > 1) steps.push(
      "再用归并核对。两半分别排好得到 " + list(left) + " 和 " + list(right) + "。",
      "从小到大取右半元素，左半严格比它大的个数依次为 " + counts.join("、") + "。跨区间共 " + cross +
      " 对，加上两半内部的 " + (pairs.length - cross) + " 对，得到 " + pairs.length + " 对。");
    return answer("a06/12", "共有 " + pairs.length + " 个逆序对", steps);
  }

  function search(a, x, upper) {
    if (a.some((v, i) => i > 0 && a[i - 1] > v)) return answer("a01/13", "这个数组不满足二分搜索的有序前提", [
      "有相邻元素从大变小，不能保证这一轮能排除整段位置。请先按非降序排列。若要保留原下标，可以直接从左往右检查。"]);
    let lo = 0, hi = a.length;
    const steps = ["下标从 0 开始。在 [" + lo + ", " + hi + ") 里找第一个" + (upper ? "严格大于 " : "大于或等于 ") + x + " 的位置。"];
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const small = upper ? a[mid] <= x : a[mid] < x;
      if (small) lo = mid + 1;
      else hi = mid;
      steps.push("mid=" + mid + "，a[mid]=" + a[mid] + (small ? (upper ? " ≤ " : " < ") : (upper ? " > " : " ≥ ")) + x +
        "，" + (small ? "越过 mid，lo=" + lo : "保留 mid 作为候选，hi=" + hi) + "。");
    }
    steps.push("lo=hi=" + lo + "。" + (lo === a.length ? "没有符合的元素，返回数组长度，不能读取 a[n]。" : "该位置的值为 " + a[lo] + "。"));
    return { ...answer(upper ? "a01/47" : "a01/29", (upper ? "upper_bound" : "lower_bound") + " 返回 " + lo, steps), index:lo };
  }

  function bounds(q, a, x) {
    const upper = /upper_?bound|严格大于|第一个大于(?!等于|或等于)/.test(q);
    const both = upper && /lower_?bound|大于等于|大于或等于/.test(q);
    const first = search(a, x, upper && !both);
    if (!both || first.index == null) return first;
    const second = search(a, x, true);
    const i = first.index, j = second.index;
    return answer(first.ref, first.result + "，" + second.result, [
      "下标从 0 开始。找第一个 ≥ " + x + " 的位置，遇到相等就收紧右界，得到 " + i + "。",
      "再找第一个 > " + x + " 的位置，相等也要越过，得到 " + j + "。",
      "所以等于 " + x + " 的元素占据 [" + i + ", " + j + ")，共有 " + (j-i) + " 个。"
    ], second.ref);
  }

  function recurrence(q) {
    const parts = q.match(/t\(n\)=(?:([1-9]\d?)[*·×]?)?t\(n\/([1-9]\d?)\)\+(1|n(?:\^([0-9]))?)(?=$|[\u3400-\u9fff,。?！!])/);
    if (!parts || +parts[2] < 2 || /t\(n\)=.*t\(n\)=/.test(q))
      return help("本页只试算 T(n)=aT(n/b)+n^q。用 1 表示 n⁰，a、b 取小于 100 的正整数且 b≥2，q 取 0 到 9。其他递推式可查「主定理的条件」。");
    const a = +(parts[1] || 1), b = +parts[2], exp = parts[3] === "1" ? 0 : +(parts[4] || 1);
    const divisor = BigInt(b) ** BigInt(exp);
    const ratio = a + "/" + divisor;
    const power = exp === 0 ? "1" : exp === 1 ? "n" : "n^" + exp;
    let degree = 0;
    while (b ** degree < a) degree++;
    const leaf = b ** degree === a ? (degree === 1 ? "n" : "n^" + degree) : "n^(log_" + b + " " + a + ")";
    const [bound, why] = divisor > a ? [power, " < 1，逐层递减。几何和被根这一层的常数倍夹住。"] :
      divisor < a ? [leaf, " > 1，逐层递增。加上叶子，整棵树和叶子总成本同阶。"] :
      [exp === 0 ? "log n" : power + " log n", " = 1，内部各层一样重。总共 log_" + b + " n 个合并层，叶子不会改变这个阶。"];
    return answer("a05/master-cost", "T(n) = Θ(" + bound + ")", [
      "按课内模型，取 n=" + b + "^k，T(1)=Θ(1)，每个非叶节点的自身工作为 " + power + "（n 表示该节点规模）。",
      "每往下一层，子问题数乘 " + a + "，每个子问题的自身工作变为原来的 1/" + divisor + "。",
      "相邻内部层工作量之比是 " + ratio + why]);
  }

  function matrix(q, x) {
    const [a, b, c, d] = x, t = a + d, det = a * d - b * c;
    const tr = "迹 = " + a + " + " + show(d) + " = " + t + "。";
    const determinant = "行列式 = " + a + "×" + show(d) + " − " + show(b) + "×" + show(c) + " = " + det + "。";
    if (/特征向量|eigenvector|对角化|奇异值|svd|伪逆|矩阵指数|jordan|矩阵幂|平方|\^|转置|乘积/.test(q))
      return help("这类计算尚未收录。试试先求这个矩阵的特征值，或单独提问推导方法。");
    const operations = [/正定|负定|半定|不定|definite|psd/, /特征值|eigenvalue/, /可逆|逆矩阵|求逆|inverse|秩|rank/,
      /行列式|det|面积/, /迹|trace|\btr\b/].map(r => r.test(q));
    const [definite, eigenvalue, rankOrInverse, area, trace] = operations;
    if (operations.filter(Boolean).length > 1) return help("每次只算一个项目。例如先求特征值，再追问「行列式呢？」");
    if (definite) {
      if (b !== c) return help("这里的正定性试算只处理实对称矩阵。你的两个非对角元不同。可查「非对称矩阵的二次型」。");
      const kind = det < 0 ? "不定" : det > 0 ? (a > 0 ? "正定" : "负定") :
        t > 0 ? "半正定，但不满足严格正定" : t < 0 ? "半负定，但不满足严格负定" : "零矩阵，同时半正定和半负定";
      return answer("l11/32", "这个实对称矩阵是" + kind, [determinant, tr,
        det < 0 ? "两个特征值的积为负，所以异号。" : det > 0 ? "两个特征值同号，看它们的和（迹）就能判断符号。" :
          "两个特征值为 0 和 " + t + "，无法满足严格正定或严格负定。"]);
    }
    if (eigenvalue) {
      const disc = t * t - 4 * det, root = Math.sqrt(Math.abs(disc));
      const eigen = disc === 0 ? fraction(t, 2) + "（重根）" :
        disc > 0 && Number.isInteger(root) ? fraction(t + root, 2) + " 和 " + fraction(t - root, 2) :
        "(" + t + " ± " + (disc < 0 ? "i" : "") + "√" + Math.abs(disc) + ")/2";
      return answer("l10/21", (disc < 0 ? "没有实特征值，复根为 " : "特征值为 ") + eigen,
        [tr, determinant, "令 det(A−λI)=0，即 λ² − " + show(t) + "λ + " + show(det) +
          " = 0。判别式为 " + disc + "，代入求根公式。"], "l10/real-roots");
    }
    if (rankOrInverse) {
      const rank = det ? 2 : x.some(Boolean) ? 1 : 0;
      const inverse = [d, -b, -c, a].map(e => fraction(e, det || 1));
      return answer("l06/15", (det ? "可逆" : "不可逆") + "，秩为 " + rank,
        [determinant, det ? "交换主对角线的两个数，另外两项变号，再除以行列式。逆矩阵为 [" +
          list(inverse.slice(0, 2)) + ", " + list(inverse.slice(2)) + "]。" :
          rank ? "两列相关，且至少一列非零，张成一条直线。" : "每一列都是零向量，列空间只有零向量。"], det ? "l07/inverse-formula" : "l07/18");
    }
    if (area) return answer("l07/16", "行列式为 " + det,
      [determinant, "单位正方形变换后的普通面积为 " + Math.abs(det) + "。"]);
    if (trace) return answer("l04t/1", "迹为 " + t, [tr, "只看主对角线，另外两格不进入这次求和。"]);
    return help("请为这个二阶方阵指定运算，例如求迹、行列式、秩、逆矩阵、特征值或判断正定性。");
  }

  function scale(q) {
    const values = [...q.matchAll(/(?:λ|lambda|特征值)(?:=|是|为)([+-]?\d+(?:\/\d+|\.\d+)?)(?![0-9a-z.\/^*+−-])/g)];
    if (!values.length || /稳定|指数|正定|负定|重根|长期|对角化|收敛|jordan/.test(q)) return null;
    if (values.length > 3) return help("请一次比较至多三个特征值。每个数字前都写 λ=。");
    const steps = [];
    for (const [, s] of values) {
      const [a, b = "1"] = s.replace(/^\+/, "").split("/");
      if (!integer(b) || !Number(b) || !/^-?\d{1,5}(?:\.\d{1,5})?$/.test(a) || Math.abs(+a) > 10000)
        return help("λ 可用小整数、分数或有限小数表示。分母不能为 0。");
      const factor = Math.abs(+a);
      if (factor === 0) steps.push("λ=0 时，Av 是零向量，长度为 0，没有方向。v 本身仍须非零。");
      else steps.push("λ=" + s + " 时，" + (+a < 0 ? "反向" : "同向") + "，长度" +
        (factor === +b ? "不变" : (factor < +b ? "缩短" : "变长") + "到原来的 " + (b === "1" ? factor : fraction(factor, +b)) + " 倍") + "。");
    }
    return answer("l10/12", "符号决定方向，绝对值决定长度倍数", ["对非零特征向量 v，Av=λv，所以 ‖Av‖=|λ|‖v‖。", ...steps]);
  }

  function work(question) {
    const raw = question.normalize("NFKC");
    if (/\d\s+\d/.test(raw) && /[\[(]/.test(raw))
      return help("数字之间请使用逗号，例如 [1,2,3] 或 [[1,2],[3,4]]。");
    const q = question.toLowerCase().replace(/²/g, "^2").replace(/³/g, "^3").normalize("NFKC")
      .replace(/[−–]/g, "-").replace(/[，、]/g, ",").replace(/\s+/g, "");
    if (/t\(n\)=(?:2\*?t\(n\/2\)\+n\*?log(?:_?2)?n|t\(n-1\)\+n)(?=$|[\u3400-\u9fff,。?！!])/.test(q) && q.indexOf("t(n)=") === q.lastIndexOf("t(n)=")) return null;
    if (q.includes("t(n)=") && q.includes("t(") && !/t\(n\)=at\(n\/b\)/.test(q)) return recurrence(q);
    if (q.includes("[[")) {
      const m = q.match(/\[\[(-?\d+),(-?\d+)\][,;]\[(-?\d+),(-?\d+)\]\]/);
      if (!m || !m.slice(1).every(integer) || /[\[\]]/.test(q.replace(m[0], ""))) return help("每次试算一个整数二阶方阵，例如 [[2,1],[1,2]] 的特征值。每项的绝对值不超过 10000。");
      return matrix(q, m.slice(1).map(Number));
    }
    if (/投影|projection/.test(q) && /\(-?\d/.test(q)) {
      const vectors = Array.from(q.matchAll(/\((-?\d+),(-?\d+)\)/g));
      if (vectors.length !== 2 || !vectors.every(v => v.slice(1).every(integer)) || /带权|加权|权重|垂足到|平面|多项式|反向|长度|以\(|^在\(|方向[是为=]?\(|weighted/.test(q))
        return help("这里只试算普通欧氏投影，例如 (2,1) 在 (1,1) 上的投影。先写被投影向量，再写方向向量，用小整数。");
      const [[, x, y], [, s, t]] = vectors, dot = x*s+y*t, norm = s*s+t*t;
      if (!norm) return answer("l08/28", "零向量不能指定直线方向", ["分母 v·v=0，无法用这个公式。请换非零向量。"]);
      return answer("l08/23", "投影向量为 (" + fraction(s*dot, norm) + ", " + fraction(t*dot, norm) + ")", [
        "取 u=" + vectors[0][0] + "，v=" + vectors[1][0] + "。u·v=" + dot + "，v·v=" + norm + "。",
        "系数 α=" + fraction(dot, norm) + "，把 v 的两个分量都乘 α 得到投影。检验时可算 (u−αv)·v，结果应为 0。"]);
    }
    const arr = q.match(/\[([\d,-]*)\]/);
    if (/\[-?[\d,\]]/.test(q) && /逆序|inversions?|二分|lower_?bound|upper_?bound|第一个大于|查找/.test(q)) {
      if (!arr) return help("请输入一个用逗号分隔的整数数组，例如 [−2,0,1]。");
      const xs = arr[1] ? arr[1].split(",") : [];
      if (xs.length > 24 || !xs.every(integer) || /[\[\]]/.test(q.replace(arr[0], "")))
        return help("试算只收一个数组，至多 24 个整数，绝对值不超过 10000。");
      if (/逆序|inversions?/.test(q)) {
        if (/翻转对|493|≥|>=|非严格|二分|bound/.test(q)) return help("这里只算严格逆序对。请单独问一种运算，不含相等的数对。");
        return inversions(xs.map(Number));
      }
      const targets = [...q.matchAll(/(?:x=|目标(?:值)?[为是=]?|查找|寻找|找)(-?\d+)(?![.\d/^*+-])/g)];
      if (targets.length !== 1 || !integer(targets[0][1])) return help("在数组旁写明一个目标，例如 [1,2,2,4]，x=2 的 lower_bound。");
      if (/最后一|小于|降序/.test(q.replace(/非降序/g, ""))) return help("这里只在非降序数组上找第一个 ≥x 或第一个 >x 的位置。");
      return bounds(q, xs.map(Number), +targets[0][1]);
    }
    if (/倍增|每轮翻倍/.test(q) && q.includes("n=")) {
      const n = q.match(/n=(\d+)(?![\d./^*+-])/);
      if (!n || !integer(n[1]) || /i\*=(?!2\b)|i=(?!1\b)|三倍|n=.*n=/.test(q)) return help("输入 0 到 10000 的整数 n，试算从 1 开始、每次乘 2 的循环。");
      const strict = /i<n|严格小于/.test(q), terms = [];
      for (let i = 1; strict ? i < +n[1] : i <= +n[1]; i *= 2) terms.push(i);
      const count = terms.reduce((sum, v) => sum + v, 0);
      return answer("a03/17", "内层共执行 " + count + " 次", [
        "从 i=1 开始，每轮翻倍，条件是 i" + (strict ? "<" : "≤") + n[1] + "。外层运行 " + terms.length + " 轮。",
        terms.length ? terms.join(" + ") + " = " + count + "。每轮做 i 次工作。" : "第一次就不满足循环条件。"]);
    }
    return scale(q);
  }
  if (typeof module !== "undefined") module.exports = work;
  else window.courseExample = work;
})();
