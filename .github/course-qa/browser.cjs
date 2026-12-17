/* Use an HTTP origin serving the checkout, or the default published Pages site.
   Reuse the existing Playwright launcher. No account, worker or clipboard needed. */
const {launch, fs, path} = require("../../learn/algorithms/scripts/test-utils.cjs");
const assert = require("node:assert/strict");
const base = new URL(process.argv[2] || "https://dongqiyu829.github.io/");
const source = path.resolve(__dirname, "../../learn/ask/passages.json");
const index = JSON.parse(fs.readFileSync(source, "utf8"));

async function check(browser, width) {
  const mobile = width < 600;
  const ctx = await browser.newContext({viewport:{width,height:840}, isMobile:mobile, hasTouch:mobile, reducedMotion:"reduce"});
  const page = await ctx.newPage();
  const requests = [], errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => requests.push(r.url()));
  page.setDefaultTimeout(14000);
  const visit = async file => {
    const response = await page.goto(new URL("learn/" + file,base).href);
    assert.equal(response.status(),200,response.url());
  };
  const at = async id => {
    await page.waitForFunction(id => {
      const rect = document.getElementById(id)?.getBoundingClientRect();
      const edge = document.querySelector(".course-nav")?.getBoundingClientRect().bottom || 0;
      return rect?.height && rect.top >= edge-2 && rect.top < innerHeight-2;
    }, id);
  };
  await visit("ask/index.html");
  await page.locator("#question").waitFor();
  const version = new URL(await page.locator('script[src*="ask.js?"]').getAttribute("src"), page.url());
  assert.equal(version.searchParams.get("v"), index.edition);
  assert.ok(version.searchParams.get("ui"));
  assert.ok(requests.some(url => url === new URL("passages.json"+version.search,version).href));
  const ask = async (q, expected) => {
    await page.locator("#question").fill(q);
    await page.locator("button[type=submit]").click();
    assert.match(await page.locator("#answers").innerText(),expected);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const state = () => page.evaluate(() => JSON.stringify([localStorage,sessionStorage,location.href]));
  const initial = await state();
  requests.length = 0;
  await ask("啥叫做核空间？用通俗易懂的方式解释解释",/纵轴/);
  await ask("[2,4,1,3,5] 有几个逆序对？",/共有 3 个逆序对/);
  await ask("相等呢？",/相等|重复/);
  await ask("[[2,1],[1,2]] 的特征值",/3 和 1/);
  await ask("行列式呢？",/行列式为 3/);
  await ask("能证明黎曼猜想吗？",/需要换个问法/);
  await ask("特征值全正就正定吗？",/对照两段讲义/);
  assert.equal(await state(),initial);
  assert.deepEqual(requests,[]);
  const popup = page.waitForEvent("popup");
  await page.locator("#answers .source").first().click();
  const lesson = await popup;
  await lesson.waitForLoadState();
  assert.equal(new URL(lesson.url()).hash,"#read-39");
  await lesson.close();
  await visit("ask/index.html?from=l10");
  await ask("[[2,1],[1,2]] 的特征值",/3 和 1/);
  await ask("行列式呢？",/其他课程或课时/);
  await page.getByRole("button",{name:"在全部课程中查找"}).click();
  assert.equal(await page.locator("#scope").inputValue(),"all");
  assert.match(await page.locator("#answers").innerText(), /行列式为 3/);

  let count = 0;
  for (const item of index.pages) {
    await visit("ask/index.html?from=" + item.id);
    await page.locator("#samples button").first().waitFor();
    assert.equal(await page.locator("#scope").inputValue(),item.id);
    for (const sample of await page.locator("#samples button").all()) {
      await sample.click();
      const refs = await page.locator("#answers .source").evaluateAll(links => links.map(a => a.href));
      assert.ok(refs.length, item.id);
      for (const href of refs) {
        const u = new URL(href);
        assert.equal(u.pathname,"/learn/" + item.path);
        assert.ok(item.items.some(p => "#" + p.id === u.hash), href);
      }
      count++;
    }
    const href = new URL(await page.locator("#actions a").getAttribute("href"));
    assert.equal(href.href,new URL("learn/"+item.path+"#"+item.practice,base).href);
    await page.goto(href.href);
    await at(item.practice);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),item.id);
  }
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log(width + "px: " + count + " prompts, " + index.pages.length + " exercise targets, contextual answers and privacy passed");
}

(async () => {
  const browser = await launch();
  try {
    for (const w of [320,1280]) await check(browser,w);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
