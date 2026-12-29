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

  labs.countsort={
    knobs:[choice('输入',['票号重复','缺中间键','全相等']),choice('扫描方向',['从右读','从左读'])],
    run(mode,wrong){
      const a=[[2,0,1,2,1,0],[3,1,0,1,3,0],[2,2,2,2,2,2]][mode].map((k,i)=>({k,id:k+'abcdef'[i]}));
      const c=[0,0,0,0],result=Array(6).fill('·'),frames=[];
      const save=(i,at,title,formula,note,phase)=>{
        let s=row(a.map(x=>x.id),11,j=>j===i?'mark':'plain')+
          text(12,63,phase==='count'?'每个键的频数':'各键还可用的右边界',14,C.slate,600,'start')+
          row(c.map((v,k)=>k+' → '+v),73,j=>a[i]?.k===j?'keep':'plain',{size:14})+
          text(12,130,'输出位置（从 0 开始）',14,C.slate,600,'start')+
          row(result,141,j=>j===at?'active':result[j]==='·'?'faded':'plain')+
          result.map((v,j)=>text(36+52.67*j,192,j,13,C.slate)).join('');
        frames.push(frame(s,title,formula,note,{a,c:c.slice(),result:result.slice(),i,at,phase}));
      };
      a.forEach(({k})=>c[k]++);
      save(-1,-1,'先按键计数','每张票都贡献 1','只看数字，把字母留作最后的稳定性检验。','count');
      for(let i=1;i<c.length;i++)c[i]+=c[i-1];
      save(-1,-1,'累加成右边界','C[v] = 键 ≤ v 的项数','右边界不包含在该组中。下一张要放在它左边一格。','prefix');
      for(let j=0;j<a.length;j++){
        const i=wrong?j:a.length-1-j,{id,k}=a[i],to=--c[k];
        result[to]=id;
        save(i,to,'放入 '+id,`下标 ${to+1} − 1 = ${to}\nC[${k}] ← ${to}`,
          j===a.length-1?(wrong?'数字有序，但同键的标签次序颠倒。预测一下反向读取的结果。':'数字有序，同键标签仍按原先的先后出现。'):
          '把右边界往左挪一格，避免下一张同键的票覆盖这一张。','place');
      }
      return frames;
    }
  };

  labs.chain={
    knobs:[choice('各段尺寸',['高瘦交替','前大后小','相同方阵']),range('改最后的列数',1,12,4)],
    run(mode,p){
      const d=[[6,2,8,3,p],[9,8,6,2,p],[4,4,4,4,p]][mode], name='ABCD',n=4;
      const f=list(n).map(i=>list(n).map(j=>i===j?0:Infinity)),frames=[];
      const cuts=list(4).map(()=>[]);
      const format=(i,j)=>i===j?name[i]:'('+format(i,cuts[i][j])+format(cuts[i][j]+1,j)+')';
      for(let len=2;len<=n;len++)for(let i=0;i+len<=n;i++){
        const j=i+len-1,costs=[];
        for(let k=i;k<j;k++){
          const cost=f[i][k]+f[k+1][j]+d[i]*d[k+1]*d[j+1];
          costs.push(cost);
          if(cost<f[i][j]) {cuts[i][j]=k;f[i][j]=cost;}
        }
        let s=row(list(4).map(v=>name[v]+' '+d[v]+'×'+d[v+1]),4,k=>i<=k&&k<=j?(k<=cuts[i][j]?'keep':'mark'):'plain',{size:13});
        for(let y=0;y<n;y++){
          s+=text(25,88+34*y,name[y])+text(70+68*y,55,name[y]);
          for(let x=y;x<n;x++){
            s+=box(39+68*x,68+34*y,62,29,isFinite(f[y][x])?f[y][x]:'·',y===i&&x===j?'active':y===i&&x===cuts[i][j]?'keep':y===cuts[i][j]+1&&x===j?'mark':'plain');
          }
        }
        const k=cuts[i][j],title=`区间 ${name[i]} 至 ${name[j]}`;
        frames.push(frame(s,title,`各切口总价 ${costs.join('、')}\n${f[i][k]} + ${f[k+1][j]} + ${d[i]}×${d[k+1]}×${d[j+1]}\n= ${f[i][j]}`,
          `行是首块，列是末块。浅绿和橙色给出所选两段的已有代价。最后切在 ${name[k]} 后，一种最优次序是 ${format(i,j)}。`,
          {d,i,j,costs,cost:f[i][j],k},210));
      }
      return frames;
    }
  };

  labs.floyd={
    knobs:[choice('B 到 C',['长 3','长 −1','断开']),choice('C 到 A',['没有边','长 1'])],
    run(mode,loop){
      const letters='ABCD',p=[[26,49],[131,18],[210,76],[309,45]],edges=[[0,1,2],[0,2,8],[1,3,7],[2,3,2]];
      if(mode<2)edges.push([1,2,[3,-1][mode]]);
      if(loop)edges.push([2,0,1]);
      let f=list(4).map(i=>list(4).map(j=>i===j?0:Infinity));
      edges.forEach(([i,j,w])=>{f[i][j]=w;});
      const show=v=>v===Infinity?'∞':fmt(v);
      return [-1,0,1,2,3].map(k=>{
        const prev=f,changes=[];
        if(k>=0)f=prev.map((a,i)=>a.map((v,j)=>{
          const better=prev[i][k]+prev[k][j];
          if(better<v)changes.push([i,j]);
          return Math.min(v,better);
        }));
        let s='';
        for(const [i,j,w] of edges){
          let [x,y]=p[i],[u,v]=p[j];
          let dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
          dx/=len;dy/=len;
          const shift=i===2&&j===0||i===0&&j===2?5:0;
          const offset=(i===1&&j===2?-6:i===1&&j===3?-14:i===0&&j===1?-11:i===2&&j===3?13:17);
          s+=arrow(x+dx*14+dy*shift,y+dy*14-dx*shift,u-dx*14+dy*shift,v-dy*14-dx*shift,C.slate,1.6);
          const xx=(x+u)/2+(i===1&&j===2?23:0),yy=(v+y)/2+offset*(i===0&&j===2?-1:1)+5;
          s+=text(xx,yy,w,13,C.gold);
        }
        p.forEach(([x,y],i)=>{s+=node(x,y,letters[i],i===k?'active':'plain',13);});
        for(let i=0;i<4;i++){
          s+=text(71+67*i,111,letters[i],13)+text(24,134+27*i,letters[i],13);
          for(let j=0;j<4;j++)s+=box(41+67*j,118+27*i,60,23,show(f[i][j]),changes.some(([a,b])=>i===a&&j===b)?'keep':i===k||j===k?'mark':'plain',14);
        }
        const [i,j]=changes[0]||[0,3],pair=letters[i]+'→'+letters[j];
        return frame(s,k<0?'第 0 轮，只准直达':`准许经过 ${letters[k]}`,k<0?'对角线为 0，其余看边':`${pair} 取两者较小\nmin(${show(prev[i][j])}, ${show(prev[i][k])} + ${show(prev[k][j])}) = ${show(f[i][j])}`,
          k<0?'先想想 A 到 D 是否可达。此时表中还不能用 B、C 中转。':
          `橙色为本轮读取的行与列。${changes.length?'绿色的 '+changes.length+' 项变短了。':'本轮没有更短的走法。'}${k===3?'所有中转点都已开放。':''}`,
          {k,edges,f,changes},229);
      });
    }
  };

  labs.heapify={
    knobs:[choice('原数组',['降序','有重复','已经成堆'])],
    run(mode) {
      const a=[[9,8,7,6,5,4,3,2,1],[5,7,1,3,1,6,5,4,2],[1,2,3,4,5,6,7,8,9]][mode].slice();
      const p=[[168,24],[91,69],[248,69],[52,114],[129,114],[211,114],[283,114],[24,158],[84,158]], frames=[];
      let swaps=0;
      function show(i,j,k,note){
        let s='';
        for(let v=1;v<a.length;v++)s+=line(...p[(v-1)>>1],...p[v],v===k?C.gold:C.rule,v===k?3:1.8);
        const tone=v=>v===j?'active':v===k?'mark':v>i?'keep':'plain';
        p.forEach(([x,y],v)=>{s+=node(x,y,a[v],tone(v));});
        s+=row(a,184,tone,{size:14});
        frames.push(frame(s,i<0?'堆序恢复':`处理下标 ${i} 的子树`,i<0?`共下沉 ${swaps} 层`:
          k<0?`下标 ${j} 已经是叶子`:`${a[j]} ${a[j]>a[k]?'>':'≤'} ${a[k]}\n累计交换 ${swaps} 次`,
          note,{a:a.slice(),i,j,k,swaps},224));
      }
      for(let i=(a.length>>1)-1;i>=0;i--){
        let j=i;
        while(2*j+1<a.length){
          const l=2*j+1,r=l+1,k=r<a.length&&a[r]<a[l]?r:l;
          show(i,j,k,a[j]<=a[k]?'父节点已不大于更小的孩子，本轮可以停下。':'下一步交换高亮的父节点和较小孩子，接着向下检查。');
          if(a[j]<=a[k])break;
          [a[j],a[k]]=[a[k],a[j]];j=k;swaps++;
        }
        if(2*j+1>=a.length)show(i,j,-1,'没有孩子可以比较，转到前一个待处理的根。');
      }
      show(-1,-1,-1,'看根节点和每条父子边。数组整体未必升序，但每棵子树都满足堆序。');
      return frames;
    }
  };

  labs.stable={
    knobs:[choice('偏好',['争同一席','各有首选','连续改派'])],
    run(mode){
      const students=['甲','乙','丙'],projects=['A','B','C'];
      const sPref=[['ABC','ACB','BAC'],['ABC','BCA','CAB'],['ABC','ABC','BAC']][mode];
      const pPref=[['乙甲丙','甲丙乙','丙乙甲'],['乙丙甲','丙乙甲','甲乙丙'],['丙乙甲','乙甲丙','甲乙丙']][mode];
      const held=[-1,-1,-1],next=[0,0,0],queue=[0,1,2],frames=[];
      function save(i,p,ex,title,explain){
        let s=text(11,19,'学生的志愿',13,C.slate,600,'start')+text(325,19,'项目的偏好',13,C.slate,600,'end');
        const y=n=>52+51*n;
        held.forEach((a,j)=>{if(a>=0)s+=line(121,y(a),218,y(j),C.teal,3);});
        if(i>=0&&held[p]!==i)s+=line(121,y(i),218,y(p),C.gold,2,'5 4');
        students.forEach((v,j)=>{
          s+=text(12,y(j)+5,sPref[j],14,C.slate,600,'start')+node(105,y(j),v,i===j?'mark':held.includes(j)?'keep':'plain')+
          node(234,y(j),projects[j],p===j?'mark':held[j]>=0?'keep':'plain')+text(324,y(j)+5,pPref[j],14,C.slate,600,'end');
        });
        s+=text(168,197,'从左到右，越靠前越喜欢',13,C.slate);
        frames.push(frame(s,title,`已申请 ${sum(next)} 次\n待申请　${queue.map(v=>students[v]).join('、')||'无'}`,explain,
          {held:held.slice(),next:next.slice(),sPref,pPref,i,p,ex},212));
      }
      save(-1,-1,-1,'先比双方的第一志愿','横线表示暂留配对，虚线表示本轮遭拒。项目一旦有人便不会再次空缺。');
      while(queue.length){
        const i=queue.shift(),p=projects.indexOf(sPref[i][next[i]++]),old=held[p],name=students[i]+' 申请 '+projects[p];
        const rank=a=>pPref[p].indexOf(students[a]);
        if(old===-1||rank(i)<rank(old)){
          held[p]=i;
          if(old>=0)queue.push(old);
          save(i,p,old,name,old>=0?`项目更喜欢${students[i]}，${students[old]} 回到队尾，下次申请自己的下一志愿。`:'这个项目原先空缺，暂时接受。即便已接受，以后仍可能改派。');
        }else{
          queue.push(i);
          save(i,p,old,name,`项目更喜欢暂留的${students[old]}。${students[i]} 不会重复申请同一项目。`);
        }
      }
      let blockers=0;
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        if(sPref[i].indexOf(projects[j])<sPref[i].indexOf(projects[held.indexOf(i)]) &&
          pPref[j].indexOf(students[i])<pPref[j].indexOf(students[held[j]]))blockers++;
      }
      save(-1,-1,-1,'没有待申请者',`逐对复查，发现 ${blockers} 对阻挡。单求最大匹配不会查看双方偏好。`);
      return frames;
    }
  };

  labs.countsort.predict=({a,result},[,direction])=>{
    const first=a[0].id,at=result.indexOf(first);
    return V.question(`票按 [${a.map(t=>t.id)}] 排列。按数字升序分区，每区从最右空位向左填。${direction?'从左到右':'从右到左'}读票，${first} 最终的下标是多少？从 0 起算。`,at,
      '先数较小键的总数。再看这张票在同键组是最先填入还是最后填入。',
      `得到 [${result}]。${first} 在同键区的${direction?'最右':'最左'}端，下标为 ${at}。`);
  };
  labs.chain.predict=({d,costs,cost})=>V.question(
    `依次相乘 ${d.slice(1).map((c,i)=>d[i]+'×'+c).join('、')} 四个矩阵。按通常的行乘列，最少做多少次标量乘法？`,cost,
    '先算相邻两块，再算连续三块。最后一步在 A、B、C 后各试一次，别漏掉两段内部的费用。',
    `最后分别在 A、B、C 后切开，含子问题在内的最少费用为 ${costs.join('、')}。最小值为 ${cost}。`);
  labs.floyd.predict=({edges,f})=>V.question(
    `有向边 ${edges.map(([x,y,w])=>'ABCD'[x]+'→'+'ABCD'[y]+'('+w+')').join('、')}。开放所有中转点后，A 到 D 的最短距离是多少？`,f[0][3],
    '到 D 之前只可能在 B 或 C。别忘了从 A 到 C 可以绕行 B。',
    `经 B 最后一步为 ${f[0][1]} + 7，经 C 最后一步为 ${f[0][2]} + 2。取较小的 ${f[0][3]}。`);
  labs.heapify.predict=({a,swaps},_,frames)=>V.question(
    `从 [${frames[0].data.a}] 自底向上建最小堆。从最后一个父节点往前，每次下沉到较小孩子处，同值选左，满足堆序就停。总共交换几次？`,swaps,
    '从 0 编号时，孩子为 2i+1、2i+2。换了一层后，继续跟着被下移的数。',
    `共下沉 ${swaps} 层，每层交换一次，得到 [${a}]。检查每个父节点都不大于它的孩子。`);
  labs.stable.predict=({sPref,pPref,next})=>V.question(
    `甲、乙、丙依次偏好 ${sPref.join('、')}。A、B、C 依次偏好 ${pPref.join('、')}（靠前更好）。每人向还没申请过的首选申请，每席只暂留更喜欢的人。到全部配对共申请几次？`,sum(next),
    '被替下的人从自己的下一项继续。每次被暂留或当场被拒都算申请一次。',
    `甲、乙、丙的申请次数为 ${next.join('、')}，总共 ${sum(next)} 次。席位留人越来越挑，拒过的申请无需重试。`);
  return labs;
});
