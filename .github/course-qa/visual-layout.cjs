/* node .github/course-qa/visual-layout.cjs [optional-summary.json]
 * Enumerate all finite inputs. This checks SVG geometry, not just HTML overflow.
 * The real lesson pages and controls are exercised by visual-browser.cjs. */
'use strict';
const assert=require('node:assert/strict');
const {launch,fs,path}=require('../../learn/algorithms/scripts/test-utils.cjs');
const {models,combinations,root,run}=require('./experiments.cjs');

function inspect(batch){
  const stage=document.querySelector('.vs-diagram'),issues=[];
  stage.innerHTML=batch.map(f=>'<svg viewBox="0 0 336 '+f.height+'" width="336" height="'+f.height+'">'+f.svg+'</svg>').join('');
  [...stage.children].forEach((svg,i)=>{
    const {params,step,height}=batch[i];
    const report=(kind,...what)=>issues.push({params,step,kind,what});
    const outside=(b,tol)=>b.x < -tol||b.y < -tol||b.x+b.width>336+tol||b.y+b.height>height+tol;
    if(outside(svg.getBBox(),1))report('drawing outside viewBox');
    const cells=[...svg.querySelectorAll('text')].map(t=>({s:t.textContent,b:t.getBBox(),prev:t.previousElementSibling}));
    for(let j=0;j<cells.length;j++){
      const {s,b,prev}=cells[j];
      if(outside(b,.1))report('label outside viewBox',s);
      if(prev&&['rect','circle'].includes(prev.localName)){
        const a=prev.getBBox();
        if(Math.abs(a.x+a.width/2-b.x-b.width/2)<1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<3.5&&b.width>a.width-2)
          report('crowded cell',s,b.width,a.width);
      }
      for(let k=0;k<j;k++){
        const a=cells[k].b;
        const dx=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
        const dy=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
        // Allow only the narrow vertical overlap of line-box margins.
        if(dx>0&&dy>Math.min(a.height,b.height)*.19)report('labels overlap',s,cells[k].s,dx,dy);
      }
    }
  });
  return issues;
}

(async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:900,height:700}});
    const summary={version:browser.version(),combinations:0,frames:0,models:{},issues:[]};
    const css=fs.readFileSync(path.join(root,'algorithms/assets/visual.css'),'utf8');
    await page.setContent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>'+css+
      '\n[data-studio] .vs-diagram svg{width:336px;max-width:none} </style><div data-studio><div class="vs-diagram"></div></div>');
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    for(const [key,model] of Object.entries(models)){
      const sets=combinations(model);
      const frames=sets.flatMap(params=>run(key,...params).map(({svg,height},step)=>({params,step,svg,height})));
      summary.combinations+=sets.length;
      summary.frames+=frames.length;
      summary.models[key]={combinations:sets.length,frames:frames.length};
      for(let ix=0;ix<frames.length;ix+=60){
        const issues=await page.evaluate(inspect,frames.slice(ix,ix+60));
        summary.issues.push(...issues.map(issue=>({key,...issue})));
      }
    }
    if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(summary,null,2));
    console.log(Object.keys(summary.models).length,'labs,',summary.combinations,'parameter sets,',summary.frames,'frames,',summary.issues.length,'issues');
    assert.deepEqual(summary.issues.slice(0,5),[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
