(function () {
  'use strict';
  function inner(u,v,w=[1,1]) {return w[0]*u[0]*v[0]+w[1]*u[1]*v[1];}
  function length(u,w=[1,1]) {return Math.sqrt(inner(u,u,w));}
  function measure(u,v,w=[1,1]) {
    if(w.some(n=>!Number.isFinite(n)||n<=0))throw new RangeError('Weights must be positive.');
    const dot=inner(u,v,w), uu=inner(u,u,w),vv=inner(v,v,w);
    const coefficient=vv===0?null:dot/vv;
    const projection=coefficient===null?null:v.map(n=>n*coefficient);
    const residual=projection?u.map((n,i)=>n-projection[i]):null;
    return {dot,uu,vv,coefficient,projection,residual,angle:uu&&vv?Math.acos(Math.max(-1,Math.min(1,dot/Math.sqrt(uu*vv))))*180/Math.PI:null};
  }
  const errorSquared=(u,v,t,w=[1,1])=>inner(u.map((n,i)=>n-t*v[i]),u.map((n,i)=>n-t*v[i]),w);
  const rescale=(u,w)=>u.map((n,i)=>n*Math.sqrt(w[i]));
  function trialState(u,v,t,w=[1,1]){
    const m=measure(u,v,w);
    const q=v.map(x=>t*x),r=u.map((x,i)=>x-q[i]);
    const slope=inner(r,v,w);
    // F(t+h)−F(t) = −2h⟨u−tv,v⟩ + h²⟨v,v⟩.
    const atBest=t===m.coefficient;
    // On a .01 slider, a point within half a step of the continuous
    // minimizer is a minimizer on that grid (ties included).
    const nearestTick=m.vv>0&&!atBest&&t===Math.round(t*100)/100&&Math.abs(t-m.coefficient)<=.005+1e-12;
    const gap=m.vv?m.vv*(t-m.coefficient)**2:0;
    const direction=m.vv===0?'constant':atBest?'at':t<m.coefficient?'increase':'decrease';
    // In this lab every nonzero v component has magnitude at least 1/2.
    // A weighted average of the ratios uᵢ/vᵢ has absolute value ≤6.
    const extent=Math.max(3,Math.ceil(Math.abs(m.coefficient||0)),Math.ceil(Math.abs(t)));
    return {...m,q,error:inner(r,r,w),slope,direction,nearestTick,gap,extent};
  }
  function coefficientText(m){
    if(m.coefficient===null)return '未定义';
    if(Number(m.coefficient.toFixed(3))===m.coefficient)return String(m.coefficient);
    // In this experiment coordinates and weights move in halves. The two
    // inner products are multiples of 1/8, so recover the ratio exactly.
    const a=8*m.dot,b=8*m.vv;
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return String(m.coefficient);
    let i=Math.abs(a),j=b;
    while(j){const r=i%j;i=j;j=r;}
    return (a/i)+'/'+(b/i)+'≈'+Number(m.coefficient.toFixed(3));
  }
  if(typeof module!=='undefined')module.exports={inner,length,measure,errorSquared,rescale,trialState,coefficientText};
  if(typeof document==='undefined')return;
  const fmt=n=>n===null?'未定义':String(Number(n.toFixed(3)));
  const pair=v=>`(${v.map(fmt).join(', ')})`;
  const factor=n=>n<0?`(${fmt(n)})`:fmt(n);
  document.querySelectorAll('[data-inner-lab]').forEach(lab=>{
    const weighted=lab.dataset.innerLab==='weighted';
    let u=[2,1],v=[1,1],weights=[1,weighted?3:1],scaled=false,t=0,dragged=null,zoom=1;
    const canvas=lab.querySelector('[data-inner-plane]'),ctx=canvas.getContext('2d');
    const graph=lab.querySelector('[data-error-curve]'),gc=graph.getContext('2d');
    const controls=lab.querySelector('.lab-controls');
    const slider=(key,label,value,min,max,step)=>`<label class="control">${label}<span data-inner-value="${key}">${value}</span><input aria-label="${label}" data-inner-input="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
    controls.innerHTML=[slider('ux','u 的 x',2,-3,3,.5),slider('uy','u 的 y',1,-3,3,.5),slider('vx','v 的 x',1,-3,3,.5),slider('vy','v 的 y',1,-3,3,.5),...(weighted?[slider('wx','横向权重 wₓ',1,.5,3,.5),slider('wy','纵向权重 wᵧ',3,.5,3,.5)]:[])].join('')+
      `<div>${['默认例子','A 的两列','欧氏垂直例子','反向例子','零向量 u','零向量 v'].map((name,i)=>`<button type="button" data-inner-preset="${i}">${name}</button>`).join('')}</div>`+
      (weighted?'<button type="button" data-equal-weights>恢复权重 (1,1)</button><button type="button" data-scaled-view aria-pressed="false">切换到缩放后的坐标</button>':'')+
      '<button type="button" data-inner-zoom aria-pressed="false">放大图像 ×2</button>';
    let reveal=false,checked=false,extent=3;
    const summary=document.createElement('p');summary.className='lab-readout';summary.setAttribute('data-inner-summary','');summary.setAttribute('aria-live','polite');lab.querySelector('.lab-grid').after(summary);
    const trial=lab.querySelector('[data-trial-controls]');
    const actions=document.createElement('div');
    actions.className='projection-choice';
    actions.innerHTML='<button type="button" aria-pressed="true" data-projection-mode="try">自己找最近点</button><button type="button" aria-pressed="false" data-projection-mode="show">自由探索，显示投影</button>';
    lab.querySelector('.lab-head').append(actions);
    // Keep the t control next to the moving point, including on narrow screens.
    const left=document.createElement('div');
    canvas.before(left);
    left.append(canvas);
    const move=document.createElement('div');
    move.className='projection-move';
    left.append(move);
    move.innerHTML=slider('t','候选系数 t',0,-3,3,'any')+
      `<div>${(weighted?[1,1.25,1.5]:[1,1.5,2]).map(n=>`<button type="button" data-trial-value="${n}">t = ${n}</button>`).join('')}</div>
       <label class="trial-entry">手填 t<input type="text" data-exact-t aria-label="手填候选系数 t，支持分数" spellcheck="false" autocomplete="off"></label>
       <p class="feedback" data-trial-error aria-live="polite"></p>
       <p data-candidate aria-live="polite"></p>
       <button type="button" data-fit-inner hidden>看全图上的点</button>
       <button class="primary" type="button" data-check-trial>核对我的 t</button>
       <button type="button" data-show-trial>揭晓最佳值</button>
       <button type="button" data-best-t hidden>移到最佳系数</button>
       <button type="button" data-retry-trial hidden>自己再试</button>
       <p class="feedback" data-trial-feedback aria-live="polite"></p>`;
    trial.innerHTML='<p class="lab-readout" data-trial-summary aria-live="polite"></p>';
    // Both views share a single value. A second slider stays next to the graph
    // so phone users can see the minimum without scrolling between figures.
    const curveControl=document.createElement('label');
    curveControl.className='control';
    curveControl.innerHTML='沿曲线改变 t<span data-curve-value>0</span><input aria-label="沿误差平方曲线调整系数 t" type="range" min="-3" max="3" step="any" value="0" data-curve-t>';
    trial.prepend(curveControl);
    const curveT=trial.querySelector('[data-curve-t]');
    trial.insertAdjacentHTML('beforeend','<button type="button" data-curve-review>核对并揭晓最佳值</button>');
    controls.insertAdjacentHTML('beforeend','<button type="button" data-reset-inner>重置整个实验</button>');
    const trialT=move.querySelector('[data-inner-input="t"]');
    const exactField=move.querySelector('[data-exact-t]');
    const inputError=move.querySelector('[data-trial-error]');
    const checkTrial=move.querySelector('[data-check-trial]');
    let width=500,height=390,unit=25;
    const display=p=>scaled?rescale(p,weights):p;
    const point=p=>{const q=display(p);return [width/2+q[0]*unit,height/2-q[1]*unit];};
    function stroke(points,color,dash=[]) {
      ctx.setLineDash(dash);ctx.beginPath();points.map(point).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
    }
    function arrow(p,color) {
      stroke([[0,0],p],color);
      const [x,y]=point(p),q=display(p),angle=Math.atan2(-q[1],q[0]);
      if(q[0]||q[1]) {ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-10*Math.cos(angle-.45),y-10*Math.sin(angle-.45));ctx.lineTo(x-10*Math.cos(angle+.45),y-10*Math.sin(angle+.45));ctx.closePath();ctx.fillStyle=color;ctx.fill();}
      ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    }
    const visible=p=>{const [x,y]=point(p);return x>=10&&x<=width-10&&y>=10&&y<=height-27;};
    // A square and a dot can occupy the same point. Combine their labels
    // only for equal coordinates, not merely because the pixels are close.
    function markPoints(points) {
      const groups=[];
      for(const [name,p,color] of points) {
        if(!visible(p))continue;
        const group=groups.find(g=>g.p.every((x,i)=>x===p[i]));
        if(group)group.names.push(name);
        else groups.push({names:[name],p,color,center:point(p)});
      }
      const taken=groups.map(({center:[x,y]})=>[x-9,y-9,x+9,y+9]);
      ctx.font='bold 14px sans-serif';
      for(const {names,center:[x,y],color} of groups) {
        const label=names.join('='),w=ctx.measureText(label).width+6;
        const choices=[[11,-23],[-w-11,-23],[11,8],[-w-11,8],[-w/2,-31],[-w/2,12],[11,-8],[-w-11,-8]];
        const scores=choices.map(([dx,dy])=>{
          const l=Math.max(3,Math.min(width-w-3,x+dx)),a=Math.max(2,Math.min(height-40,y+dy));
          const area=taken.reduce((v,[x1,y1,x2,y2])=>v+Math.max(0,Math.min(x2,l+w)-Math.max(x1,l))*Math.max(0,Math.min(y2,a+18)-Math.max(y1,a)),0);
          return {l,a,area};
        });
        const {l,a}=scores.sort((a,b)=>a.area-b.area)[0];
        taken.push([l-1,a-1,l+w+1,a+19]);
        ctx.fillStyle='rgba(255,255,255,.93)';ctx.fillRect(l,a,w,18);
        ctx.fillStyle=names.length>1?'#263e55':color;ctx.fillText(label,l+3,a+14);
      }
    }
    function setZoom(value){
      zoom=value;
      const b=lab.querySelector('[data-inner-zoom]');
      b.setAttribute('aria-pressed',String(value!==1));
      b.textContent=value===1?'放大图像 ×2':'恢复默认视野';
    }
    const fit=move.querySelector('[data-fit-inner]');
    let fitZoom=1;
    fit.addEventListener('click',()=>{setZoom(fitZoom);render();trialT.focus({preventScroll:true});});
    function size(c,context) {const r=c.getBoundingClientRect(),ratio=window.devicePixelRatio||1;c.width=Math.round(r.width*ratio);c.height=Math.round(r.height*ratio);context.setTransform(ratio,0,0,ratio,0,0);return r;}
    function draw() {
      const r=size(canvas,ctx);width=r.width;height=r.height;
      if(!width||!height)return;
      const baseUnit=Math.min(width,height)/(scaled?14:9);
      unit=baseUnit*zoom;
      ctx.clearRect(0,0,width,height);
      // Grid is in displayed coordinates. No automatic zoom during dragging or weight changes.
      const limit=Math.min(80,Math.ceil(Math.max(width,height)/(2*unit)));
      ctx.lineWidth=1;for(let k=-limit;k<=limit;k++) {ctx.strokeStyle=k?'#e0e8e7':'#8ba0a0';ctx.beginPath();ctx.moveTo(width/2+k*unit,0);ctx.lineTo(width/2+k*unit,height);ctx.moveTo(0,height/2-k*unit);ctx.lineTo(width,height/2-k*unit);ctx.stroke();}
      const ellipse=Array.from({length:121},(_,i)=>{const a=i*Math.PI/60;return [Math.cos(a)/Math.sqrt(weights[0]),Math.sin(a)/Math.sqrt(weights[1])];});
      stroke(ellipse,'#8c66aa');
      const m=measure(u,v,weights);
      if(reveal&&m.angle!==null&&(scaled||weights[0]===weights[1])) {
        const du=display(u),dv=display(v),start=Math.atan2(-dv[1],dv[0]);
        let difference=Math.atan2(-du[1],du[0])-start;
        if(difference>Math.PI)difference-=2*Math.PI;if(difference< -Math.PI)difference+=2*Math.PI;
        ctx.beginPath();ctx.arc(width/2,height/2,24,start,start+difference,difference<0);ctx.strokeStyle='#607d83';ctx.lineWidth=1;ctx.stroke();
      }
      if(m.projection) {
        const n=length(v);stroke([v.map(x=>-20*x/n),v.map(x=>20*x/n)],'#b89b5a',[5,5]);
        if(reveal){
          stroke([m.projection,u],'#725a99',[5,4]);arrow(m.projection,'#966917');
        }
      }
      const q=v.map(n=>n*t),[cx,cy]=point(q);
      stroke([q,u],'#334c66',[3,4]);
      arrow(u,'#087d82');arrow(v,'#b84e2f');
      ctx.lineWidth=2.5;ctx.strokeStyle='#334c66';ctx.strokeRect(cx-7,cy-7,14,14);
      const points=[['u',u,'#086973'],['v',v,'#a43e23'],['q',q,'#334c66']];
      if(reveal&&m.projection)points.push(['p',m.projection,'#815309']);
      markPoints(points);
      ctx.fillStyle='#4b6061';ctx.font='12px sans-serif';ctx.fillText(scaled?'缩放后坐标 · 每格 1':'原坐标 · x 向右，y 向上，每格 1',10,height-8);
      const outside=points.filter(([,p])=>!visible(p));
      fit.hidden=outside.length===0;
      if(outside.length){
        const radius=Math.max(1,...points.flatMap(([,p])=>display(p).map(Math.abs)));
        fitZoom=Math.max(.01,Math.min(1,(Math.min(width,height)/2-35)/(radius*baseUnit)));
      }
      move.querySelector('[data-candidate]').textContent=`候选 q=${pair(q)}，误差平方 ${fmt(errorSquared(u,v,t,weights))}。${outside.length?outside.map(([name])=>name).join('、')+' 超出视野。点击下方按钮可调整视野，坐标保持不变。':''}`;
      drawCurve();
    }
    function drawCurve() {
      const r=size(graph,gc),w=r.width,h=r.height,pad=36;
      gc.clearRect(0,0,w,h);const maximum=Math.max(1,errorSquared(u,v,-extent,weights),errorSquared(u,v,extent,weights))*1.05;
      const xy=(t,y)=>[pad+(t+extent)/(2*extent)*(w-2*pad),h-pad-y/maximum*(h-2*pad)];
      gc.strokeStyle='#7e9394';gc.lineWidth=1;gc.beginPath();gc.moveTo(pad,12);gc.lineTo(pad,h-pad);gc.lineTo(w-12,h-pad);gc.stroke();
      gc.beginPath();for(let i=0;i<=120;i++){const ti=-extent+extent*i/60,[x,y]=xy(ti,errorSquared(u,v,ti,weights));i?gc.lineTo(x,y):gc.moveTo(x,y);}gc.strokeStyle='#087d82';gc.lineWidth=2;gc.stroke();
      const [x,y]=xy(t,errorSquared(u,v,t,weights));gc.beginPath();gc.arc(x,y,5,0,2*Math.PI);gc.fillStyle='#c05a3a';gc.fill();
      const best=measure(u,v,weights).coefficient;
      if(reveal&&best!==null){const [bx,by]=xy(best,errorSquared(u,v,best,weights));gc.beginPath();gc.arc(bx,by,8,0,2*Math.PI);gc.lineWidth=2.5;gc.strokeStyle='#9c6c12';gc.stroke();}
      gc.fillStyle='#344e51';gc.font='12px sans-serif';gc.fillText('误差平方 F(t)（纵轴自动缩放）',pad,15);gc.fillText('−'+extent,pad-8,h-12);gc.fillText('0',w/2-4,h-12);gc.fillText(extent+' → t',w-pad-10,h-12);
    }
    function render() {
      const m=trialState(u,v,t,weights);
      if(window.LAStudy.parseNumber(exactField.value)!==t){
        exactField.value=t===m.coefficient?coefficientText(m).split('≈')[0]:String(t);
      }
      exactField.removeAttribute('aria-invalid');
      inputError.classList.remove('incorrect');
      inputError.textContent='';
      checkTrial.disabled=false;
      extent=m.extent;
      for(const slider of [trialT,curveT]){
        slider.min=-extent;slider.max=extent;slider.value=t;
        slider.setAttribute('aria-valuetext',fmt(t));
      }
      trial.querySelector('[data-curve-value]').textContent=fmt(t);
      const values={ux:u[0],uy:u[1],vx:v[0],vy:v[1],wx:weights[0],wy:weights[1],t};
      lab.querySelectorAll('[data-inner-input]').forEach(s=>{s.value=values[s.dataset.innerInput];lab.querySelector(`[data-inner-value="${s.dataset.innerInput}"]`).textContent=fmt(values[s.dataset.innerInput]);});
      const sym=weighted?'⟨u,v⟩w':'u·v';
      const calc=[0,1].map(i=>`${weighted?fmt(weights[i])+'×':''}${factor(u[i])}×${factor(v[i])}`).join(' + ');
      actions.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.projectionMode==='show')===reveal)));
      move.querySelector('[data-show-trial]').hidden=reveal;
      move.querySelector('[data-check-trial]').hidden=reveal;
      move.querySelector('[data-retry-trial]').hidden=!reveal;
      const best=lab.querySelector('[data-best-t]');
      best.hidden=!reveal;best.disabled=m.coefficient===null;
      const labels=`u=${pair(u)}，v=${pair(v)}${weighted?'，权重 '+pair(weights):''}。${scaled?'图中两轴分别按权重的平方根伸缩，数字仍用原坐标。':''}`;
      const optimum=m.coefficient===null?'v=0，所有候选点都是原点。系数没有唯一解，不能除以 0。':
        `最佳系数 α=${coefficientText(m)}，投影 p=${pair(m.projection)}，最小误差平方 ${fmt(inner(m.residual,m.residual,weights))}。`;
      const trialText=`t=${fmt(t)}，q=${pair(m.q)}，误差平方 F(t)=${fmt(m.error)}。`;
      const feedback=move.querySelector('[data-trial-feedback]');
      feedback.className='feedback';
      feedback.textContent='';
      if(reveal){
        const fact=m.residual?`残差 r=u−p=${pair(m.residual)}，${weighted?'⟨r,v⟩w':'r·v'}=${fmt(inner(m.residual,v,weights))}。`:'';
        summary.textContent=labels+optimum+fact+` ${sym}=${calc}=${fmt(m.dot)}。‖u‖=${fmt(Math.sqrt(m.uu))}，‖v‖=${fmt(Math.sqrt(m.vv))}，夹角${m.angle===null?'未定义（含零向量）':'约为 '+fmt(m.angle)+'°'}。`;
        feedback.className='feedback partial';
        const delta=m.direction==='constant'?'':m.direction==='at'?'候选和投影重合。':m.gap<.001?'已很接近。两者可能舍入成同一读数。':'你的误差平方比最小值多 '+fmt(m.gap)+'。';
        feedback.textContent=optimum+delta;
        trial.querySelector('[data-trial-summary]').textContent=trialText+optimum+delta;
      } else {
        summary.textContent=labels+(m.vv?'移动 t，比较深色方框 q 到 u 的误差。选“揭晓最佳值”可查看投影和完整计算。':'v=0 时拖动 t，观察方框能不能离开原点。');
        if(checked) {
          const at=m.direction==='at',flat=m.direction==='constant';
          const advice=flat?'每个 t 都有相同误差。v=0 时只能到达原点。':at?
            '找到了。候选点到目标的差在参考方向上的分量为零。再往任一侧移动，误差都会变大。':
            m.nearestTick?'在滑块的 0.01 步长上已到最近的一格。真正的最低点在两格之间。试着把内积的比值填成分数，或揭晓后移到最佳系数。':
            (m.gap<.001?'很接近，显示值可能相同。':'还可以更近。')+(m.direction==='increase'?'试着把 t 稍微调大。':'试着把 t 稍微调小。')+'看误差平方有没有变小。';
          feedback.className='feedback '+(at||flat||m.nearestTick?'correct':'partial');
          feedback.textContent=advice;
        }
        trial.querySelector('[data-trial-summary]').textContent=trialText+(checked?feedback.textContent:'试着让红点更低。');
      }
      trial.querySelector('[data-curve-review]').textContent=reveal?'隐藏最佳值，重新尝试':'核对并揭晓最佳值';
      if(weighted){const b=lab.querySelector('[data-scaled-view]');b.setAttribute('aria-pressed',String(scaled));b.textContent=scaled?'回到原坐标图':'切换到缩放后的坐标';}
      draw();
    }
    lab.querySelectorAll('[data-inner-input]').forEach(s=>s.addEventListener('input',()=>{
      const key=s.dataset.innerInput,n=Number(s.value);
      checked=false;
      if(key==='t')t=Math.round(n*100)/100;else if(key[0]==='u')u[key==='ux'?0:1]=n;else if(key[0]==='v')v[key==='vx'?0:1]=n;else weights[key==='wx'?0:1]=n;
      render();
    }));
    const examples=[[[2,1],[1,1]],[[2,1],[1,2]],[[2,1],[-1,2]],[[2,1],[-2,-1]],[[0,0],[1,1]],[[2,1],[0,0]]];
    lab.querySelectorAll('[data-inner-preset]').forEach(b=>b.addEventListener('click',()=>{[u,v]=examples[Number(b.dataset.innerPreset)].map(p=>p.slice());t=0;checked=false;render();}));
    lab.querySelector('[data-best-t]').addEventListener('click',()=>{const best=measure(u,v,weights).coefficient;if(reveal&&best!==null){t=best;render();}});
    if(weighted){lab.querySelector('[data-equal-weights]').addEventListener('click',()=>{weights=[1,1];checked=false;render();});lab.querySelector('[data-scaled-view]').addEventListener('click',()=>{scaled=!scaled;render();});}
    function changeMode(show){
      reveal=show;checked=false;
      if(!show){t=0;exactField.value='0';}
      render();
    }
    actions.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>changeMode(b.dataset.projectionMode==='show')));
    exactField.addEventListener('focus',()=>exactField.select());
    exactField.addEventListener('input',()=>{
      const value=window.LAStudy.parseNumber(exactField.value);
      checked=false;
      if(!Number.isFinite(value)||Math.abs(value)>6){
        exactField.setAttribute('aria-invalid','true');
        checkTrial.disabled=true;
        inputError.classList.add('incorrect');
        inputError.textContent='请填 −6 到 6 的数或分数，分母不能为 0。图仍停在上一次有效的位置。';
        const feedback=move.querySelector('[data-trial-feedback]');
        feedback.className='feedback';feedback.textContent='';
        trial.querySelector('[data-trial-summary]').textContent='手填值还没有生效，曲线仍标出上次有效的点。';
        return;
      }
      t=value;
      render();
    });
    exactField.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing&&!reveal){
        event.preventDefault();
        checkTrial.click();
      }
    });
    checkTrial.addEventListener('click',()=>{checked=true;render();});
    move.querySelector('[data-show-trial]').addEventListener('click',()=>{changeMode(true);bestOrRetry().focus({preventScroll:true});});
    function bestOrRetry(){return move.querySelector('[data-best-t]:enabled')||move.querySelector('[data-retry-trial]');}
    move.querySelector('[data-retry-trial]').addEventListener('click',()=>{changeMode(false);trialT.focus({preventScroll:true});});
    trial.querySelector('[data-curve-review]').addEventListener('click',()=>changeMode(!reveal));
    move.querySelectorAll('[data-trial-value]').forEach(b=>b.addEventListener('click',()=>{
      t=Number(b.dataset.trialValue);checked=false;render();
    }));
    curveT.addEventListener('input',()=>{t=Math.round(Number(curveT.value)*100)/100;checked=false;render();});
    for(const slider of [trialT,curveT])slider.addEventListener('keydown',e=>{
      if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const delta=(e.key==='ArrowRight'||e.key==='ArrowUp')?1:-1;
      t=Math.max(-extent,Math.min(extent,(Math.round(t*100)+delta*(e.shiftKey?10:1))/100));
      checked=false;render();
    });
    controls.querySelector('[data-reset-inner]').addEventListener('click',()=>{
      u=[2,1];v=[1,1];weights=[1,weighted?3:1];zoom=1;scaled=false;
      setZoom(1);
      changeMode(false);
    });
    lab.querySelector('[data-inner-zoom]').addEventListener('click',()=>{setZoom(zoom===1?2:1);render();});
    window.LAStudy.allowPlotScroll(canvas,()=>dragged!==null);
    canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect(),mouse=[e.clientX-r.left,e.clientY-r.top],distance=[u,v].map(p=>{const q=point(p);return Math.hypot(q[0]-mouse[0],q[1]-mouse[1]);});const i=distance[0]<=distance[1]?0:1;if(distance[i]<26){dragged=i;canvas.setPointerCapture(e.pointerId);}});
    canvas.addEventListener('pointermove',e=>{if(dragged===null)return;const r=canvas.getBoundingClientRect(),p=[(e.clientX-r.left-width/2)/unit,(height/2-e.clientY+r.top)/unit].map((n,i)=>Math.max(-3,Math.min(3,Math.round(n/(scaled?Math.sqrt(weights[i]):1)*2)/2)));if(dragged===0)u=p;else v=p;checked=false;render();});
    ['pointerup','pointercancel','lostpointercapture'].forEach(event=>canvas.addEventListener(event,()=>{dragged=null;}));
    new ResizeObserver(draw).observe(canvas);new ResizeObserver(drawCurve).observe(graph);render();
  });
})();
