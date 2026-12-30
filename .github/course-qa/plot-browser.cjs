// node .github/course-qa/plot-browser.cjs [site base URL] [JSON report]
// Guard labels inside the canvas, which document.scrollWidth cannot detect.
'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {launch, fs, path} = require('../../learn/algorithms/scripts/test-utils.cjs');
const base = new URL('learn/linear-algebra/', process.argv[2] || pathToFileURL(path.resolve(__dirname,'../..') + path.sep));

function recordLabels(){
  const frames = new WeakMap();
  const proto = CanvasRenderingContext2D.prototype;
  const {clearRect, fillText} = proto;
  proto.clearRect = function(...args) {
    frames.set(this.canvas, []);
    return clearRect.apply(this,args);
  };
  proto.fillText = function(text,x,y,...args) {
    const {actualBoundingBoxLeft:l,actualBoundingBoxRight:r,actualBoundingBoxAscent:a,actualBoundingBoxDescent:d} = this.measureText(text);
    const m = this.getTransform();
    const labels = frames.get(this.canvas) || [];
    // These coordinate planes only apply the pixel ratio transform.
    labels.push({text,left:(x-l)*m.a, right:(x+r)*m.a, top:(y-a)*m.d, bottom:(y+d)*m.d});
    frames.set(this.canvas,labels);
    return fillText.call(this,text,x,y,...args);
  };
  window.checkLabels = (el,required,values) => {
    const labels = frames.get(el) || [];
    const fail = (msg) => {throw new Error(msg + ' inputs ' + JSON.stringify(values));};
    for (const name of required) if(!labels.some(b=>b.text===name)) fail('Missing '+name);
    for(const [i,b] of labels.entries()){
      if(Math.min(b.left,b.top,el.width-b.right,el.height-b.bottom)<-1) fail('Clipped '+b.text);
      for(const c of labels.slice(0,i)){
        const dx=Math.min(b.right,c.right)-Math.max(b.left,c.left);
        const dy=Math.min(b.bottom,c.bottom)-Math.max(b.top,c.top);
        if(dx>2 && dy>2) fail('Overlap '+b.text+' and '+c.text);
      }
    }
  };
}

async function check(browser,width) {
  const page=await browser.newPage({viewport:{width,height:820},deviceScaleFactor:width<500?2:1,locale:'zh-CN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(recordLabels);
  async function load(file) {
    const res=await page.goto(new URL('lessons/'+file+'.html',base).href);
    if(base.protocol!=='file:') assert.equal(res.status(),200);
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  }
  await load('01-vectors-and-transformations');
  const vectors=await page.locator('[data-vector-lab="sum"]').evaluate(lab=>{
    const inputs=['x','y','vx','vy'].map(k=>lab.querySelector('[data-value="'+k+'"]'));
    const canvas=lab.querySelector('canvas');
    const options=Array.from({length:7},(_,i)=>i-3);
    let count=0;
    for(const x of options)for(const y of options)for(const vx of options)for(const vy of options){
      const values=[x,y,vx,vy];
      values.forEach((v,i)=>inputs[i].value=v);
      inputs[0].dispatchEvent(new Event('input',{bubbles:true}));
      window.checkLabels(canvas,['x','y','u','v','u+v'],values);
      count++;
    }
    return count;
  });
  await load('12-svd-least-squares-pseudoinverse');
  const projections=await page.locator('[data-pinv-explorer]').evaluate(lab=>{
    const select=lab.querySelector('[data-pinv-preset]');
    const fields=lab.querySelectorAll('[data-target]');
    let count=0;
    for(const opt of select.options) {
      select.value=opt.value;
      select.dispatchEvent(new Event('change'));
      for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++){
        [x,y].forEach((n,i)=>{fields[i].value=n; fields[i].dispatchEvent(new Event('input'));});
        window.checkLabels(lab.querySelector('[data-pinv-output]'),['投影 p','目标 b'],[opt.value,x,y]);
        count++;
      }
    }
    return count;
  });
  assert.equal(vectors,2401);
  assert.equal(projections,196);
  assert.deepEqual(errors,[]);
  await page.close();
  return {width,vectors,projections};
}
(async()=>{
  const browser=process.env.STUDIO_ENGINE==='webkit'?await require('playwright').webkit.launch():await launch();
  try{
    const report=[];
    for (const width of [320,390,1280]) {
      const result=await check(browser,width);
      report.push(result);
      console.log(result);
    }
    if(process.argv[3]) fs.writeFileSync(process.argv[3],JSON.stringify({base:base.href,version:browser.version(),report},null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
