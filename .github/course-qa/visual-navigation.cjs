/* Run with node .github/course-qa/visual-navigation.cjs [local URL] [report.json].
 * Check real links, fragment landing and the non-script reading path. */
'use strict';
const {pathToFileURL}=require('node:url');
const {launch,fs,path}=require('../../learn/algorithms/scripts/test-utils.cjs');
const {pages,root}=require('./experiments.cjs');
const assert=require('node:assert/strict');
const base=new URL(process.argv[2]||pathToFileURL(path.dirname(root)+path.sep));
const resolve=url=>new URL(url,base).href;
const index='learn/experiments.html';
const catalog=resolve(index);
const courses={algorithms:['algorithms',33],linear:['linear-algebra',16],knots:['knot-theory',4],monad:['monad',4]};
const total=Object.values(courses).reduce((n,[,count])=>n+count,0);
const progress={'intro-linear-algebra-progress-v1':'["linear-00","linear-04t","other"]','comp3711h-learning-progress-v1':'["lesson-0001","other"]'};
const positions=async (page,enabled)=>page.evaluate(async allowAnimation=>{
  await document.fonts.ready;
  if(allowAnimation)await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const target=document.getElementById(location.hash.substring(1));
  const heading=target?.querySelector('.vs-heading, h2')||target;
  const bar=document.querySelector('.course-nav,.topbar');
  const edge=bar&&['sticky','fixed'].includes(getComputedStyle(bar).position)?Math.max(0,bar.getBoundingClientRect().bottom):0;
  return {edge,top:heading?.getBoundingClientRect().top,at:target?.getBoundingClientRect().top,width:document.documentElement.scrollWidth,key:target?.dataset.studio};
},enabled);
async function cycle(browser,width,enabled){
  const small=width<700;
  const ctx=await browser.newContext({viewport:{width,height:small?740:900},isMobile:small,hasTouch:small,locale:'zh-CN',
    reducedMotion:'reduce',javaScriptEnabled:enabled,serviceWorkers:'block'});
  const page=await ctx.newPage();
  await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    return u.origin===base.origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort();
  });
  if(enabled)await ctx.addInitScript(entries=>{
    if(window.top!==window||!['http:','https:','file:'].includes(location.protocol))return;
    for(const [k,v] of Object.entries(entries))if(!localStorage.getItem(k))localStorage.setItem(k,v);
  },progress);
  page.setDefaultTimeout(6500);
  const errors=[],links=[],coursesVisited=[];
  page.on('pageerror',e=>errors.push([page.url(),e.message,e.stack?.slice(0,190)]));
  page.on('requestfailed',req=>{
    if(new URL(req.url()).origin===base.origin&&['script','stylesheet','document'].includes(req.resourceType())){
      errors.push(req.failure()?.errorText+' '+req.url());
    }
  });
  page.on('response',r=>{if(new URL(r.url()).origin===base.origin&&r.status()>=400)errors.push(r.status()+' '+r.url());});
  const visit=async u=>{
    const res=await page.goto(resolve(u));
    if(base.protocol!=='file:')assert.equal(res?.status(),200,u);
  };
  const click=async locator=>{
    await locator.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
    if(small)await locator.tap();else await locator.click();
  };
  const follow=async (locator,url)=>{
    await click(locator);
    await page.waitForURL(url);
    await page.waitForLoadState();
    const pos=await positions(page,enabled);
    if(new URL(url).hash && !(pos.top>=pos.edge-2&&pos.top<=(small?680:860)))errors.push([url,pos]);
    if(pos.width>width+1)errors.push(['overflow',url,pos.width]);
    return pos;
  };
  try{
    await visit('index.html#learning');
    await follow(page.locator('#learning a[href="learn/experiments.html"]'),catalog);
    const all=page.locator('main section li a');
    assert.equal(await all.count(),total);
    const ids=await all.evaluateAll(ls=>ls.map(a=>a.href));
    assert.equal(new Set(ids).size,total);
    const expected=new Map(pages.flatMap(p=>p.labs.map(({id,key})=>[resolve(p.url+'#'+id),key])));
    assert.deepEqual(new Set(ids),new Set(expected.keys()));
    const search=page.locator('#query');
    if(enabled){
      for(const [text,count] of Object.entries({'AVL':5,'线代 04T':1,'线性代数 第4课':2,'comp3711h':33,
        'COMP3711H 08B':4,'课件不存在':0,'范畴论':4,'纽结':4,'Bellman Ford':1,'ＳＶＤ':1,'算法 1':1})){
        await search.fill(text);
        assert.equal(await page.locator('main li:visible').count(),count,text);
      }
      await click(page.locator('#clear'));
      assert.equal(await page.locator('main li:visible').count(),total);
    }else assert.equal(await search.isVisible(),false);
    for(const [id,[course,count]] of Object.entries(courses)){
      const section=page.locator('#'+id);
      if(enabled)await search.fill('不在本页');
      await follow(page.locator('.subjects a[href="#'+id+'"]'),catalog+'#'+id);
      assert.equal(await section.locator('li:visible').count(),count);
      await follow(section.locator('.head a'),resolve('learn/'+course+'/index.html'));
      if(enabled&&['algorithms','linear'].includes(id)){
        assert.match(await page.locator('[data-course-progress]').first().innerText(),id==='linear'?/2\s*\/\s*13/:/1\s*\/\s*24/);
      }
      await follow(page.locator('a[href$="experiments.html#'+id+'"]').first(),catalog+'#'+id);
      coursesVisited.push(id);
    }
    for(let i=0;i<ids.length;i++){
      try{
        const pos=await follow(all.nth(i),ids[i]);
        const key=expected.get(ids[i]);
        assert.equal(pos.key,key);
        const lab=page.locator('[data-studio="'+key+'"]');
        if(enabled){
          assert.equal(await lab.getAttribute('data-ready'),'true');
          assert.equal(await lab.locator('.vs-diagram svg').count(),1);
          await click(lab.locator('[data-vs=predict]'));
          assert.equal(await lab.locator('.vs-forecast input').isVisible(),true);
          if(/^a\d+$/.test(key)){
            assert(await lab.evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('[data-activity=transfer]'))&Node.DOCUMENT_POSITION_PRECEDING)));
            await click(lab.locator('.vs-skip'));
            await page.waitForURL(ids[i].split('#')[0]+'#course-next');
            assert.ok(await page.locator('#course-next').evaluate(e=>e.getBoundingClientRect().top<innerHeight));
          }
        }else{
          assert.equal(await lab.locator('svg').count(),0);
          const answers=lab.locator('.vs-help details');
          for(const detail of await answers.all())await click(detail.locator('summary'));
          assert.equal(await lab.locator('details[open] p:visible').count(),2);
        }
        links.push(pos);
      }catch(e){errors.push([ids[i],e.message.slice(0,220)]);console.error(width,ids[i],e.message.slice(0,160));}
      await visit(index);
    }
    if(enabled)assert.deepEqual(await page.evaluate(entries=>Object.fromEntries(Object.keys(entries).map(k=>[k,localStorage.getItem(k)])),progress),progress);
    console.log(`${width}px ${enabled?'scripts':'no JS'}: ${links.length} links, ${coursesVisited.length} round trips, ${errors.length} errors`);
    if(errors.length)console.log(JSON.stringify(errors.slice(0,5)));
    return {width,enabled,coursesVisited,links,errors};
  }finally{await ctx.close();}
}
(async()=>{
  const browser=await launch();
  try{
    const settings=process.env.STUDIO_WIDTHS?process.env.STUDIO_WIDTHS.split(',').map(i=>[+i,true]):[[1280,true],[390,true],[320,true],[320,false]];
    const report=await Promise.all(settings.map(args=>cycle(browser,...args)));
    if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({version:browser.version(),base:String(base),report},null,2));
    for(const r of report){assert.equal(r.links.length,total);assert.equal(r.errors.length,0);}
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
