/* Local by default. --live on the production site reuses a known public example.
   Only run live checks deliberately: an expired cache consumes quota. */
const { launch } = require("../../learn/algorithms/scripts/test-utils.cjs");
const assert = require("node:assert/strict");
const { edition } = require("../../learn/ask/passages.json");
const path = require("node:path");
const base = new URL(process.argv[2]);
const live = process.argv.includes("--live"),
  real = "https://dongqiyu829.github.io";
const api = "https://qa-sg.dongqiyu.cn:10443/v1/explain";
assert.ok(live ? base.origin === real : ["127.0.0.1", "localhost"].includes(base.hostname));
const example = "3个3*2*5，5个9*3*8，两个2*2*2的箱子能不能放进10*9*15的箱子";
const expected = "a06/read-12";
async function test(browser, width, home) {
  const mobile = width < 600;
  const context = await browser.newContext({
    locale: "zh-CN",
    viewport: { width, height: 840 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  const page = await context.newPage();
  if (!live) await require("./probe-stub.cjs").install(context,base.origin);
  page.setDefaultTimeout(16000);
  const errors = [],
    requests = [],
    responses = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.origin === base.origin || url.href === require("./probe-stub.cjs").url) return;
    requests.push({ url: r.url(), method: r.method(), body: r.postDataJSON(), headers: r.headers() });
  });
  page.on("response", async (r) => {
    if (r.url() === api && r.request().method() === "POST") {
      const data = await r.json().catch(() => ({}));
      responses.push([r.status(), data.state, data.via, data.cached, data.left]);
    }
  });
  let state = "answer",
    lag = 0;
  if (!live)
    await context.route(api, async (r) => {
      const { key, mode } = r.request().postDataJSON();
      const headers = {
        "Access-Control-Allow-Origin": base.origin,
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "POST",
      };
      const obj = {
        state,
        key: state === "mismatch" ? "missing" : key,
        left: state === "limit" ? 0 : 3,
        reset: Date.now() + 1200000,
        text: "左侧已排序，所以左边剩下的所有数都大于右队首。",
        via: "cloud",
      };
      if (mode === "ask" && state === "answer") obj.via = "station";
      if (state === "cloud") {
        obj.via = "cloud";
        obj.state = "answer";
        obj.text = "生成保证表示存在，线性无关保证表示唯一。";
      }
      if (mode === "quiz") {
        obj.text = "相等时可以累加吗？";
        obj.answer = "不能。相等不构成逆序对。";
        obj.via = "station";
      }
      if (state === "mismatch") obj.state = "answer";
      if (state === "offline") return r.abort();
      if (lag) await new Promise((r) => setTimeout(r, lag));
      await r.fulfill({ status: state === "429" ? 429 : 200, headers, json: obj }).catch(() => {});
    });
  const info = page.locator(".study-plus .plus-info"),
    output = page.locator(".study-plus .plus-result");
  const teach = page.locator('.study-plus [data-mode="teach"]'),
    quiz = page.locator('.study-plus [data-mode="quiz"]');
  const question = page.locator(home ? "#guide-input" : "#question");
  const main = page.locator(home ? "#conversation" : "#answers");
  const clear = page.locator(home ? "#new-chat" : "#clear");
  const load = async () => {
    await page.goto(new URL(home ? "" : "learn/ask/index.html", base).href);
    await question.waitFor();
  };
  const submit = async (q, expect) => {
    await question.fill(q);
    if (home) await question.press("Enter");
    else await page.locator('button[type="submit"]').click();
    await main.getByText(expect).first().waitFor();
  };
  const size = async () => {
    const issues = await page.evaluate(() => {
      const bads = [...document.querySelectorAll(".study-plus, .study-plus *")].filter(
        (n) =>
          n.getBoundingClientRect().width &&
          (n.getBoundingClientRect().left < -0.5 || n.getBoundingClientRect().right > innerWidth + 0.5)
      );
      return [document.documentElement.scrollWidth - innerWidth, ...bads.map((b) => b.tagName)];
    });
    assert.deepEqual(issues, [0]);
  };
  const capture = async (file) => {
    if (!process.env.COACH_RESULTS) return;
    await main.screenshot({
      path: path.resolve(process.env.COACH_RESULTS, (live ? "live" : "mock") + "-" + file + "-" + width + ".png"),
    });
  };
  try {
    await load();
    if (home) {
      await submit(example, /10 个箱子都能放下/);
      assert.match(await main.innerText(), /1186 \/ 1350/);
      assert.match(await main.innerText(), /8×9×15/);
      assert.equal(await main.locator("details li").count(), 10);
      assert.equal(await teach.count(), 0);
      await size();
      if (width === 390) await capture("packing");
      await main.locator(".again button").first().click();
      await main.getByText(/最多放 1×3×1 = 3/).waitFor();
      await main.locator(".again button").first().click();
      await main.getByText(/10 个箱子都能放下/).waitFor();
      await clear.click();
    }
    if (!live) {
      const ai = page.locator("#coach-toggle");
      const reply = main.locator(".plus-reply").first();
      const query = "为什么归并时能一次数出好几个逆序对？";
      const reason = /跨区间逆序对为什么一次加一段/;
      assert.equal(await ai.getAttribute("aria-pressed"), "false");
      await submit(query, reason);
      assert.equal(requests.length, 0);
      await ai.click();
      assert.equal(await ai.getAttribute("aria-pressed"), "true");
      assert.equal(requests.length, 0);
      await main.locator('[data-mode="ask"]').click();
      await reply.getByText(/RTX 3070/).waitFor();
      assert.equal(requests.length, 1);
      assert.deepEqual(requests[0].body, { edition, lang: "zh", key: expected, mode: "ask", question: query });
      assert.ok(!requests[0].headers.cookie && !requests[0].headers.authorization && !requests[0].headers.referer);
      await size();
      if (width === 390) await capture(home ? "qa-home" : "qa-course");
      await submit(query, reason);
      await reply.getByText(/缓存/).waitFor();
      assert.equal(requests.length, 1);
      const next = "为什么基既要生成，又要线性无关？";
      state = "cloud";
      await submit(next, /每个向量的配方就恰好唯一/);
      await reply.getByText(/Cloudflare/).waitFor();
      assert.equal(requests.length, 2);
      assert.deepEqual(requests.at(-1).body, {
        edition,
        lang: "zh",
        key: "l03/read-20",
        mode: "ask",
        question: next,
      });
      // Never transmit a previous question, a numeric exercise, or a private string.
      await submit("[2,2,1] 有多少逆序对？", /共有 2 个逆序对/);
      await submit("为什么归并时能一次数出好几个逆序对 private@example.org？", reason);
      await page.waitForTimeout(140);
      assert.equal(requests.length, 2);
      if (home) {
        await page.locator("#switch-lang").click();
        await page.locator("#switch-lang").click();
        assert.equal(requests.length, 2);
      }
      await clear.click();
      assert.equal(await ai.getAttribute("aria-pressed"), "false");
      for (const kind of ["offline", "429", "busy", "mismatch", "budget", "local"]) {
        state = kind;
        await ai.click();
        await submit(query, reason);
        await reply.getByText(/已使用下方本机答案/).waitFor();
        assert.equal(await reply.locator(".plus-result p").count(), 0);
        assert.match(await main.innerText(), reason);
        await clear.click();
      }
      state = "answer";
      lag = 600;
      await ai.click();
      await submit(query, reason);
      await reply.getByText(/正在回答/).waitFor();
      await ai.click();
      await page.waitForTimeout(670);
      assert.equal(await reply.innerText(), "");
      await clear.click();
      lag = 0;
      await ai.click();
      await submit(query, reason);
      await reply.getByText(/RTX 3070/).waitFor();
      await clear.click();
      console.log(
        home ? "home" : "course",
        width,
        "opt-in, simulated GPU/cloud/local, per-question privacy, cache and cancellation OK"
      );
      requests.length = 0;
      responses.length = 0;
    }
    const ask = () => submit("[2,2,1] 有多少逆序对？", /共有 2 个逆序对/);
    await ask();
    await teach.waitFor();
    assert.equal(requests.length, 0);
    await teach.click();
    await output.locator("p").first().waitFor({ timeout: 48000 });
    assert.match(await output.innerText(), /Cloudflare|RTX 3070/);
    assert.match(await output.innerText(), /左/);
    await quiz.click();
    await output.locator("summary").waitFor({ timeout: 48000 });
    assert.equal(await output.locator("details p").isVisible(), false);
    await output.locator("summary").click();
    assert.ok(await output.locator("details p").isVisible());
    await size();
    if (width === 390) await capture(home ? "home" : "ask");
    assert.equal(requests.length, 2);
    for (const [i, r] of requests.entries()) {
      assert.equal(r.method, "POST");
      assert.equal(r.url, api);
      assert.deepEqual(r.body, { edition, lang: "zh", key: expected, mode: i ? "quiz" : "teach" });
      assert.ok(!r.headers["cookie"] && !r.headers["authorization"] && !r.headers["referer"]);
    }
    await teach.click();
    await output.locator("p").first().waitFor();
    assert.equal(requests.length, 2);
    if (!live) {
      for (const reason of ["offline", "429", "busy", "mismatch", "local"]) {
        await clear.click();
        await ask();
        state = reason;
        await teach.click();
        await main.getByText(/已自动使用上方本机答案/).waitFor();
        assert.match(await main.innerText(), /共有 2 个逆序对/);
        assert.equal(await output.locator("p").count(), 0);
        await size();
      }
      await clear.click();
      await ask();
      lag = 600;
      state = "answer";
      await teach.click();
      assert.ok(await quiz.isDisabled());
      await clear.click();
      await page.waitForTimeout(700);
      assert.equal(await output.count(), 0);
      await ask();
      lag = 0;
      state = "limit";
      await teach.click();
      await main.getByText(/已切回本机/).waitFor();
      assert.ok((await quiz.isDisabled()) && (await teach.isDisabled()));
      const count = requests.length;
      await submit("[[2,1],[1,2]] 的特征值", /3 和 1/);
      assert.equal(requests.length, count);
      assert.ok(await quiz.isDisabled());
      await size();
    }
    if (!live) {
      state = "answer";
      const ai = page.locator("#coach-toggle");
      assert.equal(await ai.isDisabled(), !home);
      if (home) assert.match(await ai.textContent(), /在线试算/);
      const count = requests.length;
      await submit("为什么归并时能一次数出好几个逆序对？", /跨区间逆序对为什么一次加一段/);
      assert.equal(requests.length, count);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    console.log(
      home ? "home" : "ask",
      width,
      live ? "real" : "simulated",
      responses.slice(0, 2),
      "local, request fields, quiz, reset, width OK"
    );
  } finally {
    await context.close();
  }
}
(async () => {
  const b = await launch();
  try {
    console.log("Browser", b.version(), base.origin, live ? "real Cloudflare" : "mocked network only");
    for (const width of live ? [390, 1280] : [320, 390, 1280])
      for (const home of [true, false]) await test(b, width, home);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
