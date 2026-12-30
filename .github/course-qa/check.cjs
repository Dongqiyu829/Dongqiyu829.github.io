/* Run with node --test .github/course-qa/check.cjs. No network or model credentials. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const learn = path.resolve(__dirname, "../../learn");
const read = name => fs.readFileSync(path.join(learn, name), "utf8");
const data = JSON.parse(read("ask/passages.json"));
const {create} = require(path.join(learn, "ask/retrieve.js"));
const solve = require(path.join(learn, "ask/examples.js"));
const reader = create(data);
const first = (question, scope, previous) => reader.ask(question, {scope, previous})[0];

test("published lesson, unique heading, source and practice anchors round-trip", () => {
  const manifest = JSON.parse(read("algorithms/assets/course-manifest.json"));
  assert.equal(data.edition, manifest.release);
  for (const row of manifest.lessons.filter(x => x.published))
    assert.ok(data.pages.some(p => p.path === "algorithms/" + row.path));
  for (const page of reader.pages.values()) {
    const text = read(page.path);
    assert.ok(text.includes("ask/index.html?from=" + page.id), page.path);
    assert.ok(page.practice && text.includes('id="' + page.practice + '"'), page.path);
    assert.ok(reader.items.has(page.id + "/" + page.start), page.id);
    for (const it of page.items) {
      assert.ok(text.includes('id="' + it.id + '"'), it.topic);
      for (const scope of ["all", page.id]) {
        const row = first(it.topic, scope);
        assert.equal(row.primary?.id, it.id, it.topic);
        assert.equal(row.primary.page, page.id);
        if (scope !== "all" && row.more) assert.equal(row.more.page, scope);
      }
    }
  }
  for (const name of ["retrieve", "examples"]) {
    const source = read("ask/" + name + ".js");
    for (const [, key] of source.matchAll(/[" ]((?:a\d\d|l\d\dt?|k)\/[a-z0-9-]+)(?=[" ])/g))
      assert.ok(reader.items.has(key), key);
  }
});

test("distinguish operators, preconditions and counterexamples, down to the passage", () => {
  const cases = {
    "二分的循环不变量":"a01/23", "为什么不能 lo=mid？":"a01/26", "为什么 hi=mid":"a01/29",
    "倍增循环时间复杂度":"a03/linear-work", "归并排序的空间复杂度":"a04/53", "归并排序如何稳定":"a04/57",
    "递归树的高度":"a04/38", "T(n)=2T(n/2)+n log n":"a05/24", "T(n)=T(n-1)+n":"a05/25",
    "逆序对相等算吗":"a06/14", "逆序对 Python 代码":"a06/coding", "堆排序和建堆的复杂度":"a08/heap-sort",
    "插入排序的时间复杂度":"a06/experiment-note", "计数排序稳定吗":"a02/countsort-note",
    "平衡搜索树怎么查找":"a08/experiment-note", "动态数组为什么翻倍":"a09/experiment-note",
    "Huffman":"a11/experiment-note", "广度优先搜索":"a15/experiment-note",
    "Bellman-Ford 和负环":"a17/experiment-note", "Floyd Warshall":"a17/floyd-note",
    "矩阵链乘法":"a14/chain-note", "什么是阻挡对":"a24/stable-note",
    "如何理解路径压缩":"a09/14", "编辑距离":"a14/14", "LCS 时间复杂度":"a14/18",
    "Dijkstra 负边":"a17/19", "NP 和 P 的区别":"a21/10", "x+y=0 是子空间吗":"l02/line-through-zero",
    "子空间的交":"l02/intersection", "矩阵乘法为什么要求列数等于行数":"l04/13",
    "tr(AB)=tr(BA) 能推出 AB=BA 吗":"l04t/trace-cycle", "逆矩阵怎么求":"l06/31",
    "AB 和 BA 为什么不一样":"l04/15", "正交是否线性无关":"l08/orthogonal-proof",
    "什么是范数":"l08/euclidean-norm", "带权投影":"l09/16", "λ<0 是否一定缩短":"l10/16",
    "矩阵一定有实特征值吗":"l10/real-roots", "零向量能当特征向量吗":"l10/15",
    "转置乘自身一定正定吗":"l11/53", "为什么最小二乘的残差与列空间正交":"l12/36",
    "N² = 0":"l13/20", "N² != 0":"l13/nilpotent-three", "linking number 为零就能分开两个圈吗":"k/14",
    "能不能给所有边都加同一个常数":"a17/edge-shift", "怎么证明NP困难，箭头怎么写":"a21/12",
    "区间调度选开始时间最早的行不行":"a10/earliest-start", "AB 和 BA 的特征值一样吗":"l10/product-spectrum",
    "特征值都大于零的矩阵一定正定吗":"l11/39", "正交矩阵等于对称矩阵吗":"l10/orthogonal-matrix",
    "矩阵的秩最大能有多大":"l06/rank-limit", "两个可逆矩阵乘积的逆":"l06/inverse-order",
    "矩阵的列全部乘以 2，行列式变几倍":"l07/23", "为什么 SVD 适用于非方阵":"l12/20",
    "奇异值允许为负么":"l12/15", "Jordan 块怎么算幂":"l13/20"
  };
  for (const [question, key] of Object.entries(cases)) assert.equal(first(question).key, key, question);
  assert.equal(first("为什么最小二乘的残差与列空间正交").more.key, "l12/37");
});

test("a combined explanation needs both sources in scope", () => {
  for (const question of ["lower_bound 和 upper_bound","为什么不能hi=mid-1","归并排序和快速排序",
    "归并排序和快排的复杂度","快速选择和快速排序","贪心和动态规划","Prim 和 Dijkstra",
    "矩阵的迹和行列式","线性无关就一定正交吗","特征值全正就正定吗","有零特征值时正定吗","特征值和奇异值","过原点就一定是线性变换吗"]) {
    const row = first(question);
    assert.ok(row.bridge && row.primary && row.more && row.key !== row.more.key, question);
    if (row.primary.page !== row.more.page) {
      for (const doc of [row.primary, row.more]) {
        const scoped = first(question, doc.page);
        assert.equal(scoped.key, doc.key);
        assert.ok(!scoped.bridge && (!scoped.more || scoped.more.page === doc.page));
      }
    }
  }
});

test("kernel aliases and a separate style request stay one question, unrelated parts stay separate", () => {
  const original = "啥叫做核空间？用通俗易懂的方式解释解释";
  for (const q of [original, "核空间", "什么是零空间", "什么叫核空间？简单说说", "给我用大白话解释一下核空间",
    "What is the kernel of a matrix? Explain in simple terms.", "null space", "核空间的定义"]) {
    const rows=reader.ask(q);
    assert.equal(rows.length,1,q);
    assert.equal(rows[0].key,"l06/kernel",q);
    assert.equal(rows[0].suggestion,false,q);
    assert.match(rows[0].primary.text,/投影到横轴.*纵轴/);
  }
  assert.equal(first("核空间的维数怎么求").key,"l06/37");
  assert.equal(first("核空间和列空间的区别").key,"l06/11");
  assert.equal(first("怎么求核空间").key,"l06/13");
  assert.deepEqual(reader.ask("啥叫核空间？什么是秩？").map(x=>x.key),["l06/kernel","l06/11"]);
  assert.ok(reader.ask("啥叫核空间？明天在哪里考试？")[1].help);
  assert.ok(first(original,"a").help);
  for(const q of ["Linux kernel 是什么？","什么是机器学习里的 kernel 方法"])assert.notEqual(first(q).key,"l06/kernel");
});
test("scope, follow-up and partial refusal never leak a result from another page", () => {
  for (const [page, expected] of [["a01","a01/6"],["a04","a04/19"],["a06","a06/21"]])
    assert.equal(first("空数组怎么办",page).key, expected);
  assert.deepEqual(reader.ask("逆序对？相等呢？它的复杂度呢？").map(r => r.key), ["a06/3","a06/14","a06/23"]);
  assert.deepEqual(reader.ask("[1,2,2,4] x=2 的 lower_bound？改成upper_bound呢？那 x=7 呢？")
    .map(r => r.example.result), ["lower_bound 返回 1","upper_bound 返回 3","upper_bound 返回 4"]);
  const prev = first("[[2,1],[1,2]] 的特征值");
  assert.equal(first("那行列式呢","all",prev).example.result, "行列式为 3");
  assert.ok(first("那行列式呢","a",prev).help);
  assert.equal(first("那行列式呢","l10",prev).canBroaden,true);
  assert.equal(first("[[2,1],[1,2]] 可逆吗","l07").key, "l07/inverse-formula");
  assert.equal(first("[[2,1],[4,2]] 可逆吗","l07").key, "l07/18");
  assert.deepEqual(reader.ask("矩阵的秩到底是什么意思？能举个例子吗？").map(r=>r.key), ["l06/11","l06/13"]);
  const mixed = reader.ask("什么是迹？另外明天在哪里考试？");
  assert.equal(mixed[0].key, "l04t/1");
  assert.ok(mixed[1].help && !mixed[1].primary);
  for (const q of ["","123","相等呢","怎么证明","红黑树","质数的定义","黎曼猜想的证明","希尔排序的时间复杂度","桶排序的复杂度",
    "请给我网站密码","<script>","x".repeat(301)])
    assert.ok(first(q).help && !first(q).primary, q);
  for (const bad of ["../index.html","https://example.org/","algorithms/lessons/../../index.html"])
    assert.throws(() => create({pages:[{...data.pages[0],path:bad}]}));
});

test("inversions and both insertion points vs independent oracles on every ternary array of length 0..7", () => {
  function visit(a) {
    const count = a.reduce((n,x,i) => n + a.slice(0,i).filter(y => y > x).length, 0);
    assert.equal(solve("逆序对 ["+a+"]").result, "共有 " + count + " 个逆序对");
    const sorted = [...a].sort((x,y) => x-y);
    for (let x=-2; x<=2; x++) {
      const lo = sorted.filter(v => v < x).length, hi = sorted.filter(v => v <= x).length;
      const q = "["+sorted+"] x="+x+" ";
      assert.equal(solve(q+"lower_bound").index,lo);
      assert.equal(solve(q+"upper_bound").index,hi);
    }
    if (a.length < 7) for (const x of [-1,0,1]) visit([...a,x]);
  }
  visit([]);
  assert.match(solve("[2,1] x=1 二分").result,/有序前提/);
});

test("work sums on either boundary and all three recurrence regimes", () => {
  for (let n=0; n<=512; n++) {
    for (const strict of [false,true]) {
      const max = strict ? n-1 : n;
      const count = max > 0 ? 2 ** (Math.floor(Math.log2(max))+1)-1 : 0;
      assert.equal(solve("倍增循环 n="+n+(strict?"，i<n":"，i≤n")).result,"内层共执行 "+count+" 次");
    }
  }
  for (const [rhs,bound] of [["T(n/3)+1","log n"],["2T(n/2)+n","n log n"],["2T(n/2)+n²","n^2"],
    ["4T(n/2)+n","n^2"],["3T(n/2)+n","n^(log_2 3)"],["99T(n/99)+n^9","n^9"]])
    assert.equal(solve("T(n)="+rhs).result, "T(n) = Θ("+bound+")");
});

test("all 625 small integer matrices, eigenvalue signs, projection and invalid inputs", () => {
  const vals = [-2,-1,0,1,2];
  for (const a of vals) for (const b of vals) for (const c of vals) for (const d of vals) {
    const m = JSON.stringify([[a,b],[c,d]]);
    const det = a*d-b*c;
    assert.equal(solve(m+"求迹").result, "迹为 "+(a+d));
    assert.equal(solve(m+"行列式").result, "行列式为 "+det);
    const rank = det ? 2 : a||b||c||d ? 1 : 0;
    assert.equal(solve(m+"秩").result,(rank===2?"可逆":"不可逆")+"，秩为 "+rank);
    assert.equal(solve(m+"特征值").result.includes("没有实特征值"), (a-d)**2+4*b*c<0);
    if (b===c) assert.equal(solve(m+"正定吗").result.endsWith("是正定"),a>0 && det>0);
    else assert.ok(solve(m+"正定吗").help);
  }
  assert.match(solve("[[2,1],[1,2]]逆矩阵").steps[1],/2\/3, -1\/3/);
  assert.match(solve("[[1,1],[0,1]]特征值").result,/重根/);
  assert.equal(solve("(2,1) 在 (1,1) 上的投影").result,"投影向量为 (3/2, 3/2)");
  assert.match(solve("(1,2) 投影到 (0,0)").result,/零向量/);
  assert.match(solve("λ=-1/2，λ=-1，λ=-2").steps.join(""),/缩短.*不变.*变长/);
  for (const q of ["[[1 2,3],[4,5]]求迹","[[1,2],[3]]秩","[1.5,2]的逆序对","[3,2]的非严格逆序对",
    "[1,2] 二分","[[1,0],[0,1]]的奇异值","T(n)=2T(n/1)+n","λ=1/0","(2,3) 到 (1,2) 的带权投影"])
    assert.ok(first(q).help,q);
});

test("questions for the site GPU resolve to the reasoning step before any request", () => {
  for(const [q,key] of [
    ["二分查找为什么要求有序？","a01/13"], ["为什么归并时可以一次加一段？","a06/12"],
    ["为什么要有线性无关这个条件？","l03/20"], ["为什么基既要生成，又要线性无关？","l03/20"],
    ["为什么归并时能一次数出好几个逆序对？","a06/12"], ["逆序对相等算吗？","a06/14"]
  ]){
    const result=first(q);
    assert.equal(result.key,key,q);
    assert.ok(!result.suggestion&&!result.example,q);
  }
  const row = first("为什么归并时可以一次加一段？");
  assert.equal(first("这个算法复杂度呢？", undefined, row).key,"a06/23");
});
