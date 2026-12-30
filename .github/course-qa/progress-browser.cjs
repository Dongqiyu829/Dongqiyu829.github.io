/* Run on loopback only. Hold a late defer script so the completion button
   is visible well before DOMContentLoaded, as on a cold mobile connection. */
'use strict';
const assert = require('node:assert/strict');
const {launch} = require('../../learn/algorithms/scripts/test-utils.cjs');
const {pages} = require('./experiments.cjs');
const base = new URL(process.argv[2]);
assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
const cases = [
  ['a08', 'lesson-0008', 'comp3711h-learning-progress-v1', 'lesson-0007', 24],
  ['l04', 'linear-04', 'intro-linear-algebra-progress-v1', 'linear-04t', 13]
];
async function test(browser, width, [lab, id, key, prior, total]) {
  const page = await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  const target = pages.find(p=>p.labs.some(l=>l.key===lab)).url;
  const saved = [prior,'unknown'];
  const read = ()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const gate = Promise.withResolvers();
  const btn = page.locator('button[data-complete-lesson]');
  let held = false;
  try {
    await page.addInitScript(([k,items])=>{
      if (!localStorage.getItem(k)) localStorage.setItem(k,JSON.stringify(items));
    },[key,saved]);
    await page.route('**/*', async route=>{
      const u = new URL(route.request().url());
      if (u.origin!==base.origin) return route.abort();
      if (u.pathname.endsWith('/assets/visual.js')&&!held) {
        held = true;
        await gate.promise;
      }
      return route.continue();
    });
    await page.goto(new URL(target,base).href,{waitUntil:'commit'});
    await btn.waitFor({state:'visible'});
    await page.waitForFunction(()=>document.readyState==='interactive');
    assert.equal(held,true);
    assert.equal(await btn.getAttribute('data-complete-lesson'),id);
    assert(await btn.isDisabled(),id+' must not accept taps before the handler is installed');
    assert(await page.locator('nav a').first().isEnabled());
    await btn.evaluate(b=>b.click());
    assert.deepEqual(await read(),saved);
    gate.resolve();
    await page.waitForLoadState();
    assert(await btn.isEnabled());
    await btn.tap();
    assert.equal(await btn.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await read(),saved.concat(id));
    await page.goto(new URL(target.split('lessons/')[0]+'index.html',base).href);
    assert((await page.locator('[data-course-progress]').first().innerText()).startsWith('2 / '+total));
    await page.goBack();
    assert.equal(await btn.getAttribute('aria-pressed'),'true');
    await btn.tap();
    assert.deepEqual(await read(),saved);
    assert.deepEqual(errors,[]);
    console.log(width,id,'pending, mark, progress, back and unmark passed');
  } finally {
    gate.resolve();
    await page.close();
  }
}
(async()=>{
  const browser=await launch();
  try {
    for(const width of [320,390])for(const row of cases)await test(browser,width,row);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
