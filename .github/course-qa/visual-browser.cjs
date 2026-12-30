/* node .github/course-qa/visual-browser.cjs [http://127.0.0.1:PORT/] [json report]
 * Defaults to offline files. No analytics or outside services. Use the existing
 * Playwright installation and COURSE_BROWSER_CHANNEL (msedge or chrome).
 */
'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {launch,fs,path}=require('../../learn/algorithms/scripts/test-utils.cjs');
const {pages,models,run,root}=require('./experiments.cjs');
const webkit=process.env.STUDIO_ENGINE==='webkit';
const base=new URL(process.argv[2]||pathToFileURL(path.dirname(root)+path.sep));
const widths=String(process.env.STUDIO_WIDTHS||'1280,390,320').split(',').map(Number);
const progress={
  'intro-linear-algebra-progress-v1':'["linear-00","linear-04t"]',
  'comp3711h-learning-progress-v1':'["lesson-0001"]'
};
const selected=pages.filter(p=>p.labs.some(l=>new RegExp(process.env.STUDIO_KEY||'.*').test(l.key)));
const read=locator=>locator.evaluate(e=>e.textContent);
const center=locator=>locator.evaluate(async e=>{
  e.scrollIntoView({block:'center',behavior:'instant'});
  await new Promise(resolve=>requestAnimationFrame(resolve));
});
const events=async (page,locator,mobile)=>{
  await center(locator);
  if(mobile)await locator.tap();else await locator.click();
};
async function swipe(session,page,loc){
  await center(loc);
  const old=await page.evaluate(()=>scrollY);
  await page.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(resolve));
    window.scrolled=false;
    document.addEventListener('scrollend',()=>{window.scrolled=true;},{once:true});
  });
  const box=await loc.boundingBox(),x=Math.floor(box.x+box.width*.45),y=Math.floor(box.y+box.height*.62);
  for(let i=0;i<=6;++i)await session.send('Input.dispatchTouchEvent',{
    type:i===0?'touchStart':'touchMove',touchPoints:[{x,y:y-16*i}]
  });
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(start=>scrollY>start+10&&window.scrolled,old,{timeout:3500});
}
async function checkLab(page,mobile,session,lab,realTimer){
  const {id,key,expected}=lab;
  const panel=page.locator('#'+id+'[data-studio="'+key+'"]');
  const sel=s=>panel.locator(s);
  const act=loc=>events(page,loc,mobile);
  const button=op=>sel('[data-vs="'+op+'"]');
  const clock=sel('.vs-steps input'),plot=sel('.vs-diagram svg');
  const compare=async (frame)=>{
    const data=await panel.evaluate(p=>{
      const text=q=>p.querySelector(q).textContent;
      const svg=p.querySelector('.vs-diagram svg');
      return [text('.vs-caption strong'),text('.vs-calc'),text('.vs-note'),
        svg.getAttribute('viewBox'),Array.from(svg.querySelectorAll('text'),t=>t.textContent)];
    });
    const decode=s=>s.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&#39;',"'").replaceAll('&quot;','"').replaceAll('&amp;','&');
    const labels=Array.from(frame.svg.matchAll(/<text [^>]+>(.*?)<\/text>/g),m=>decode(m[1]));
    assert.deepEqual(data,[frame.title,frame.formula,frame.note,'0 0 336 '+frame.height,labels],key);
  };
  assert.equal(await panel.getAttribute('data-ready'),'true',key+' loaded');
  assert.equal(await plot.getAttribute('role'),'img');
  const frames=run(key),first=frames[0];
  await compare(first);
  const reset=async()=>{await act(button('reset'));await compare(first);};
  const model=models[key],params=model.knobs.map(k=>k.start);
  for(const [i,k] of model.knobs.entries()){
    const loc=sel('[data-knob="'+i+'"]');
    if(k.options){
      const next=(k.start+1)%k.options.length;
      if(k.options.length<=3){
        await act(loc.nth(next));
        assert.equal(await loc.nth(next).getAttribute('aria-pressed'),'true');
      } else {
        await loc.selectOption(String(next));
      }
      params[i]=next;
    }else{
      await center(loc);await loc.press(k.start===k.max?'ArrowLeft':'ArrowRight');
      const actual=Number(await loc.inputValue());
      assert(Math.abs(Math.abs(actual-k.start)-k.step)<1e-8,key+' keyboard range');
      params[i]=actual;
    }
    await compare(run(key,...params)[0]);
  }
  await reset();
  const picks={a21:[168,21],l00:[143.25,95.25],l01:[118.5,169.5],l08:[192.75,169.5],l09:[88,140],review:[143.25,70.5]};
  if(model.locate){
    const start=model.knobs.map(k=>k.start);
    const [u,v]=picks[key],changed=model.locate(u,v,start,first);
    assert.ok(changed,key);
    // The CDP swipe is Chromium-only. Keep real touch taps on both engines:
    // WebKit can deliver a "mouse" click after a touch pointerdown.
    if(session){
      await swipe(session,page,plot);
      await compare(first);
      for(const i of Object.keys(changed))assert.equal(+(await sel('[data-knob="'+i+'"]').inputValue()),start[i],key+' swipe changed input');
    }
    await center(plot);
    const box=await plot.boundingBox(),x=box.x+box.width*u/336,y=box.y+box.height*v/first.height;
    if(mobile)await plot.tap({position:{x:x-box.x,y:y-box.y}});
    else {
      await page.mouse.move(model.clickOnly?x:box.x+box.width*.5,model.clickOnly?y:box.y+box.height*.5);
      await page.mouse.down();await page.mouse.move(x,y,{steps:5});await page.mouse.up();
    }
    for(const [idx,val] of Object.entries(changed)){
      assert.equal(+(await sel('[data-knob="'+idx+'"]').inputValue()),val,key+' coordinate');
      start[idx]=val;
    }
    await compare(run(key,...start)[0]);await reset();
  }
  if(frames.length>1){
    await act(button('next'));await compare(frames[1]);
    await act(button('prev'));await compare(first);
    await center(clock);await clock.press('End');await compare(frames.at(-1));
    assert.equal(await read(button('play')),'重播');
    assert(await button('next').isDisabled());
    await act(button('play'));assert.equal(await read(button('play')),'暂停');
    if(realTimer){
      await page.waitForFunction(id=>document.querySelector('#'+id+' .vs-steps input').value!=='0',id,{timeout:8000});
      if(frames.length>2) await act(button('play'));
      assert.equal(await clock.inputValue(),'1');
    }else{
      await act(button('play'));
      assert.equal(await read(button('play')),'播放');
    }
    await clock.press('Home');await compare(first);
  }else assert(!(await clock.isVisible()));
  const q=sel('.vs-check input'),feedback=sel('.vs-check [role=status]');
  await center(q);await q.fill('１／０');await q.press('Enter');
  assert.match(await read(feedback),/分母/);
  await q.fill('99999');await act(sel('.vs-check [type=submit]'));
  assert.equal(await feedback.getAttribute('data-result'),'retry');
  assert((await read(feedback)).includes(await sel('.vs-try').getAttribute('data-hint')));
  for(const d of await sel('.vs-help summary').all())await act(d);
  assert.equal(await sel('.vs-help details[open] p:visible').count(),2);
  await q.fill(expected);await q.press('Enter');
  assert.equal(await feedback.getAttribute('data-result'),'right',key);
  const boxes=await panel.evaluate(p=>{
    const shown=el=>el.getClientRects().length>0;
    const rect=p.getBoundingClientRect();
    const outside=Array.from(p.querySelectorAll('input,button,details[open],select,.vs-caption,svg')).filter(shown)
      .filter(el=>{const b=el.getBoundingClientRect();return b.left<rect.left-1||b.right>rect.right+1;})
      .map(el=>el.outerHTML.slice(0,96));
    const clipped=Array.from(p.querySelectorAll('button,.vs-caption,.vs-note,.vs-calc,details[open],.vs-view,.vs-knobs,.vs-select')).filter(shown)
      .filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.outerHTML.slice(0,96));
    const tooSmall=Array.from(p.querySelectorAll('button,select,summary,input[type=text]')).filter(shown)
      .filter(e=>e.getBoundingClientRect().height<43.5).map(e=>e.textContent);
    return {pageWidth:document.documentElement.scrollWidth,innerWidth,outside,clipped,tooSmall};
  });
  assert(boxes.pageWidth<=boxes.innerWidth+1,key+' viewport overflow '+JSON.stringify(boxes));
  for(const k of ['outside','clipped','tooSmall']) assert.deepEqual(boxes[k],[],key+' '+k);
  await act(sel('.vs-check [type=reset]'));
  assert.equal(await sel('details[open]').count(),0);
  assert.equal(await q.inputValue(),'');
  assert.equal(await read(feedback),'');
  const trial=sel('.vs-forecast input'),answer=sel('.vs-forecast [role=status]'),worked=button('reveal');
  const concealed=async()=>{
    assert.equal(await plot.count(),0,key+' diagram before prediction');
    assert.equal(await sel('.vs-why').isVisible(),false,key+' explanation before prediction');
    assert.equal(await sel('.vs-question').isVisible(),true,key+' independent practice remains available');
    assert.equal(await read(sel('.vs-calc')),'');
    assert.equal(await clock.isVisible(),false);
    assert.equal(await trial.isVisible(),true);
    assert.equal(await trial.inputValue(),'');
    assert.equal(await read(answer),'');
  };
  await act(button('predict'));await concealed();
  await trial.fill('1/0');await trial.press('Enter');
  assert.match(await read(answer),/分母/);
  await trial.fill('−99999');await act(sel('.vs-forecast [type=submit]'));
  const expectedTask=model.predict(frames.at(-1).data,model.knobs.map(k=>k.start),frames);
  assert.equal(await read(sel('.vs-forecast label')),expectedTask.prompt);
  assert.equal(await answer.getAttribute('data-result'),'retry');
  assert((await read(answer)).includes(expectedTask.hint));
  assert.equal(await plot.count(),0);
  await trial.fill(String(expectedTask.answer));await trial.press('Enter');
  assert.equal(await answer.getAttribute('data-result'),'right',key+' prediction');
  assert((await read(answer)).includes(expectedTask.reason));
  assert(await sel('.vs-why').isVisible(),key+' restore explanation');
  await compare(frames[expectedTask.step??frames.length-1]);
  const bounds=await panel.evaluate(p=>[...p.querySelectorAll('.vs-modes,.vs-entry,.vs-forecast,.vs-forecast label,.vs-forecast [role=status]')].map(b=>b.scrollWidth-b.clientWidth));
  assert(Math.max(...bounds)<=2,key+' prediction overflow '+bounds);
  await act(worked);await concealed();
  await act(worked);
  assert.equal(await answer.getAttribute('data-result'),'worked');
  await compare(frames[expectedTask.step??frames.length-1]);
  const knob=model.knobs[0],control=sel('[data-knob="0"]');
  if(knob.options){
    if(knob.options.length<=3)await act(control.nth(params[0]));
    else await control.selectOption(String(params[0]));
  }else await control.press(knob.start===knob.max?'ArrowLeft':'ArrowRight');
  await concealed();
  const changed=[params[0],...model.knobs.slice(1).map(k=>k.start)];
  const changedFrames=run(key,...changed),nextTask=model.predict(changedFrames.at(-1).data,changed,changedFrames);
  assert.equal(await read(sel('.vs-forecast label')),nextTask.prompt);
  await trial.fill(String(nextTask.answer));await trial.press('Enter');
  assert.equal(await answer.getAttribute('data-result'),'right',key+' prediction after change');
  await compare(changedFrames[nextTask.step??changedFrames.length-1]);
  await act(button('reset'));await concealed();
  await act(button('explore'));await compare(first);
  assert(await sel('.vs-why').isVisible(),key+' explanation after reset');
  assert.equal(await trial.isVisible(),false);
  return {key,steps:frames.length,parameters:params.length,clickMap:!!model.locate,
    realTimer:frames.length>1&&realTimer,predict:true,answer:expected,width:boxes.pageWidth};
}

