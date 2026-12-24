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

  await reviewSteps(page,mobile);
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

async function checkMotion(page,mobile,capture) {
  const at=s=>page.locator('#merge-'+s);
  const click=s=>mobile?at(s).tap():at(s).click();
  const seek=at('seek'), play=at('play');
  const pos=async()=>Number(await seek.inputValue());
  const expr=async()=>(await at('expression').textContent()).replace(/\s/g,'');
  const playing=async()=>await play.getAttribute('data-playing')==='true';
  const stopped=()=>page.waitForFunction(()=>document.querySelector('#merge-play').dataset.playing==='false');
  const frozen=async()=>{
    const state=async()=>[await pos(),await at('tree').innerHTML(),await expr()];
    const held=await state();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.deepEqual(await state(),held);
  };
  await page.emulateMedia({reducedMotion:'no-preference'});
  await click('example');
  assert.equal(await pos(),0);
  assert.equal(await seek.getAttribute('max'),'900');
  await at('speed').selectOption('2');
  await click('play');
  await page.waitForFunction(()=>document.querySelector('#merge-seek').valueAsNumber>=35);
  await click('play');
  assert.ok(!await playing() && await pos()>0 && await pos()<900);
  await frozen();
  await play.press('Enter');
  assert.ok(await playing());
  await click('reset');
  assert.equal(await pos(),0);
  assert.ok(!await playing());
  await seek.fill('58');
  const growth=await at('tree .growing').first().evaluate(n=>[Number(n.style.strokeDashoffset),n.getTotalLength()]);
  assert.ok(growth[0]<0 && growth[0]>-growth[1]);
  await seek.fill('400');
  const original=await at('tree .attach').getAttribute('x1');
  const leaves=()=>at('tree .seed circle').evaluateAll(ns=>ns.map(n=>[n.cx.baseVal.value,n.cy.baseVal.value]));
  const starts=await leaves();
  await seek.fill('462');
  const middle=Number(await at('tree .attach').getAttribute('x1'));
  assert.ok(middle<Number(original));
  assert.deepEqual(await leaves(),starts);
  assert.match(await at('action').textContent(),/\(bc\).*P/);
  assert.equal(await at('tree .pin').getAttribute('opacity'),'1');
  assert.equal(await expr(),'(a((bc)(de)))');
  await capture('tree-motion','#merge-lab');
  await seek.press('ArrowLeft');
  assert.equal(await pos(),461);
  await click('back');
  assert.equal(await pos(),400);
  await click('next');
  await stopped();
  assert.equal(await pos(),500);
  assert.equal(await expr(),'((a(bc))(de))');
  assert.ok(middle>Number(await at('tree .attach').getAttribute('x1')));
  await seek.fill('865');
  await click('play');
  await stopped();
  assert.equal(await pos(),900);
  assert.equal(await expr(),'((((ab)c)d)e)');
  assert.deepEqual(await leaves(),starts);
  await click('play');
  assert.ok(await playing() && await pos()<200);
  await click('free');
  assert.ok(!await playing() && await play.isDisabled());
  for(let i=0;i<4;i++)await click('options button:last-child');
  assert.equal(await expr(),'(a(b(c(de))))');
  assert.equal(await play.textContent(),'回放全程');
  await click('play');
  assert.ok(await pos()<100);
  await page.waitForFunction(()=>document.querySelector('#merge-seek').valueAsNumber>=100);
  await click('play');
  assert.equal(await expr(),'abc(de)');
  await seek.fill('400');
  assert.equal(await expr(),'(a(b(c(de))))','seeking must preserve the student’s choices');
  await seek.fill('100');
  await click('options button:first-child');
  assert.equal(await expr(),'(ab)c(de)');
  assert.equal(await seek.getAttribute('max'),'200');
  await seek.press('Home');
  assert.equal(await expr(),'abcde');
  await seek.press('End');
  assert.equal(await expr(),'(ab)c(de)');
  await click('example');
  await at('speed').selectOption('1');
  // Reduced motion should also allow all manual steps without waiting.
  await page.emulateMedia({reducedMotion:'reduce'});
  await seek.fill('462');
  assert.equal(await at('tree .pin').getAttribute('opacity'),'0');
  assert.equal(await at('tree .attach').getAttribute('x1'),original);
  await click('reset');
}

