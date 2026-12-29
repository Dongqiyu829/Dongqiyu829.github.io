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

  // The two bounds have the same loop. Only the predicate differs.
  labs.a01={
    knobs:[range('目标值',0,9,3), choice('找左端还是右端',['首个 ≥','首个 >'])],
    run(x,strict){
      const a=[1,3,3,3,5,7,7,8], frames=[];
      let l=0,r=a.length;
      const sign=strict?'>':'≥',leftSign=strict?'≤':'<';
      for (;;) {
        const mid=(l+r)>>1, done=l===r,take=!done&&(strict?a[mid]>x:a[mid]>=x);
        const X=i=>12+i*39.5;
        let s=text(168,21,`左侧 ${leftSign} ${x}    ·    未决    ·    右侧 ${sign} ${x}`,14)+
          row(a,75,(i)=>i<l?'faded':i>=r?'keep':!done&&i===mid?'mark':'plain')+
          list(8).map(i=>text(X(i)+17.5,124,i,13,C.slate)).join('')+
          line(X(l)-1,61,X(l)-1,112,C.teal,2.6)+line(X(r)-1,61,X(r)-1,112,C.teal,2.6);
        if(done) s+=arrow(X(l)-1,39,X(l)-1,61,C.gold)+text(168,157,`分界在下标 ${l}`,15,C.teal);
        else s+=arrow(X(mid)+17.5,39,X(mid)+17.5,70,C.gold)+text(168,157,`lo = ${l}     mid = ${mid}     hi = ${r}`);
        frames.push(frame(s,done?'分界唯一确定':`比较下标 ${mid} 的元素`,
          done?`首个 ${sign} ${x} 的位置 = ${l}`:`${a[mid]} ${sign} ${x} ${take?'成立':'不成立'}\n${take?'hi ← '+mid:'lo ← '+(mid+1)}`,
          done?(l===a.length?'末尾的 8 是数组长度，不访问 a[8]。':'换另一种边界。右端减左端，正好是目标值的出现次数。'):
            (take?'连同 mid 在内，它右边的元素都满足条件。分界可能恰好在 mid，保留这个候选位置。':'连同 mid 在内，它左边的元素都不满足条件。下轮从 mid + 1 开始。'),
          {a,x,l,r,mid,done,take},172));
        if(done) break;
        if(take)r=mid;else l=mid+1;
      }
      return frames;
    }
  };

  labs.a02={
    knobs:[range('互异元素数 n',2,9,4)],
    run(n) {
      const orders=list(n).reduce((p,i)=>p*(i+1),1), h=Math.ceil(Math.log2(orders)), frames=[];
      for (let d=Math.max(0,h-2);d<=h;d++) {
        const leaves=2**d,unit=300/2**h,ok=leaves>=orders;
        let s=text(168,18,'前两层分支示意 · 一次比较至多分两路',13,C.slate);
        for(let level=1;level<=2;level++) {
          const step=272/2**level;
          for(let i=0;i<2**level;i++) s+=line(32+(2*Math.floor(i/2)+1)*step,38+(level-1)*28,32+(i+.5)*step,38+level*28,d>=level?C.teal:C.grid,2);
        }
        for(let j=0;j<=2;j++) for(let i=0;i<2**j;i++) s+=dot(32+(i+.5)*272/2**j,38+j*28,5,j<=d?C.teal:C.grid);
        s+=text(18,120,`要分清 ${n}! = ${orders} 种排列`,14,C.ink,600,'start')+
          rect(18,128,orders*unit,15,C.teal)+text(18,168,`树高 ${d} 至多给出 ${leaves} 个叶子`,14,C.ink,600,'start')+
          rect(18,176,leaves*unit,15,ok?C.teal:C.gold)+line(18+orders*unit,123,18+orders*unit,197,C.slate,1,'3 3');
        frames.push(frame(s,ok?'容量够了，未必造得出树':'叶子不够用',`2^${d} = ${leaves} ${ok?'≥':'<'} ${orders}`,
          ok?`这里只得到最坏比较次数至少 ${h}。还要构造算法才能给上界。`:
            '若只做这么多次比较，必有两种次序走到同一叶子。按同一顺序输出，至少一种会错。图上方只画前两层分支。',
          {n,d,h,leaves,orders}));
      }
      return frames;
    }
  };

  labs.a03={
    knobs:[range('上界 n',1,64,16),choice('进入循环的条件',['i ≤ n','i < n'])],
    run(n,strict) {
      const work=[];
      for(let i=1; strict?i<n:i<=n; i*=2) work.push(i);
      const total=sum(work),p=work.at(-1)||0;
      let s=text(14,21,`实际执行 ${work.length} 轮`,14,C.ink,600,'start');
      for(let i=0;i<7;i++){
        const v=2**i,y=30+23*i;
        s+=text(43,y+13,`${v}`,13,C.slate,600,'end')+
          (v<=p?rect(55,y,4*v,16,v===p?C.gold:C.teal,'none',Math.min(v,4)):line(55,y+8,311,y+8,C.grid,1.3,'3 4'));
      }
      s+=text(167,211,work.length?`前面共 ${p-1}   +   最后一轮 ${p}`:'没有进入循环',15,C.gold);
      return [frame(s,'把最后一轮单独拿出来',
        work.length?`${work.join(' + ')}\n= 2 × ${p} − 1 = ${total}`:'总工作 = 0',
        p?`下一轮要做 ${2*p} 次，条件已不允许。固定 n，只改比较符号。恰在 2 的幂处，两种写法相差整整一轮。`:'初值 i = 1 就不满足条件。一个空和的值是 0。',
        {n,total,p,work},226)];
    }
  };

  labs.a04={
    knobs:[choice('元素个数',['4 个','8 个','16 个'],1),choice('临时数组',['合并时借用','递归前保留'])],
    run(scale,early) {
      const n=4*2**scale,frames=[],live=[];
      let total=0,peak=0;
      function change(start,len,add) {
        if(add){total+=len;live.push([start,len]);}else live.pop();
        const used=sum(live.map(a=>a[1]));
        peak=Math.max(peak,used);
        let s=text(12,20,'浅色为区间，实色为占用的缓冲格',13,C.slate,600,'start');
        const w=304/n;
        for(let h=0;h<Math.log2(n);h++) {
          const y=34+h*30,l=n/2**h;
          for(let i=0;i<n;i+=l) s+=rect(16+i*w,y,l*w-3,23,C.paper,C.rule,3);
          for(const [i,size] of live)if(size===l) s+=box(16+i*w,y,l*w-3,23,size,'active',13);
        }
        s+=text(18,175,`当前 ${used} 格`,14,C.teal,650,'start')+text(318,175,`峰值 ${peak} 格`,14,C.gold,650,'end')+
        rect(18,184,300,9,C.grid)+rect(18,184,300*used/(2*n),9,C.teal)+line(18+300*peak/(2*n),181,18+300*peak/(2*n),196,C.gold,2);
        frames.push(frame(s,`${add?'借用':'归还'} [${start}, ${start+len}) 的 ${len} 格`,
          `同时占用 = ${live.map(a=>a[1]).join(' + ')||0}\n累计借用 = ${total} 格`,
          early?'父调用的数组一直留到孩子完成。一条调用路径的容量依次减半，总和小于 2n。':'先完成左右子调用，再借这次合并所需的格子。上一次归还的空间可以重复使用。',
          {n,peak,total,used,start,len,add}));
      }
      function merge(i,l){
        if(l<2)return;
        if(early)change(i,l,true);
        merge(i,l/2);merge(i+l/2,l/2);
        if(!early)change(i,l,true);
        change(i,l,false);
      }
      merge(0,n);return frames;
    }
  };

  labs.a05={
    knobs:[range('规模 n',2,10,6),choice('猜一个上界',['n² / 2','n²','n(n+1) / 2'])],
    run(n,mode){
      const b=i=>[i*i/2,i*i,i*(i+1)/2][mode],t=i=>i*(i+1)/2, space=299/n;
      const draw=(k,view)=>{
        let s=text(168,19,'实柱 T(i)     横杠 B(i) 上界猜想',14);
        for(let i=1;i<=n;i++){
          const x=18+space*(i-1),y=v=>166-130*v/(n*n),ok=t(i)<=b(i);
          s+=rect(x+3,y(t(i)),space-6,166-y(t(i)),i<=k?(ok?C.teal:C.gold):C.grid,'none',1)+
          line(x+2,y(b(i)),x+space-2,y(b(i)),C.ink,2.6)+text(x+space/2,186,i,13);
        }
        const cost=b(k-1)+k,valid=cost<=b(k);
        return frame(s,view,`B(${k-1}) + ${k} = ${fmt(cost)}\n${valid?'≤':'>'} B(${k}) = ${fmt(b(k))}`,
          k===1?`先看 T(0)=B(0)=0。${valid?'第一步保持了上界。':'只用 n=1 就推翻了这个上界。'}`:
          valid?'若前一项已不超过猜想，加上本轮代价后仍在界内。还需对一般的 n 证明这一步。':'这条曲线在实际值之下。此处还有具体反例，单纯一次归纳尝试失败通常不足以否定猜想。',
          {n,k,b:b(k),t:t(k),cost,valid},197);
      };
      return list(n).map(i=>draw(i+1,i===0?'先查起点与第一步':`从 ${i} 推到 ${i+1}`));
    }
  };

  labs.a06={
    knobs:[choice('输入',['带重复','全逆序','已排好']),choice('相邻时交换',['严格逆序','连相等也换'])],
    run(t,loose) {
      const a=[[3,1,2,1,4],[5,4,3,2,1],[1,1,2,3,4]][t].map((v,i)=>({v,id:'abcde'[i]}));
      const inv=()=>sum(a.map(({v},i)=>a.slice(i+1).filter(x=>x.v<v).length));
      const initial=inv(),frames=[];
      let swaps=0;
      function snapshot(j,equal) {
        let s=row(a.map(o=>o.v+o.id),145,i=>j>=0&&[j,j+1].includes(i)?(equal?'mark':'keep'):'plain');
        a.forEach(({v},i)=>{
          s+=rect(20+i*63,135-23*v,42,23*v,[j,j+1].includes(i)&&j>=0?(equal?C.gold:C.teal):C.rule,'none',3);
        });
        s+=text(168,198,'字母是原位置标签，不参与数值比较',13,C.slate);
        const left=inv();
        frames.push(frame(s,j<0?(swaps?'排序结束':'先数严格逆序'):equal?'只交换了两个相等的数':'一对相邻逆序消失',
          `已交换 ${swaps} 次，剩 ${left} 对\n${swaps} + ${left} ${swaps+left===initial?'=':'≠'} ${initial}`,
          equal?'逆序数没有变，两个相等元素却调换了先后。稳定性和原来的计数式一起失效。':
            '相邻元素互换时，第三个元素仍在它们共同的左边或右边。只有这一对的相对次序会变。',
          {a:a.map(o=>o.v+o.id),initial,swaps,left,equal},214));
      }
      snapshot(-1,false);
      for(let i=1;i<a.length;i++)for(let j=i-1;j>=0;j--){
        if(a[j].v<a[j+1].v||(!loose&&a[j].v===a[j+1].v))break;
        [a[j],a[j+1]]=[a[j+1],a[j]];swaps++;snapshot(j,a[j].v===a[j+1].v);
      }
      if(swaps)snapshot(-1,false);
      return frames;
    }
  };

  labs.a07={
    knobs:[choice('分组顺序',['交错','从小到大','许多相等']),range('求第 k 小',1,15,12)],
    run(mode,k) {
      const a=[[7,1,10,2,4,12,5,6,15,9,11,13,3,8,14],list(15).map(i=>i+1),[5,2,5,4,1,7,5,3,5,5,9,8,5,5,6]][mode];
      const sorted=v=>v.slice().sort((a,b)=>a-b);
      const groups=list(3).map(i=>sorted(a.slice(5*i,5*i+5))),m=groups.map(g=>g[2]),p=sorted(m)[1];
      const l=a.filter(v=>v<p).length, e=a.filter(v=>v===p).length,r=15-l-e;
      const route=k<=l?'left':k<=l+e?'hit':'right';
      const labels=['每组单独排好','取三枚中位数的中位数','标出保证不大于主元的格子','按主元的值分三组'];
      return labels.map((title,j)=>{
        let s=text(168,20,j===0?'每行各有 5 个元素':j===1?'比较中间一列':j===2?'先用整块的保证，别逐个数':'小于  ·  等于  ·  大于',14);
        groups.forEach((g,i)=>{
          s+=row(g,34+41*i,(c,v)=>{
            if(j===0)return c===2?'keep':'plain';
            if(j===1)return c===2?(v===p?'active':'keep'):'faded';
            if(j===2)return c<=2&&m[i]<=p?'keep':'plain';
            return v===p?'mark':v<p?'keep':'cold';
          });
        });
        if(j===3) s+=row([`< ${p} 共 ${l}`,`= ${p} 共 ${e}`,`> ${p} 共 ${r}`],166,i=>['keep','mark','cold'][i],{size:14});
        else s+=text(168,183,j===0?'先猜哪一个数会被选中':`三个中位数为 ${m.join('、')}`);
        return frame(s,title,[
          '15 项 ÷ 每组 5 项 = 3 组', `主元 p = ${p}`, '至少 2 组 × 3 项 = 6 项',
          route==='left'?`留左组，找第 ${k} 小`:route==='right'?`留右组，找第 ${k-l-e} 小`:`第 ${k} 小 = ${p}`
        ][j],[
          '中位数是排好后居中的元素。行与行之间没有排过序。','再取中位数，只需要在 3 个代表里找第 2 小。一般规模下，对代表递归做选择。',
          '至少两行的中位数不大于 p，每行前 3 格都不大于 p。对另一边同理。两边的保证可以重叠。','第 k 小的名次从 1 起算。落在相等组就停。即使有重复值，递归也只会进入一个严格侧。'
        ][j],{p,l,e,r,k,route,groups});
      });
    }
  };

  labs.a09={
    knobs:[range('连续追加次数',2,20,9),choice('满时分配',['容量翻倍','只多一格'])],
    run(n,linear) {
      let size=0,capacity=0,copies=0;
      const cost=[];
      return list(n).map(j=>{
        const moved=size===capacity?size:0;
        if(size===capacity)capacity=linear?size+1:Math.max(1,2*capacity);
        size++;copies+=moved;cost.push(moved+1);
        let s=text(14,18,`表长 ${size} / 容量 ${capacity}`,14,C.ink,650,'start');
        for(let i=0;i<capacity;i++)s+=rect(14+i%16*19,29+19*Math.floor(i/16),15,15,i>=size?C.paper:i===size-1?C.gold:i<moved?C.teal:C.sky,i>=size?C.rule:'none',2);
        s+=text(14,86,'每次代价 = 搬旧格 + 写新格',13,C.slate,600,'start');
        const w=308/n;
        const maxCost=n; // compare both allocation policies on a common vertical scale
        cost.forEach((v,i)=>{
          const h=78*v/maxCost;
          s+=rect(14+i*w,180-h,w-4,h,C.teal,'none',2)+rect(14+i*w,180-78/maxCost,w-4,78/maxCost,C.gold,'none',1);
        });
        s+=line(13,181,323,181)+text(14,200,'第 1 次',13,C.slate,600,'start')+text(322,200,'第 '+n+' 次',13,C.slate,600,'end');
        return frame(s,`追加第 ${size} 项${moved?'，发生搬迁':''}`,`本次 ${moved} + 1 = ${moved+1}\n每次平均 ${copies+size} / ${size} ≈ ${fmt((copies+size)/size,2)}`,
          linear?'每次都刚好装满。搬迁代价依次是 0、1、2、…，累计成三角形。':'橙色是新写入，深绿是搬迁。昂贵的一次之后会有空位。拖到第 9 次，再看前 9 次合计。',
          {capacity,size,copies,moved,total:copies+size},212);
      });
    }
  };

  // Each prompt supplies all input needed while the worked diagram is hidden.
  labs.a01.predict=({a,x,l},[,strict])=>V.question(
    `数组 [${a}] 从 0 编号。首个 ${strict?'>':'≥'} ${x} 的下标是多少？没有就填 ${a.length}。`,l,
    '先标出不满足条件的前缀，看看等于目标的那些位置是否还要跳过。',
    `恰有 ${l} 项${strict?'不大于':'小于'} ${x}。${l===a.length?'已经到数组末尾。':`下标 ${l} 上的 ${a[l]} 是第一个合格值。`}`);
  labs.a02.predict=({n,orders,h})=>V.question(
    `用二选一的比较区分 ${n} 个不同元素的所有排列。仅按叶子容量估计，决策树的高度至少是多少？根的深度取 0。`,h,
    '先算 n!，再找第一个能容纳这么多叶子的 2 的整数次幂。',
    `${n}! = ${orders}。${2**(h-1)} < ${orders} ≤ ${2**h}，至少需要 ${h} 层比较。容量够用不保证存在同样高度的排序算法。`);
  labs.a03.predict=({n,total,work},[,strict])=>V.question(
    `i 从 1 开始，每轮先做 i 次操作，再令 i 翻倍。进入条件为 i ${strict?'<':'≤'} ${n}。一共做几次操作？`,total,
    '列出符合条件的 1、2、4、…，相加时不要把轮数当作工作量。',
    work.length?`各轮工作量为 ${work.join(' + ')}，共 ${total} 次。下一轮的 i 已越界。`:'第一次判断就是 1 < 1，不进入循环，总工作量为 0。');
  labs.a04.predict=({n,peak},[,early])=>V.question(
    `转为两个等长段，顺序递归处理 ${n} 项。${early?'非叶调用在递归前就借同长度数组，合并后归还。':'非叶调用仅在合并时借同长度数组，用完即还。'}长度 1 不借。最多同时借多少格？`,peak,
    '父调用的数组和孩子的数组有没有同时存活？左右两支依次执行。',
    early?`一路到长度 2，${n} + … + 2 = 2×${n} − 2 = ${peak} 格。`:`最大的一次在最外层合并，子数组都已归还，峰值为 ${peak} 格。`);
  labs.a05.predict=({n,t,b},[,which])=>V.question(
    `T(0) = 0，T(i) = T(i−1) + i。对 n = ${n}，猜测 B(n) = ${['n²/2','n²','n(n+1)/2'][which]}。请算 B(n) − T(n)，保留正负号。`,b-t,
    '把递推式逐层展开到 0。若差为负，这个 n 就是上界猜测的反例。',
    `B(${n}) = ${b}，T(${n}) = 1 + … + ${n} = ${t}，差为 ${fmt(b-t)}。${b<t?'猜测被这个输入推翻。':'一个输入满足不等式，还要验证一般的归纳步。'}`);
  labs.a06.predict=({swaps,initial},[,equal],frames)=>V.question(
    `依次插入 [${frames[0].data.a}]，按数字升序，字母只标身份。每次向左交换${equal?'更大或相等':'严格更大'}的前邻。共交换几次？`,swaps,
    '数前面比自己大的项，再看相等项是否也要互相越过。',
    `严格逆序有 ${initial} 对。${equal?`同键又交换 ${swaps-initial} 次。`:'同键的相对顺序保留。'}合计 ${swaps} 次。`);
  labs.a07.predict=({groups,p,k,l,e})=>V.question(
    `分组 ${groups.map(g=>'['+g+']').join('、')}。要找第 ${k} 小，第一轮取各组中位数的中位数作主元。这个主元是几？`,p,
    '每组有五项，先取组内第三小。三个候选再取中间的值。',
    `各组交出 ${groups.map(g=>g[2]).join('、')}。主元 ${p} 占总次序的第 ${l+1} 至 ${l+e} 位，未必就是要找的元素。`,1);
  labs.a09.predict=({size,copies},[,policy],frames)=>V.question(
    `从空数组、容量 1 出发，满时${policy?'只多开一格':'让容量翻倍'}。连续追加 ${size} 次，总共复制多少个旧元素？排除新元素写入。`,copies,
    '写下每次扩容前的容量。刚好填满时还没扩容，要等下一次追加。',
    `历次搬迁量为 ${frames.map(f=>f.data.moved).filter(Boolean).join(' + ')}，共 ${copies} 次。另有 ${size} 次新写入。`);
  return labs;
});
