/* Run with node --test .github/course-qa/guide.test.cjs. No browser, credentials or network. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "../..");
const core = require("../../assets/guide-core.js");
const data = require("../../assets/guide-data.json");
const model = require("../../assets/guide-model.json");
const guide = core.build(data, model);
const courseData = require("../../learn/ask/passages.json");
const reader = require("../../learn/ask/retrieve.js").create(courseData);
const courses = require("../../assets/guide-courses.js");
const rows = (file) =>
  fs
    .readFileSync(path.join(__dirname, file + ".tsv"), "utf8")
    .trim()
    .split(/\r?\n/)
    .map((s) => s.split("\t"));
const ask = (question, previous) => courses.ask(reader, question, previous)[0];
function routeQuestion(q, id) {
  const { answer, checkTitle } = guide.route(q, id ? { id } : null);
  if (checkTitle && courses.prefer(reader, q, guide.entries.has(answer.id))) return null;
  return answer;
}

test("separate guide and course releases, reproducible classifier, pinned references and follow-ups", () => {
  execFileSync(process.execPath, [path.join(__dirname, "train.cjs"), "--check"]);
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const ui = html.match(/assets\/guide\.js\?v=([\w.-]+)"/)[1];
  const transport = html.match(/assets\/site-device\.js\?v=([\w.-]+)"/)[1];
  assert.ok(html.includes('data-guide-version="' + data.edition + '"'));
  for (const resource of ["guide.js","guide-tools.js","packing.css"])
    assert.ok(html.includes("assets/" + resource + "?v=" + ui + '"'));
  for (const resource of ["site-device.js","guide-plus.js"])
    assert.ok(html.includes("assets/" + resource + "?v=" + transport + '"'));
  for (const resource of ["guide.css", "guide-plus.css"])
    assert.ok(html.includes("assets/" + resource + "?v=" + data.edition + '"'));
  const chat = fs.readFileSync(path.join(root,"chat/index.html"), "utf8");
  for (const resource of ["history.js","style.css","guide-tools.js","guide-core.js","packing.css"])
    assert.ok(chat.includes(resource + "?v=" + ui + '"'));
  for (const resource of ["app.js","site-device.js","device-panel.js"])
    assert.ok(chat.includes(resource + "?v=" + transport + '"'));
  const lessons = fs.readFileSync(path.join(root, "learn/ask/index.html"), "utf8");
  for (const file of ["site-device.js","guide-plus.js"])
    assert.ok(lessons.includes("assets/" + file + "?v=" + courseData.edition + "&amp;ui=" + transport + '"'));
  const app=fs.readFileSync(path.join(root,"chat/app.js"),"utf8");
  assert.ok(app.includes("guard.js?v=" + ui) && app.includes("route.js?v=" + ui));
  assert.ok(fs.readFileSync(path.join(root,"chat/route.js"),"utf8").includes("guard.js?v=" + ui));
  assert.ok(html.includes('data-course-version="' + courseData.edition + '"'));
  assert.equal(data.topics.length, model.labels.length);
  const js = fs.readFileSync(path.join(root, "assets/guide.js"), "utf8");
  for (const t of data.topics) {
    const group = t.id.split("/")[0];
    assert.match(data.sources[group], /\/blob\/[a-f0-9]{40}\/$/);
    const bounds = t.ref.match(/#L(\d+)-L(\d+)$/);
    assert.ok(+bounds[1] > 0 && +bounds[2] >= +bounds[1]);
    for (const follow of [...t.also, t.id]) assert.ok(js.includes('"' + follow + '"'), follow);
  }
  assert.throws(() => core.build(data, { ...model, edition: "old" }));
  assert.throws(() => core.build(data, { ...model, params: { x: [999, 1] } }));
  assert.throws(() => core.build({ ...data, sources: { ...data.sources, pack: "https://example.com/" } }));
  assert.throws(() => core.build({ ...data, topics: data.topics.map((t) => ({ ...t, ref: "../test#L1-L4" })) }));
  // Losing the optional weights must leave direct controls and lexical retrieval usable.
  const lite = core.build(data);
  assert.equal(lite.identify("怎么验证装箱有没有重叠").id, "pack/check");
  assert.equal(lite.identify("How are the knots verified?").id, "knots/check");
  assert.equal(lite.rank("knot atlas", "knots")[0].id, "knots/check");
});

test("bilingual project routing, including prompts without an explicit project in a follow-up", () => {
  const train = rows("project-questions"),
    regression = rows("project-regression");
  const seen = new Set(train.map(([id, q]) => q));
  for (const [id, q] of regression) assert.ok(!seen.has(q), q);
  for (const [id, q] of [...train, ...regression]) {
    const group = id.split("/")[0];
    assert.equal(routeQuestion(q, group)?.id, id, q);
  }
  assert.equal(guide.identify("装箱").id, "pack");
  assert.equal(guide.identify("纽结计算器").id, "knots");
  assert.equal(guide.identify("你的网站都有哪些项目？").id, "projects");
  assert.equal(guide.identify("What model powers this site?").id, "about");
  assert.equal(guide.identify("站主是谁？").id, "profile");
  assert.equal(guide.identify("想学算法").id, "algorithms");
  assert.equal(guide.identify("给我举个例子", { id: "pack" }).id, "demo");
  assert.equal(guide.identify("Is the total mass constrained?", { id: "pack" }).id, "pack/cp");
  assert.equal(guide.identify("What is the time complexity of the packing algorithm?").id, "unknown");
});

test("mixed routing regression with distinct contexts, abstentions and lesson matches", () => {
  for (const [expected, id, q] of rows("guide-cases")) {
    const response = routeQuestion(q, id === "-" ? null : id);
    const actual = response ? response.id : ask(q).key;
    assert.equal(actual || "unknown", expected, q);
  }
  for (const q of [
    "密码",
    "<img src=x onerror=alert(1)>",
    "https://example.com",
    "Tell me my GPA",
    "明天天气怎么样",
    "x".repeat(301),
  ]) {
    assert.equal(guide.identify(q, { id: "pack" }).id, "unknown");
  }
});

test("visitor questions distinguish published facts from unsupported claims", () => {
  for (const [q, expected, context] of [
    ["你好，给我推荐个项目看看", "projects"],
    ["I only have a minute. What have you built?", "projects"],
    ["How can I get in touch with Qiyu?", "contact"],
    ["Does this save what I type?", "about"],
    ["装箱优化里，怎么利用初始可行解？", "pack/hint"],
    ["结理论项目怎么知道算对了没有", "knots/check"],
    ["Is there a way to avoid storing the whole matrix?", "knots/fast", "knots"],
    ["How many users does your packing app have?", "unknown"],
    ["比赛排行榜上排第几？", "unknown", "svd"],
    ["Can your packing app optimize real-time air cargo schedules?", "unknown"],
    ["你们的打包程序下载量怎么样？", "unknown", "pack"],
  ])
    assert.equal(routeQuestion(q, context)?.id, expected, q);
  assert.equal(ask("为什么快排也要分治").key, "a20/11");
  assert.equal(ask("How does quicksort use divide and conquer?").key, "a20/11");
});

test("46,656 box/container pairs against sorted lengths and 46,656 fixed-axis checks", () => {
  const tuples = Array.from({ length: 216 }, (_, i) => [
    1 + (i % 6),
    1 + (Math.floor(i / 6) % 6),
    1 + Math.floor(i / 36),
  ]);
  const sorted = (x) => [...x].sort((a, b) => a - b);
  for (const box of tuples)
    for (const container of tuples) {
      const a = sorted(box),
        b = sorted(container);
      const row = core.fit(box, container);
      assert.equal(
        !!row.fits.length,
        a.every((v, i) => v <= b[i])
      );
      assert.equal(row.count, [0, 1, 3, 6][new Set(a).size]);
      assert.equal(new Set(row.fits.map((x) => x.join())).size, row.fits.length);
      for (const dims of row.fits) {
        assert.deepEqual(sorted(dims), a);
        assert.ok(dims.every((d, i) => d <= container[i]));
      }
      const fixed = core.fit(box, container, true);
      assert.equal(fixed.count, 1);
      assert.equal(
        !!fixed.fits.length,
        box.every((v, i) => v <= container[i])
      );
    }
  for (const bad of [null, [], [0, 2, 3], [-1, 2, 3], [1, 1, 1.2], [1, 2, NaN], [10001, 1, 1], Array(3)])
    assert.equal(core.fit(bad, [2, 2, 2]), null);
});

test("dimension order, rotation constraints, invalid inputs and conversational state", () => {
  for (const q of [
    "4×2×3 能放进 3×4×2 吗？",
    "4x2x3 in 3x4x2",
    "3×4×2 的容器装得下 4×2×3 吗？",
    "Can a 3x4x2 container hold a 4x2x3 box?",
    "４×２×３ → ３×４×２",
  ]) {
    const first = guide.identify(q);
    assert.deepEqual(first.fit.fits, [[3, 4, 2]], q);
    assert.deepEqual(first.fit.box, [4, 2, 3]);
    const fixed = guide.identify("如果不让旋转呢？", first);
    assert.equal(fixed.fit.fixed, true);
    assert.equal(fixed.fit.fits.length, 0);
    const free = guide.identify("Allow rotation", fixed);
    assert.deepEqual(free.fit.fits, first.fit.fits);
    assert.equal(guide.identify("What if I can't rotate it?", free).fit.fixed, true);
  }
  for (const q of [
    "-1×3×4 into 5×6×7",
    "2.5×4×5 盒子装入 3×5×6",
    "2×3×4cm into 2×3×4m",
    "2x2x2in into 3x3x3ft",
    "129 boxes 3x3x3 in 8x8x8",
    "2 boxes 3x3x3 at 45 degrees in 8x8x8",
    "1x1x1 box inside 2x2x2 at 45 degrees",
    "1×1×1 只能竖着放入 2×2×2",
    "0*1*2 box into 2*2*2",
    "1x2x3 inside 4x5x10001",
    "1x1x1 box",
    "1x1x1 box in 1x1x1 or 1x2x3",
  ]) {
    assert.equal(guide.identify(q)?.id, "format", q);
  }
  assert.equal(guide.identify("2x3x4 matrix and 3x4x5 matrix")?.fit, undefined);
  assert.equal(guide.identify("2x3x4=3x4x2")?.fit, undefined);
});

test("English summaries resolve, comparisons use the pair and lessons support follow-ups", () => {
  for (const key of Object.keys(courses.en)) assert.ok(reader.items.has(key), key);
  for (const page of reader.pages.values()) {
    const key = page.id + "/" + page.start;
    assert.ok(courses.en[key], key);
    if (page.id[0] === "a") assert.equal(ask("COMP3711H lesson " + page.id.slice(1)).key, key);
    if (page.id[0] === "l") assert.equal(ask("线代第" + page.id.slice(1) + "课").key, key);
  }
  assert.equal(ask("给我介绍一下第六课").primary.page, "a06");
  assert.equal(ask("第二十四课").primary.page, "a24");
  assert.equal(ask("线性代数第十课").primary.page, "l10");
  assert.ok(!ask("lesson 98").primary);
  for (const q of [
    "lower_bound 和 upper_bound",
    "为什么不能hi=mid-1",
    "归并排序和快速排序",
    "归并排序和快排的复杂度",
    "快速选择和快速排序",
    "贪心和动态规划",
    "Prim 和 Dijkstra",
    "矩阵的迹和行列式",
    "线性无关就一定正交吗",
    "特征值全正就正定吗",
    "有零特征值时正定吗",
    "特征值和奇异值",
    "过原点就一定是线性变换吗",
  ]) {
    const answer = ask(q);
    assert.ok(answer.bridge && answer.more && courses.summary(answer), q);
  }
  assert.match(courses.summary(ask("快速选择和快速排序")), /Quickselect.*Quicksort.*Θ\(n log n\)/);
  const neg = ask("Can Dijkstra handle negative edges?");
  assert.equal(neg.key, "a17/19");
  assert.equal(ask("Show a counterexample", neg).key, "a17/22");
  assert.equal(ask("为什么二分需要排序？").key, "a01/13");
  assert.equal(ask("Do equal values count?", ask("[2,2,1] 逆序对")).key, "a06/14");
  assert.equal(ask("练习", neg).practiceOnly, true);
  assert.equal(ask("Where can I read more?", neg).primary, neg.primary);
});

test("all headings and titles keep their exact sources, including after other projects", () => {
  for (const page of [...reader.items.values(), ...reader.pages.values()]) {
    const q = page.topic || page.title;
    const key = page.key || page.id + "/" + page.start;
    for (const id of [null, "pack", "svd", "knots"]) {
      assert.equal(routeQuestion(q, id), null, q);
    }
    assert.equal(ask(q).key, key, q);
  }
  assert.ok(!guide.identify("What is dynamic programming?", { id: "pack" }));
  assert.ok(!guide.identify("什么是最小生成树", { id: "svd" }));
  assert.ok(!guide.identify("我想出去玩", { id: "svd" }));
  assert.equal(routeQuestion("改变衡量方式后长度和角度怎么变？", "pack"), null);
  assert.equal(routeQuestion("输入箭头相加再变换是什么意思？", "knots"), null);
});

test("calculated results and English steps keep the original values and reuse only relevant inputs", () => {
  let state;
  for (const [q, pattern] of [
    ["Find the eigenvalues of [[2,1],[1,2]]", /Eigenvalues: 3 and 1/],
    ["行列式呢？", /Determinant: 3/],
    ["and the trace?", /Trace: 4/],
    ["Is it positive definite?", /Positive definite/],
    ["what about its inverse?", /Invertible, rank 2/],
    ["[[1,2],[2,4]] 求逆", /Singular, rank 1/],
    ["[[0,-1],[1,0]] eigenvalues", /Complex roots: .*i√4/],
    ["[2,2,1] 有多少逆序对？", /^2 inversions/],
    ["Inversions in []", /^0 inversions/],
    ["[1,2,2,3] x=2 lower_bound", /lower_bound → 1/],
    ["upper_bound?", /upper_bound → 3/],
    ["x=4", /upper_bound → 4/],
    ["[1,2,2,3] x=2 lower_bound upper_bound", /1, upper_bound → 3/],
    ["T(n)=4T(n/2)+n", /Θ\(n\^2\)/],
    ["T(n)=2T(n/2)+n", /Θ\(n log n\)/],
    ["T(n)=2T(n/2)+n²", /Θ\(n\^2\)/],
    ["(3,2) 在 (1,1) 上的投影", /\(5\/2, 5\/2\)/],
    ["λ=-2", /sign/],
    ["倍增循环 n=10", /15 inner/],
  ]) {
    state = ask(q, state);
    assert.ok(state.example, q);
    const en = courses.worked(state.example);
    assert.match(en.result, pattern, q);
    assert.doesNotMatch([en.result, ...en.steps].join(" "), /[\u3400-\u9fff]|NaN|undefined/, q);
  }
  assert.ok(!ask("Trace?", state).example);
  assert.equal(ask("[[1,2],[3,4]] positive definite").needsInput, true);
});

test("multi-box placements have checked coordinates, strict bounds and a distinct undecided result", () => {
  const prompt = "3个3*2*5，5个9*3*8，两个2*2*2的箱子能不能放进10*9*15的箱子";
  for (const q of [prompt, "Can 3 boxes of 3x2x5, 5 boxes of 9x3x8 and 2 boxes of 2x2x2 fit in 10x9x15?"]) {
    const r = guide.route(q).answer;
    assert.equal(r.multi.state, "fits", q);
    assert.deepEqual(r.multi.container, [10, 9, 15]);
    assert.equal(r.multi.total, 10);
    assert.equal(r.multi.volume, 1186);
    assert.equal(r.multi.capacity, 1350);
    const fixed = guide.identify("不能旋转呢？", r);
    assert.equal(fixed.multi.state, "grid");
    assert.deepEqual(fixed.multi.grid, [1, 3, 1]);
    assert.equal(guide.identify("Allow rotation", fixed).multi.state, "fits");
    const broken = structuredClone(r.multi);
    broken.layout[1].at = broken.layout[0].at;
    assert.equal(core.validateLayout(broken), false);
    assert.equal(core.validateLayout({ ...r.multi, fixed: true }), false);
    assert.equal(core.validateLayout({ ...r.multi, layout: r.multi.layout.slice(1) }), false);
  }
  assert.equal(guide.identify("two boxes 3x3x3 in 8x8x8").multi.total, 2);
  assert.equal(guide.identify("4x4x4装下2个2x2x2和3个1x1x1").multi.total, 5);
  assert.equal(guide.identify("2个2x2x2放进2x2x2").multi.state, "volume");
  assert.equal(guide.identify("2个1x1x7放进3x3x3").multi.state, "side");
  assert.equal(guide.identify("3个2x3x4放进5x5x3").multi.state, "unsure");
  assert.equal(guide.identify("32个1x1x1放进4x4x2").multi.layout.length, 32);
  for (const x of [
    "0个1x1x1放进3x3x3",
    "2个 4x4x4 米放进8x8x8",
    "2个2x2x2和3x3x3放进4x4x4",
    "2个-1x1x1放进4x4x4",
    "2个1x2x3放入2个4x4x4",
    "2个1x2x3米放进4x4x4厘米",
    "2个3x3x3斜着放入8x8x8",
    "2.5个1x2x3放进5x5x5",
    "2个1x2x3放进5x5x5，重量3kg",
  ])
    assert.equal(guide.identify(x)?.id, "format", x);
  const little = (n) => [(n % 4) + 1, (Math.floor(n / 4) % 4) + 1, (Math.floor(n / 16) % 4) + 1];
  // An independent lattice check marks every occupied unit cube instead of using AABBs.
  let yes = 0;
  for (let n = 0; n < 300; n++) {
    const groups = [
      { count: 1 + (n % 3), dims: little(n * 13) },
      { count: 2, dims: little(n * 5 + 2) },
    ];
    const container = little(n * 3 + 1).map((k) => k + 3);
    const r = core.packMany(groups, container, n % 2 === 0);
    if (r.state !== "fits") continue;
    const marked = new Set(),
      counts = [0, 0];
    for (const box of r.layout) {
      counts[box.group]++;
      const dims = groups[box.group].dims;
      assert.deepEqual(r.fixed ? box.dims : box.dims.slice().sort(), r.fixed ? dims : dims.slice().sort());
      const [x, y, z] = box.at,
        [dx, dy, dz] = box.dims;
      for (let i = x; i < x + dx; i++)
        for (let j = y; j < y + dy; j++)
          for (let k = z; k < z + dz; k++) {
            assert.ok([i, j, k].every((v, a) => v >= 0 && v < container[a]));
            const key = [i, j, k].join();
            assert.ok(!marked.has(key));
            marked.add(key);
          }
    }
    assert.deepEqual(
      counts,
      groups.map((x) => x.count)
    );
    assert.equal(marked.size, r.volume);
    yes++;
  }
  assert.ok(yes >= 150);
});