async function checkMerges(page,mobile,capture) {
  const at=s=>page.locator(s);
  const click=s=>mobile ? at(s).tap() : at(s).click();
  const expression=async()=>(await at('#merge-expression').textContent()).replace(/\s/g,'');
  const mark=async(s,v)=>assert.equal(await at(s+' .feedback').getAttribute('data-ok'),String(v));
  await click('#star-example > summary');
  for(const k of [-1,0,1,2]) {
    await at('#star-k').selectOption(String(k));
    for(const c of [0,1,-2]){
      await at('#star-c').selectOption(String(c));
      const out=await at('#star-output .m').allTextContents();
      assert.deepEqual(out.map(t=>Number(t.split(' = ')[1].replace('−','-'))),[2+3*k+k*k*c,2+3*k+k*c]);
      assert.equal((await at('#star-output .aside').innerText()).includes('反例'), k!==1 && k!==0 && c!==0);
    }
  }
  await at('#star-c').selectOption('1');
  for(const [value,expected] of [['',false],['2',false],['1',false],['０，１',true]]) {
    await at('#star-test input').fill(value);
    assert.ok(await at('#star-test .feedback').isHidden());
    await at('#star-test input').press('Enter');
    await mark('#star-test',expected);
  }
  await capture('parameter','#star-example');
  await click('#star-test [type=reset]');
  assert.ok(await at('#star-test .feedback').isHidden());
  await click('#star-example > summary');

  await checkMotion(page,mobile,capture);
  await click('#merge-reset');
  assert.ok(await at('#merge-back').isDisabled());
  const stages=['abcde','a(bc)de','a(bc)(de)','a((bc)(de))','(a((bc)(de)))',
    '((a(bc))(de))','((a(bc))(de))','(((a(bc))d)e)','(((a(bc))d)e)','((((ab)c)d)e)'];
  for(const [i,expr] of stages.entries()) {
    if(i)await click('#merge-next');
    assert.equal(await expression(),expr);
    assert.equal(await at('#merge-tree .joint').count(),Math.min(4,i));
    assert.equal(await at('#merge-tree .preview circle').count(),i<4?1:0);
    const card=await at('#merge-next').boundingBox();
    assert.ok(card.height<49 && card.height>=44,'step button should fit one row');
    if(i===4 || i===5) {
      assert.deepEqual(await at('#merge-caption .block-key span').allTextContents(),['P = a','R = (bc)','S = (de)']);
      assert.deepEqual(await at('#merge-expression span').allTextContents(),['a','(bc)','(de)']);
      await capture(i===4?'tree-before':'tree-after','#merge-lab');
    }
    if (i===7) assert.match(await at('#merge-caption').innerText(),/只看左边/);
  }
  assert.ok(await at('#merge-next').isDisabled());
  await at('#merge-back').press('Enter');
  assert.equal(await expression(),stages[8]);
  await click('#merge-free');
  assert.equal(await at('#merge-options button').count(),4);
  await at('#merge-options button').last().press('Enter');
  assert.equal(await expression(),'abc(de)');
  await click('#merge-back');
  assert.equal(await expression(),'abcde');
  for(let n=0;n<4;n++) await click('#merge-options button:first-child');
  assert.ok(await at('#merge-next').isDisabled());
  assert.match(await at('#merge-caption').innerText(),/无需换括号/);
  await click('#merge-reset');
  for(let n=0;n<4;n++) await click('#merge-options button:last-child');
  assert.equal(await expression(),'(a(b(c(de))))');
  for(let n=0;n<5;n++) await click('#merge-next');
  assert.equal(await expression(),stages.at(-1));
  // Traverse each of the 4 × 3 × 2 × 1 histories, including independent
  // merges that produce the same tree. Inspect the whole SVG after each click.
  const audit=await page.evaluate(()=>{
    const trees=new Set(), problems=[];
    const q=s=>document.querySelector('#merge-lab '+s);
    const expression=()=>q('#merge-expression').textContent.replace(/\s/g,'');
    let count=0;
    function inspect() {
      const svg=q('#merge-tree');
      const leaves=Array.from(svg.querySelectorAll('.seed text'),t=>t.textContent).join('');
      if (leaves!=='abcde') problems.push(leaves);
      for(const node of svg.querySelectorAll('text,circle')) {
        const box=node.getBBox();
        if(box.x<0 || box.y<0 || box.x+box.width>320 || box.y+box.height>222) problems.push(node.outerHTML);
      }
      for(const node of q('#merge-controls').querySelectorAll('button')) {
        if(node.offsetWidth && (node.scrollWidth>node.clientWidth+1 || node.offsetHeight<44 || node.offsetHeight>49)) problems.push(node.textContent);
      }
      for(const node of [q('#merge-expression'),q('#merge-controls'),q('#merge-caption')]) {
        if(node.scrollWidth>node.clientWidth+1)problems.push(node.id);
      }
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      q('#merge-reset').click();
      for(const index of [i,j,k,0]) {
        const b=q('#merge-options').children[index];
        b.focus({preventScroll:true});inspect();b.click();
      }
      trees.add(expression());count++;inspect();
      let clicks=0;
      while(!q('#merge-next').disabled && clicks<24) {q('#merge-next').click();clicks++;inspect();}
      if(expression()!=='((((ab)c)d)e)' || clicks>=24) problems.push(expression());
    }
    return {trees:trees.size,count,problems:[...new Set(problems)]};
  });
  assert.deepEqual(audit,{trees:14,count:24,problems:[]});
  await click('#merge-example');
  assert.equal(await expression(),'abcde');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await click('#composition-practice > summary');
  for (const [gf,hg,hgf,ok] of [['5','16','36',false],['6','36','36',false],['6','16','16',false],['６','１６','３６',true]]) {
    for (const [k,v] of Object.entries({gf,hg,hgf}))await at('#function-test [name='+k+']').fill(v);
    assert.ok(await at('#function-test .feedback').isHidden());
    await click('#function-test .primary');
    await mark('#function-test',ok);
  }
  await capture('composition-check','#composition-practice');
  await click('#function-test [type=reset]');
  assert.ok(await at('#function-test .feedback').isHidden());
  await click('#composition-practice > summary');
}

