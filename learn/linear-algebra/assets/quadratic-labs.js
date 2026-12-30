(function(){
  'use strict';
  const math=window.LAQuadratic,{plane,drag,colors}=window.LAPlane,fmt=n=>n!==0&&Math.abs(n)<1e-4?n.toExponential(3):String(Number(n.toFixed(4))),pair=v=>'('+v.map(fmt).join(', ')+')',matrix=M=>'<span class="matrix">'+M.map(n=>'<span>'+fmt(n)+'</span>').join('')+'</span>';
  const names={PD:'正定 PD · 向上碗',ND:'负定 ND · 向下碗',PSD:'半正定 PSD · 非严格，有平坦方向',NSD:'半负定 NSD · 非严格，有平坦方向',IND:'不定 · 鞍面',ZERO:'零矩阵 · 同时半正定与半负定'};
  const factor=n=>n<0?'('+fmt(n)+')':fmt(n);
  const choices=Object.entries(names);
  const valueAt=(state,v)=>{if(!state.spectrum)return math.quadratic(state.M,v);const c=math.coordinates(state.spectrum.Q,v);return state.spectrum.values[0]*c[0]**2+state.spectrum.values[1]*c[1]**2;};
  function explanation(state){const {M}=state,info=state.spectrum||math.analyze(M),kind=info.kind,values=info.values;let text=`特征值为 ${pair(values)}。`;
    text+=kind==='PD'?'两根都严格为正；在正交特征坐标中，非零输入至少有一个非零分量，所以加权平方和严格为正。':kind==='ND'?'两根都严格为负；对任何非零输入，加权平方和严格为负。':kind==='IND'?'两根一正一负；分别取正、负特征方向，就能使 q 取正数或负数。':kind==='ZERO'?'q 对所有输入恒为 0；它同时满足半正定和半负定，但不满足任何严格正/负条件。':'有零根，另一个根'+(kind==='PSD'?'为正，所以 q≥0，但':'为负，所以 q≤0，但')+'沿零根对应的非零方向，q=0，不能称严格'+(kind==='PSD'?'正定。':'负定。');
    if(kind==='PSD'||kind==='NSD'){const i=values.findIndex(n=>n===0),direction=[info.Q[i],info.Q[2+i]];text+='一个平坦方向约为 '+pair(direction)+'（单位向量，小数显示）。';}return text;}
  function frame(canvas){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;const ratio=Math.min(devicePixelRatio||1,2),ctx=canvas.getContext('2d');canvas.width=Math.round(r.width*ratio);canvas.height=Math.round(r.height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,r.width,r.height);return {ctx,w:r.width,h:r.height};}
  function surface(canvas,state,data,yaw){const f=frame(canvas);if(!f)return;const {ctx,w,h}=f,t=yaw*Math.PI/180,c=Math.cos(t),s=Math.sin(t),unit=Math.min(w,h)*.085,heightBound=Math.max(1,9*(Math.abs(state.M[0])+2*Math.abs(state.M[1])+Math.abs(state.M[3]))),zunit=h*.25/heightBound;
    const project=([x,y,z])=>[w/2+(c*x-s*y)*unit,h*.55-(s*x+c*y)*unit*.42-z*zunit];
    function path(points,color,width=1,fill=false,dash=[]){ctx.beginPath();ctx.setLineDash(dash);points.map(project).forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill();}else{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}ctx.setLineDash([]);}
    for(let k=-3;k<=3;k++){path([[-3,k,0],[3,k,0]],'#d8d5cc');path([[k,-3,0],[k,3,0]],'#d8d5cc');}
    const sorted=data.mesh.faces.map(face=>({points:face.map(i=>data.mesh.vertices[i])})).map(face=>({...face,depth:face.points.reduce((v,p)=>v+s*p[0]+c*p[1],0)})).sort((a,b)=>b.depth-a.depth);
    sorted.forEach(({points})=>{const z=points.reduce((v,p)=>v+p[2],0)/4,color=z>1e-10?'rgba(8,108,114,.38)':z< -1e-10?'rgba(195,92,58,.38)':'rgba(135,143,139,.26)';path(points,color,1,true);path([...points,points[0]],'rgba(64,79,77,.18)');});
    path([[-3,0,0],[3,0,0]],'#6b8284',1.5);path([[0,-3,0],[0,3,0]],'#6b8284',1.5);path([[0,0,0],[0,0,heightBound]],'#7652a1',1.5);
    ctx.fillStyle='#344e51';ctx.font='12px sans-serif';for(const [point,label] of [[[3,0,0],'x'],[[0,3,0],'y'],[[0,0,heightBound],'z=q']]){const p=project(point);ctx.fillText(label,p[0]+4,p[1]-4);}
    const value=valueAt(state,state.point),p=project([...state.point,value]);
    path([[...state.point,0],[...state.point,value]],colors.secondary,2,false,[4,3]);
    ctx.fillStyle=colors.secondary;ctx.beginPath();ctx.arc(...p,6,0,2*Math.PI);ctx.fill();
    ctx.font='12px sans-serif';ctx.fillStyle='#415a5d';
    ctx.fillText('高度随矩阵缩放，比较时请看读数',8,h-10);
  }

  // Put a few labels on the contours themselves, leaving axes and the
  // movable probe clear. A crowded line can remain unlabelled.
  function contourLabels(view,segments,point){
    const {ctx,origin:[ox,oy],unit}=view;
    const [px,py]=view.point(point);
    const taken=[];
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px sans-serif';
    for(const level of [8,-8,2,-2]){
      let best=null;
      const tag='q='+String(level).replace('-','−');
      const half=Math.ceil(ctx.measureText(tag).width/2)+3;
      for(const segment of segments){
        if(segment.level!==level)continue;
        const [x,y]=view.point(segment.points[0]);
        const dx=Math.abs(x-ox),dy=Math.abs(y-oy);
        if(dx<half+4||dy<14||dx+half>3.65*unit||dy+10>3.5*unit)continue;
        if(Math.abs(x-px)<half+12&&Math.abs(y-py)<22)continue;
        if(taken.some(p=>Math.abs(x-p.x)<half+p.half+8&&Math.abs(y-p.y)<24))continue;
        // Avoid covering any part of the purple arrow.
        const t=Math.max(0,Math.min(1,((x-ox)*(px-ox)+(y-oy)*(py-oy))/((px-ox)**2+(py-oy)**2||1)));
        if(Math.abs(x-ox-t*(px-ox))<half+4&&Math.abs(y-oy-t*(py-oy))<13)continue;
        const score=Math.min(dx-half,dy-10,...taken.map(p=>.5*Math.hypot(p.x-x,p.y-y)));
        if(!best||score>best.score)best={x,y,score,half};
      }
      if(!best)continue;
      taken.push(best);
      const {x,y}=best;
      ctx.fillStyle='#fbfaf5';ctx.fillRect(x-half,y-9,2*half,18);
      ctx.fillStyle=level>0?'#07545a':'#953a1f';ctx.fillText(tag,x,y);
    }
    ctx.restore();
  }
  function drawSections(lab,state){
    const details=lab.querySelector('[data-q-sections]');if(!details.open||details.hidden)return;
    const info=state.spectrum||math.analyze(state.M),c=math.coordinates(info.Q,state.point);
    lab.querySelectorAll('[data-section-axis]').forEach((canvas,i)=>{const f=frame(canvas);if(!f)return;const {ctx,w,h}=f,extent=Math.max(3,Math.ceil(Math.abs(c[i]))),bound=Math.max(1,Math.abs(info.values[i])*extent*extent),sx=(w-50)/(2*extent),sy=(h-58)/(2*bound),point=(t,z)=>[w/2+t*sx,h/2-z*sy];
      function line(points,color,width=1){ctx.beginPath();points.map(([t,z])=>point(t,z)).forEach((p,k)=>k?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
      line([[-extent,0],[extent,0]],'#819798');line([[0,-bound],[0,bound]],'#819798');const curve=[];for(let k=0;k<=80;k++){const t=-extent+2*extent*k/80;curve.push([t,math.axisSection(info.Q,info.values,i,t).height]);}line(curve,info.values[i]===0?colors.basis:info.values[i]<0?colors.output:colors.input,2.5);
      const value=info.values[i]*c[i]*c[i],marker=point(c[i],value);ctx.fillStyle=colors.basis;ctx.beginPath();ctx.arc(...marker,5,0,2*Math.PI);ctx.fill();ctx.fillStyle='#344e51';ctx.font='12px sans-serif';ctx.fillText('0',w/2+4,h/2+14);ctx.fillText('t=c'+(i+1),w-48,h/2-7);ctx.fillText('q'+(i+1),w/2+5,16);ctx.fillText('λ'+(i+1)+'='+fmt(info.values[i]),8,18);ctx.fillText('当前贡献 '+fmt(value),8,h-10);
    });
    lab.querySelector('[data-section-note]').textContent='λ₁='+fmt(info.values[0])+'，λ₂='+fmt(info.values[1])+'；当前 c='+pair(c)+'，两项贡献='+pair(c.map((n,i)=>info.values[i]*n*n))+'，相加为 '+fmt(valueAt(state,state.point))+'。沿单位主轴 q₁='+pair([info.Q[0],info.Q[2]])+' 或 q₂='+pair([info.Q[1],info.Q[3]])+'，取输入 t qᵢ，另一配方设为 0。金点表示当前配方分量各自的贡献；相加才是总 q。重根时这组正交主轴不是唯一选择。';
  }
  function mount(lab,getState,onPoint){
    const views=lab.querySelector('[data-q-views]');views.innerHTML='<div class="eigen-views"><figure><figcaption>输入平面与等高线<span class="q-plot-label" data-contour-input></span></figcaption><canvas role="img" data-contour-plane aria-label="输入向量与二次型等高线：青色为正、珊瑚为负、金色为零"></canvas></figure><figure><figcaption>曲面 · 高度 z=q(x,y)<span class="q-plot-label" data-surface-value></span></figcaption><canvas role="img" data-q-surface aria-label="同一二次型的曲面；紫点高度等于当前 q；可用视角滑块旋转"></canvas></figure></div>';
    const slices=document.createElement('details');slices.className='optional-study';slices.dataset.qSections='';slices.innerHTML='<summary>选学：沿两条主轴分别切开地形</summary><p>只沿一条主轴走时，截面为 qᵢ(t)=λᵢt²。两图纵轴各自缩放，比较符号与数值，不比较画面高度。</p><div class="eigen-views q-section-views"><figure><figcaption>只走第一主轴，c₂=0</figcaption><canvas role="img" data-section-axis="0" aria-label="第一单位主轴的抛物线截面与当前分量贡献"></canvas></figure><figure><figcaption>只走第二主轴，c₁=0</figcaption><canvas role="img" data-section-axis="1" aria-label="第二单位主轴的抛物线截面，零特征值时为水平线"></canvas></figure></div><p data-section-note aria-live="polite"></p>';views.after(slices);
    const jump=document.createElement('div');jump.className='q-view-tools';jump.innerHTML='<button type="button" data-q-edit-jump>修改参数 ↓</button><span>改完后可一键回到联动图。</span>';views.before(jump);
    const controls=lab.querySelector('[data-q-controls]'),common=document.createElement('div');common.innerHTML='<div class="number-fields"><label>输入 x<input type="number" min="-3" max="3" step=".25" value="1" data-point-x aria-label="二次型输入 x"></label><label>输入 y<input type="number" min="-3" max="3" step=".25" value="1" data-point-y aria-label="二次型输入 y"></label></div><div>'+[['1,0','横轴 (1,0)'],['0,1','纵轴 (0,1)'],['1,1','对角 (1,1)'],['1,-1','另一对角 (1,−1)'],['0,0','原点']].map(([v,label])=>`<button type="button" data-q-point="${v}">${label}</button>`).join('')+'</div><details><summary>旋转曲面视角（不改变数学输入）</summary><label class="control">观察角度<span data-camera-value>35°</span><input type="range" min="-180" max="180" step="5" value="35" data-q-camera aria-label="曲面观察角度"></label></details><p class="feedback" data-point-error aria-live="polite"></p>';controls.append(common);
    const back=document.createElement('button');back.type='button';back.textContent='返回联动图 ↑';back.dataset.qReturn='';controls.prepend(back);const local=document.createElement('p');local.className='lab-readout';local.dataset.qLocalReadout='';controls.append(local);controls.tabIndex=-1;views.tabIndex=-1;jump.querySelector('button').addEventListener('click',()=>{controls.focus();controls.scrollIntoView({block:'start'});});back.addEventListener('click',()=>{views.focus();views.scrollIntoView({block:'start'});});
    const canvas=lab.querySelector('[data-contour-plane]'),surfaceCanvas=lab.querySelector('[data-q-surface]');let view,yaw=35,key='',data;
    function render(){
      const state=getState(),M=state.M,next=M.join(',');
      if(key!==next){
        key=next;
        data={mesh:math.mesh(M,24,3,v=>valueAt(state,v)),segments:math.contours(M,undefined,48,v=>valueAt(state,v))};
      }
      view=plane(canvas,3);
      if(view){
        for(const {level,points} of data.segments){
          view.line(...points,level>0?colors.input:level<0?colors.output:colors.basis,level===0?2:1.4);
        }
        const info=state.spectrum||math.analyze(M);
        if(info.kind==='PSD'||info.kind==='NSD'){
          const i=info.values.findIndex(n=>n===0),d=[info.Q[i],info.Q[2+i]],scale=3/Math.max(...d.map(Math.abs));
          view.line(d.map(n=>-n*scale),d.map(n=>n*scale),colors.basis,2);
        }
        if(state.spectrum){
          for(let i=0;i<2;i++){
            const v=[info.Q[i],info.Q[2+i]];
            view.line(v.map(n=>-3*n),v.map(n=>3*n),i?colors.secondary:colors.basis,2,[6,4]);
          }
        }
        if(!state.withhold)contourLabels(view,data.segments,state.point);
        if(info.kind==='PD'||info.kind==='ND'){
          // At level zero a definite form has only the origin.
          view.ctx.fillStyle='#95650e';
          view.ctx.beginPath();view.ctx.arc(...view.origin,3,0,Math.PI*2);view.ctx.fill();
        }
        view.arrow(state.point,colors.secondary,'',{width:3});
      }
      surface(surfaceCanvas,state,data,yaw);
      const q=valueAt(state,state.point),applied=math.apply(M,state.point);
      // Quarter-step entries and inputs in A and C give exact binary fractions
      // (up to six decimal places). Axis rotation in B can involve rounding.
      const approx=!!state.spectrum;
      const op=approx?'≈':'=';
      const height=approx?fmt(q):String(q);
      views.querySelector('[data-contour-input]').textContent='紫点 · 输入 '+pair(state.point);
      views.querySelector('[data-surface-value]').textContent='紫点 · q'+pair(state.point)+(state.withhold?' = ?':' '+op+' '+height);
      const prompt='输入 '+pair(state.point)+' 正是本题要算的点。先算 Ax，再与输入做点积。提交后核对读数，也可以换一点继续探索。';
      lab.querySelector('[data-q-value]').textContent=state.withhold?prompt:`输入 ${pair(state.point)}，Ax${op}${pair(applied)}。q=xᵀAx ${op} ${factor(state.point[0])}×${factor(applied[0])} + ${factor(state.point[1])}×${factor(applied[1])} ${op} ${height}。`+(state.point.every(n=>n===0)?'原点对任何矩阵都给零；不能只凭原点判断。':'一次取值只检查了这个输入，不是对所有输入的证明。');
      local.textContent=state.withhold?prompt:'当前输入 '+pair(state.point)+'，q'+op+height+'。可返回图像核对形状。';drawSections(lab,state);
      common.querySelectorAll('[data-point-x],[data-point-y]').forEach((el,i)=>{if(document.activeElement!==el)el.value=state.point[i];});
      const terms=[[M[0],'x²'],[2*M[1],'xy'],[M[3],'y²']].filter(([k])=>k!==0);
      const polynomial=terms.map(([k,variable],i)=>{
        const sign=k<0?'−':i?'+':'',n=fmt(Math.abs(k));
        return sign+(n==='1'?'':n)+variable;
      }).join('')||'0';
      lab.querySelector('[data-q-current]').innerHTML='<span>A'+op+matrix(M)+'</span><span>q(x,y)'+op+polynomial+'</span>';
      if(M.every(n=>n===0))lab.querySelector('[data-contour-note]').textContent='所有点都给 q=0。整个平面都是零等高集，曲面是水平面。';else lab.querySelector('[data-contour-note]').textContent='青色曲线取正值，珊瑚色取负值，金色标出零值。实线按 0、±1、±2、±4、±8 这些高度采样。正定或负定时，零值只在原点出现。';
    }
    common.querySelectorAll('[data-point-x],[data-point-y]').forEach((el,i)=>el.addEventListener('input',()=>{const n=Number(el.value);if(!el.value.trim()||!Number.isFinite(n)||Math.abs(n)>3||!Number.isInteger(n*4)){common.querySelector('[data-point-error]').textContent='本演示输入范围 −3 到 3，步长 0.25；无效值尚未改变图像。';return;}common.querySelector('[data-point-error]').textContent='';const next=getState().point.slice();next[i]=n;onPoint(next);}));common.querySelectorAll('[data-q-point]').forEach(b=>b.addEventListener('click',()=>{common.querySelector('[data-point-error]').textContent='';onPoint(b.dataset.qPoint.split(',').map(Number));}));common.querySelector('[data-q-camera]').addEventListener('input',e=>{yaw=Number(e.target.value);common.querySelector('[data-camera-value]').textContent=yaw+'°';render();});drag(canvas,()=>getState().point,onPoint,()=>view);slices.addEventListener('toggle',render);slices.querySelectorAll('canvas').forEach(c=>new ResizeObserver(render).observe(c));new ResizeObserver(render).observe(canvas);new ResizeObserver(render).observe(surfaceCanvas);
    return {render,reset(){yaw=35;common.querySelector('[data-q-camera]').value=35;common.querySelector('[data-camera-value]').textContent='35°';common.querySelector('[data-point-error]').textContent='';}};
  }
  document.querySelectorAll('[data-quadratic-explorer]').forEach(lab=>{
    let M=[2,1,1,2],point=[1,1],shown=false,plot;const controls=lab.querySelector('[data-q-controls]');controls.innerHTML='<div class="symmetric-editor matrix" aria-label="编辑实对称矩阵"><input type="number" min="-4" max="4" step=".25" value="2" data-sym="0" aria-label="矩阵 a"><input type="number" min="-4" max="4" step=".25" value="1" data-sym="1" aria-label="矩阵 b，上下同步"><span data-mirror-b aria-label="对称位置 b">1</span><input type="number" min="-4" max="4" step=".25" value="2" data-sym="3" aria-label="矩阵 d"></div><p>只编辑 a、b、d；另一格 b 自动同步。矩阵范围 −4 到 4，步长 0.25。</p><p class="feedback" data-matrix-error aria-live="polite"></p><div>'+Object.entries(math.presets).map(([key,p])=>`<button type="button" data-q-preset="${key}">${p.name}</button>`).join('')+'</div><button type="button" data-q-reset>全部重置为 A</button><button type="button" data-q-show>观察后显示分类解释</button>';
    function render(){plot.render();controls.querySelectorAll('[data-sym]').forEach(el=>{if(document.activeElement!==el){el.value=M[Number(el.dataset.sym)];el.removeAttribute('aria-invalid');}});controls.querySelector('[data-mirror-b]').textContent=fmt(M[1]);lab.querySelector('[data-q-classification]').textContent=shown?names[math.analyze(M).kind]+'。'+explanation({M}):'先改输入并比较正负：现在看到的几个值能否支持你的猜想？需要时按“显示分类解释”核对一般结论。';}
    plot=mount(lab,()=>({M,point}),p=>{point=p;render();});controls.querySelectorAll('[data-sym]').forEach(el=>el.addEventListener('input',()=>{const n=Number(el.value);if(!el.value.trim()||!Number.isFinite(n)||Math.abs(n)>4||!Number.isInteger(n*4)){el.setAttribute('aria-invalid','true');controls.querySelector('[data-matrix-error]').textContent='矩阵输入须为 −4 到 4 内的 0.25 倍数；尚未改变矩阵。';return;}el.removeAttribute('aria-invalid');controls.querySelector('[data-matrix-error]').textContent='';const i=Number(el.dataset.sym);M[i]=n;if(i===1)M[2]=n;shown=false;render();}));controls.querySelectorAll('[data-q-preset]').forEach(b=>b.addEventListener('click',()=>{M=math.presets[b.dataset.qPreset].M.slice();shown=false;controls.querySelector('[data-matrix-error]').textContent='';controls.querySelectorAll('[data-sym]').forEach(el=>el.removeAttribute('aria-invalid'));render();}));controls.querySelector('[data-q-show]').addEventListener('click',()=>{shown=true;render();});controls.querySelector('[data-q-reset]').addEventListener('click',()=>{M=[2,1,1,2];point=[1,1];shown=false;plot.reset();controls.querySelector('[data-matrix-error]').textContent='';controls.querySelectorAll('[data-sym]').forEach(el=>el.removeAttribute('aria-invalid'));render();});render();
  });
  document.querySelectorAll('[data-eigen-geometry]').forEach(lab=>{
    let values=[3,1],angle=45,point=[1,1],plot;const controls=lab.querySelector('[data-q-controls]');controls.innerHTML=[['0','λ₁',3,-3,3,.25],['1','λ₂',1,-3,3,.25],['angle','主轴旋转角 θ',45,0,180,15]].map(([id,label,value,min,max,step])=>`<label class="control">${label}<span data-spectrum-value="${id}">${value}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-spectrum="${id}" aria-label="${label}"></label>`).join('')+'<button type="button" data-spectrum-preset="3,1,45">回到 A</button><button type="button" data-spectrum-preset="2,0,45">一个零根</button><button type="button" data-spectrum-preset="2,-1,30">一正一负</button><button type="button" data-spectrum-preset="-2,-1,0">两个负根</button><button type="button" data-spectrum-preset="0,0,45">两个零根</button>';
    const state=()=>{const spectrum=math.fromSpectrum(values,angle);return {M:spectrum.M,spectrum,point};};
    function render(){plot.render();const s=state(),c=math.coordinates(s.spectrum.Q,point),q=values[0]*c[0]**2+values[1]*c[1]**2;lab.querySelector('[data-spectrum-readout]').textContent=`Q 的列为两条互相垂直的单位主轴；c=Qᵀx=${pair(c)}。q=${factor(values[0])}×(${fmt(c[0])})² + ${factor(values[1])}×(${fmt(c[1])})² ≈ ${fmt(q)}。`+names[s.spectrum.kind]+'。旋转主轴只改变朝向，两个平方项的权重符号不变。';controls.querySelectorAll('[data-spectrum]').forEach(el=>{const n=el.dataset.spectrum==='angle'?angle:values[Number(el.dataset.spectrum)];el.value=n;controls.querySelector(`[data-spectrum-value="${el.dataset.spectrum}"]`).textContent=n;});}
    plot=mount(lab,state,p=>{point=p;render();});controls.querySelectorAll('[data-spectrum]').forEach(el=>el.addEventListener('input',()=>{if(el.dataset.spectrum==='angle')angle=Number(el.value);else values[Number(el.dataset.spectrum)]=Number(el.value);render();}));controls.querySelectorAll('[data-spectrum-preset]').forEach(b=>b.addEventListener('click',()=>{const [l,m,t]=b.dataset.spectrumPreset.split(',').map(Number);values=[l,m];angle=t;point=[1,1];plot.reset();render();}));render();
  });
  document.querySelectorAll('[data-definiteness-challenge]').forEach(lab=>{
    const {bank,reasonOptions,assess}=window.LADefChallenges;let index=0,point=[1,1],plot,gate,hints=0;
    const tools=document.createElement('div');
    tools.className='def-task-tools';
    tools.innerHTML='<label>独立题库<select data-def-case aria-label="正定性练习矩阵">'+bank.map((item,i)=>`<option value="${i}">独立题 ${i+1}</option>`).join('')+'</select></label><button type="button" data-def-next>换一题</button><button type="button" data-def-reset>重置本题</button>';
    lab.querySelector('[data-q-current]').before(tools);
    const evidencePanel=document.createElement('div');
    evidencePanel.dataset.defEvidencePanel='';
    evidencePanel.innerHTML=`<p data-def-reason-label></p><ol data-def-arguments hidden></ol>
      <label><span>选择理由</span><select data-def-reason aria-label="分类理由"></select></label>
      <label class="control"><span data-def-evidence-label></span><input type="text" spellcheck="false" data-def-evidence aria-label="挑战证据数值"></label>
      <button type="button" data-def-hint>按需提示一步</button><p data-def-hint-output aria-live="polite"></p>`;
    const reasonField=evidencePanel.querySelector('[data-def-reason]'),evidenceField=evidencePanel.querySelector('[data-def-evidence]');
    function updateReasons(){const options=reasonOptions(bank[index]),specific=options.some(o=>o.length===4);reasonField.innerHTML='<option value="">先选择论证或理由</option>'+options.map(([id,text],i)=>`<option value="${id}">${specific?'论证 '+(i+1):text}</option>`).join('');const list=evidencePanel.querySelector('[data-def-arguments]');list.hidden=!specific;list.innerHTML=specific?options.map(([,text])=>'<li>'+text+'</li>').join(''):'';evidencePanel.querySelector('[data-def-reason-label]').textContent=specific?'核算下面三条论证。哪一条算得对，也足以推出分类？':'哪条理由能支持整个结论？一个点的值通常不够。';}updateReasons();
    const sampleAt=p=>p.every((n,i)=>n===bank[index].sample.point[i]);
    const state=()=>({M:bank[index].M,point,withhold:gate?.hidden()&&sampleAt(point)});
    function render(){
      const item=bank[index], slices=lab.querySelector('[data-q-sections]');
      evidencePanel.querySelector('[data-def-evidence-label]').textContent='独立计算 q'+pair(item.sample.point);
      evidencePanel.hidden=!gate?.active();
      slices.hidden=!!gate?.hidden();
      if(slices.hidden){slices.open=false;slices.querySelector('[data-section-note]').textContent='';}
      plot.render();
      lab.querySelector('[data-def-result]').textContent=gate?.hidden()?'提交后核对分类、论证与主轴截面。':names[item.kind]+'。'+item.proof+' '+explanation(state());
      gate?.sync();
    }
    function resetAnswer(){
      hints=0;
      evidencePanel.querySelector('[data-def-hint-output]').textContent='';
      updateReasons();
      evidenceField.value='';
      lab.querySelector('[data-q-sections]').open=false;
    }
    function clear(){resetAnswer();gate?.changed();}
    // Moving the probe changes no question data. Preserve the learner's choice and evidence.
    plot=mount(lab,state,p=>{point=p;render();});
    gate=window.LAStudy.challenge(lab,{retry:resetAnswer,question:()=>`第 ${index+1} 题 · 先选最具体的分类，再选充分的理由，最后算 q${pair(bank[index].sample.point)}。`,choices,submitLabel:'提交分类、理由与证据',assess:choice=>assess(bank[index],choice,reasonField.value,window.LAStudy.parseNumber(evidenceField.value)),render});
    lab.querySelector('[data-study-panel]').insertBefore(evidencePanel,lab.querySelector('[data-study-submit]'));
    lab.querySelectorAll('[data-study-mode]').forEach(b=>b.addEventListener('click',resetAnswer));
    evidenceField.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing){
        e.preventDefault();
        lab.querySelector('[data-study-submit]').click();
      }
    });
    tools.querySelector('[data-def-case]').addEventListener('change',e=>{index=Number(e.target.value);point=[1,1];clear();render();});tools.querySelector('[data-def-next]').addEventListener('click',()=>{index=(index+1)%bank.length;tools.querySelector('[data-def-case]').value=index;point=[1,1];clear();render();});tools.querySelector('[data-def-reset]').addEventListener('click',()=>{point=[1,1];plot.reset();clear();render();});
    [reasonField,evidenceField].forEach(el=>el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{gate.edited();render();}));
    evidencePanel.querySelector('[data-def-hint]').addEventListener('click',()=>{hints++;const M=state().M;evidencePanel.querySelector('[data-def-hint-output]').textContent=hints===1?'分类要覆盖整个二次型。一个正值不够证明正定，一个零值也不够证明半定。':hints===2?'尝试 q(1,0)、q(0,1)、q(1,1)、q(1,−1)，结果分别为 '+[[1,0],[0,1],[1,1],[1,-1]].map(p=>gate.hidden()&&sampleAt(p)?'待你计算':fmt(math.quadratic(M,p))).join('、')+'；再找一般理由。':bank[index].proof;});render();
  });
})();
