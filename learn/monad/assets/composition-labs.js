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

  // Two candidate endomorphisms of the list functor, evaluated at the same
  // object {0,1}. Failure on that one object is already a naturality obstruction.
  labs.natural={
    knobs:[choice('候选操作 τ',['整列倒序','升序整理']),choice('映射 f',['交换 0 和 1','全送到 0','保持原样']),choice('输入',['[1,0,1,1]','[0,1]','空表'])],
    run(op,map,w){
      const a=[[1,0,1,1],[0,1],[]][w];
      const rename=arr=>arr.map(i=>[1-i,0,i][map]);
      const act=arr=>op?arr.slice().sort((a,b)=>a-b):arr.slice().reverse();
      const b=rename(a),c=act(a),l=rename(c),r=act(b),same=String(l)===String(r);
      const str=v=>'['+v.join(',')+']';
      return list(3).map(j=>{
        const col=j===1?C.gold:C.teal;
        let s=arrow(119,41,216,41,j===1?col:C.rule,2.1)+arrow(65,63,65,148,j===0?col:C.rule,2.1)+
          arrow(271,63,271,148,j===1?col:C.rule,2.1)+arrow(119,171,216,171,j===0?col:C.rule,2.1)+
          text(168,30,'T(f)',15)+text(39,112,'τ',17)+text(294,112,'τ',17)+text(168,162,'T(f)',15)+
          box(10,20,108,42,str(a),'plain',16)+box(218,20,108,42,j?str(b):'?',j===1?'mark':'plain',16)+
          box(10,151,108,42,str(c),!j?'keep':'plain',16)+box(218,151,108,42,j===2&&!same?'不同':str(j===1?r:l),j===2&&!same?'warn':j===1?'mark':'keep',16)+
          text(168,96,op?'τ　升序':'τ　倒序',13,C.slate)+text(168,120,['f　交换','f　常值','f　恒等'][map],13,C.slate);
        return frame(s,['先往下走，再沿底边','沿上边走，再向下','核对右下角的两份值'][j],
          j===0?str(a)+' → '+str(c)+'\n→ '+str(l):
          j===1?str(a)+' → '+str(b)+'\n→ '+str(r):str(l)+(same?' = ':' ≠ ')+str(r),
          [op?'先按 0 在 1 前面整理，再逐位应用 f。':'先倒转位置，再逐位应用 f。','先对每个位置应用 f，再把同一候选操作作用在像列表上。',
            !same?'同一个输入，两个终点不同。只凭这一个方块已足以推翻自然性。':op?'这次恰好相等。试试交换两个字母并选一个同时含 0 和 1 的列表。':'倒序只改位置，逐位改名只动字母。对任意长度和映射，这两个动作都可交换。'][j],
          {a,b,c,l,r,same,j,map,op},212);
      });
    }
  };

  // How do two whiskerings change the boundaries between the SAME letters?
  labs.seams={
    knobs:[choice('输入的组',['两组','含空词','含空组']),choice('先应用哪一支',['组内拼词','去掉组界'])],
    run(mode,outer){
      const t=[[[['a','b'],['c']],[['d'],['e','f']]],[[['a'],[],['b']],[[],['c']]],[[['a'],['b']],[],[['c']]]][mode];
      const middle=outer?t.flat():t.map(g=>g.flat());
      const flat=middle.flat();
      const word=x=>'['+x.join(',')+']', groups=t.map(g=>g.map(word).join(' ')||'空组');
      return [0,1,2].map(j=>{
        let s=text(12,17,'起点 · 每个框是一组',13,C.slate,600,'start');
        let pos=10;
        const widths=groups.map(g=>g.length*6+21),total=sum(widths);
        groups.forEach((g,i)=>{
          const w=316*widths[i]/total;
          s+=box(pos,27,w-4,35,g,'plain',13);
          pos+=w;
        });
        s+=text(168,88,outer?'拆掉组边界，保留原词':'组内拼词，保留每一组',13,outer?C.gold:C.teal);
        if(j>=1){
          const ws=middle.map(a=>word(a).length*6+10),total=sum(ws);
          let x=10;
          middle.forEach((g,i)=>{
            const w=316*ws[i]/total;
            s+=box(x,103,w-4,32,word(g),outer?'mark':'keep',13);x+=w;
          });
        }else s+=box(20,103,296,32,'先猜中间会剩几个词','faded',13);
        s+=arrow(168,141,168,163,C.slate,1.9)+box(28,169,280,34,j===2?word(flat):'最后再拼一次',j===2?'active':'faded',14);
        return frame(s,['T³X 中有几组？','T²X 中有几个词？','TX 中有几个字母？'][j],
          j===0?`${t.length} 组，组内词数 ${t.map(g=>g.length).join('、')}`:
          j===1?`${outer?'μ 在 TX 处':'T(μ 在 X 处)'}\n${middle.length} 个词，其中空词 ${middle.filter(a=>!a.length).length} 个`:
          `共 ${flat.length} 个字母\n${word(flat)}`,
          j===2?'不管先去掉哪类边界，逐字读出的次序相同。再试含空组，比较中间行。':
          outer?'每个词是一个整体。空组不提供词，但一个空词仍占一格。':'每组独立压成一个词。没有任何词的组也产出一个空词。',
          {t,middle,flat,j,outer},218);
      });
    }
  };

  labs.probe={
    knobs:[choice('前置箭头 K',['只到 0','只到 1','恒等映射']),choice('第二支 q',['常值 0','恒等映射'])],
    run(k,q){
      const K=[[0],[1],[0,1]][k],p=[0,1],g=q?p:[0,0],u=K.map(i=>p[i]),v=K.map(i=>g[i]);
      return [0,1,2].map(j=>{
        let s=text(38,19,'起点',13,C.slate)+text(151,19,'K 的终点',13,C.slate)+text(285,19,'比较输出',13,C.slate);
        const y=i=>62+90*i;
        K.forEach((a,i)=>{s+=arrow(57,K.length===1?107:y(i),134,y(a),C.ink,2.1);});
        const used=j===2?[0,1]:[...new Set(K)];
        for(const a of used){
          s+=arrow(168,y(a)-5,267,y(p[a])-5,C.teal,2.8);
          if(j>=1)s+=arrow(168,y(a)+5,267,y(g[a])+5,C.gold,2.2,'5 3');
        }
        for(let i=0;i<2;i++)s+=node(151,y(i),i,used.includes(i)?'keep':'plain')+node(285,y(i),i,'plain');
        s+=K.length===1?node(38,107,'∗','plain'):node(38,y(0),0)+node(38,y(1),1);
        s+=text(94,k===0?59:105,'K',14,C.slate)+text(168,199,j===0?'实线 p':'实线 p　　虚线 q',14,C.slate);
        const vals=x=>x.length===1?String(x[0]):'('+x.join(', ')+')';
        return frame(s,['先追 p ∘ K','把 q ∘ K 叠上去','直接检查 p 与 q'][j],
          j===0?'复合后输出 '+vals(u):j===1?vals(u)+(String(u)===String(v)?' = ':' ≠ ')+vals(v):
          'p(1) = 1，q(1) = '+g[1],
          j===0?'只画从 K 的像中可出发的路线。K 取不到的点没有被检查。':
          j===1?'现在比较两个复合。即使相同，也先问清楚 K 漏掉了哪些输入。':
          k===0&&!q?'右边两支在输入 1 上不同，K 只到 0，接上它就看不出区别。':k===2?'K 是恒等，两行都能检查。接在它后面没有损失任何输入。':'如果这次没有出现反例，切回“只到 0”和“常值 0”。',
          {K,p,g,u,v,k,q,j},215);
      });
    }
  };

  labs.relations={
    knobs:[choice('f(x)',['{a,b}','{a}','{b}','空集']),choice('g(b)',['{u,v}','{u}','空集'])],
    run(i,j){
      const f=[[0,1],[0],[1],[]][i],g=[[0],[[0,1],[0],[]][j]];
      const targets=f.flatMap(y=>g[y]),union=Array.from(new Set(targets));
      const members=Array.from(new Set(f.map(y=>g[y].join(''))));
      const set=xs=>xs.length?'{'+xs.join(',')+'}':'∅',name=xs=>set(xs.map(k=>'uv'[k]));
      const nested=set(members.map(s=>name([...s])));
      return [0,1,2].map(k=>{
        const y=v=>56+95*v;
        let s=text(32,18,'X',14)+text(167,18,'Y',14)+text(300,18,'Z',14);
        for(let h=0;h<2;h++){
          if(f.includes(h))s+=arrow(48,103,149,y(h),C.teal,2.6);
          for(const x of g[h]){
            const active=k&&f.includes(h);
            s+=arrow(185,y(h),282,y(x),active?C.gold:C.rule,active?2.6:1.4,active?'':'3 4');
          }
        }
        s+=node(32,103,'x','active');
        for(let h=0;h<2;h++){
          s+=node(167,y(h),'ab'[h],f.includes(h)?'keep':'plain')+node(300,y(h),'uv'[h],k===2&&union.includes(h)?'mark':'plain');
        }
        s+=text(168,195,'g(a) = {u}　 g(b) = '+name(g[1]),14,C.slate);
        return frame(s,['先看能到哪些中间点','对中间点分别取像','并集只记录是否到达'][k],
          k===0?'f(x) = '+set(f.map(h=>'ab'[h])):k===1?'P(g)(f(x)) = '+nested:'(g • f)(x) = '+name(union)+'\n路径 '+targets.length+' 条，终点 '+union.length+' 个',
          k===0?'实线标出第一步，虚线给出规则。预测到达 u 的路线有几条。':
          k===1?'这里是一族子集。相同的子集只保留一次。留意空集与只含空集的集合有所不同。':
          '有一条路能到就保留这个点。两条路到同一点，最后的集合里仍只有一份。没有路径时结果为空集。',
          {f,g,i,j,targets,union,members,k},214);
      });
    }
  };

  labs.natural.predict=({a,l,r,map,op})=>{
    const count=l.filter((v,i)=>v!==r[i]).length;
    return V.question(`输入 [${a}]，τ 做${op?'升序整理':'整列倒序'}，f ${['交换 0 和 1','把每个数变成 0','保持每个数不变'][map]}。先 τ 后逐位 f，与先逐位 f 后 τ，两个结果有几处位置不同？`,count,
      '并排写出两行，逐列比较。注意排序会改变位置，逐位映射不改变位置。',
      `两行是 [${l}] 和 [${r}]，共 ${count} 处不同。${count?'这个例子足以推翻自然性。':'一次相等还不能证明所有自然性方块交换。'}`);
  };
  labs.seams.predict=({t,middle,outer})=>{
    const groups=t.map(g=>g.length?g.map(w=>w.length?w.join(''):'空词').join('、'):'空组');
    return V.question(`每对圆括号表示一组，顿号分隔各词。输入 ${groups.map(g=>'('+g+')').join(' ')}。只做一步 ${outer?'μ 在 TX 处，去掉组界':'T(μ 在 X 处)，在组内拼词'}，中间结果有几个词？空词也计数。`,middle.length,
      outer?'保留每个词的边界。空组不提供词，含空词的组会提供那个空词。':'每组都产出一个词。把空组里的所有词拼起来，得到空词。',
      `中间得到 ${middle.map(w=>'['+w+']').join(' ')}，共 ${middle.length} 个词。最后再拼一次才得到字母表上的单个词。`,1);
  };
  labs.probe.predict=({K,q,u,v})=>{
    const diff=u.filter((z,i)=>z!==v[i]).length;
    return V.question(`p 是 {0,1} 上的恒等映射，q ${q?'也是恒等映射':'恒取 0'}。按输入顺序，K 的输出依次是 [${K}]。p ∘ K 与 q ∘ K 在几个输入上取值不同？`,diff,
      '只把 K 实际送达的点逐个交给 p 和 q。不要检查 K 之外的点。',
      `复合后分别为 [${u}]、[${v}]，差异共 ${diff} 处。${K.length===2?'K 访问了所有点，能检出任何差别。':q?'这次两映射本来就相同。':diff?'K 恰好经过了两者取值不同的点。':'K 略过了输入 1 上的差别。'}`,1);
  };
  labs.relations.predict=({f,g,targets,union})=>{
    const names=(items,alphabet)=>'{'+items.map(i=>alphabet[i]).join(',')+'}';
    return V.question(`f(x) = ${names(f,'ab')}，g(a) = {u}，g(b) = ${names(g[1],'uv')}。经过这两步可达多少个不同终点？`,union.length,
      '只看 f(x) 选中的中间点。取它们对应的 g 值的并集，重复终点只计一次。',
      `有 ${targets.length} 条路径，终点集合为 ${names(union,'uv')}，共 ${union.length} 个点。`);
  };
  return labs;
});
