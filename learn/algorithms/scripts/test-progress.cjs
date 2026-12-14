// Run with a full browser and COURSE_REQUIRE_BFCACHE=1 to require native BFCache restores.
const assert = require('node:assert/strict');
const {launch, manifest, startServer} = require('./test-utils.cjs');
const lessons = manifest.lessons.filter(l => l.published);
const ids = lessons.map(l => l.id);
const key = 'comp3711h-learning-progress-v1';
const [seven, eight] = lessons.slice(6, 8);

(async () => {
  const {origin, server} = await startServer();
  const index = origin + '/index.html';
  let browser;
  try {
    browser = await launch({ignoreDefaultArgs: ['--disable-back-forward-cache']});
    for (const width of [390, 1280]) {
      const page = await browser.newPage({viewport: {width, height: 844}});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        window.addEventListener('pageshow', event => { window.restored = event.persisted; });
      });
      async function back(url) {
        await page.evaluate(() => history.back());
        await page.waitForURL(url, {waitUntil: 'commit'});
        await page.waitForFunction(() => typeof window.restored === 'boolean');
        const persisted = await page.evaluate(() => window.restored);
        console.log(width, 'browser Back to', new URL(url).pathname, 'pageshow.persisted =', persisted);
        if (process.env.COURSE_REQUIRE_BFCACHE === '1') assert(persisted, 'No native BFCache hit');
      }
      const set = value => page.evaluate(([k,v]) => localStorage.setItem(k,JSON.stringify(v)), [key,value]);
      const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)),key);
      const resume = page.locator('[data-next-lesson]');
      const button = page.locator('[data-complete-lesson]');
      const count = page.locator('[data-course-progress]');
      const check = async path => assert.equal(await resume.getAttribute('href'), path);
      await page.goto(index);
      await check(lessons[0].path);
      for (const [marked, target] of [
        [ids, manifest.planning.route],
        [[ids[0], ids[2], ids[2], 'unpublished'], lessons[1].path],
        [ids.slice(0, 6), seven.path]
      ]) {
        await set(marked);
        await page.reload();
        await check(target);
        assert.deepEqual(await read(), marked);
      }
      await resume.click();
      await button.click();
      await back(index);
      assert.equal(await count.textContent(), '7 / ' + ids.length);
      await check(eight.path);
      await page.locator('[data-lesson-id="' + seven.id + '"] a').click();
      await button.click();
      await page.locator('.lesson-nav-next').click();
      await button.click();
      await back(origin + '/' + seven.path);
      await button.click();
      assert.deepEqual((await read()).sort(), ids.slice(0,8));
      await button.click();
      assert.deepEqual(await read(), [...ids.slice(0,6),eight.id]);
      // Deterministically exercise a stale page even on browsers that reload on Back.
      await set([eight.id]);
      await button.click();
      assert.deepEqual((await read()).sort(), [seven.id,eight.id]);
      await set([eight.id]);
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true})));
      assert.equal(await button.getAttribute('aria-pressed'), 'false');
      assert.deepEqual(await read(), [eight.id]);
      await page.evaluate(k => localStorage.setItem(k,'{broken'),key);
      await button.click();
      assert.equal(await page.evaluate(k => localStorage.getItem(k), key), '{broken');
      assert.match(await page.locator('[data-completion-status]').textContent(), /临时/);
      await page.goto(index);
      await check(lessons[0].path);
      assert.deepEqual(errors, []);
      await page.close();
      console.log('PASS', width, 'resume, Back, unmark, stale writes, synthetic restore, corrupted storage');
    }
    for (const js of [false,true]) {
      const page = await browser.newPage({javaScriptEnabled:js});
      if (js) await page.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
      await page.goto(index);
      await page.locator('[data-next-lesson]').click();
      assert.equal(page.url(), origin + '/' + lessons[0].path);
      assert(await page.locator('h1').isVisible());
      if (js) {
        await page.locator('[data-complete-lesson]').click();
        assert.match(await page.locator('[data-completion-status]').textContent(), /临时/);
      }
      await page.close();
      console.log('PASS', js ? 'denied storage' : 'no JS');
    }
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
