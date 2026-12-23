// With Playwright on the Node path: node learn/monad/tests/browser.cjs
// COURSE_BROWSER_CHANNEL or COURSE_BROWSER_PATH can select a different Chromium installation.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const lesson = pathToFileURL(path.resolve(__dirname, '../index.html')).href;

async function check(browser, width) {
  const mobile = width < 700;
  const page = await browser.newPage({
    viewport:{width, height:840}, isMobile:mobile, hasTouch:mobile, locale:'zh-CN', offline:true
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if(m.type()==='error') errors.push(m.text()); });
  page.setDefaultTimeout(6000);
  const at = s => page.locator(s);
  const click = s => mobile ? at(s).tap() : at(s).click();
  const value = s => at(s).innerText();
  const hidden = async s => assert.ok(await at(s).isHidden(),s);
  const ok = async (s,expected) => assert.equal(await at(s).getAttribute('data-ok'),String(expected),s);
  await page.goto(lesson);
  assert.equal(await at('details[open]').count(),0);
  await at('#lookup').press('Enter');
  assert.equal(await at('#glossary dt:visible').count(),9);
  await page.keyboard.press('Escape');
  await hidden('#glossary');

  await at('#operation').selectOption('sub');
  assert.match(await value('#tree-eval'),/= 7/);
  await click('#tree-next');
  assert.match(await value('#tree-eval'),/= 5/);
  await at('#tree-inputs input').first().fill('');
  await hidden('#tree-board');
  await click('#tree-reset');
  assert.equal(await at('#tree .root text').textContent(),'abcd');

  await click('#in-step');
  assert.equal(await value('#in-result strong'),'[[a,b,c],[d]]');
  assert.equal(await value('#out-result'),'');
  await click('#out-step');
  assert.equal(await value('#out-result strong'),'[[a,b],[c],[d]]');
  assert.equal(await value('#path-result'),'');
  await click('#join');
  assert.equal((await value('#path-result')).split('[a,b,c,d]').length,3);
  await click('[data-sample="2"]');
  assert.equal(await value('#path-result'),'');
  await click('#join');
  assert.equal(await value('#in-result strong'),'[[],[]]');
  assert.equal(await value('#out-result strong'),'[[]]');
  await click('[data-unit="1"]');
  assert.equal(await value('#unit-in'),'[] → [] → []');
  assert.equal(await value('#unit-out'),'[] → [[]] → []');

  await click('[data-case="1"]');
  for (let step=0; step<3; step++) await click('#walk-next');
  assert.equal(await value('#walk-output li:last-child span'),'[b,a]');
  await click('#walk-reset');
  assert.equal(await at('#walk-output li').count(),1);
  for(const n of [0,1,2]) {
    await click('[data-nat="'+n+'"]');
    assert.equal(await at('[data-square]:visible').getAttribute('data-square'),String(n));
  }
  await click('#probe-hint');
  await ok('#probe-result','hint');
  for(const [id,answer] of [['z',1],['y',2],['x',3]]) {
    await at('#pick-'+id).selectOption(String(answer));
    await hidden('#probe-result');
    await click('#probe-check');
    await ok('#probe-result',id==='x');
  }
  await click('#probe-reset');
  await hidden('#probe-result');

  await click('[data-vote="diff"]');
  await ok('#tag-result',false);
  await click('#tag-retry');
  await hidden('#tag-result');
  await at('#tag-p').selectOption('a');
  await click('[data-vote="diff"]');
  await ok('#tag-result',true);
  await click('#enumerate');
  assert.match(await value('#all-tags'),/不等 8 组/);
  await click('[data-table="good"]');
  await hidden('#tag-result');
  await hidden('#all-tags');
  await click('#enumerate');
  assert.match(await value('#all-tags'),/相等 27 组/);
  await click('#tag-reset');
  assert.equal(await at('#tag-p').inputValue(),'e');
  await click('#probability summary');
  await at('#pr-p').press('Home');
  await at('#pr-u').press('End');
  assert.match(await value('#pr-inside'),/30\.0%/);
  assert.match(await value('#pr-outside'),/30\.0%/);

  await at('[name="left"]').fill('6');
  await at('[name="right"]').fill('9');
  await click('#average .primary');
  assert.match(await value('#average .feedback'),/颠倒/);
  await at('[name="left"]').fill('９');
  await at('[name="right"]').fill('6');
  await at('[name="right"]').press('Enter');
  await ok('#average .feedback',true);
  for(const [key,answer] of [['inner','3'],['outer','4'],['letters','uvuv']])
    await at('[name="'+key+'"]').fill(answer);
  await click('#lengths .primary');
  await ok('#lengths .feedback',true);

  const layout = await page.evaluate(()=>{
    document.querySelectorAll('details').forEach(d=>d.open=true);
    const elements = Array.from(document.querySelectorAll('body *'));
    const split = Array.from(document.querySelectorAll('.route-line')).filter(line=>{
      const row = [...line.querySelectorAll(':scope > span:not(.arrow)')];
      return getComputedStyle(line).flexDirection==='row' &&
        new Set(row.map(n=>Math.round(n.getBoundingClientRect().top))).size !== 1;
    });
    return {
      scrollWidth:document.documentElement.scrollWidth,
      overflow:elements.filter(e=>e.clientWidth && !e.closest('svg') && e.scrollWidth>e.clientWidth+2)
        .map(e=>e.id || e.className || e.tagName),
      splitArrows:split.map(el=>el.textContent)
    };
  });
  assert.deepEqual(layout,{scrollWidth:width,overflow:[],splitArrows:[]});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Monad interactions and layout passed at',width);
}

(async()=>{
  const browser=await chromium.launch(process.env.COURSE_BROWSER_PATH
    ? {executablePath:process.env.COURSE_BROWSER_PATH}
    : {channel:process.env.COURSE_BROWSER_CHANNEL || 'msedge'});
  try {
    for(const w of [1280,550,390,320]) await check(browser,w);
    const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:720}});
    await plain.goto(lesson);
    assert.equal(await plain.locator('button:visible,input:visible,select:visible').count(),0);
    assert.equal(await plain.locator('#notation-page dt:visible').count(),9);
    assert.equal(await plain.locator('.exercise .solution summary:visible').count(),5);
    await plain.locator('#probability summary').click();
    assert.equal(await plain.evaluate(()=>document.documentElement.scrollWidth),320);
    await plain.close();
    console.log('Paper alternatives passed without JavaScript');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
