(function (factory) {
  'use strict';
  const V = typeof module==='object'&&module.exports ? require('../../algorithms/assets/visual.js') : globalThis.VisualStudio;
  const labs = factory(V);
  if (typeof module==='object'&&module.exports) module.exports = labs;
  else V.mount(labs);
})(function (V) {
  'use strict';
  const {C,text,rect,box,row,dot,node,line,path,arrow,list,sum,fmt,frame,range,choice}=V;
  const labs={};

  const add=(u,v)=>u.map((x,i)=>x+v[i]);
  const mult=(a,v)=>v.map(x=>a*x);
  const mm=(a,b)=>a.map(r=>b[0].map((_,j)=>sum(r.map((v,i)=>v*b[i][j]))));
  const pair=v=>'('+v.map(x=>fmt(x)).join(', ')+')';
  const length=v=>Math.hypot(...v);
  const near=x=>Math.abs(x)<1e-10;
  const corner=(x,y,w,h,c=C.ink)=>path([[x+5,y],[x,y],[x,y+h],[x+5,y+h]],c,1.5)+path([[x+w-5,y],[x+w,y],[x+w,y+h],[x+w-5,y+h]],c,1.5);
  function matrix(a,x,y,hot=()=>'',dx=32,dy=27){
    let html=corner(x-4,y-1,a[0].length*dx+8,a.length*dy+2);
    a.forEach((r,i)=>r.forEach((v,j)=>{
      const X=x+j*dx,Y=y+i*dy,style=hot(i,j);
      html+=style?box(X+1,Y+1,dx-2,dy-2,fmt(v),style,14):text(X+dx/2,Y+dy/2+5,fmt(v),14);
    }));
    return html;
  }
  // Same physical scale on both axes. Set an explicit extent before drawing any vector.
  function plane(bound=4,step=1) {
    const cx=168,cy=120,scale=99/bound;
    const loc=([x,y])=>[cx+x*scale,cy-y*scale],org=[cx,cy];
    let grid='';
    const q=Math.floor(bound/step);
    for(let i=-q;i<=q;i++){
      if(i===0)continue;
      const d=scale*i*step;
      grid+=line(cx+d,cy-99,cx+d,cy+99,C.grid,1)+line(cx-99,cy+d,cx+99,cy+d,C.grid,1);
    }
    grid+=arrow(cx-106,cy,cx+110,cy,C.slate,1.4)+arrow(cx,cy+105,cx,cy-108,C.slate,1.4)+
      text(cx+121,cy+4,'x',12,C.slate)+text(cx+11,13,'y',12,C.slate)+
      text(12,16,'每格 '+fmt(step),12,C.slate,600,'start');
    const segment=(a,b,c=C.teal,w=2,dash='')=>line(...loc(a),...loc(b),c,w,dash);
    const vector=(v,c=C.teal,from=[0,0],w=3,dash='')=>arrow(...loc(from),...loc(v),c,w,dash,9);
    const point=(v,c=C.teal,r=4)=>dot(...loc(v),r,c,C.paper,1.35);
    function curve(fun,lo,hi,c=C.teal,w=2,dash='',count=80){
      return path(list(count+1).map(i=>loc(fun(lo+i*(hi-lo)/count))),c,w,'none',dash);
    }
    function infinite(p,d,c=C.teal,w=2,dash=''){
      // Intersect a parametric line with the visible square.
      const t=[];
      for(const i of [0,1]){
        if(near(d[i]))continue;
        for(const a of [-bound,bound]){
          const f=(a-p[i])/d[i],v=add(p,mult(f,d));
          if(Math.abs(v[1-i])<=bound+1e-6)t.push(f);
        }
      }
      if(!t.length)return '';
      return segment(add(p,mult(Math.min(...t),d)),add(p,mult(Math.max(...t),d)),c,w,dash);
    }
    return {grid,loc,org,scale,segment,vector,point,curve,infinite};
  }
  function pickPlane(bound,x,y){return [(x-168)*bound/99,(120-y)*bound/99];}
  const legend=(a,b)=>line(19,248,35,248,C.teal,3)+text(43,253,a,13,C.teal,650,'start')+
    line(174,248,190,248,C.gold,3,'5 2')+text(198,253,b,13,C.gold,650,'start');
  const ff=(html,title,formula,note,data)=>frame(html,title,formula,note,data,264);

  labs.l00={
    knobs:[range('竖线位置 x',-3,3,2),range('另一式 x + y',-1,3,3)],
    locate(x,y){const [a,b]=pickPlane(4,x,y);return {0:a,1:a+b};},
    run(a,b){
      const p=plane(),v=[a,b-a],shown=Math.abs(v[1])<=4;
      const s=p.grid+p.infinite([a,0],[0,1],C.teal,3)+p.infinite([0,b],[1,-1],C.gold,2.8,'7 4')+
        (shown?p.point(v,C.ink,5):text(168,216,'交点在图框上方',13,C.ink))+
        legend('x = '+fmt(a),'x + y = '+fmt(b));
      return [ff(s,'竖直线也能和斜线相交',`x = ${fmt(a)}\ny = ${fmt(b)} − (${fmt(a)}) = ${fmt(v[1])}\n交点 ${pair(v)}`,
        (shown?'实心点同时满足两个条件。':'当前 y 超过图上限 4。移回框内再核对。')+'固定 x 后，另一条方程只剩一个未知量。纵向不是一个固定的 y。',
        {a,b,v,shown})];
    }
  };
  labs.l01={
    knobs:[range('终点 Q 的 x',-3,3,2),range('终点 Q 的 y',-3,3,2),choice('起点 P',['(−1, 1)','(1, −1)','原点'])],
    locate(x,y){const [a,b]=pickPlane(4,x,y);return {0:a,1:b};},
    run(x,y,mode){
      const a=[[-1,1],[1,-1],[0,0]][mode],q=[x,y],diff=add(q,mult(-1,a)),corner=[x,a[1]];
      const p=plane(),overlap=near(length(a));
      let s=p.grid+p.segment(a,corner,C.slate,1.4,'4 3')+p.segment(corner,q,C.slate,1.4,'4 3');
      s+=p.vector(q,C.teal,a,overlap?6:3.2)+p.vector(diff,C.gold,[0,0],2.5,'5 4')+
        p.point(a,C.teal,4)+p.point(q,C.teal,3)+legend('从 P 到 Q','平移到原点');
      return [ff(s,near(length(diff))?'起点和终点相同':'把同一位移移到原点',
        `P = ${pair(a)}，Q = ${pair(q)}\nΔx = ${fmt(x)} − (${fmt(a[0])})\nΔy = ${fmt(y)} − (${fmt(a[1])})\n位移 = ${pair(diff)}`,
        near(length(diff))?'两支箭头都缩为点，位移是零向量。':overlap?'起点就是原点，两支箭头完全重合。':'虚折线记录先走横向、再走纵向。橙色虚箭头从原点出发，终点坐标读出位移。',{a,q,diff})];
    }
  };

  labs.l02={
    knobs:[choice('规则',['2x','x²','x³'],2),range('输入 a',-2,2,1),range('输入 b',-2,2,-1)],
    run(mode,a,b){
      const F=x=>[2*x,x*x,x*x*x][mode],u=a+b,L=F(u),R=F(a)+F(b);
      const max=Math.max(2,Math.abs(L),Math.abs(R),Math.abs(F(a)),Math.abs(F(b)));
      const x=v=>168+v/max*137;
      const bar=(v,y,c)=>rect(Math.min(168,x(v)),y,Math.abs(x(v)-168),17,c,'none',2)+dot(x(v),y+8.5,4,c);
      let s=row([`F(${a}) = ${F(a)}`,`F(${b}) = ${F(b)}`],8,()=> 'plain',{size:14})+line(168,65,168,190,C.rule,1.5)+
        text(12,64,`先相加，F(${u}) = ${fmt(L)}`,14,C.teal,650,'start')+bar(L,76,C.teal)+
        text(12,131,`先分别算，再相加得到 ${fmt(R)}`,14,C.gold,650,'start')+bar(R,142,C.gold)+
        text(168,201,'0',12,C.slate);
      return [frame(s,L!==R?'一次失败就足够':mode?'这一次相等，先别下结论':'这次相等，还能给一般证明',
        `F(a + b) = ${fmt(L)}\nF(a) + F(b) = ${fmt(R)}`,
        L!==R?'两个结果不相等，已找到违反加法规则的一对输入。三个候选都把零送到零。':
          mode?'把 a 和 b 都调成 1 再试。相反数或含零的样本常常掩盖了问题。':'2(a + b)=2a + 2b，且 2(ca)=c(2a)。这里 c 是任意实数。两条规则对所有输入成立。',
        {a,b,L,R,mode},214)];
    }
  };

  labs.l03={
    knobs:[range('第三支用 t 份',-2,3,1),choice('目标坐标',['(2, 1)','(0, 0)','(1, −1)'])],
    run(t,mode){
      const target=[[2,1],[0,0],[1,-1]][mode],a=target[0]-t,b=target[1]-t,corner=[a,0],rest=[a,b];
      const p=plane(4),s=p.grid+p.vector(corner,C.teal)+p.vector(rest,C.blue,corner)+
        p.vector(target,C.gold,rest,2.7,'6 2')+p.point(target,C.ink,5)+
        legend('水平，蓝色竖直','斜向 (1, 1)');
      return [ff(s,'目标不动，配方在变',
        `(a, b, t) = ${pair([a,b,t])}\n(a + t, b + t) = ${pair(target)}`,
        mode===1?(t?'零向量也有非零的配方，立刻证明三支相关。':'把 t 调离 0，再看有没有别的零配方。'):
        '先沿横轴和竖轴走到 '+pair(rest)+'，再走 '+t+' 份 (1, 1)。每多一份斜向，就可各少一份横向、竖向。',{t,target,a,b,rest})];
    }
  };

  labs.l04={
    knobs:[choice('读取输出',['第 1 行','第 2 行']),range('第三个输入 z',-3,3,2)],
    run(i,z){
      const a=[[2,-1,3],[1,4,-2]],v=[1,2,z],prod=a[i].map((c,j)=>c*v[j]),result=a.map(r=>sum(r.map((x,j)=>x*v[j])));
      return list(3).map(j=>{
        const s=text(78,22,'2 × 3',14,C.slate)+text(190,22,'3 × 1',14,C.slate)+text(286,22,'2 × 1',14,C.slate)+
          matrix(a,18,58,(u,k)=>u===i?(k===j?'active':'keep'):'',40,33)+
          text(155,95,'×',19)+matrix(v.map(x=>[x]),174,41,(k)=>j===k?'mark':'',32,33)+text(235,95,'=',19)+
          corner(257,57,61,68)+box(262,61+i*31,51,27,j===2?fmt(result[i]):'?',j===2?'keep':'plain')+
          text(287,81+(1-i)*31,'·',17,C.slate)+
          row(prod.map((v,k)=>k<=j?fmt(v):'·'),164,k=>k===j?'mark':k<j?'keep':'faded');
        return frame(s,`第 ${i+1} 行与输入列 · 第 ${j+1} 对`,`${fmt(a[i][j])} × (${fmt(v[j])}) = ${fmt(prod[j])}\n当前小计 = ${fmt(sum(prod.slice(0,j+1)))}`,
          j===2?'这三项只决定一个输出。切换行再算另一格。整支输出列从上到下是 '+pair(result)+'。':'矩阵中高亮的格子和输入列里同序号的格子配对。先在纸上预测下一项。',{a,i,j,v,result,prod},214);
      });
    }
  };

  labs.l04t={
    knobs:[range('A 右上角',-2,3,2),choice('查看分组',['按行求和','按列求和'])],
    run(a,byCol){
      const A=[[1,-1,a],[2,1,0]],B=[[2,1],[3,-2],[1,4]];
      const table=A.map((r,i)=>r.map((x,j)=>x*B[j][i])),AB=mm(A,B),BA=mm(B,A);
      const M=byCol?BA:AB,diag=M.map((r,i)=>r[i]);
      return list(diag.length).map(k=>{
        const marked=(i,j)=>(byCol?j:i)===k?'keep':'';
        let s=text(63,18,'A',15)+text(200,18,'B',15)+matrix(A,18,46,marked,30,25)+matrix(B,166,34,(i,j)=>marked(j,i),34,25);
        s+=text(20,132,'aᵢⱼ × bⱼᵢ',14,C.slate,600,'start')+text(250,132,byCol?'BA 的对角':'AB 的对角',13,C.slate)+
          matrix(table,18,155,(i,j)=>marked(i,j)?'mark':'',42,28)+
          matrix(diag.map(x=>[x]),226,byCol?145:155,i=>i===k?'active':'',48,26);
        return frame(s,byCol?'BA 有三项对角元':'AB 有两项对角元',
          `第 ${k+1} 项 = ${fmt(diag[k])}\n迹 = ${diag.map(v=>v<0?'('+fmt(v)+')':v).join(' + ')} = ${sum(diag)}`,
          '左下的六格是逐项乘积。'+(byCol?'沿列看，同一列加起来给 BA 的一个对角元。':'沿行看，一行加起来给 AB 的一个对角元。')+'改变分组，六项本身没有变化。',
          {A,B,AB,BA,table,byCol,k,diag},236);
      });
    }
  };

  labs.l05={
    knobs:[range('剪切量 k',-2,2,1),choice('同一变换的输入',['(1, 1)','(0, 1)','(2, 0)'])],
    run(k,i){
      // P=[1 k;0 1], A=[2 0;0 1]. No normalization of the physical vector.
      const x=[[1,1],[0,1],[2,0]][i],y=[2*x[0],x[1]],pinv=([u,v])=>[u-k*v,v];
      const p=plane(),c=pinv(x),d=pinv(y);
      return [x,x,y,y].map((v,j)=>{
        const oblique=j===1||j===2,rep=[x,c,d,y][j];
        let s=p.grid;
        if(oblique){
          s='';
          for(let i=-12;i<=12;i++)s+=p.infinite([i,0],[k,1],i===0?C.slate:C.grid,i===0?1.8:1);
          for(let i=-4;i<=4;i++)s+=p.infinite([0,i],[1,0],i===0?C.slate:C.grid,i===0?1.8:1);
          s+=p.vector([1,0],C.blue)+p.vector([k,1],C.blue);
        }
        if(j>1)s+=p.vector(x,C.teal,[0,0],4.5);
        s+=p.segment([rep[0],0],v,C.blue,1.7,'3 3')+p.vector(v,j>1?C.gold:C.teal,[0,0],j>1?2.8:3.4,j>1?'5 3':'')+p.point(v,j>1?C.gold:C.teal,4);
        s+=legend('原箭头',j>1?'变换后':'尚未变换');
        return ff(s,['标准坐标里看输入','只换尺子，箭头不动','应用变换，仍用斜坐标','换回原来的尺子'][j],
          `${oblique?'基 B 的读数':'标准坐标'} ${pair(rep)}\n实际端点 ${pair(v)}`,
          ['先记住原端点。下一帧蓝色箭头给出两支基向量。',`对基 (1,0)、(${k},1)，新读数是 (x − ky, y)。网格变了，实际端点不变。`,
            `新坐标中用 (u,v) ↦ (2u + kv,v)，这里 k = ${fmt(k)}。${x[0]===0?'这支输入恰好是变换的不动向量。':'实际横坐标翻倍，纵坐标不变。'}`,
            '最后用 (u,v) ↦ (u + kv,v) 读回标准坐标。改变 k 再算，终点仍与直接应用 A 一致。'][j],
          {k,x,c,d,y,rep,v,j});
      });
    }
  };
  labs.l06={
    knobs:[range('自由变量 z',-3,3,0),choice('要求的输出',['(2, 1)','(0, 0)','(−1, 2)'])],
    run(z,mode){
      const w=[[2,1],[0,0],[-1,2]][mode],a=w[0]-z,b=w[1]-z,v=[a,b,z];
      const s=matrix([[1,0,1],[0,1,1]],15,41,(i,j)=>j===2?'keep':'',30,28)+
        text(125,74,'×',17)+matrix(v.map(x=>[x]),147,27,i=>i===2?'mark':'',41,28)+text(209,74,'=',17)+
        matrix(w.map(x=>[x]),243,41,()=> 'keep',48,28)+text(60,130,'3 个输入分量',13,C.slate)+text(256,130,'2 个输出分量',13,C.slate);
      const X=t=>163+t*22;
      let bars='';
      v.forEach((t,j)=>{
        const y=151+31*j;
        bars+=line(48,y,278,y,C.rule,1.3)+text(19,y+5,'xyz'[j],15)+line(X(0),y,X(t),y,j===2?C.gold:C.teal,5)+dot(X(t),y,5,j===2?C.gold:C.teal)+text(313,y+5,fmt(t),14);
      });
      return [frame(s+bars+line(163,139,163,225,C.slate,1.3,'3 3')+text(163,241,0,12,C.slate),
        '三格输入，两个独立输出方向',
        `x + z = ${fmt(a+z)}\ny + z = ${fmt(b+z)}\n输入 ${pair(v)}`,
        mode===1?'目标为零，滑块描出零空间中的一段。z 可以是任意实数。':
        '把 z 加 1，前两项各减 1，输出仍固定。换两组 z，输入之差总是 (−1, −1, 1) 的倍数。',{v,w,z},249)];
    }
  };
  labs.l07={
    knobs:[range('先沿 x 伸缩 a 倍',-2,2,-1),range('再沿 y 伸缩 b 倍',-2,2,2)],
    run(a,b){
      const p=plane(),src=[[0,0],[2,0],[0,1]],dets=[1,a,a*b];
      return dets.map((det,j)=>{
        const u=j===0?1:a,v=j<2?1:b,pts=[[0,0],[u*2,0],[0,v]];
        const outline=(q,color,width,fill,dash='')=>path([...q,q[0]].map(p.loc),color,width,fill,dash);
        const s=p.grid+outline(pts,C.teal,2.4,C.sky)+outline(src,C.gold,1.8,'none','5 4')+
          p.vector(pts[1],C.teal)+p.vector(pts[2],C.blue)+p.point(pts[1],C.teal)+p.point(pts[2],C.blue)+
          legend('当前三角形','原三角形');
        return ff(s,['固定顶点顺序','只改横坐标','再改纵坐标'][j],
          `${j===2?'('+fmt(a)+') × ('+fmt(b)+') = ':''}${fmt(det)}\n有向面积 ${fmt(det)}\n普通面积 ${Math.abs(det)}`,
          det===0?'一条边缩成点，三角形压扁，后续线性变换也不能恢复丢失的面积。':
          '按原点、绿端点、蓝端点的顺序读。'+(det<0?'现在是顺时针，符号为负。':'现在是逆时针，符号为正。')+'两次反向可以互相抵消。',{pts,det,a,b,j});
      });
    }
  };
  labs.l08={
    knobs:[range('第二支箭头的 x',-3,3,3),range('第二支箭头的 y',-3,3,1)],
    locate(x,y){const [a,b]=pickPlane(4,x,y);return {0:a,1:b};},
    run(x,y){
      const p=plane(),v=[x,y],u=[1,1],t=(x+y)/2,foot=mult(t,u),r=add(v,mult(-1,foot));
      let s=p.grid+p.infinite([0,0],u,C.slate,1.8,'4 3')+p.vector(v,C.teal,[0,0],4.4)+
        p.vector(foot,C.blue,[0,0],2.3,'4 3')+p.vector(v,C.gold,foot,3,'6 3')+p.point(foot,C.blue)+
        legend('原向量 v','垂直余量 r');
      if(length(r)>.3&&length(foot)>.3){
        const q=add(foot,mult(-.23*Math.sign(t),u)),move=mult(.28/length(r),r);
        s+=path([q,add(q,move),add(foot,move)].map(p.loc),C.gold,1.4);
      }
      return [ff(s,near(length(r))?'余量为零，不能单位化':'投影去掉后，留下垂直方向',
        `v = ${pair(v)}\nt = (x + y)/2 = ${fmt(t)}\nr = ${pair(r)}\n(1, 1) · r = 0`,
        near(length(r))?'v 已在第一支的直线上，不可能靠它补出基。把端点移离虚线。':'蓝点是垂足。橙箭头从垂足指向 v 的终点。把它平移回原点，就能和第一支构成一组正交基。',{u,v,r,t,foot})];
    }
  };

  labs.l09={
    knobs:[range('第二次测量权重 w',1,9,3),range('试一个常数 c',0,10,6,.25)],
    locate(x){return {1:(x-34)/27};},
    run(w,c){
      const best=(2+8*w)/(1+w),F=t=>(t-2)**2+w*(t-8)**2,X=t=>34+27*t,
        max=Math.max(F(0),F(10)),Y=y=>166-123*y/max;
      let s=text(16,22,'加权误差',14,C.slate,600,'start')+arrow(34,166,320,166,C.slate,1.6)+arrow(34,166,34,32,C.slate,1.6);
      for(let i=0;i<=10;i+=2)s+=text(X(i),186,i,13)+line(X(i),162,X(i),170,C.slate,1);
      s+=text(323,184,'c',14)+path(list(101).map(i=>[X(i/10),Y(F(i/10))]),C.teal,2.6)+
        line(X(best),Y(F(best)),X(best),166,C.teal,2,'3 3')+line(X(c),Y(F(c)),X(c),166,C.gold,2,'4 3')+
        dot(X(best),Y(F(best)),7,C.teal)+dot(X(c),Y(F(c)),4,C.gold)+
        text(169,213,'绿点是最低处，橙点是当前尝试',13,C.slate);
      return [frame(s,near(c-best)?'两个点恰好重合':'两个读数共用一个估计值',
        `误差 = ${fmt(F(c))}\n最佳常数 = ${2+8*w}/${1+w} ≈ ${fmt(best)}\n最小误差 ≈ ${fmt(F(best))}`,
        '竖轴按当前权重调整。'+(near(c-best)?'残差与 (1,1) 加权正交。':'滑块每格 0.25，最佳值可能落在两格之间。绿点按公式精确定位。'),
        {w,c,best,error:F(c),min:F(best)},226)];
    }
  };

  labs.l10={
    knobs:[choice('两个特征值',['3 与 1','−2 与 1','1 与 −1']),range('第一方向系数 c',-1,1,.25,.25)],
    run(mode,c){
      const p=plane(1.2,.5),[l,m]=[[3,1],[-2,1],[1,-1]][mode];
      const u=[1,1],v=[1,-1],points=[];
      return list(7).map(j=>{
        const a=c*l**j,b=m**j,x=add(mult(a,u),mult(b,v)),dir=mult(1/length(x),x);
        points.push(dir);
        const ring=p.curve(t=>[Math.cos(t),Math.sin(t)],0,2*Math.PI,C.rule,1.6);
        const s=p.grid+ring+p.infinite([0,0],u,C.teal,1.5,'4 4')+p.infinite([0,0],v,C.gold,1.5,'4 4')+
          points.map(t=>p.point(t,C.slate,2.7)).join('')+p.vector(dir,C.ink,[0,0],3)+p.point(dir,C.ink,4)+
          legend('u = (1, 1)','v = (1, −1)');
        return ff(s,`作用 ${j} 次，图中只画单位方向`,
          `u 系数 ${fmt(a)}，v 系数 ${fmt(b)}\n实际结果 ${pair(x)}\n长度 ≈ ${fmt(length(x))}`,
          !c?'初始没有 u 分量。再乘多少次，它也不会凭空出现。':
          mode===2?'两个特征值的绝对值相同。两次作用又回到原处，通常没有一个方向胜出。':
          '每步分别乘各自的特征值。'+(mode===1?'u 系数正负交替，向同一条直线靠近时也会反向。':'灰点留下先前的单位方向。比较两个系数的相对大小。'),
          {l,m,c,a,b,j,x,dir});
      });
    }
  };
  labs.l11={
    knobs:[range('交叉项系数 2b 中的 b',-3,3,2),range('竖直项系数 d',-2,6,3)],
    run(b,d){
      const r=d-b*b,px=t=>168+34*t,f=t=>(t+b)**2+r;
      const max=Math.max(f(4),f(-4),1),min=Math.min(r,0)-1,Y=y=>193-155*(y-min)/(max-min);
      let s=line(px(-4),Y(0),px(4),Y(0),C.slate,1.6)+line(px(0),26,px(0),196,C.rule,1.4);
      s+=path(list(101).map(i=>{const a=-4+i*.08;return [px(a),Y(f(a))];}),C.teal,2.4)+
        line(px(-b),Y(0),px(-b),Y(r),C.gold,2.4,'4 2')+
        dot(px(-b),Y(r),5,C.gold)+text(166,17,'固定 y = 1，横轴为 x',13,C.slate);
      for(let i=-4;i<=4;i++)s+=text(px(i),213,fmt(i),13);
      s+=text(314,Y(0)+4,'0',12,C.slate);
      const title=r===0?'有一条非零的零值方向':r<0?'找到了真正的负值':'每个非零输入都给正值';
      const sq=b===0?'x²':`(x ${b>0?'+':'−'} ${Math.abs(b)}y)²`;
      return [frame(s,title,`q = ${sq} ${r<0?'−':'+'} ${Math.abs(r)}y²\nq(${fmt(-b)}, 1) = ${fmt(r)}`,
        r<0?'再取 (1, 0)，值为 1。正负都能取到，所以不定。':!r?'橙点正落在零线上。只剩平方项，整条 x = −by 都取零，属于半正定但非正定。':
        '两个平方的系数都严格为正，同时为零必须有 y = 0 且 x = 0。只看一个截面上的点本来不够，配方给出了全体输入的依据。',
        {b,d,r,witness:[-b,1]},226)];
    }
  };

  labs.l12={
    knobs:[choice('第二奇异值 σ',['1','0.1','0.01','0.001','0'],2),range('测量误差 δ',-.04,.04,.02,.005),range('截断线 τ',0,.04,0,.005)],
    run(mode,noise,tau){
      const sigma=[1,.1,.01,.001,0][mode],obs=sigma+noise,raw=sigma?obs/sigma:0;
      const keep=sigma>tau,estimate=keep?raw:0;
      const max=Math.max(1,Math.abs(raw)),X=v=>169+136*v/max;
      let s=text(12,17,'第二个输入分量 · 同一刻度',13,C.slate,600,'start');
      const values=[1,raw,estimate],labels=['原始输入','精确伪逆','按阈值截断'];
      values.forEach((v,i)=>{
        const y=55+i*61;
        s+=text(13,y-11,labels[i],13,C.ink,600,'start')+text(317,y-11,fmt(v),14,C.ink,650,'end')+
          line(22,y+6,313,y+6,C.grid,1.2)+rect(Math.min(169,X(v)),y,Math.abs(169-X(v)),12,[C.slate,C.gold,C.teal][i],'none',2)+
          dot(X(v),y+6,4,[C.slate,C.gold,C.teal][i]);
      });
      s+=line(169,24,169,196,C.slate,1.2,'3 4')+text(169,210,0,12,C.slate);
      return [frame(s,sigma===0?'这一方向确实丢失了':keep?'这一方向仍被保留':'主动舍弃这个方向',
        `测得 b₂ = ${fmt(obs,4)}\n${sigma===0?'σ = 0，不求倒数':fmt(obs,4)+' / '+fmt(sigma,4)+' = '+fmt(raw)}\n截断输入误差 |x̂₂ − 1| = ${fmt(Math.abs(estimate-1))}`,
        sigma===0?'矩阵只能输出第二项 0。精确伪逆在所有最小二乘解中取第二项 0，无法找回原来的 1。':
        (keep?'除以很小的正数既能恢复信号，也会放大测量误差。':'这里 σ 仍严格为正，精确秩未变。舍弃后少放大了误差，也丢掉了真实信号。')+'条长随最大绝对值调整。',
        {sigma,obs,raw,tau,noise,estimate,keep},221)];
    }
  };

  labs.l13={
    knobs:[choice('时间步长 h',['0.5','1','1.5','2','2.5'],2),range('步数 n',1,8,5)],
    run(mode,n){
      const h=[.5,1,1.5,2,2.5][mode],X=t=>34+267*t/(h*n);
      const exact=t=>Math.exp(-t),values=list(n+1).map(i=>(1-h)**i);
      const max=Math.max(1,...values.map(Math.abs)),Y=v=>107-79*v/max;
      let s=line(28,107,311,107,C.slate,1.4)+line(34,15,34,196,C.rule)+text(324,112,'t',13)+
        text(22,111,0,11,C.slate)+text(24,31,fmt(max,1),11,C.slate,600,'end');
      s+=path(list(181).map(i=>[X(i*h*n/180),Y(exact(i*h*n/180))]),C.teal,3.2);
      s+=path(values.map((z,i)=>[X(i*h),Y(z)]),C.gold,2,'none','5 4');
      values.forEach((z,i)=>{s+=dot(X(i*h),Y(z),4,C.gold);});
      s+=text(34,207,'0',13,C.slate)+text(301,207,fmt(n*h),13,C.slate)+
         line(28,231,46,231,C.teal,3)+text(54,235,'连续解',13,C.teal,600,'start')+dot(198,231,4,C.gold)+text(212,235,'欧拉近似',13,C.gold,600,'start');
      const factor=1-h,tail=exact(h*n);
      return [frame(s,Math.abs(factor)<1?'近似值最终趋零':h===2?'等幅振荡':'近似解反而越走越远',
        `t = ${fmt(h*n)}，乘数 ${fmt(factor)}\n第 ${n} 步的近似值 = ${fmt(values[n],8)}\n连续解 ≈ ${tail<.0001?tail.toExponential(3):fmt(tail,5)}`,
        (h===1?'走一步就变成零，与精确解仍有误差。':h>1?'每一步都翻转符号。':'步长较小，数值近似保持为正。')+'虚线只连接离散样本。横轴终点为 nh，竖轴随最大值调整。',{n,h,values,factor,tail},248)];
    }
  };

  labs.review={
    knobs:[range('目标的 x',-3,3,3),range('目标的 y',-3,3,1),range('沿零空间移动 t',-2,2,1,.5)],
    locate(x,y){const [u,v]=pickPlane(4,x,y);return {0:u,1:v};},
    run(x,y,t){
      const p=plane(),b=[x,y],a=(x+y)/2,r=[a,a],z=[a/2+t,a/2-t];
      let s=p.grid+p.infinite([0,0],[1,1],C.blue,2.2)+p.vector(b,C.teal)+p.segment(r,b,C.gold,2.5,'4 4')+
        p.point(b,C.teal,5)+p.point(r,C.blue,4)+legend('目标 b','投影残差');
      return [ff(s,near(x-y)?'方程恰好可解':'最近输出在直线上',
        `输出 ${pair(r)}\n输入 ${pair(z)}\n残差平方 ${fmt((x-y)**2/2)}\n输入长度平方 ${fmt(a*a/2+2*t*t)}`,
        '蓝点是最近输出，图中只画输出空间。改变 t 看哪一行会跟着变。'+(near(t)?'此时输入范数最小。':'把 t 移回 0，比较输入的长度。'),{b,r,z,t,a})];
    }
  };

  labs.l00.predict=({a,b,v,shown})=>V.question(
    `直线 x = ${fmt(a)} 与 x + y = ${fmt(b)} 的交点，纵坐标是多少？`,v[1],
    '竖直线已经固定横坐标。代入另一式，把横坐标从右边的常数中减掉。',
    `y = ${fmt(b)} − (${fmt(a)}) = ${fmt(v[1])}。${shown?'代回两式检查。':'交点超出图框，两个条件依然可以同时满足。'}`);
  labs.l01.predict=({a,q,diff})=>V.question(
    `从 P = (${a}) 走到 Q = (${q})，位移的第一分量是多少？`,diff[0],
    '如果从起点加上这段位移，应该得到终点。检查减法顺序和符号。',
    `横向改变量是 ${fmt(q[0])} − (${fmt(a[0])}) = ${fmt(diff[0])}。整支位移为 (${diff})。`);
  labs.l02.predict=({a,b,L,R,mode})=>V.question(
    `F(x) = ${['2x','x²','x³'][mode]}，a = ${fmt(a)}，b = ${fmt(b)}。求 F(a+b) − F(a) − F(b)。`,L-R,
    '一边先加输入再代入，另一边先分别代入再相加。两边的差有正负。',
    `两边分别为 ${fmt(L)} 和 ${fmt(R)}，相差 ${fmt(L-R)}。${L!==R?'这一个反例就足以否定可加性。':mode?'这组数通过了，试 a=b=1 再判断。':'一般地，2(a+b)=2a+2b。'}`);
  labs.l03.predict=({t,target,a,b})=>V.question(
    `a(1,0) + b(0,1) + t(1,1) = (${target})，给定 t = ${fmt(t)}，a 该填几？`,a,
    '第三项也贡献了横向位移。只看第一分量，先把它扣掉。',
    `a = ${fmt(target[0])} − (${fmt(t)}) = ${fmt(a)}，同理 b = ${fmt(b)}。换一个 t，还能拼出同一目标。`);
  labs.l04.predict=({a,i,v,result,prod})=>V.question(
    `矩阵两行为 (${a[0]}) 和 (${a[1]})。右乘分量依次为 ${v.join('、')} 的列向量，输出的第 ${i+1} 个分量是多少？`,result[i],
    '每个输出分量对应矩阵的一整行。行中三项与输入的三项依次相乘再相加。',
    `第 ${i+1} 行给出 ${prod.map(n=>'('+fmt(n)+')').join(' + ')} = ${fmt(result[i])}。`);
  labs.l04t.predict=({A,B,diag,byCol})=>V.question(
    `A 的两行为 (${A[0]})、(${A[1]})。B 的三行为 ${B.map(r=>'('+r+')').join('、')}。求 tr(${byCol?'BA':'AB'})。`,sum(diag),
    '只算乘积的主对角线。第 i 项取左矩阵第 i 行和右矩阵第 i 列。',
    `对角线上有 ${diag.length} 项，${diag.map(n=>'('+fmt(n)+')').join(' + ')} = ${sum(diag)}。换序后对角线长度不同，总和相等。`,1);
  labs.l05.predict=({x,y,k,d})=>V.question(
    `标准坐标 (${x}) 经横坐标翻倍、纵坐标不变的变换。用基 (1,0)、(${fmt(k)},1) 表示输出，第一个系数是多少？`,d[0],
    '先算实际终点。第二个基向量的系数等于纵坐标，把它的横向贡献扣掉。',
    `终点 (${y})。用 ${y[1]} 份第二个基向量，余下横向位移 ${y[0]} − (${fmt(k)})×${y[1]} = ${fmt(d[0])}。`,2);
  labs.l06.predict=({w,z,v})=>V.question(
    `x + z = ${fmt(w[0])}，y + z = ${fmt(w[1])}。若 z = ${fmt(z)}，求 x。`,v[0],
    '把 z 看作已知量移到右侧。若 z 为负，减去它会增加 x。',
    `x = ${fmt(w[0])} − (${fmt(z)}) = ${fmt(v[0])}。完整输入 (${v}) 映到 (${w})。`);
  labs.l07.predict=({a,b,det})=>V.question(
    `顶点依次为 (0,0)、(2,0)、(0,1)。横坐标乘 ${fmt(a)}，纵坐标乘 ${fmt(b)}，变换后的有向面积为多少？逆时针取正。`,det,
    '把原三角形的面积乘上两个带符号的伸缩倍数。压扁到线段也可能发生。',
    `原面积为 1，乘上 (${fmt(a)})×(${fmt(b)}) 得 ${fmt(det)}。${!det?'顶点已共线，方向消失。':det<0?'顶点顺序变为顺时针。':'顶点顺序仍为逆时针。'}`);
  labs.l08.predict=({v,t,r})=>V.question(
    `把 v = (${v}) 正交投影到 u = (1,1) 所在直线。投影写作 t u，求 t。`,t,
    '垂直条件是 (v−tu)·u = 0。注意 u 的长度平方不等于 1。',
    `t = (v·u)/(u·u) = ${fmt(v[0]+v[1])}/2 = ${fmt(t)}。剩下 (${r}) 与 u 的点积为 0。`);
  labs.l09.predict=({w,c,best,error,min})=>V.question(
    `试用 c = ${fmt(c)} 代表 2 和 8。令损失为 (c−2)² + ${w}(c−8)²。使损失最小的 c 是多少？可填分数。`,best,
    '把常数看成 c(1,1)。要求带权残差和为零，第二次测量权重为 w。',
    `最佳常数为 (2 + 8×${w})/(1 + ${w}) = ${2+8*w}/${1+w}。所试常数的损失为 ${fmt(error,5)}，最小值约为 ${fmt(min,3)}。`);
  labs.l10.predict=({c,l,m})=>V.question(
    `沿特征向量 u、v 的特征值分别为 ${fmt(l)}、${fmt(m)}。从 (${fmt(c)})u + v 开始，连续作用三次，不做单位化，u 的系数是多少？`,c*l**3,
    '只跟踪第一方向。每次把原系数乘一次对应的特征值，负数会翻转符号。',
    `系数为 (${fmt(c)})×(${fmt(l)})³ = ${fmt(c*l**3)}。图上为便于比较方向，箭头另做了单位化。`,3);
  labs.l11.predict=({b,d,r})=>V.question(
    `x² + (${fmt(2*b)})xy + (${fmt(d)})y² 写成 (x + by)² + ry²。求 r。`,r,
    '展开第一个平方，对照交叉项先找 b。平方里已经包含 b²y²。',
    `b = ${fmt(b)}，r = ${fmt(d)} − (${fmt(b)})² = ${fmt(r)}。令 y=1、x=−b 就能直接测出 r。`);
  labs.l12.predict=({sigma,obs,tau,keep,estimate})=>V.question(
    `第二个方向测得 ${fmt(obs,6)}。奇异值 σ = ${sigma}，只保留严格大于 ${tau} 的奇异值。截断伪逆恢复的第二个输入分量是多少？`,estimate,
    '先比较 σ 和截断线。保留时用测量值除以 σ，否则该方向贡献为零。',
    keep?`σ 超过阈值，${fmt(obs,6)} / ${sigma} = ${fmt(estimate,6)}。`:
      sigma===0?'σ 恰为 0，没有可取的倒数，最小范数解取 0。':'σ 非零但没过阈值，估计取 0。原矩阵并没有因此丢失这个方向。');
  labs.l13.predict=({h,n,values})=>V.question(
    `从 x₀=1 出发，对 x′=−x 用显式欧拉法，xᵢ₊₁=xᵢ−h xᵢ。h = ${h}，求第 ${n} 步的近似值。可填分数。`,values[n],
    '每一步都把当前值乘 1−h。检查符号和步数，不要代入连续解。',
    `(1−${h}) 的 ${n} 次方是 ${fmt(values[n],8)}。单位时间走几步会影响近似解是否衰减。`);
  labs.review.predict=({b,a,t,z})=>V.question(
    `映射 (u,v) ↦ (u+v,u+v)，目标 (${b})。从最小范数最小二乘解沿 (1,−1) 加 ${fmt(t)} 倍，新输入的 u 是多少？`,z[0],
    '先把目标投影到对角线，再将两个输入分量平分，最后加上零空间位移。',
    `最佳输出是 (${fmt(a)},${fmt(a)})，最短输入两项各 ${fmt(a/2)}。移动后得到 (${z})，分量和未变。`);
  return labs;
});
