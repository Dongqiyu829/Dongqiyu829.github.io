/* Run with node .github/course-qa/reading-browser.cjs
 * Optional argument: a site root served from this checkout. The default opens
 * local HTML files offline in fresh contexts. No external services or accounts.
 */
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const {launch, path} = require("../../learn/algorithms/scripts/test-utils.cjs");
const root = new URL(process.argv[2] || pathToFileURL(path.resolve(__dirname, "../..") + path.sep));
const linear = "linear-algebra/lessons/";

async function check(browser, width) {
  const mobile = width < 600;
  const ctx = await browser.newContext({
    viewport: {width, height: 840}, isMobile: mobile, hasTouch: mobile,
    locale: "zh-CN", reducedMotion: "reduce", offline: root.protocol === "file:"
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  const get = s => page.locator(s);
  const press = s => mobile ? get(s).tap() : get(s).click();
  const visit = async file => {
    const url = new URL("learn/" + file, root);
    const response = await page.goto(url.href);
    if (url.protocol !== "file:") assert.equal(response.status(), 200, file);
    await page.addStyleTag({content: "*{scroll-behavior:auto!important}"});
  };
  const layout = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), page.url());
    assert.deepEqual(await page.locator(".feedback.incorrect:empty,.feedback.correct:empty").allTextContents(), []);
  };
  try {
    await visit("algorithms/lessons/0007-quickselect.html");
    await press("[data-walk] [data-next]");
    assert.equal(await get("[data-walk] .walk-plate:visible").count(), 1);
    await press("[data-walk] [data-all]");
    assert.equal(await get("[data-walk] .walk-plate:visible").count(), 5);
    const exercise = get("[data-quick-check]");
    const [rank, value] = await exercise.locator("input").all();
    await rank.fill("１"); await value.fill("６"); await value.press("Enter");
    assert.match(await exercise.locator("[role=status]").innerText(), /扣除/);
    await rank.fill("４／２"); await value.press("Enter");
    assert.equal(await exercise.locator("[role=status].correct").count(), 1);
    await exercise.locator("[type=reset]").click();
    assert.equal(await value.inputValue(), "");
    await layout();

    await visit(linear + "09-general-inner-products.html");
    await press('[data-inner-preset="1"]');
    const t = get("[data-exact-t]");
    await t.fill("0.62"); await t.press("Enter");
    assert.match(await get("[data-trial-feedback]").innerText(), /最近的一格/);
    assert.doesNotMatch(await get("[data-inner-summary]").innerText(), /8\/13/);
    await t.fill("8/0");
    assert.ok(await get("[data-check-trial]").isDisabled());
    await t.fill("８／１３"); await t.press("Enter");
    assert.match(await get("[data-trial-feedback]").innerText(), /找到了/);
    for (const slider of ['[data-inner-input="t"]', "[data-curve-t]"]) {
      assert.ok(Math.abs(Number(await get(slider).inputValue()) - 8/13) < 1e-9);
    }
    await press("[data-show-trial]");
    assert.match(await get("[data-inner-summary]").innerText(), /α=8\/13≈0\.615/);
    await press("[data-retry-trial]");
    assert.equal(await t.inputValue(), "0");
    await layout();

    await visit(linear + "10-eigenvalues-and-eigendecomposition.html");
    await get("[data-eigen-calculator] select").selectOption("C");
    await press("[data-calc-mode=active]");
    const task = get("[data-active-matrix=C]");
    assert.ok(await task.isVisible());
    assert.deepEqual(await task.locator(".matrix>span").allTextContents(), ["4","1","2","3"]);
    for (const [i,n] of ["5","2","1","−２"].entries()) {
      const field = task.locator('[data-active-value="' + i + '"]');
      await field.fill(n); await field.press("Enter");
      assert.equal(await task.locator("[data-active-feedback]").getAttribute("class"),
        i === 3 ? "feedback correct" : "feedback partial");
    }
    await layout();

    await visit(linear + "11-definiteness.html");
    const q = "[data-quadratic-explorer] ";
    await get(q+'[data-sym="0"]').fill("0.25");
    await get(q+'[data-point-y]').fill("0");
    await get(q+'[data-point-x]').fill("0.25");
    assert.match(await get(q+"[data-surface-value]").innerText(),/0\.015625$/);
    assert.match(await get(q+"[data-q-value]").innerText(),/0\.015625/);
    const def = "[data-definiteness-challenge] ";
    await press(def + "[data-study-mode=challenge]");
    await get(def + "[data-def-case]").selectOption("9");
    await press(def + "[data-study-choice=IND]");
    await press(def + '[data-q-point="1,-1"]');
    assert.match(await get(def + "[data-q-value]").innerText(), /Ax=/);
    await press(def + '[data-q-point="1,1"]');
    assert.equal(await get(def + "[data-study-choice=IND]").getAttribute("aria-pressed"), "true");
    for (const where of ["[data-q-value]", "[data-q-local-readout]"]) {
      assert.doesNotMatch(await get(def + where).innerText(), /Ax=|q=/);
    }
    assert.equal(await get(def + "[data-q-sections]").isVisible(), false);
    assert.match(await get(def + "[data-surface-value]").innerText(), /= \?$/);
    assert.match(await get(def + "[data-q-current]").innerText(), /x²−4xy\+y²/);
    await get(def + "[data-def-reason]").selectOption("both");
    await get(def + "[data-def-evidence]").fill("−２");
    await get(def + "[data-def-evidence]").press("Enter");
    assert.equal(await get(def + "[data-study-feedback].correct").count(), 1);
    assert.match(await get(def + "[data-q-value]").innerText(), /Ax=/);
    assert.match(await get(def + "[data-surface-value]").innerText(), /= -2$/);
    await press(def + "[data-q-sections] summary");
    await press(def + "[data-study-retry]");
    assert.equal(await get(def + "[data-q-sections]").isVisible(), false);
    assert.equal(await get(def + "[data-def-evidence]").inputValue(), "");
    await layout();

    await visit(linear + "12-svd-least-squares-pseudoinverse.html");
    const pinv = "[data-pinv-explorer] ";
    await press(pinv + "[data-study-mode=challenge]");
    const target = i => get(pinv + '[data-target="' + i + '"]');
    await target(1).fill("1/0");
    await press(pinv + "[data-study-choice=no]");
    await press(pinv + "[data-study-submit]");
    assert.match(await get(pinv + "[data-study-feedback]").innerText(), /改正目标输入/);
    for (const [matrix,x,y,answer] of [["rank1","1","2.00000000001","no"],["zero","1e-10","0","no"],["zero","0","0","yes"]]) {
      await get(pinv + "[data-pinv-preset]").selectOption(matrix);
      await target(0).fill(x); await target(1).fill(y);
      await press(pinv + "[data-study-choice=" + answer + "]");
      await press(pinv + "[data-study-submit]");
      assert.equal(await get(pinv + "[data-study-feedback].correct").count(), 1);
      if (matrix === "rank1") assert.ok((await get(pinv + "[data-pinv-current]").innerText()).includes(y));
      await layout();
    }

    await visit("knot-theory/index.html");
    for (const [a,lk] of [["1","1"],["-1","0"]]) {
      if (a === "-1") await press("[data-cross-action=switch]");
      assert.equal(await get("[data-cross-sign=a]").inputValue(), "");
      await get("[data-cross-sign=a]").selectOption(a);
      await get("[data-cross-sign=b]").selectOption("1");
      await get("[data-cross-lk]").fill(lk);
      await get("[data-cross-lk]").press("Enter");
      assert.equal(await get("[data-cross-feedback].correct").count(), 1);
      await layout();
    }
    assert.deepEqual(errors, []);
    console.log(width + "px: partition, projection, eigenvectors, proof, column space and crossings passed");
  } finally {
    await ctx.close();
  }
}
(async () => {
  const browser = await launch();
  try { for (const w of [320, 390, 1280]) await check(browser,w); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
