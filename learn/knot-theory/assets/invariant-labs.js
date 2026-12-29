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

  // In screen coordinates y points down. At the left intersection of the arc
  // with A, the +x-oriented arc has positive mathematical vertical component.
  labs.knots={
    knobs:[choice('推移时在上',['直段 A','弯段 B']),choice('B 的方向',['向右','向左']),choice('最后一步',['推回原处','换右侧一叉'])],
    run(over,reverse,change){
      const a=C.teal,b=C.gold;
      const stages=change?[145,104,80,50,50]:[145,104,80,50,80,104,145];
      return stages.map((level,j)=>{
        const swapped=change&&j===4,normal=level!==104,has=level<104;
        const y=x=>level+(165-level)*((x-168)/118)**2;
        const curve=(m,n)=>list(91).map(i=>{const x=m+(n-m)*i/90;return [x,y(x)];});
        const pts=level>104?[]:level===104?[168]:[-1,1].map(s=>168+s*118*Math.sqrt((104-level)/(165-level)));
        let s=rect(20,25,296,159,'#fcfbf6',C.rule,10)+line(35,104,301,104,a,5)+path(curve(50,286),b,5);
        pts.forEach((x,i)=>{
          const top=swapped&&i===1?!over:!!over;
          const bridge=d=>top?curve(x-d,x+d):[[x-d,104],[x+d,104]];
          if(normal) s+=path(bridge(10),'#fcfbf6',13)+path(bridge(18),top?b:a,5);
          else s+=dot(x,104,9,'none',C.ink,1.3);
        });
        s+=arrow(40,104,71,104,a,3.5,'',14);
        const from=reverse?180:156,to=reverse?156:180;
        s+=arrow(from,y(from),to,y(to),b,3.4,'',14);
        const sign=(over?-1:1)*(reverse?-1:1),signs=has?[sign,swapped?sign:-sign]:[];
        if(pts.length===2) pts.forEach((x,i)=>{
          s+=line(x,122,x,143,C.slate,1.2,'2 3')+box(x-17,146,34,26,signs[i]>0?'+1':'−1',signs[i]>0?'keep':'mark',14);
        });
        s+=text(32,18,'A →',14,a,650,'start')+text(306,18,reverse?'B ←':'B →',14,b,650,'end')+text(168,207,'局部投影 · 两段属于不同分量',13,C.slate);
        const title=!normal?'此帧相切，暂停计数':swapped?'这一步交换了右侧上下':has?'两处普通交叉':'局部没有交叉';
        const formula=!normal?'相切处不分配交叉符号':!has?'局部贡献 = 0':
          `(${fmt(signs[0])} + (${fmt(signs[1])})) / 2 = ${fmt(sum(signs)/2)}`;
        return frame(s,title,formula,!normal?'小圆圈只标出过渡时刻。此图不是普通横截投影，请比较它前后的两帧。':
          swapped?'右侧符号单独翻转，缠绕数随之改变。此步需要穿过另一段，不能靠原来的连续推移完成。':
          has?'沿上段转向下段，左、右两处转向相反。即使出现两个交叉，它们的贡献也会互相抵消。':
          '保持框外的连接和两段的上下层次不变。只比较框内对符号和的一半的贡献。',
          {level,normal,has,swapped,signs,pts},222);
      });
    }
  };

  labs.jet={
    knobs:[choice('第二条多项式',['镜像 J₋','平凡结 U','原结 J₊'])],
    run(mode){
      const base=[[1,2],[1,6],[-1,8]];
      const alt=[base.map(([c,p])=>[c,-p]),[[1,0]],base][mode];
      const names=['镜像 J₋','平凡结 U','原结 J₊'];
      const derive=(poly,k)=>poly.map(([c,n])=>list(k).reduce((v,j)=>v*(n-j),c));
      return list(4).map(k=>{
        const a=derive(base,k),b=derive(alt,k),f=sum(a),g=sum(b),max=Math.max(1,Math.abs(f),Math.abs(g));
        const show=r=>r.map((v,j)=>j>0&&v<0?'('+fmt(v)+')':fmt(v)).join(' + ');
        let s='';
        [a,b].forEach((r,i)=>{
          const y=11+i*104,v=sum(r),x=168+v*133/max;
          s+=text(12,y+8,i?names[mode]:'三叶结 J₊',14,i?C.gold:C.teal,700,'start')+text(324,y+8,'合计 '+fmt(v),14,C.ink,700,'end')+
             row(r.map(v=>fmt(v)),y+21,()=>i?'mark':'keep',{size:14})+
             line(24,y+72,312,y+72,C.rule,1.6)+line(168,y+61,168,y+83,C.slate,1.4)+
             line(168,y+72,x,y+72,i?C.gold:C.teal,6)+dot(x,y+72,4,i?C.gold:C.teal);
        });
        return frame(s,['先看函数值','求一次导数','再求一次','再多求一次'][k],`${show(a)} = ${fmt(f)}\n${show(b)} = ${fmt(g)}`,
          f!==g?'同一点、同一阶的导数不同，足以排除多项式相等。两条刻度共用本帧同一比例。':
          k===2&&mode===0?'二阶值都为 −24。先猜下一阶还能否相同，留意负指数还要再减一次。':'这一阶的数值相同，单凭它推不出两个多项式相等。每个格子代表一项的贡献。',
          {k,a,b,f,g,mode},211);
      });
    }
  };

  // The two entering and two exiting endpoints are labeled independently.
  labs.smooth={
    knobs:[choice('框外接法',['同侧接回','对侧接回']),choice('框内操作',['原交叉','只换上下','定向平滑'])],
    run(outside,mode){
      const cross=mode!==2,entry=['a','b'],exit=['c','d'],next=i=>(i^Number(cross))^outside;
      const top=['c','d'],bottom=['a','b'],X=[67,165];
      const traces=[],seen=new Set();
      for(const i of [0,1]){
        if(seen.has(i))continue;
        let j=i,r=entry[j],indices=[];
        while(!seen.has(j)){
          seen.add(j);indices.push(j);r+=' → '+exit[j^Number(cross)];
          j=next(j);r+=' → '+entry[j];
        }
        traces.push({r,indices});
      }
      return [false,true].map(all=>{
        let s=rect(26,35,180,135,C.cream,C.rule,9);
        const draw=(i,thick)=>{
          const to=i^Number(cross),hot=all||traces[0].indices.includes(i),c=hot?(i===0?C.teal:C.gold):C.rule;
          return thick?line(X[i],154,X[to],50,C.paper,14):arrow(X[i],154,X[to],50,c,5,'',12);
        };
        if(cross)s+=draw(1-mode,false)+draw(mode,true)+draw(mode,false);
        else s+=draw(0,false)+draw(1,false);
        X.forEach((x,i)=>{s+=text(x,26,top[i],16)+text(x,190,bottom[i],16);});
        s+=text(267,55,'框外接回',14,C.slate)+
          box(221,69,91,31,'c → '+entry[outside],'plain')+box(221,112,91,31,'d → '+entry[1-outside],'plain')+
          text(168,217,'从下方入框，从上方出框',14,C.slate);
        return frame(s,all?`共 ${traces.length} 个闭圈`:'从 a 出发，追到首次回到 a',
          traces.slice(0,all?2:1).map(t=>t.r).join('\n'),
          all?'每个入口恰好用一次。固定框外接法，比较三种框内操作。':
          traces[0].indices.length===1?'入口 b 还没有经过，下一帧再从 b 开始。':'一圈已经用完两个入口。上段与下段在交叉处不相连。',{outside,mode,traces,all},232);
      });
    }
  };

  labs.mixed={
    knobs:[choice('缠绕数路径',['往返','先上再下','先下再上','相同终点的绕路']),choice('在 k = 0 时的二阶值',['−2','46'])],
    run(mode,seed){
      const walk=[[0,1,2,1,0],[0,1,0,-1],[0,-1,-2,-1],[0,1,2,1,0,-1]][mode];
      const Ck=k=>24*k*k-6*k;
      const f0=seed?46:-2,X=i=>28+i*280/(walk.length-1),Y=k=>82-k*27;
      let f=f0;
      return walk.map((k,j)=>{
        const prev=walk[j-1]??0,low=Math.min(prev,k),delta=j?(k-prev)*(-48*low-18):0;
        f+=delta;
        const correction=Ck(k),sum=f+correction;
        let s=line(16,Y(0),321,Y(0),C.rule,1.3,'4 4')+text(15,14,'k',13,C.slate);
        for(let i=1;i<=j;i++)s+=line(X(i-1),Y(walk[i-1]),X(i),Y(walk[i]),C.teal,2.2);
        for(let i=0;i<=j;i++)s+=node(X(i),Y(walk[i]),fmt(walk[i]),i===j?'active':'plain',13,13);
        s+=row(['原二阶','校正项','相加'],160,()=> 'plain',{h:26,size:13})+
          row([fmt(f),fmt(correction),fmt(sum)],191,i=>['mark','keep','active'][i]);
        const sign=k>prev?'+1':'−1';
        return frame(s,!j?'先记下起点':`从 ${fmt(prev)} 走到 ${fmt(k)}`,
          !j?'C(0) = 0':`Δf″ = (${sign}) × (−48 × (${fmt(low)}) − 18)\n= ${fmt(delta)}，ΔC = ${fmt(-delta)}`,
          !j?'每一步只变一个混合交叉。图中纵向标记 k，横向表示步数。这里演算数值关系，不指定唯一链环图。':
          k>prev?'用较小的缠绕数作公式中的 k。两项变化一正一负，和仍是起点值。':'反向走，要取较小的缠绕数再将整段差值反号。观察最后一列有没有变化。',
          {walk,j,prev,k,delta,f,correction,sum,f0},235);
      });
    }
  };

  labs.knots.predict=({signs},[above,reverse,change],frames)=>{
    const s=frames[3].data.signs[0];
    return V.question(`两段分属不同分量。刚形成的左交叉符号是 ${s>0?'+1':'−1'}，右侧与之相反。${change?'现在只交换右侧交叉的上下。':'现在把弯段原路推回，消去这对交叉。'}相对最初没有交叉时，缠绕数变了多少？`,sum(signs)/2,
      '只加两个不同分量之间各交叉的符号，再除以 2。换一叉时仅那一项变号。',
      change?`最后两项是 ${signs.map(n=>'('+fmt(n)+')').join(' + ')}。缠绕数改变 ${fmt(sum(signs)/2)}。`:
        '推入时两项相反，推出后局部没有交叉。算两次局部符号和都得 0，缠绕数不变。');
  };
  labs.jet.predict=({mode,b,g})=>V.question(
    `对 J(t) = ${['t⁻² + t⁻⁶ − t⁻⁸','1','t² + t⁶ − t⁸'][mode]}，求三阶导数 J‴(1)。注意最后一项的系数。`,g,
    '单项 tᵖ 贡献 p(p−1)(p−2)。逐项算，再乘上各自的系数。负幂也适用。',
    `各项贡献为 ${b.map(v=>'('+fmt(v)+')').join(' + ')}，所以 J‴(1) = ${fmt(g)}。`);
  labs.smooth.predict=({outside,mode,traces})=>V.question(
    `框内 ${mode===2?'a→c，b→d':'a→d，b→c'}，框外 ${outside?'c→b，d→a':'c→a，d→b'}。所有弧接完得到几个闭合分量？不计未画出的其他圈。`,traces.length,
    '从 a 出发，交替走框内和框外，第一次回到 a 就停。检查 b 是否已经用过。',
    `${traces.map(t=>t.r).join('，另有 ')}。共 ${traces.length} 圈。交叉处没有连成分岔。`);
  labs.mixed.predict=({walk,k,f,f0,correction})=>V.question(
    `缠绕数依次为 ${walk.join(' → ')}，起点 f″ = ${fmt(f0)}。每步 f″ + 24k² − 6k 不变，求终点 f″。`,f,
    '起点 k 为 0。先算终点 24k² − 6k，记得从不变的总和中减去它。',
    `终点 k = ${fmt(k)}，校正项为 ${correction}，所以 f″ = ${fmt(f0)} − ${correction} = ${fmt(f)}。中途绕路不影响终值。`);
  return labs;
});
