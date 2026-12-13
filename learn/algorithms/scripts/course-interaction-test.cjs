const assert = require('node:assert/strict');
const {startServer, launch, manifest} = require('./test-utils.cjs');
const route = manifest.planning.route;
const lessons = manifest.lessons.filter(l => l.published);
const added = manifest.lessons.slice(6).filter(l => l.published);
const key = 'comp3711h-learning-progress-v1';
const viewport = {width: 390, height: 844};
const checkLink = async (link, target) => {
  assert.equal(await link.count(), 1, target);
  assert.equal(await link.evaluate(a => new URL(a.href).pathname), '/' + target);
};

(async () => {
  assert(added.length > 0, 'No new published lessons');
  const {server, origin} = await startServer();
  let browser;
  try {
    browser = await launch();
    const page = await browser.newPage({viewport});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const staticPage = await browser.newPage({viewport, javaScriptEnabled: false});
    await page.goto(origin + '/index.html');
    for (const l of added) await checkLink(page.locator('[data-lesson-id="' + l.id + '"] a'), l.path);
    await page.goto(origin + '/' + route);
    for (const l of added) await checkLink(page.locator('a[href="../' + l.path + '"]'), l.path);

    for (const l of added) {
      const url = origin + '/' + l.path, i = lessons.indexOf(l);
      assert.equal((await page.goto(url)).status(), 200, l.id);
      await page.addStyleTag({content: '*{scroll-behavior:auto!important}'});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), l.id + ' overflows at 390px');
      await checkLink(page.locator('.lesson-nav a').first(), lessons[i - 1].path);
      await checkLink(page.locator('.lesson-nav-next'), lessons[i + 1]?.path ?? route);

      const walk = page.locator('[data-walk]');
      const rows = walk.locator('li'), n = await rows.count();
      assert(n >= 4, l.id + ' has insufficient steps');
      const visible = () => rows.evaluateAll(es => es.flatMap((el, j) => el.hidden ? [] : [j]));
      const previous = walk.locator('[data-prev]'), next = walk.locator('[data-next]'), all = walk.locator('[data-all]');
      assert.deepEqual(await visible(), [0], l.id);
      for (let step = 1; step < n; step++) {
        await next.click();
        assert.deepEqual(await visible(), [step], l.id + ' step ' + step);
        assert(await rows.nth(step).isVisible(), l.id);
      }
      assert(await next.isDisabled(), l.id + ' next remains enabled at last step');
      await previous.click();
      assert.deepEqual(await visible(), [n - 2], l.id + ' previous');
      await all.click();
      assert.equal(await visible().then(indices => indices.length), n, l.id + ' show all');
      await all.click();
      assert.equal(await visible().then(indices => indices.length), 1, l.id + ' return to step');

      const change = page.locator('[data-change]');
      if (await change.count()) {
        const slider = change.locator('input');
        const original = await slider.inputValue();
        for (const bound of ['min','max']) {
          await slider.evaluate((el, key) => { el.value = el[key]; el.dispatchEvent(new Event('input')); }, bound);
          assert.equal(await change.locator('output').textContent(), await slider.inputValue());
          const examples = {rank: ['答案 1','答案 9'], profit: ['合计 7','合计 12'], distance: ['最短为 2','最短为 5'], compare: ['2/2','2/5']};
          assert((await change.locator('[data-result]').textContent()).includes(examples[await change.getAttribute('data-change')][bound==='min' ? 0 : 1]));
        }
        await change.locator('button').click();
        assert.equal(await slider.inputValue(), original);
      }
      const quiz = page.locator('[data-quiz]');
      await quiz.locator('[data-answer="incorrect"]').first().click();
      assert(await quiz.locator('[data-feedback-output].incorrect').isVisible(), l.id);
      await quiz.locator('[data-answer="correct"]').click();
      assert(await quiz.locator('[data-feedback-output].correct').isVisible(), l.id);
      const reflection = page.locator('[data-reflection] textarea'), draft = '我先写清条件，再核对每一步。';
      await reflection.fill(draft);
      const transfer = reflection.locator('xpath=ancestor::section[1]');
      for (const label of [/提示/, /参考解|参考答案|独立作答后核对/]) {
        const disclosure = transfer.locator('summary').filter({hasText: label});
        assert(!(await disclosure.evaluate(s => s.parentElement.open)), l.id + ' should start collapsed');
        await disclosure.click();
        assert(await disclosure.evaluate(s => s.parentElement.open), l.id + ' disclosure did not open');
      }
      assert.equal(await reflection.inputValue(), draft, l.id);
      assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null, l.id + ' auto-completed');
      assert.equal((await staticPage.goto(url)).status(), 200, l.id);
      assert.equal(await staticPage.locator('[data-walk] li:visible').count(), n, l.id + ' missing no-JS steps');
      console.log('PASS ' + l.id + ': links, walkthrough, quiz, transfer and no-JS fallback');
    }
    assert.deepEqual(errors, [], 'Browser exceptions');
    console.log('PASS ' + added.length + ' new lessons at 390px');
  } finally {
    try { await browser?.close(); } finally { server.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
