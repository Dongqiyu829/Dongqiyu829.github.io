/* Test the real static page and calculators with Edge or Chrome.
   Pass a local site URL with --faults to ALSO simulate asset failures and Prompt API outcomes. */
const { launch } = require("../../learn/algorithms/scripts/test-utils.cjs");
const assert = require("node:assert/strict");
const base = new URL(process.argv[2] || "https://dongqiyu829.github.io/");
const guide = require("../../assets/guide-data.json");
const course = require("../../learn/ask/passages.json");
const origin = base.origin;
const pageURL = (path) => new URL(path, base).href;
const direct = async (browser, width, settings = {}) => {
  const mobile = width <= 600;
  const ctx = await browser.newContext({
    viewport: { width, height: mobile ? 814 : 900 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: "reduce",
    locale: width < 600 ? "zh-CN" : "en-US",
    ...settings,
  });
  const p = await ctx.newPage(),
    errors = [],
    requests = [];
  p.setDefaultTimeout(15500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => requests.push([r.method(), r.url()]));
  const enter = async (path = "") => {
    const response = await p.goto(pageURL(path), { waitUntil: "load", timeout: 30000 });
    assert.equal(response.status(), 200);
  };
  const text = () => p.locator("#conversation").innerText();
  const done = async (re) => {
    await p.waitForFunction(
      () =>
        document.getElementById("guide-form").getAttribute("aria-busy") === "false" &&
        document.querySelectorAll("#conversation article").length === 1
    );
    const value = await text();
    assert.match(value, re);
    const dimensions = await p.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll("#ask :is(a,button,input,svg,article),.ask-project")) {
        const r = el.getBoundingClientRect();
        if (r.height && (r.left < -0.5 || r.right > innerWidth + 0.5)) bad.push(el.tagName);
      }
      return [document.documentElement.scrollWidth - innerWidth, bad];
    });
    assert.deepEqual(dimensions, [0, []]);
    return value;
  };
  const ask = async (q, re) => {
    await p.locator("#guide-input").fill(q);
    await p.locator("#guide-input").press("Enter");
    return done(re);
  };
  return { ctx, p, enter, done, ask, errors, requests };
};
async function pageTest(browser, width) {
  const zh = width < 600;
  const { ctx, p, enter, done, ask, errors, requests } = await direct(browser, width);
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 180));
  });
  await enter();
  const state = () => p.evaluate(() => JSON.stringify([location.search, localStorage, sessionStorage]));
  const initial = await state();
  assert.equal(await p.locator("#guide-form").isVisible(), true);
  assert.equal(await p.locator(".starters button").count(), 3);
  assert.equal(await p.locator(".ask-project").count(), 3);
  assert.ok(!requests.some(([, u]) => /\.json|guide-core|guide-courses|\/learn\//.test(u)));
  await p.locator("#guide-about").click();
  assert.equal(await p.locator("#guide-info").isVisible(), true);
  assert.match(
    await p.locator("#guide-info").textContent(),
    zh ? /开启 AI 问答才会.*不发对话历史/ : /Opt in to AI answers.*No chat history/
  );
  assert.ok(!requests.some(([, u]) => /\.json|guide-core|guide-courses|\/learn\//.test(u)));
  await p.locator("#guide-about").click();
  assert.equal(await p.locator("#guide-info").isVisible(), false);
  await p.locator(".nav-ask").click();
  assert.equal(new URL(p.url()).hash, "#ask");
  await p.locator(".starters button").first().click();
  await done(zh ? /转一下就行/ : /after a rotation/);
  assert.equal(await p.locator("#conversation .geometry line").count(), 24);
  assert.equal(await p.locator("#conversation .geometry text").count(), 2);
  assert.equal(await p.locator("#conversation .geometry text").last().textContent(), "3×4×2 ✓");
  assert.ok(!requests.some(([, url]) => url.includes("passages.json")));
  const rotation = guide.topics.find((t) => t.id === "pack/rotate");
  assert.equal(
    await p.locator("#conversation a").first().getAttribute("href"),
    "https://github.com/Dongqiyu829/" + guide.sources.pack + rotation.ref
  );
  const advance = async (re, n = 0) => {
    await p.locator("#conversation .again button").nth(n).click();
    await done(re);
  };
  await advance(zh ? /固定朝向放不下/ : /in this orientation/);
  await advance(zh ? /转一下就行/ : /after a rotation/);
  await p.locator("#conversation .again button").nth(1).click();
  assert.match(await p.locator("#guide-input").inputValue(), /3×2×2/);
  await p.locator('#guide-form button[type="submit"]').click();
  await done(zh ? /旋转也放不下/ : /No axis-aligned/);
  await p.locator("#guide-history summary").first().click();
  assert.equal(await p.locator("#guide-history article").count(), 3);
  assert.equal(await p.locator("#guide-history article .again").count(), 0);
  await p.locator("#new-chat").click();
  assert.equal(await p.locator("#ask article").count(), 0);
  await p.locator(".starters button").nth(1).click();
  await done(/Knot Atlas/);
  assert.match(
    await p.locator("#conversation a").first().getAttribute("href"),
    /Calculator-of-Knots-and-Links\/blob\/[0-9a-f]{40}\/README\.md#L171-L191/
  );
  await advance(/Jones/);
  await p.locator("#new-chat").click();
  await p.locator(".starters button").nth(2).click();
  await done(zh ? /特征值为 3 和 1/ : /Eigenvalues: 3 and 1/);
  await advance(zh ? /行列式为 3/ : /Determinant: 3/);
  assert.match(await p.locator("#conversation .guide-hint").first().textContent(), /\[\[2,1\],\[1,2\]\]/);
  const question = await p.locator("#conversation .said").textContent();
  const before = await p.locator("#guide-history article").count();
  await p.locator("#switch-lang").click();
  await done(zh ? /Determinant: 3/ : /行列式为 3/);
  assert.equal(await p.locator("#conversation .said").textContent(), question);
  assert.equal(await p.locator("#guide-history article").count(), before);
  await p.locator("#switch-lang").click();
  await ask(zh ? "迹呢？" : "What about the trace?", zh ? /迹为 4/ : /Trace: 4/);
  await ask(zh ? "秩呢？" : "Rank?", zh ? /秩为 2/ : /rank 2/);
  const warmed = requests.length;
  await ask(
    zh ? "[2,2,1] 有多少逆序对？" : "Count inversions in [2,2,1]",
    zh ? /共有 2 个逆序对/ : /2 inversions/
  );
  await advance(zh ? /严格|相等/ : /strict|tie/);
  await ask(
    zh ? "Dijkstra 能有负权边吗" : "Can Dijkstra handle negative edges?",
    zh ? /没有负环/ : /negative edge/
  );
  await advance(zh ? /5−4|5−4＝1/ : /costing 1/);
  await advance(zh ? /加 4/ : /4/);
  await ask(
    zh ? "快速选择和快速排序" : "Quickselect vs Quicksort",
    zh ? /快速选择.*快排/ : /Quickselect.*Quicksort/
  );
  assert.equal(await p.locator("#conversation details").count(), 2);
  await p.locator("#conversation details summary").first().click();
  const first = await p.locator("#conversation details a").first().getAttribute("href");
  assert.match(first, /algorithms\/lessons\/0007-[a-z-]+\.html#read-18$/);
  if(zh) {
    await ask("啥叫做核空间？用通俗易懂的方式解释解释", /纵轴/);
    assert.doesNotMatch(await p.locator("#conversation").innerText(), /这部分还没有可靠依据/);
  }
  await ask(
    zh ? "隐私问题会上传吗？" : "What model powers this site?",
    zh ? /开启 AI 问答才会.*不发对话历史/ : /Opt in to AI answers.*No chat history/
  );
  await ask("<img src=x onerror=alert(1)>", zh ? /没有找到可靠/ : /couldn.t find/);
  assert.equal(await p.locator("#conversation img").count(), 0);
  await ask(zh ? "给我推荐个项目看看" : "What have you built?", zh ? /四项公开/ : /Four projects/);
  assert.equal(await p.locator("#conversation a[href='projects/assistant/index.html']").count(), 1);
  await ask(
    zh ? "这些软件有多少用户？" : "How many users does your packing app have?",
    zh ? /没有找到可靠/ : /couldn.t find/
  );
  assert.equal(await p.locator("#conversation .refs").count(), 0);
  await ask(zh ? "结理论程序怎么知道算对了没有？" : "How are the knot results verified?", /Knot Atlas/);
  await ask(zh ? "如何避免构造完整矩阵？" : "Can I avoid the whole matrix?", /EYB/);
  await ask(
    zh ? "为什么快排也要分治？" : "How does quicksort use divide and conquer?",
    zh ? /排好两边/ : /sorts both sides/
  );
  await ask(zh ? "请看一下我的成绩单" : "What is my GPA?", zh ? /没有找到可靠/ : /couldn.t find/);
  for (const [n, re] of [
    [0, /CP-SAT/],
    [1, /Knot Atlas/],
    [2, /SVD-DNN/],
  ]) {
    await p.locator(".ask-project").nth(n).click();
    await done(re);
    assert.ok(
      await p.locator("#ask").evaluate((el) => {
        const top = el.getBoundingClientRect().top;
        return top >= document.querySelector("nav").getBoundingClientRect().bottom - 1 && top < innerHeight;
      })
    );
  }
  await advance(zh ? /奇异值/ : /SVD/);
  assert.match(
    await p.locator("#conversation > article > .refs a").first().getAttribute("href"),
    /linear-algebra\/lessons\/12-/
  );
  assert.equal(await p.locator("#guide-history article").count(), 7);
  assert.equal(requests.length, warmed, "Unexpected request after warm-up");
  assert.equal(await state(), initial, "Conversation changed storage or query string");
  const fetched = new Set();
  const ui = new URL(await p.locator('script[data-guide-version]').getAttribute("src"),base).search;
  const transport = new URL(await p.locator('script[src*="site-device.js?"]').getAttribute("src"),base).search;
  assert.match(transport,/^\?v=[\w.-]+$/);
  for (const [method, raw] of requests) {
    assert.equal(method, "GET");
    const url = new URL(raw);
    assert.equal(url.origin, origin);
    const file = url.pathname.split("/").at(-1);
    if (["site-device.js","guide-plus.js"].includes(file)) assert.equal(url.search,transport);
    else if (["guide.js","guide-core.js","guide-tools.js","packing.css"].includes(file)) assert.equal(url.search,ui);
    else if (/guide.*\.(css|js|json)$/.test(file)) assert.equal(url.search, "?v=" + guide.edition);
    else if (file === "retrieve.js" || file === "passages.json") assert.equal(url.search, "?v=" + course.edition + "&ui=" + guide.edition);
    else if (url.pathname.includes("/learn/ask/")) assert.equal(url.search, "?v=" + course.edition);
    else assert.equal(url.search, "");
    fetched.add(file);
  }
  for (const expected of [
    "site-device.js",
    "guide-model.json",
    "guide-data.json",
    "guide-core.js",
    "guide-courses.js",
    "passages.json",
    "examples.js",
    "retrieve.js",
  ])
    assert.ok(fetched.has(expected));
  await p.reload();
  assert.equal(await p.locator("#ask article").count(), 0);
  assert.equal(await p.locator("#guide-input").inputValue(), "");
  assert.equal(await state(), initial);
  await p.locator(".guide-foot a").click();
  await p.waitForURL("**/learn/ask/index.html");
  await p.locator('footer a[href$="#ask"]').click();
  await p.waitForURL("**/index.html#ask");
  assert.equal(await p.locator("#guide-form").isVisible(), true);
  assert.deepEqual(errors, []);
  const api = await p.evaluate(async () => {
    if (!window.LanguageModel?.availability) return "not exposed";
    const t = [{ type: "text", languages: ["en"] }];
    try {
      return await LanguageModel.availability({
        expectedInputs: t,
        expectedOutputs: t,
        samplingMode: "most-predictable",
      });
    } catch {
      return "could not check";
    }
  });
  console.log(
    width +
      "px: layout, sources, calculations, controls, language, history, privacy, navigation passed. Browser model: " +
      api
  );
  await ctx.close();
}
async function plain(browser) {
  for (const w of [320, 1280]) {
    const { ctx, p, enter, errors } = await direct(browser, w, { javaScriptEnabled: false });
    await enter();
    assert.equal(await p.locator("#guide-form").isVisible(), false);
    assert.equal(await p.locator(".starters a").count(), 3);
    assert.equal(await p.locator(".nav-ask").getAttribute("href"), "learn/ask/index.html");
    // The homepage also lists LianChat. Check destinations, not the number of
    // projects, so an unrelated new project cannot mask a missing old one.
    for (const link of ["3d-container-loading-optimization", "projects/assistant/index.html",
      "projects/lianchat/", "Calculator-of-Knots-and-Links", "SVD-DNN"]) {
      assert.ok(await p.locator('#projects article a[href$="' + link + '"]').count(), link);
    }
    assert.equal(await p.locator('#learning a[href="learn/experiments.html"]').count(), 1);
    assert.equal(await p.locator("#hybrid-ai a[href='chat/index.html']").count(), 1);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("Static navigation without JavaScript passed at 320 and 1280px");
}

async function faults(browser) {
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Simulate failures on a local checkout");
  const { ctx, p, enter, ask, done, errors } = await direct(browser, 390);
  const fail = async (name, body) => {
    await p.route(
      "**/" + name + "?*",
      (route) => (body ? route.fulfill({ status: 200, json: body }) : route.abort()),
      { times: 1 }
    );
  };
  for (const [file, body] of [
    ["guide-core.js"],
    ["guide-data.json"],
    ["passages.json", { edition: "stale" }],
    ["passages.json", { edition: course.edition, pages: [] }],
    ["guide-courses.js"],
  ]) {
    await fail(file, body);
    await enter();
    await ask("[2,2,1] 逆序对", /加载失败/);
    await p.locator("#conversation article > button").click();
    await done(/共有 2 个逆序对/);
  }
  for (const file of ["guide-core.js","guide-data.json"]) {
    await fail(file);
    await enter();
    await p.locator("#coach-toggle").click();
    await ask("容器4x4x4，45个2x2x2，最多能放下几个？", /加载失败/);
    await p.locator("#conversation article > button").click();
    await done(/最多装下 8 个/);
  }
  for (const value of [
    undefined,
    { edition: guide.edition, labels: guide.topics.map((t) => t.id), params: { a: [-1, 1] } },
  ]) {
    await fail("guide-model.json", value);
    await enter();
    await ask("装箱如何检验重叠", /独立校验器/);
    await ask("矩阵 [[2,0],[0,1]] 的迹", /迹为 3/);
  }
  let delayed;
  await p.route(
    "**/guide-data.json?*",
    (route) => {
      delayed = route;
    },
    { times: 1 }
  );
  await enter();
  await Promise.all([p.waitForRequest("**/guide-data.json?*"), p.locator(".starters button").first().click()]);
  await p.locator("#new-chat").click();
  await delayed.continue();
  await ask("结理论计算器如何核对结果", /Knot Atlas/);
  assert.equal(await p.locator("#ask article").count(), 1);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(text) {
          window.copiedValue = text;
        },
      },
    })
  );
  await ask("[2,2,1] 逆序对", /共有 2 个逆序对/);
  await p.locator("#conversation .copy-answer").click();
  await p.waitForFunction(() => !!window.copiedValue);
  const copied = await p.evaluate(() => window.copiedValue);
  assert.ok(
    copied.includes("共有 2 个逆序对") &&
      copied.includes("learn/algorithms/lessons/0006-") &&
      !copied.includes("Knot Atlas")
  );
  await p.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: null }));
  await ask("结理论计算器如何核对结果", /Knot Atlas/);
  await p.locator("#conversation .copy-answer").click();
  const manual = await p.locator("#conversation .refs textarea").inputValue();
  assert.match(manual, /Knot Atlas/);
  assert.match(manual, /README\.md#L171-L191/);
  assert.equal(await p.locator("#guide-history .copy-answer").count(), 0);
  console.log("Simulated clipboard: selected answer, source and fallback passed");
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log(
    "Simulated local failures passed: missing resources, stale/empty index, optional model, retry, mid-request reset"
  );
}
async function simulatedAI(browser) {
  const { ctx, p, enter, ask, errors } = await direct(browser, 1280);
  await p.addInitScript(() => {
    const calls = (window.testAI = {
      state: "downloadable",
      reply: "good",
      created: 0,
      inputs: [],
      destroyed: 0,
      aborted: 0,
    });
    Object.defineProperty(window, "LanguageModel", {
      configurable: true,
      value: {
        async availability() {
          return calls.state;
        },
        async create({ signal }) {
          if (calls.state !== "available") throw Error("unexpected create");
          calls.created++;
          return {
            async prompt(text) {
              calls.inputs.push(text);
              if (calls.reply === "bad") return "I can promise an improvement of 99882 percent on these machines.";
              if (calls.reply === "late")
                return new Promise((_, reject) =>
                  signal.addEventListener("abort", () => {
                    calls.aborted++;
                    reject(new Error("cancelled"));
                  })
                );
              if (calls.reply === "error") throw Error("test failure");
              return "The packing app checks a fast initial layout. It can keep that layout if a later search fails.";
            },
            destroy() {
              calls.destroyed++;
            },
          };
        },
      },
    });
  });
  await enter();
  const run = p.locator("#conversation .ai-action button");
  await ask("What is the packing project?", /CP-SAT/);
  assert.equal(await run.count(), 0);
  assert.equal(await p.evaluate(() => testAI.created), 0);
  await p.evaluate(() => (testAI.state = "available"));
  await ask("Does packing always achieve global optimality? PRIVATE_STRING", /OPTIMAL/);
  await run.waitFor();
  assert.equal(await p.evaluate(() => testAI.created), 0);
  await run.click();
  await p.getByText(/On-device AI draft/).waitFor();
  assert.ok(
    await p.evaluate(
      () =>
        testAI.inputs.length === 1 &&
        testAI.inputs[0].includes("Note B:") &&
        !testAI.inputs[0].includes("PRIVATE_STRING") &&
        testAI.destroyed === 1
    )
  );
  assert.equal(await p.locator("#conversation .ai-action a").count(), 1);
  for (const reply of ["bad", "error", "late"]) {
    await p.evaluate((m) => (testAI.reply = m), reply);
    await ask("Can I rotate cargo?", /six/);
    await run.click();
    if (reply === "late") {
      await p.waitForFunction(() => testAI.inputs.length === 4);
      await p.locator("#new-chat").click();
      await p.waitForFunction(() => testAI.aborted === 1 && testAI.destroyed === 4);
      assert.equal(await p.locator("#ask article").count(), 0);
    } else {
      await p.getByText(/No draft available/).waitFor();
      assert.doesNotMatch(await p.locator("#conversation").innerText(), /99882/);
      assert.match(await p.locator("#conversation").innerText(), /six/);
    }
  }
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log(
    "Simulated Prompt API only: unavailable, opt-in, context isolation, text filters, errors and reset passed"
  );
}
(async () => {
  const browser = await launch();
  try {
    console.log("Browser", browser.version(), "origin", base.href);
    for (const w of [320, 390, 768, 1280]) await pageTest(browser, w);
    await plain(browser);
    if (process.argv.includes("--faults")) {
      await faults(browser);
      await simulatedAI(browser);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