// Also used on the published page and on the standalone HTML.
async function reviewSteps(page, mobile, capture = async()=>{}) {
  const at=s=>page.locator(s);
  const click=s=>mobile ? at(s).tap() : at(s).click();
  const value=async s=>(await at(s).textContent()).replace(/\s/g,'');
  const seen=async (s,ok)=>assert.equal(await at(s).getAttribute('data-ok'),String(ok),s);
  const clear=async s=>assert.ok(await at(s).isHidden(),s);

  await checkMerges(page,mobile,capture);
  for(const link of await at('.section-links a').all()) {
    const href=await link.getAttribute('href');
    if(mobile) await link.tap(); else await link.click();
    assert.ok(page.url().endsWith(href));
    const y=await at(href).evaluate(node=>node.getBoundingClientRect().top);
    const bar=await at('.topbar').evaluate(n=>n.offsetHeight);
    assert.ok(y>=bar-1 && y<150,href+' should open below the navigation');
  }
  assert.deepEqual(await at('#proof-square svg .edge text').allTextContents(),['T(μW)','μTW','μW','μW']);
  for(const id of ['#naturality','#associativity']) {
    for(const route of ['across','below','both']) {
      const selector=id+' [data-path="'+route+'"]';
      await click(selector);
      assert.equal(await at(selector).getAttribute('aria-pressed'),'true');
      assert.equal(await at(id+' [aria-pressed="true"]').count(),1);
      assert.equal(await at(id).getAttribute('data-trace'),route);
      const lit=await at(id+' svg .edge').evaluateAll(legs=>legs.map(leg=>Number(getComputedStyle(leg).opacity)===1));
      assert.deepEqual(lit,[route!=='below',route!=='across',route!=='below',route!=='across']);
      if(id==='#associativity' && route!=='both') {
        const words=await at(id+' .trace-note .list').allTextContents();
        assert.deepEqual(words,[route==='across'?'[[a,b,c],[d]]':'[[a,b],[c],[d]]','[a,b,c,d]']);
      }
      if(route==='below') await capture('trace'+id.slice(1),id);
    }
  }
  await click('[data-sample="3"]');
  assert.equal(await value('#in-result'),'');
  await click('#join');
  assert.equal(await value('#in-result strong'),'[[a,b],[]]');
  assert.equal(await value('#out-result strong'),'[[a],[b]]');
  assert.match(await value('#path-result'),/两项/);
  await click('#paths-reset');
  assert.equal(await value('#out-result'),'');
  const chunks = at('#middle-start .cluster');
  assert.equal(await chunks.count(),3);
  assert.deepEqual(await chunks.allTextContents(),['[[[a], [b]],','[],','[[c,a]]]']);
  assert.ok(await chunks.evaluateAll(nodes=>nodes.every(n=>n.getClientRects().length===1)));
  const middle='#middle-words', answer=middle+' .feedback';
  for(const [inner,outer,msg] of [
    ['a b ca','ab 0 ca',/颠倒/],['ab ca','a b ca',/漏了空词/],['ab 0 ca','a b 0 ca',/多出了空词/],
    ['abca','a b ca',/到底/],['a','b',/次序/],['［［ａ，ｂ］，［］，［ｃ，ａ］］','a b ca',/都对/]
  ]) {
    await at(middle+' [name=grouped]').fill(inner);
    await at(middle+' [name=ungrouped]').fill(outer);
    await clear(answer);
    await at(middle+' [name=ungrouped]').press('Enter');
    assert.match(await value(answer),msg);
  }
  await seen(answer,true);
  await capture('two-lists','#middle-practice');
  await click(middle+' [type=reset]');
  await clear(answer);
  assert.equal(await at(middle+' [name=grouped]').inputValue(),'');
  await at(middle+' [name=grouped]').fill('ab 0 ca');
  await at(middle+' [name=ungrouped]').fill('[[a],[b],[c,a]]');
  await click(middle+' .primary');
  await seen(answer,true);
  await click('#computation>summary');
  await at('#apply-rules [name=words]').fill('ac 0 ac b');
  await at('#apply-rules [name=word]').fill('ac0acb');
  await click('#apply-rules .primary');
  await seen('#apply-rules .feedback',false);
  assert.match(await value('#apply-rules .feedback'),/空词/);
  await at('#apply-rules [name=word]').fill('acacb');
  await clear('#apply-rules .feedback');
  await click('#apply-rules .primary');
  await seen('#apply-rules .feedback',true);
  await capture('kleisli-hand','#computation');
  await click('#apply-rules [type=reset]');
  await clear('#apply-rules .feedback');
  await click('#computation>summary');
  for(const [branch,second,third] of [
    ['inner','[[[a,b],[c]],[[d]]]','[[a,b,c],[d]]'],
    ['direct','[r,s,t]','[[a,b],[c],[d]]'],
    ['outer','[[[a,b],[c]],[[d]]]','[[a,b],[c],[d]]']
  ]) {
    await click('[data-branch="'+branch+'"]');
    const rows='#branch-steps .list';
    assert.equal(await at(rows).count(),1);
    assert.equal(await value(rows),'[[r,s],[t]]');
    for(const expected of [second,third,'[a,b,c,d]']) {
      await click('#branch-next');
      assert.equal(await value('#branch-steps>div:last-child .list'),expected);
    }
    assert.ok(await at('#branch-next').isDisabled());
    if(branch==='outer') await capture('three-arrows','#substitute');
    await click('#branch-back');
    assert.equal(await at(rows).count(),3);
  }
  await click('#branch-reset');
  assert.ok(await at('#branch-back').isDisabled());
  assert.equal(await at('#branch-steps .list').count(),1);
  const first='#natural-form [name=first]', last='#natural-form [name=last]', result='#natural-form .feedback';
  for(const a of ['k','T','T2']) for(const b of ['single','left','right']) {
    await at(first).selectOption(a);
    await at(last).selectOption(b);
    await clear(result);
    await click('#natural-form .primary');
    await seen(result,a==='T2' && b==='right');
    if(a==='T2' && b==='left') {
      assert.match(await value(result),/类型确实接得上/);
      await capture('wrong-edge','#natural-practice');
    }
  }
  assert.match(await value('#natural-read'),/μTQ∘T²\(k\)$/);
  await click('#natural-form [type=reset]');
  assert.equal(await at(first).inputValue(),'');
  assert.match(await value('#natural-read'),/□∘□$/);
  await clear(result);

  await click('#probe-reset');
  await click('#probe-hint');await click('#probe-hint');
  await at('#pick-z').selectOption('0');await click('#probe-hint');
  assert.match(await value('#probe-result'),/先看h/);
  await click('#probe-reset');
  await at('#probe-proof summary').press('Enter');
  assert.ok(await at('#probe-proof .formulae').isVisible());
  await at('#probe-proof summary').press('Enter');
  await clear('#probe-proof .formulae');
  await at('#lengths [name=inner]').fill('3');
  await at('#lengths [name=outer]').fill('4');
  await at('#lengths [name=letters]').fill('[[u],[v,u,v]]');
  await click('#lengths .primary');
  await seen('#lengths .feedback',false);
  assert.match(await value('#lengths .feedback'),/分组/);

  // Inspect the actual scaled SVG text bounds, including nested subscripts.
  const clipped=await page.evaluate(()=>{
    const bad=[];
    for(const group of document.querySelectorAll('.square svg,.triangle svg')) {
      if(!group.getClientRects().length) continue;
      const {width,height}=group.viewBox.baseVal;
      for(const label of group.querySelectorAll('text')) {
        const r=label.getBBox();
        if(r.x<-.2 || r.y<-.2 || r.x+r.width>width+.2 || r.y+r.height>height+.2) bad.push(label.textContent);
      }
    }
    return bad;
  });
  assert.deepEqual(clipped,[]);
}

module.exports = {reviewSteps};

if(require.main===module) (async()=>{
  const browser=await chromium.launch(process.env.COURSE_BROWSER_PATH
    ? {executablePath:process.env.COURSE_BROWSER_PATH}
    : {channel:process.env.COURSE_BROWSER_CHANNEL || 'msedge'});
  try {
    for(const w of [1280,550,390,320]) await check(browser,w);
    const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:720}});
    await plain.goto(lesson);
    assert.equal(await plain.locator('button:visible,input:visible,select:visible').count(),0);
    assert.equal(await plain.locator('#merging .paper-trees svg:visible,#merging .tree-proof-key svg:visible').count(),2);
    assert.ok(await plain.locator('.tree-film').isVisible());
    assert.equal(await plain.locator('#functions .composition-steps>div:visible').count(),2);
    assert.equal(await plain.locator('#notation-page dt:visible').count(),9);
    assert.equal(await plain.locator('.exercise .solution summary:visible').count(),5);
    await plain.locator('#probability summary').click();
    assert.equal(await plain.evaluate(()=>document.documentElement.scrollWidth),320);
    await plain.close();
    console.log('Paper alternatives passed without JavaScript');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
