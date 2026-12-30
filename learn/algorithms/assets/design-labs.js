(function (factory) {
  'use strict';
  const V = typeof module==='object'&&module.exports ? require('./visual.js') : globalThis.VisualStudio;
  const labs = factory(V);
  if (typeof module==='object'&&module.exports) module.exports = labs;
  else V.mount(labs);
})(function (V) {
  'use strict';
  const {C,text,rect,box,row,dot,node,line,path,arrow,list,sum,fmt,frame,range,choice}=V;
  const labs={};

  labs.a10={
    knobs:[range('C 开始时刻',1,6,2),choice('D 的结束',['时刻 6','时刻 9'])],
    run(c,long){
      const events=[[0,3,'A'],[1,5,'B'],[c,c+2,'C'],[4,long?9:6,'D'],[6,9,'E']].sort((a,b)=>a[0]-b[0]);
      const end=[],placed=[];
      return events.map(([start,finish,id],j)=>{
        let seat=end.findIndex(v=>v<=start);
        const fresh=seat===-1;
        if(fresh)seat=end.length;
        end[seat]=finish;placed.push({start,finish,id,seat});
        const active=placed.filter(t=>t.finish>start);
        let s=text(12,17,'每一行是一间房',13,C.slate,600,'start');
        const X=i=>39+31*i;
        for(let i=0;i<=9;i++)s+=line(X(i),43,X(i),182,C.grid,1)+text(X(i),36,i,13);
        for(let i=0;i<4;i++)s+=text(22,66+33*i,i+1,13,C.slate);
        for(const e of placed)s+=box(X(e.start),46+33*e.seat,31*(e.finish-e.start)-2,27,e.id,e.id===id?'mark':e.finish>start?'keep':'faded');
        s+=line(X(start),41,X(start),181,C.gold,2,'5 3')+text(168,201,'从起点算起，结束时刻可以交接',13,C.slate);
        return frame(s,`安排 ${id} [${start}, ${finish})`,
          `${fresh?'新开':'复用'}第 ${seat+1} 间\n此刻有 ${active.length} 场，占用峰值 ${end.length}`,
          fresh?'先前开出的房间此刻全满，加上这一场，同时在办的活动给出了不可少的房间数。':'已有活动在此刻或此前结束，空出的房间就能复用。试试把 C 移到时刻 3，看看端点相接的效果。',
          {events,j,placed:placed.slice(),fresh,peak:end.length,seat,start,active:active.length},213);
      });
    }
  };

  labs.a11={
    knobs:[range('字母 D 出现次数',1,15,10),choice('每次取两堆',['最轻两堆','最重两堆'])],
    run(d,wrong){
      let a=[2,3,5,d].map((w,i)=>({label:'ABCD'[i],w})),cost=0,frames=[];
      const sort=()=>a.sort((u,v)=>(wrong?v.w-u.w:u.w-v.w)||u.label.localeCompare(v.label));
      while(a.length>1){
        sort();
        const [u,v]=a, node={label:[...u.label+v.label].sort().join(''),w:u.w+v.w,l:u,r:v};
        cost+=node.w;
        const next=[node,...a.slice(2)];
        let s=text(12,20,'合并前 · 按当前规则排序',13,C.slate,600,'start')+
          row(a.map(x=>x.label),31,i=>i<2?'mark':'plain',{size:14})+
          a.map((x,i)=>text(10+(i+.5)*316/a.length,81,x.w,14)).join('');
        const step=316/a.length;
        for(let i=0;i<2;i++)s+=arrow(10+(i+.5)*step,91,10+158/next.length,126,C.gold,2);
        s+=row(next.map(x=>x.label),132,i=>i===0?'keep':'plain',{size:14})+
           next.map((x,i)=>text(10+(i+.5)*316/next.length,182,x.w,14)).join('');
        frames.push(frame(s,`把 ${u.label} 和 ${v.label} 并在一起`,`${u.w} + ${v.w} = ${node.w}\n累计增加 ${cost} 位`,
          '两个分支各需多写一位来区分。它们每出现一次就付一位。保留的其他堆暂时不加长度。',
          {before:a.slice(),next:next.slice(),cost},216));
        a=next;
      }
      const codes=[],positions=[];
      function place(t,h,prefix){
        if(!t.l){codes.push({t,prefix});return {t,h,x:46+81*(codes.length-1)};}
        const l=place(t.l,h+1,prefix+'0'),r=place(t.r,h+1,prefix+'1');
        return {t,h,l,r,x:(l.x+r.x)/2};
      }
      let s='';
      const layout=place(a[0],0,'');
      function render(b){
        const y=20+51*b.h;
        positions.push(node(b.x,y,b.l?b.t.w:b.t.label,b.l?'keep':'mark',14,13));
        if(b.l)[b.l,b.r].forEach((c,i)=>{
          s+=line(b.x,y,c.x,y+51,C.rule,1.8)+text((b.x+c.x)/2+(i?10:-10),y+29,i,12,C.teal);
          render(c);
        });
      }
      render(layout);
      s+=positions.join('')+codes.map(({t,prefix},i)=>text(46+81*i,207,t.label+'='+prefix,13,C.ink)).join('');
      frames.push(frame(s,'从根读到叶，左 0 右 1',
        codes.map(c=>c.t.w+'×'+c.prefix.length).join(' + ')+' = '+cost,
        wrong?'字母虽然仍可解码，但高频字母可能被放得太深。切换到最轻优先，比较总位数。':'每个字母付出的位数等于频数乘深度。每次合并多一层，所以它恰好等于累计合并代价。',
        {cost,codes},222));
      return frames;
    }
  };

  labs.a12={
    knobs:[range('第 3 级费用',0,5,3),choice('其余费用',['有免费台阶','都收费'])],
    run(c,mode){
      const fees=mode?[0,1,2,c,3,1,2]:[0,0,2,c,1,0,1];
      const D=[0],ways=[1],links=[[]],frames=[];
      for(let j=1;j<=6;j++){
        const options=j===1?[0]:[j-2,j-1],best=Math.min(...options.map(i=>D[i]));
        links[j]=options.filter(i=>D[i]===best);
        D[j]=fees[j]+best;ways[j]=sum(links[j].map(i=>ways[i]));
        const x=i=>30+i*46;
        let s='';
        for(let i=1;i<=j;i++)for(const k of links[i]){
          const y=(i-k===2)?(i%2?18:86):52;
          s+=path([[x(k),52],[(x(i)+x(k))/2,y],[x(i),52]],i===j?C.gold:C.rule,i===j?2.3:1.4);
        }
        s+=list(7).map(k=>node(x(k),52,k,j===k?'active':links[j].includes(k)?'mark':'plain')).join('');
        function band(y,title,nums){
          return text(15,y+17,title,13,C.ink,600,'start')+row(list(7).map(i=>nums[i]??'·'),y,i=>i===j?'keep':'plain',{x:75,w:249,h:25,size:14});
        }
        s+=band(99,'落脚费',fees)+band(134,'最低费',D)+band(169,'走法数',ways);
        frames.push(frame(s,`走到第 ${j} 级`,
          `最低费 ${best} + ${fees[j]} = ${D[j]}\n走法 ${links[j].map(i=>ways[i]).join(' + ')} = ${ways[j]}`,
          links[j].length===2?'两个前驱费用相同。最优路径按倒数第二个台阶分为两组，不重不漏地相加。':
          '连线只保留最优前驱。继承它的走法数，不必把每条路径都存下来。起点只有一种空走法。',{fees,j,D:D.slice(),ways:ways.slice(),from:links[j]}));
      }
      return frames;
    }
  };

  labs.a13={
    knobs:[range('新活动的起点 s',0,10,5),choice('端点约定',['允许相接','必须留空'])],
    run(s,strict) {
      const ends=[1,3,5,5,7,9],frames=[];
      let l=0,r=ends.length;
      while(true){
        const m=(l+r)>>1,done=l===r,eligible=strict?ends[m]<s:ends[m]<=s;
        let svg=text(13,22,'编号从 1 起，按结束时间排序',14,C.slate,600,'start');
        for(let i=0;i<6;i++){
          const y=49+i*23;
          svg+=text(19,y+4,i+1,13)+rect(40+26*Math.max(0,ends[i]-[1,2,4,1,2,3][i]),y-7,26*Math.min(ends[i],[1,2,4,1,2,3][i]),14,
            i<l?C.teal:i>=r?C.grid:i===m?C.gold:C.rule,'none',3)+text(40+26*ends[i]+12,y+4,ends[i],13);
        }
        svg+=line(40+26*s,30,40+26*s,178,C.gold,2,'4 3')+text(168,198,`虚线为新起点 s = ${s}`,13,C.slate);
        frames.push(frame(svg,done?'分界已经确定':`检查第 ${m+1} 场`,
          done?`能接上的前缀有 ${l} 场\np(j) = ${l}`:`${ends[m]} ${strict?'<':'≤'} ${s} ${eligible?'成立':'不成立'}`,
          done?'接下这场的收益要加 D[p(j)]。p(j) 表示候选前缀的末端，不要求真的选了那一场。':
          eligible?'它及更早结束的都符合，向右找最后一个。':'它和后面的都不符合，继续检查左半段。',{s,ends,l,r,m,done,strict},212));
        if(done)break;
        if(eligible)l=m+1;else r=m;
      }
      return frames;
    }
  };

  labs.a14={
    knobs:[choice('字符串',['CAT → CUT','AB → BA','AA → A']),range('替换代价',0,4,1)],
    run(mode,c){
      const [u,v]=[['CAT','CUT'],['AB','BA'],['AA','A']][mode];
      const D=list(u.length+1).map(i=>list(v.length+1).map(j=>i===0?j:j===0?i:null)),frames=[];
      for(let i=1;i<=u.length;i++)for(let j=1;j<=v.length;j++){
        const same=u[i-1]===v[j-1],cand=[D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+(same?0:c)];
        const best=D[i][j]=Math.min(...cand),ops=['删','插',same?'保留':'替换'],src=[[i-1,j],[i,j-1],[i-1,j-1]];
        let s='';
        const x=k=>68+k*72,y=k=>50+k*42;
        for(let a=0;a<=u.length;a++){
          s+=text(16,y(a)+5,a?u[a-1]:'ε',15);
          for(let b=0;b<=v.length;b++){
            if(a===0)s+=text(x(b),19,b?v[b-1]:'ε',15);
            const p=src.findIndex(([r,t])=>a===r&&b===t);
            s+=box(x(b)-29,y(a)-16,58,32,D[a][b]??'·',a===i&&b===j?'active':p<0?'plain':cand[p]===best?'mark':'cold');
          }
        }
        const shown=ops.filter((op,k)=>cand[k]===best);
        frames.push(frame(s,u.slice(0,i)+' → '+v.slice(0,j),
          `删 ${cand[0]}，插 ${cand[1]}，${ops[2]} ${cand[2]}\n最小 = ${best}（${shown.join(' / ')}）`,
          '看深绿色格子的上、左、左上。橙色前驱给出最小代价。'+(shown.length>1?'有并列最优，最后一步并不唯一。':c>2?'一次替换比先删再插贵。':'行列前的 ε 代表空串。'),
          {u,v,c,i,j,cand,best,D:D.map(r=>r.slice())}));
      }
      return frames;
    }
  };

  labs.a10.predict=({events,peak})=>V.question(
    `活动 ${events.map(([s,e,name])=>name+'['+s+','+e+')').join('、')}，同一时刻可以先结束再开始。最少需要几间教室？`,peak,
    '逐个开始时刻数仍未结束的活动。峰值给出下界，再试着复用已空的教室。',
    `最多有 ${peak} 场重叠，谁来安排都不能更少。按起点复用教室，恰好只开了 ${peak} 间。`);
  labs.a11.predict=({cost,codes},[d,heavy])=>V.question(
    `A、B、C、D 的次数为 2、3、5、${d}。每次合并${heavy?'最重':'最轻'}两堆，得到二进制前缀码。总共用多少位？不计码表。`,cost,
    '每次合并给两堆中的每个出现各多添一位。把三次合并后的新权重相加。',
    `按“次数 × 码长”算，${codes.map(c=>c.t.w+'×'+c.prefix.length).join(' + ')} = ${cost} 位。${heavy?'最重优先不保证最优。':'这正是最轻优先得到的总长度。'}`);
  labs.a12.predict=({fees,ways,D})=>V.question(
    `从第 0 级起，每步上 1 或 2 级。第 1 到 6 级落脚费依次为 ${fees.slice(1).join('、')}。到第 6 级花费最少的走法有几种？`,ways[6],
    '每级各记最低费用和达成该费用的走法数。比较两个前驱，只有并列最优时才把两边的种数相加。',
    `从第 0 级起，最低费为 [${D}]，对应种数为 [${ways}]。付 ${D[6]} 的路径有 ${ways[6]} 条。`);
  labs.a13.predict=({s,ends,l,strict})=>V.question(
    `已按结束时刻排成 [${ends}]。新活动从 ${s} 开始，${strict?'必须留空':'允许相接'}。有几个活动可以单独放在它之前？`,l,
    '先写出允许的结束时刻不等式，再找第一个违反它的下标。',
    `满足结束时刻 ${strict?'<':'≤'} ${s} 的是前 ${l} 场。它们可以分别接上，不保证彼此兼容。`);
  labs.a14.predict=({u,v,c,best,cand})=>V.question(
    `把 ${u} 改成 ${v}。插入、删除一个字符各花 1，替换一个花 ${c}，保留花 0。最小代价是多少？`,best,
    '末字符对齐时可保留或替换，也可只消去一边的末字符。不能直接交换两个字符。',
    `最后一格有三种走法，连同前缀代价分别为 ${cand.join('、')}，取最小值 ${best}。`);
  return labs;
});
