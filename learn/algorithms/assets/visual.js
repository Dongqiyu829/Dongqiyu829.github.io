/* Shared offline drawing and step controls. Only operates inside [data-studio].
 * Authors supply finite presets or sliders and pure functions returning frames.
 * No storage, external fonts, IDs in SVG, or network requests. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VisualStudio = factory();
})(globalThis, function () {
  'use strict';
  const C = {
    ink:'#193845', slate:'#526a76', rule:'#b8cacb', grid:'#dfe8e7',
    teal:'#006c6a', sky:'#d6eeea', cream:'#fffcf4', paper:'#ffffff',
    gold:'#a7511b', peach:'#fbe5cf', red:'#a43134', blush:'#fae2e0',
    blue:'#39588a', lilac:'#e5e9f7'
  };
  const fmt = (x, d=3) => String(Number(x.toFixed(d))).replace('-', '−');
  const esc = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = n => Array.from({length:n}, (_,i)=>i);
  const sum = a => a.reduce((s,v)=>s+v,0);
  const points = p => p.map(([x,y])=>fmtCoord(x)+','+fmtCoord(y)).join(' ');
  function fmtCoord(x) { return +x.toFixed(2); }
  function text(x,y,t,size=14,fill=C.ink,weight=600,anchor='middle') {
    return `<text x="${fmtCoord(x)}" y="${fmtCoord(y)}" fill="${fill}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${esc(t)}</text>`;
  }
  function rect(x,y,w,h,fill=C.paper,stroke='none',r=5,sw=1.2) {
    return `<rect x="${fmtCoord(x)}" y="${fmtCoord(y)}" width="${fmtCoord(w)}" height="${fmtCoord(h)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" rx="${r}"></rect>`;
  }
  function dot(x,y,r=4,fill=C.teal,stroke=C.paper,sw=1.4) {
    return `<circle cx="${fmtCoord(x)}" cy="${fmtCoord(y)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"></circle>`;
  }
  function path(pts,stroke=C.teal,sw=2,fill='none',dash='') {
    return `<polyline points="${points(pts)}" stroke="${stroke}" stroke-width="${sw}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"${dash?' stroke-dasharray="'+dash+'"':''}></polyline>`;
  }
  function line(x,y,u,v,c=C.rule,w=1.4,dash='') {return path([[x,y],[u,v]],c,w,'none',dash);}
  function arrow(x,y,u,v,c=C.teal,w=2.6,dash='',tip=8) {
    const len=Math.hypot(u-x,v-y);
    if (len<1.5) return dot(u,v,3,c,c);
    const dx=(u-x)/len, dy=(v-y)/len, r=Math.min(tip,len*.55);
    const a=u-r*dx,b=v-r*dy;
    return line(x,y,a,b,c,w,dash)+path([[a-dy*r*.44,b+dx*r*.44],[u,v],[a+dy*r*.44,b-dx*r*.44]],c,1,c);
  }
  // Keys also carry different borders or labels. Explanations don't require color recognition.
  const tones = {
    plain:[C.paper,C.rule,C.ink], active:[C.teal,C.teal,C.paper], keep:[C.sky,C.teal,C.teal],
    mark:[C.peach,C.gold,C.gold], warn:[C.blush,C.red,C.red], faded:['#f0f4f3',C.grid,C.slate],
    cold:[C.lilac,C.blue,C.blue], solid:[C.gold,C.gold,C.paper]
  };
  function box(x,y,w,h,t,kind='plain',size=15){
    const [fill,edge,ink]=tones[kind];
    return rect(x,y,w,h,fill,edge,Math.min(5,w/5))+text(x+w/2,y+h/2+size*.34,t,size,ink,680);
  }
  function node(x,y,t,kind='plain',r=15,size=14){
    const [fill,edge,ink]=tones[kind];
    return dot(x,y,r,fill,edge,1.8)+text(x,y+size*.34,t,size,ink,700);
  }
  function row(a,y,color=()=> 'plain',opts={}) {
    const {x=12,w=312,h=30,size=15,gap=4}=opts, step=(w+gap)/a.length;
    return a.map((t,i)=>box(x+i*step,y,step-gap,h,t,color(i,t),size)).join('');
  }
  function frame(svg,title,formula,note,data={},height=206) {
    return {svg,title,formula,note,data,height};
  }
  function choice(label,options,start=0) {return {label,options,start};}
  function range(label,min,max,start,step=1) {return {label,min,max,start,step};}
  // A prediction reads the same state as the diagram. The separate transfer
  // exercise uses other inputs and stays available with scripting disabled.
  function question(prompt,answer,hint,reason,step=null,tolerance=1e-8) {
    return {prompt,answer,hint,reason,step,tolerance};
  }
  // Decimal, signed integer and simple fraction, including full-width keyboard input.
  function parse(value) {
    const s=String(value).normalize('NFKC').trim().replace(/[−–]/g,'-').split('/');
    if (s.length>2 || s.some(n=>!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n.trim()))) return NaN;
    const x=Number(s[0])/Number(s[1]??1);
    return Number.isFinite(x) ? x : NaN;
  }
  function trial(container) {
    const task=container.querySelector('[data-verify]');
    if (!task) return;
    const expected=parse(task.dataset.verify);
    const form=document.createElement('form');
    form.className='vs-check';
    const q=task.querySelector('.vs-question');
    q.id='vs-question-'+container.dataset.studio;
    form.innerHTML=`<input type="text" aria-labelledby="${esc(q.id)}" autocomplete="off" maxlength="36" spellcheck="false" placeholder="整数、小数或分数">
      <button type="submit">核对</button><button type="reset">再试</button>
      <div role="status" aria-atomic="true"></div>`;
    q.after(form);
    const input=form.querySelector('input'), msg=form.querySelector('[role="status"]');
    const wipe=()=>{msg.textContent=''; delete msg.dataset.result;};
    form.addEventListener('input',wipe);
    form.addEventListener('reset',()=>{
      wipe();task.querySelectorAll('details').forEach(d=>{d.open=false;});input.focus({preventScroll:true});
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const got=parse(input.value);
      const ok=Math.abs(got-expected)<1e-8;
      msg.dataset.result=ok?'right':'retry';
      msg.textContent=!Number.isFinite(got)?'请填一个数。分数可写作 3/4，分母须非零。':
        ok?'算对了。'+task.dataset.success:'再想一步。'+task.dataset.hint;
    });
  }
  function mount(defs) {
    if (typeof document==='undefined') return defs;
    for (const host of document.querySelectorAll('[data-studio]')) {
      const def=defs[host.dataset.studio];
      const slot=host.querySelector('[data-stage]');
      if (!def || !slot || slot.hasChildNodes()) continue;
      const knobs=def.knobs, values=knobs.map(k=>k.start);
      let frames, index=0, timer=null;
      let forecasting=false, task;
      const action=(kind,label)=>`<button type="button" data-vs="${kind}">${label}</button>`;
      const makeControl=(k,i)=>{
        const label=esc(k.label);
        if (k.options && k.options.length<=3) return `<div class="vs-options" role="group" aria-label="${label}"><span>${label}</span>${k.options.map((o,j)=>`<button type="button" data-knob="${i}" value="${j}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`;
        if (k.options) return `<label class="vs-select">${label}<select data-knob="${i}">${k.options.map((o,j)=>`<option value="${j}">${esc(o)}</option>`).join('')}</select></label>`;
        return `<label class="vs-slider"><span>${label}</span><input type="range" min="${k.min}" max="${k.max}" step="${k.step}" data-knob="${i}"><span class="vs-value" aria-hidden="true"></span></label>`;
      };
      const promptId='vs-predict-'+host.dataset.studio;
      slot.innerHTML=`<div class="vs-modes" role="group" aria-label="实验模式">
          ${action('explore','自由探索')}${action('predict','先预测')}${action('reset','重置')}
        </div>
        <div class="vs-knobs">${knobs.map(makeControl).join('')}</div>
        <form class="vs-forecast vs-static">
          <label id="${promptId}" for="${promptId}-value"></label>
          <div class="vs-entry">
            <input type="text" id="${promptId}-value" aria-labelledby="${promptId}" autocomplete="off" maxlength="36" spellcheck="false" placeholder="整数、小数或分数">
            <button type="submit">核对预测</button>${action('reveal','直接看推演')}
          </div>
          <div role="status" aria-atomic="true"></div>
        </form>
        <div class="vs-view">
          <div class="vs-paper"><div class="vs-diagram"></div>
            <div class="vs-steps">
              <label><span class="vs-counter"></span><input type="range" min="0" step="1" aria-label="推演步骤"></label>
              <div>${action('prev','上一步')}${action('play','播放')}${action('next','下一步')}</div>
            </div>
          </div>
          <div class="vs-caption" role="status" aria-atomic="true">
            <strong></strong><div class="vs-calc"></div><div class="vs-note"></div>
          </div>
        </div>`;
      const get=s=>slot.querySelector(s);
      const diagram=get('.vs-diagram'), steps=get('.vs-steps'), play=get('[data-vs="play"]'), scrub=get('.vs-steps input');
      const controls=Array.from(slot.querySelectorAll('[data-knob]'));
      const forecast=get('.vs-forecast'), prompt=forecast.querySelector('label');
      const guess=forecast.querySelector('input'), feedback=forecast.querySelector('[role=status]');
      const reveal=get('[data-vs="reveal"]'), view=get('.vs-view');
      const stop=()=>{
        clearInterval(timer);timer=null;
        play.textContent=index===frames.length-1?'重播':'播放';
      };
      function show(i,animate=true) {
        const prior=diagram.firstElementChild, previous=index;
        index=Math.max(0,Math.min(frames.length-1,i));
        const f=frames[index];
        if (index===frames.length-1||!timer) stop();
        steps.classList.toggle('vs-static',frames.length<2);
        get('.vs-counter').textContent=`第 ${index+1} / ${frames.length} 帧`;
        scrub.max=frames.length-1;scrub.value=index;
        scrub.setAttribute('aria-valuetext',`第 ${index+1} 帧，${f.title}`);
        get('[data-vs="prev"]').disabled=index===0;get('[data-vs="next"]').disabled=index===frames.length-1;
        diagram.innerHTML=`<svg viewBox="0 0 336 ${f.height}" role="img" aria-label="${esc(f.title+'。'+f.formula)}" focusable="false">${f.svg}</svg>`;
        if(animate&&def.transition&&prior&&Math.abs(previous-index)===1&&
           !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
          def.transition(prior,diagram.firstElementChild);
        }
        get('.vs-caption strong').textContent=f.title;
        get('.vs-calc').textContent=f.formula;
        get('.vs-note').textContent=f.note;
      }
      function prepareQuestion() {
        stop();
        task=def.predict(frames[frames.length-1].data,values,frames);
        prompt.textContent=task.prompt;
        guess.value='';
        feedback.textContent='';
        delete feedback.dataset.result;
        reveal.textContent='直接看推演';
        host.classList.add('vs-pending');
        view.classList.add('vs-static');
        // Also clear the previous worked example and the accessible step label.
        diagram.replaceChildren();
        for(const part of get('.vs-caption').children) part.textContent='';
        scrub.removeAttribute('aria-valuetext');
      }
      function revealAnswer(correct) {
        feedback.dataset.result=correct?'right':'worked';
        feedback.textContent=(correct?'预测正确。':'参考推演。')+task.reason;
        reveal.textContent='重新预测';
        host.classList.remove('vs-pending');
        view.classList.remove('vs-static');
        stop();show(task.step??frames.length-1);
      }
      forecast.addEventListener('submit',e=>{
        e.preventDefault();
        const got=parse(guess.value);
        if(Number.isFinite(got)&&Math.abs(got-task.answer)<=task.tolerance) return revealAnswer(true);
        feedback.dataset.result='retry';
        feedback.textContent=Number.isFinite(got)?'再试一次。'+task.hint:'请填一个数，分数的分母不能为零。';
      });
      guess.addEventListener('input',()=>{
        if(!view.classList.contains('vs-static')){
          const typed=guess.value;
          prepareQuestion();
          guess.value=typed;
        }
        feedback.textContent='';
        delete feedback.dataset.result;
      });
      function refresh() {
        controls.forEach(el=>{
          const i=+el.dataset.knob,v=values[i];
          if (el.tagName==='BUTTON') el.setAttribute('aria-pressed',String(+el.value===v));
          else {
            el.value=v;
            if (el.type==='range') el.nextElementSibling.textContent=fmt(v,6);
          }
        });
        frames=def.run(...values);stop();
        get('[data-vs="explore"]').setAttribute('aria-pressed',String(!forecasting));
        get('[data-vs="predict"]').setAttribute('aria-pressed',String(forecasting));
        forecast.classList.toggle('vs-static',!forecasting);
        if(forecasting) return prepareQuestion();
        host.classList.remove('vs-pending');
        view.classList.remove('vs-static');
        show(def.startAtEnd?frames.length-1:0,false);
      }
      controls.forEach(el=>{
        el.addEventListener(el.tagName==='BUTTON'?'click':'input',()=>{
          values[+el.dataset.knob]=+el.value;refresh();
        });
      });
      slot.addEventListener('click',e=>{
        const op=e.target.dataset.vs;
        if (!op) return;
        if (op==='play'&&!timer) {
          if (index===frames.length-1) show(0);
          play.textContent='暂停';
          timer=setInterval(()=>show(index+1),2400);
          return;
        }
        stop();
        if(op==='explore'||op==='predict'){
          forecasting=op==='predict';refresh();
        }
        if(op==='reveal'){
          if(view.classList.contains('vs-static')) revealAnswer(false);
          else {prepareQuestion();guess.focus({preventScroll:true});}
        }
        if (op==='prev'||op==='next') show(index+(op==='prev'?-1:1));
        if (op==='reset') {knobs.forEach((k,i)=>{values[i]=k.start;});refresh();}
      });
      scrub.addEventListener('input',()=>{stop();show(+scrub.value);});
      document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
      if (def.locate) {
        diagram.classList.add('vs-pick');
        const pick=e=>{
          const svg=diagram.firstElementChild;
          if(!svg||!svg.getScreenCTM())return;
          const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
          const changed=def.locate(p.x,p.y,values,frames[index]);
          if (!changed) return;
          for (const [key,value] of Object.entries(changed)) {
            const k=knobs[key], step=k.step||1, min=k.min??0,max=k.max??k.options.length-1;
            values[key]=+Math.min(max,Math.max(min,min+Math.round((value-min)/step)*step)).toFixed(6);
          }
          refresh();
        };
        // Touch waits for a click so vertical swipes still scroll. WebKit can label
        // that click as "mouse": remember whether pointerdown already picked.
        let pickedOnPress=false;
        diagram.addEventListener('pointerdown',e=>{
          if (!e.isPrimary||e.button!==0) return;
          pickedOnPress=!def.clickOnly&&e.pointerType!=='touch';
          if (!pickedOnPress) return;
          diagram.setPointerCapture(e.pointerId);pick(e);
        });
        diagram.addEventListener('pointermove',e=>{if (diagram.hasPointerCapture(e.pointerId)&&e.pointerType!=='touch')pick(e);});
        diagram.addEventListener('pointercancel',()=>{pickedOnPress=false;});
        diagram.addEventListener('click',e=>{
          if (!pickedOnPress) pick(e);
          pickedOnPress=false;
        });
      }
      refresh();trial(host);
      host.dataset.ready='true';
    }
    return defs;
  }
  return {C,text,rect,box,row,dot,node,line,path,arrow,list,sum,fmt,frame,range,choice,question,parse,mount};
});