// Watch a real intermediate position, the reattached subtree, and both exits
// from a transition. Fixed horizontal ranks make the in-order invariant visible.
async function checkRotation(page,key){
  const host=page.locator('[data-studio="'+key+'"]');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const record=await host.evaluate(async (host,erase)=>{
    const get=s=>host.querySelector(s);
    const click=op=>get('[data-vs="'+op+'"]').click();
    function set(el,value){el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}
    click('explore');
    set(get('select'),5);
    const step=get('.vs-steps input');
    set(step,erase?4:6);
    const svg=()=>get('.vs-diagram svg');
    const from=erase?8:40,to=erase?7:30;
    const read=()=>{
      const g=get('[data-tree-key="'+from+'"]'),c=g.querySelector('circle');
      const {x,y}=new DOMPoint(+c.getAttribute('cx'),+c.getAttribute('cy')).matrixTransform(g.getCTM());
      return [x,y];
    };
    const samples=[read()];
    click('next');
    const moving=svg().dataset.moving;
    const edge=get('[data-from="'+from+'"][data-to="'+to+'"] polyline');
    const start=performance.now();
    do {
      await new Promise(requestAnimationFrame);
      samples.push(read());
    }while(svg().dataset.moving&&performance.now()-start<3600);
    const settled=!svg().dataset.moving&&!svg().querySelector('[transform],[opacity]');
    click('prev');click('reset');
    const fresh=svg();
    await new Promise(requestAnimationFrame);
    return {moving,settled,dash:edge?.getAttribute('stroke-dasharray'),samples,
      reset:svg()===fresh&&!svg().dataset.moving&&step.value==='0'};
  },key==='erase');
  const {samples}=record;
  assert.equal(record.moving,'true');
  assert.equal(record.dash,'5 3');
  assert(record.settled&&record.reset);
  assert(samples.at(-1)[1]-samples[0][1]>15);
  assert(samples.some(([,y])=>y>samples[0][1]+1&&y<samples.at(-1)[1]-1));
  samples.forEach(([x,y],i)=>{
    assert(Math.abs(x-samples[0][0])<0.05);
    if(i)assert(y>=samples[i-1][1]-.05);
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await host.locator('select').selectOption('5');
  await host.locator('.vs-steps input').evaluate((el,i)=>{
    el.value=i;el.dispatchEvent(new Event('input',{bubbles:true}));
  },key==='erase'?4:6);
  await host.locator('[data-vs=next]').evaluate(e=>e.click());
  assert.equal(await host.locator('[data-moving]').count(),0);
  await host.locator('[data-vs=reset]').evaluate(e=>e.click());
  return {positions:samples.length,middleEdge:true,reducedMotion:true,reset:true};
}
async function checkWidth(browser,width){
  const mobile=width<700;
  const ctx=await browser.newContext({
    viewport:{width,height:mobile?800:945},isMobile:mobile,hasTouch:mobile,
    locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'
  });
  await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    return u.origin===base.origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort();
  });
  await ctx.addInitScript(data=>{
    if(window.top!==window)return;
    for(const [k,v] of Object.entries(data))if(!localStorage.getItem(k))localStorage.setItem(k,v);
  },progress);
  const page=await ctx.newPage(),session=mobile&&!webkit?await ctx.newCDPSession(page):null;
  const errors=[],checks=[];
  page.setDefaultTimeout(5200);
  page.setDefaultNavigationTimeout(45000);
  page.on('pageerror',err=>errors.push(page.url()+' '+err.message));
  page.on('requestfailed',req=>{
    if(new URL(req.url()).origin===base.origin&&['script','stylesheet','document'].includes(req.resourceType())){
      errors.push(req.failure()?.errorText+' '+req.url());
    }
  });
  page.on('response',r=>{
    const u=new URL(r.url());
    if(u.origin!==base.origin)return;
    if(r.status()>=400)errors.push(r.status()+' '+u.pathname);
    if(u.protocol!=='file:'&&/\.(css|js)$/.test(u.pathname)&&!r.headers()['content-type']?.includes(u.pathname.endsWith('.css')?'css':'javascript')) errors.push('MIME '+u.pathname);
  });
  page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_FAILED/.test(m.text()))errors.push(m.text());});
  for(const entry of selected){
    try{
      const response=await page.goto(new URL(entry.url+'#'+entry.labs[0].id,base).href);
      if(base.protocol!=='file:')assert.equal(response.status(),200);
      assert.equal(await page.locator('[data-studio][data-ready=true]').count(),entry.labs.length);
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      for(const lab of entry.labs){
        const timer=process.env.STUDIO_TIMERS==='all'||['a01','l04','knots','seams'].includes(lab.key);
        const record=await checkLab(page,mobile,session,lab,timer);
        if(['rotations','erase'].includes(lab.key))record.rotation=await checkRotation(page,lab.key);
        checks.push({page:entry.url,...record});
      }
      const stored=await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(progress));
      assert.deepEqual(stored,progress);
    }catch(e){
      const message=width+' '+entry.url+' '+e.message+' '+e.stack.split('\n').find(s=>s.includes('visual-browser.cjs'));
      errors.push(message);console.error(message.slice(0,550));
    }
  }
  await ctx.close();
  console.log(width,checks.length,'labs tested in',selected.length,'pages;',errors.length,'errors');
  return {width,checks,errors};
}
(async()=>{
  const browser=webkit?await require('playwright').webkit.launch():await launch();
  try {
    const version=browser.version(),report=await Promise.all(widths.map(w=>checkWidth(browser,w)));
    if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({version,base:String(base),report},null,2));
    for(const r of report)assert.deepEqual([...new Set(r.errors)],[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
