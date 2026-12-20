(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const trNodes = Array.from(document.querySelectorAll("[data-en]"), e => [e,e.textContent]);
  const sizes = Array.from(document.querySelectorAll("[data-dim]"));
  const moves = Array.from(document.querySelectorAll("[data-op]"));
  const data = window.MathRecords, checks = window.MathChecks, art = window.CheckFigures;
  const ranges = [0,1,2].map(i=>$("dim"+i));
  const text = (id,s) => { $(id).textContent = s; };
  const press = (button,on) => button.setAttribute("aria-pressed",String(on));
  const ns = "http://www.w3.org/2000/svg";
  let zh = /^zh/i.test(navigator.language);
  let knot = location.hash==="#knots", seed = 0, move = 0, level = null, batch = null;
  let broken = false;
  const say = (cn,en) => zh ? cn : en;
  const pretty = word => "["+word.join(", ").replace(/-/g,"−")+"]";
  function stop() {
    broken=true;
    $("fault").hidden=false;
    text("fault",say("数据未通过复核，暂不展示结果。请重新加载本页。","The data could not be checked. Reload to try again."));
    for(const id of ["packing","knots","mixed"]) $(id).hidden=true;
    for(const id of ["run","choosePack","chooseKnot","chooseMix"]) $(id).disabled=true;
    text("batch","");
  }
  function safe(action) {
    return () => {
      if(broken) return;
      try { action(); } catch { stop(); }
    };
  }
  function draw(id, title, items) {
    const svg=$(id);
    svg.setAttribute("aria-label",title);
    svg.replaceChildren(...items.map(({tag,attrs,text})=>{
      const element=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs)) element.setAttribute(key,String(value));
      if(text!==undefined)element.textContent=String(text);
      return element;
    }));
  }
  function showBoxes() {
    const d=ranges.map(ele=>Number(ele.value));
    const order=[0,1,2].sort((a,b)=>d[a]-d[b]||a-b);
    const sorted=order.map(k=>d[k]);
    const row=data.boxes.find(([size])=>checks.same(size,sorted));
    if(!row) throw new Error("missing");
    const pts=row[1].map(xyz=>d.map((_,j)=>xyz[order.indexOf(j)]));
    const result=checks.packing(d,pts);
    if (!result.exact) throw new Error("optimum");
    const {capacity,slots,count,optimum,volumeBound}=result;
    const levels=[...new Set(pts.map(v=>v[2]))].sort((a,b)=>a-b);
    if (!levels.includes(level))level=null;
    const showLayers=levels.length>1;
    const layerButtons=[null,...levels].map(z=>{
      const b=document.createElement("button");
      b.type="button";
      b.textContent=z===null ? say("全部","All layers") : "z = "+z;
      b.dataset.z=String(z);
      press(b,z===level);
      b.onclick=safe(()=>{
        level=z;
        showBoxes();
        const next=Array.from($("layers").children).find(el=>el.dataset.z===String(z));
        if(next) next.focus({preventScroll:true});
      });
      return b;
    });
    $("layers").hidden=!showLayers;
    $("layers").replaceChildren(...layerButtons);
    for(let i=0;i<3;i++)text("out"+i,String(d[i]));
    for(const b of sizes) press(b,b.dataset.dim===d.join(","));
    const size=d.join(" × ");
    text("boxSize",size);
    const layerCount=pts.filter(p=>p[2]===level).length;
    const caption = level===null ?
      say("已核对 "+count+" 件的坐标，均在容器内，彼此不重叠。",
        count+(count===1?" cube is":" cubes are")+" inside the container. All overlap checks passed.") :
      say("仅显示 z = "+level+" 层的 "+layerCount+" 件，统计仍按完整布局。",
        "Showing "+layerCount+" at z = "+level+". Totals include all layers.");
    draw("boxFig",size+". "+caption, art.cubes(d,pts,level));
    text("boxCaption",caption);
    text("volume",String(Math.min(24,volumeBound)));
    text("max",String(optimum));
    text("placed",String(count));
    let why;
    if (capacity===1 && volumeBound>1) {
      why=say("两件要分开，至少有一个方向得留出 10。这里三条边都短于 10，所以只能放一件。",
        "Two cubes need a gap of 5 between their starting points along at least one axis. Every side is shorter than 10, so only one fits.");
    } else if (capacity>24) {
      why=say("网格有 "+capacity+" 个位置，但只有 24 件，已全部装入。两个上界都按库存截断。",
        "The grid has "+capacity+" spaces. All 24 available cubes fit. Both bounds are capped by supply.");
    } else {
      why=say("沿三个方向分别可排 "+slots.join("、")+" 个。"+
        (optimum<volumeBound?"分散的空隙合起来虽大，却容不下下一件。":"实际布局已达到体积上界。"),
        "A "+slots.join(" × ")+" grid fits. "+(optimum<volumeBound?
          "The gaps add up to enough volume but leave no room for another cube.":
          "The layout reaches the volume bound."));
    }
    text("boxReason",why);
    text("capProof","min(24, "+slots.join(" × ")+") = "+optimum);
    text("coords","  x     y     z\n"+pts.map(p=>p.map(v=>String(v).padStart(3)).join("   ")).join("\n"));
  }
  function poly(id, terms) {
    const el=$(id);
    el.textContent="P₂(q) = ";
    terms.forEach(([k,v],i)=>{
      const term=document.createElement("span");
      term.className="term";
      if(i) el.append(v<0 ? " − " : " + ");
      else if(v<0) el.append("−");
      if(!k||Math.abs(v)!==1)term.append(String(Math.abs(v)));
      if(k) {
        term.append("q");
        if(k!==1){
          const sup=document.createElement("sup");
          sup.textContent=String(k).replace("-","−");
          term.append(sup);
        }
      }
      el.append(term);
    });
  }
  function seedOptions(){
    const options=[];
    for(let k=0;k<data.braids.length;k+=6) {
      const [n,w]=data.braids[k], item=document.createElement("option");
      item.value=String(k);
      const title=k===0?say("三叶结","Trefoil"):k===6?say("八字结","Figure-eight"):
        k===12?say("平凡结","Unknot"):k===18?say("霍普夫链环","Hopf link"):String(1+k/6).padStart(2,"0");
      item.textContent=title+" · B"+n+" "+pretty(w);
      options.push(item);
    }
    $("seed").replaceChildren(...options);
    $("seed").value=String(seed);
  }
  function showKnot() {
    const [n,w,actual]=data.braids[seed+move];
    const [n0,w0,reference]=data.braids[seed];
    const v=checks.braid(n,w);
    const expected=move===1 ? reference.map(([p,c])=>[-p,c]).reverse():reference;
    if(!checks.same(v.terms,actual)||!checks.same(actual,expected)||
        !checks.same(checks.variations(n0,w0)[move],[n,w]))throw new Error("mismatch");
    const word="B"+n+" "+pretty(w);
    text("wordId",word);
    const count=v.components;
    const caption=say("末端顺序 "+pretty(v.permutation)+"，闭包共 "+count+" 个分支。",
      "End order "+pretty(v.permutation)+" · "+count+(count===1?" component":" components")+" after closure.");
    draw("knotFig",word+". "+caption,art.strands(n,w));
    text("knotCaption",caption);
    for(const b of moves)press(b,Number(b.dataset.op)===move);
    poly("poly",actual);
    text("comparison",say("逐项吻合 · 浏览器独立复算 "+v.states+" 个状态","Every coefficient matches · "+v.states+" states checked"));
    const mirrored=checks.same(actual,reference);
    const reasons=[
      say("正负号表示交叉方向。试一下镜像，将所有交叉反向。",
        "The signs specify the crossings. Try the mirror to reverse all of them."),
      mirrored?say("把 q 换成 q⁻¹，当前多项式保持不变。只凭这一点不能判定结和镜像等价。",
        "Replacing q with its reciprocal leaves this polynomial unchanged. Equality alone does not establish equivalence."):
        say("所有交叉都反向，指数随之变号。多项式不同，说明这个闭包与其镜像有别。",
          "All crossings reverse, so every exponent changes sign. The two polynomials distinguish these mirror images."),
      say("相邻的正反交叉互相抵消。它们增加了计算状态数，闭包的多项式不变。",
        "The new crossings undo one another. There are more smoothing states but the polynomial stays the same."),
      say("在辫字首尾添一对相反交叉。闭合后可以沿辫子移动它们并抵消。",
        "Put opposite crossings at the two ends. After closure they slide together and cancel."),
      say("增加一股和一个正交叉。闭合后多出的小圈可以解开，多项式不变。",
        "Add a strand and a positive crossing. The extra curl untwists after closure, leaving the polynomial unchanged."),
      say("增加一股和一个负交叉。多出的交叉改变了扭数，归一化后多项式不变。",
        "Add a strand and a negative crossing. The writhe changes but the normalized polynomial is unchanged.")
    ];
    text("knotReason",reasons[move]);
    text("stateProof",say("平滑状态","Smoothing states")+"  2"+power(w.length)+" = "+v.states+"   ·   w = "+v.writhe);
    text("terms",say("指数      系数","power    coefficient")+"\n"+
      actual.map(t=>t.map(v=>String(v).padStart(4)).join("      ")).join("\n"));
  }
  function power(n) {return String(n).split("").map(c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("");}
  const solver=window.MixedPacking, mixedData=window.MixedRecords;
  let index=31, algorithm=0, plane=false, mixed=location.hash==="#mixed";
  const methodKeys=Array.from(document.querySelectorAll("[data-method]"));
  function caseList(){
    $("mixCase").replaceChildren(...mixedData.map(([items,x],i)=>{
      const o=document.createElement("option");
      o.value=String(i);
      const n=String(i+1).padStart(2,"0");
      const rate=(100*solver.check(items,x)/720).toFixed(1).replace(/\.0$/,"");
      o.textContent=say("样例 "+n+" · 网站贪心 "+rate+"%","Case "+n+" · Site greedy "+rate+"%");
      return o;
    }));
    $("mixCase").value=String(index);
  }
  function showMix(){
    const [items,a,b]=mixedData[index], dp=solver.solve(items);
    const layout=[a,b,dp.layout][algorithm];
    const used=solver.check(items,layout),z=Number($("plane").value);
    if(solver.check(items,dp.layout)!==720)throw new Error("incomplete");
    for(const btn of methodKeys)press(btn,Number(btn.dataset.method)===algorithm);
    press($("solid"),!plane);
    press($("flat"),plane);
    $("sliceBar").hidden=!plane;
    text("height",String(z));
    const title=[
      say("C++ · 网站默认贪心","C++ · Site greedy"),
      say("C++ · 几何优先","C++ · Geometry first"),
      say("JavaScript · 子集动态规划","JavaScript · Subset DP")
    ][algorithm];
    text("solverLabel",title);
    const view=plane ? say("水平切片 "+z+" ≤ z < "+(z+1)+"，每格为 1 × 1。","Slice "+z+" ≤ z < "+(z+1)+". Each square is 1 × 1.") :
      say("颜色与下表中 A、B、C、D 对应。切换水平切片可以查看遮挡处。",
          "Colors match boxes A–D in the table. Use the cross-section to see behind them.");
    text("mixCaption",view);
    draw("mixFig",title+". "+view,plane?art.floorPlan(layout,z):art.cubes(solver.bin,layout,null,true));
    text("mixCount",layout.length+" / 4");
    text("mixFree",String(720-used));
    text("mixUse",(100*used/720).toFixed(1).replace(/\.0$/,"")+"%");
    const missing=items.map((_,id)=>id).filter(i=>!layout.some(p=>p[0]===i)).map(i=>"ABCD"[i]).join(", ");
    const msg=algorithm===2 ?
      say("保留了 "+dp.states+" 种子集与外包尺寸组合。四件均放入，坐标和旋转全部通过复核。",
          "The DP kept "+dp.states+" subset and size combinations. All four boxes fit with valid coordinates and orientations.") :
      missing ? say("剩下 "+missing+" 没有装入。这种摆法使用了 "+used+" / 720 的体积。切换子集 DP 看另一种布局。",
        "Unplaced boxes "+missing+". This layout uses "+used+" of 720 volume units. Try subset DP for another arrangement.") :
      say("这个贪心布局已经装满，体积利用率达到了上界。",
        "The greedy layout fills the container, so it reaches the volume bound.");
    text("mixReason",msg);
    $("mixRows").replaceChildren(...items.map((d,i)=>{
      const p=layout.find(row=>row[0]===i),tr=document.createElement("tr");
      for(const value of ["ABCD"[i],d.join("×"),p?"("+p.slice(1,4).join(",")+")":say("未装入","Unused"),p?p.slice(4).join("×"):"–"]){
        const cell=document.createElement("td");
        cell.textContent=value;
        tr.append(cell);
      }
      return tr;
    }));
  }
  $("mixCase").onchange=safe(()=>{index=Number($("mixCase").value);showMix();});
  for(const b of methodKeys)b.onclick=safe(()=>{algorithm=Number(b.dataset.method);showMix();});
  $("solid").onclick=safe(()=>{plane=false;showMix();});
  $("flat").onclick=safe(()=>{plane=true;showMix();});
  $("plane").oninput=safe(showMix);
  function summary(){
    if(!batch)return;
    $("batch").classList.add("done");
    text("batch",say(batch.optima+" 组正方体、"+batch.mix.n+" 组混装和 "+batch.braidCount+" 个多项式均已复核。",
      batch.optima+" cube cases, "+batch.mix.n+" mixed loads and "+batch.braidCount+" polynomials checked."));
  }
  function render(){
    document.documentElement.lang=zh?"zh-CN":"en";
    document.title=say("怎样验证助手的计算？","Can you check the answer?")+" · Qiyu Dong";
    for(const [e,cn] of trNodes)e.textContent=zh ? cn : e.dataset.en;
    text("lang",say("EN","中文"));
    $("lang").setAttribute("aria-label",say("English","中文"));
    $("packing").hidden=knot||mixed;
    $("knots").hidden=!knot;
    $("mixed").hidden=!mixed;
    press($("choosePack"),!knot&&!mixed);
    press($("chooseMix"),mixed);
    press($("chooseKnot"),knot);
    caseList();
    showMix();
    seedOptions();
    showBoxes();
    showKnot();
    summary();
  }
  function choose(next) {
    knot=next===true;
    mixed=next==="mixed";
    render();
  }
  $("lang").onclick=safe(()=>{zh=!zh;render();});
  $("choosePack").onclick=safe(()=>choose(false));
  $("chooseMix").onclick=safe(()=>choose("mixed"));
  $("chooseKnot").onclick=safe(()=>choose(true));
  for(const range of ranges)range.oninput=safe(()=>{level=null;showBoxes();});
  for(const b of sizes)b.onclick=safe(()=>{
    const dims=b.dataset.dim.split(",");
    ranges.forEach((e,i)=>{e.value=dims[i];});
    level=null;
    showBoxes();
  });
  $("seed").onchange=safe(()=>{seed=Number($("seed").value);showKnot();});
  for (const b of moves)b.onclick=safe(()=>{move=Number(b.dataset.op);showKnot();});
  $("run").onclick=safe(()=>{
    $("run").disabled=true;
    text("batch",say("正在复算…","Checking…"));
    requestAnimationFrame(safe(()=>{
      batch=checks.checkAll(data);
      batch.mix=solver.measure(mixedData);
      if(!checks.same(batch.mix.full,[9,9,9,84]))throw new Error("mixed results");
      if(batch.optima!==batch.boxCount)throw new Error("incomplete");
      summary();
      $("run").disabled=false;
    }));
  });
  safe(()=>{
    render();
    $("run").disabled=false;
  })();
})();
