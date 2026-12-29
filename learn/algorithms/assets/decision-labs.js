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

  labs.a20={
    knobs:[range('元素数 n',2,10,6),choice('主元',['均匀随机','总取最小','总取下中位数'])],
    run(n,kind){
      const levels=list(n+1).map(i=>i<2?0:null);
      const frames=[];
      for(let i=2;i<=n;i++){
        const counts=list(i).map(j=>i-1+levels[j]+levels[i-j-1]);
        const k=kind===1?0:Math.floor((i-1)/2);
        const avg=kind?counts[k]:sum(counts)/i;
        levels[i]=avg;
        const x=j=>18+j*(300/i),y=v=>165-133*v/Math.max(...counts);
        let s=text(12,18,`本轮 ${i} − 1 次，加两侧递归代价`,13,C.slate,600,'start');
        counts.forEach((v,j)=>{
          s+=rect(x(j)+2,y(v),300/i-5,165-y(v),kind&&j!==k?C.grid:C.teal,'none',3);
          s+=text(x(j)+150/i,182,j+1,13);
        });
        s+=line(10,y(avg),326,y(avg),C.gold,2.6,'5 3')+text(168,204,'主元的有序名次',13,C.slate);
        frames.push(frame(s,`规模 ${i} 的各个可能切口`,
          `${kind?'选中名次 '+(k+1):'等概率取平均'}\n比较次数 ≈ ${fmt(avg)}`,
          kind?'柱高固定第一刀后两边都沿用当前规则的总比较次数。橙线给出选中切口的值，只计分区比较。':
          '每根柱是固定首个主元后的条件期望，橙线是平均值。子问题也独立地随机选主元。', {i,n,counts,avg,levels:levels.slice(),kind},215));
      }
      return frames;
    }
  };

  function netPointGraph(p,edges,mark,style,name='ABCDEF'){
    let s=edges.map(([i,j],index)=>{
      const [col,w,dash]=style(i,j,index);
      return line(...p[i],...p[j],col,w,dash);
    }).join('');
    return s+p.map(([x,y],i)=>node(x,y,name[i],mark(i),16)).join('');
  }
  const pentagon=[[168,21],[262,91],[228,185],[108,185],[74,91]];
  labs.a21={
    clickOnly:true,
    knobs:[range('子集编号',0,31,5),choice('加边',['五边形','再连 A–C'])],
    locate(x,y,v){
      const i=pentagon.findIndex(([a,b])=>Math.hypot(x-a,y-b)<23);
      return i<0?null:{0:v[0]^(1<<i)};
    },
    run(mask,extra){
      const edges=[[0,1],[1,2],[2,3],[3,4],[4,0]];
      if(extra)edges.push([0,2]);
      const inside=i=>!!(mask&(1<<i)),bad=edges.filter(([i,j])=>inside(i)&&inside(j));
      const set=list(5).filter(inside),other=list(5).filter(i=>!inside(i));
      const names=a=>a.map(i=>'ABCDE'[i]).join('')||'∅';
      return [false,true].map(complement=>{
        let s=netPointGraph(pentagon,edges,i=>inside(i)!==complement?'active':'plain',
          (i,j)=>inside(i)&&inside(j)?[C.red,3.6,'5 3']:[C.rule,2.3]);
        s+=text(168,99,complement?'补集':'原集合',14,C.slate)+text(168,121,names(complement?other:set),16,C.teal);
        return frame(s,complement?'检查补集是否覆盖':'检查原集合是否独立',
          `${complement?'未盖住的边':'内部边'} = ${bad.length}\n${bad.length?bad.map(names).join('、'):'没有违规边'}`,
          complement?bad.length?'虚线两端都不在补集，正好是上一步原集合内部的边。':'每条边至少有一个端点在补集中。这份名单可以逐边核对。':
          bad.length?'红色虚线连接两个都被选中的点。取消一个端点再看。':'实心节点两两不相邻。按下一步，保持图不动，只把选择反过来。',
          {mask,edges,set,other,bad,complement},210);
      });
    }
  };

  labs.a22={
    knobs:[choice('图形',['星形','六边形','两组三角形']),choice('扫边次序',['依次扫描','从中间挑起'])],
    run(mode,order){
      const outer=(n,r)=>list(n).map(i=>[168+Math.sin(2*Math.PI*i/n)*r,103-Math.cos(2*Math.PI*i/n)*r]);
      const p=[[[168,103],...outer(5,81)],outer(6,81),[[32,159],[89,42],[145,159],[190,159],[246,42],[304,159]]][mode];
      const edges=[[[0,1],[0,2],[0,3],[0,4],[0,5]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0]],[[0,1],[1,2],[2,0],[3,4],[4,5],[5,3]]][mode];
      const opt=[[0],[0,2,4],[0,1,3,4]][mode];
      const chosen=new Set(),match=[],frames=[];
      const draw=(set,final)=>netPointGraph(p,edges,i=>set.has(i)?'active':'plain',
        (i,j,k)=>!final&&match.includes(k)?[C.gold,4]:set.has(i)||set.has(j)?[C.teal,1.7]:[C.rule,2.3,'3 4']);
      const scan=order?[0,3,1,4,2,5].filter(i=>i<edges.length):list(edges.length);
      for(const k of scan){
        const [u,v]=edges[k];
        if(chosen.has(u)||chosen.has(v))continue;
        match.push(k);chosen.add(u);chosen.add(v);
        const left=edges.filter(([a,b])=>!chosen.has(a)&&!chosen.has(b)).length;
        frames.push(frame(draw(chosen,false),`边 ${'ABCDEF'[u]}–${'ABCDEF'[v]} 还没人盖`,
          `已挑 ${chosen.size} 个端点\n还漏 ${left} 条边`,
          '橙边两两无公共端点。每条都至少要一个不同的端点去盖。'+(left?'虚线是尚未覆盖的边。':'已全部覆盖，下一帧对照最优解。'),
          {edges,match:match.slice(),chosen:[...chosen],left,opt}));
      }
      frames.push(frame(draw(new Set(opt),true),'改看一组最优覆盖',
        `算法 / 最优 = ${chosen.size} / ${opt.length}\n= ${fmt(chosen.size/opt.length)}`,
        ['所有边都经中心，一点就够。算法的 2 倍界在这里刚好取到。','六边形有三条两两分离的边，故至少要 3 点。隔一个选一个正好盖住。','每个三角形只选 1 点都会漏掉对边。两组各需 2 点，共需 4 点。'][mode],
        {edges,match,chosen:[...chosen],left:0,opt}));
      return frames;
    }
  };

  labs.a23={
    knobs:[range('每件 x 的利润 p',1,5,2),range('总配额 b',3,6,5)],
    run(p,b){
      const X=x=>36+52*x,Y=y=>188-43*y;
      const poly=[[0,0],[Math.min(4,b),0],[Math.min(4,b),Math.max(0,b-4)],[b-3,3],[0,3]].filter((a,i,s)=>i===0||String(a)!==String(s[i-1]));
      const gains=poly.map(([x,y])=>p*x+2*y),max=Math.max(...gains),opt=poly.filter((v,i)=>gains[i]===max);
      const cap=p>=2?Math.min(4,b):Math.min(3,b);
      // At p>2 and b<4 the sum constraint alone is tight along with y>=0.
      const certificate=p>=2?`2×${b} + ${p-2}×${cap}`:`${p}×${b} + ${2-p}×${cap}`;
      let s='';
      for(let i=0;i<=5;i++)s+=line(X(i),Y(0),X(i),Y(4),C.grid)+text(X(i),Y(0)+18,i,13);
      for(let i=0;i<=4;i++)s+=line(X(0),Y(i),X(5),Y(i),C.grid)+text(X(0)-15,Y(i)+4,i,13);
      s+=path([...poly,poly[0]].map(([x,y])=>[X(x),Y(y)]),C.teal,2,C.sky)+
        arrow(X(0),Y(0),319,Y(0),C.slate,1.5)+arrow(X(0),Y(0),X(0),9,C.slate,1.5)+text(327,Y(0)+4,'x',14)+text(49,16,'y',13);
      const lo=Math.max(0,(max-8)/p),hi=Math.min(5,max/p);
      s+=line(X(lo),Y((max-p*lo)/2),X(hi),Y((max-p*hi)/2),C.gold,3,'6 3');
      poly.forEach(([x,y],i)=>{s+=dot(X(x),Y(y),gains[i]===max?6:4,gains[i]===max?C.gold:C.teal);});
      return [frame(s,opt.length>1?'整条接触边都最优':'接触在一个顶点上',
        `最大利润 = ${max}\n${opt.map(a=>'('+a.join(', ')+')').join(' 到 ')}`,
        '浅绿色是可行域。橙色虚线是还能碰到它的最高等利润线。预测下 p 改变一格，最优点往哪边走。',
        {p,b,poly,opt,max,cap},216),
        frame(s,'写出一个同样大的上界',
        `${p}x + 2y ≤ ${certificate}\n= ${max}`,
        p>=2?`先拿 2(x + y) ≤ 2b。再用 x ≤ min(4, b) 给余下的 (p − 2)x 作上界。橙点达到这个值。`:
        '先用 p(x + y) ≤ pb，余下的 (2 − p)y ≤ (2 − p)×3。两个上界同时达到，利润不会再高。',
        {p,b,poly,opt,max,cap},216)];
    }
  };

  labs.a24={
    knobs:[choice('可做的任务',['长改派链','补一条捷径','去掉乙–Z'])],
    run(mode){
      const edges=[[0,3],[0,4],[1,4],[2,3]];
      if(mode!==2)edges.push([1,5]);
      if(mode===1)edges.push([2,5]);
      const p=[[67,103],[67,174],[67,32],[269,32],[269,103],[269,174]],names='甲乙丙XYZ';
      const match=[0,2],parent=Array(6).fill(-1),q=[2],frames=[],discovered=new Set(q);
      const outgoing=p.map(()=>[]);
      edges.forEach(([u,v],k)=>{
        if(match.includes(k))outgoing[v].push([u,k]);
        else outgoing[u].push([v,k]);
      });
      const add=(title,formula,note,trail=[],flipped=false)=>{
        const taken=match.flatMap(e=>edges[e]);
        const s=netPointGraph(p,edges,i=>discovered.has(i)&&!flipped?'mark':taken.includes(i)?'active':'plain',
          (i,j,k)=>trail.includes(k)?[C.gold,3.5,match.includes(k)?'':'6 3']:match.includes(k)?[C.teal,3.1]:[C.rule,1.8,'5 3'],names);
        frames.push(frame(s,title,formula,note,{mode,trail:trail.slice(),flipped,match:match.slice(),edges,seen:[...discovered]}));
      };
      const label=()=>match.map(k=>edges[k].map(i=>names[i]).join('–')).join('、');
      add('从未配对的丙出发',label(),'实线已配，虚线可选。从学生走虚线去任务，从任务走实线回原来的学生。');
      for(let head=0;head<q.length&&parent[5]===-1;head++){
        const a=q[head];
        for(const [to,k] of outgoing[a]){
          if(discovered.has(to))continue;
          q.push(to);parent[to]=k;discovered.add(to);
        }
        const trace=[],order=[...discovered];
        for(const target of order)if(parent[target]!==-1)trace.push(parent[target]);
        add('检查 '+names[a]+' 的出路',`已到 ${order.map(i=>names[i]).join('、')}`,'沿可交替的一条路试探。暂不拆掉任何配对，新访问的顶点只记一个前驱。',trace);
      }
      if(parent[5]===-1){
        add('找不到空闲任务','3 人只有 X、Y 两个邻居','Z 没有接进来。三人只能使用两个不同任务，故最多配两人。原先的两对已经最优。');
      }else{
        let v=5;
        const trail=[],route=[5];
        while(v!==2){
          const k=parent[v];
          trail.unshift(k);v=edges[k].find(i=>i!==v);route.unshift(v);
        }
        add('找到增广路',route.map(i=>names[i]).join(' → '),'两端原本都空闲。把路上配对与未配对的状态同时反过来，内部每人每项仍只配一次。',trail);
        for(const k of trail){
          const i=match.indexOf(k);
          if(i<0)match.push(k);else match.splice(i,1);
        }
        add('同时翻转，净增一对',label(),'三名学生都有不同的任务，达到人数上界。没有改派链时，需要另外说明为何不能再多。',[],true);
      }
      return frames;
    }
  };

  labs.a20.predict=({n,avg,kind,counts,levels})=>{
    const policy=['在当前子数组中等概率选主元','总取最小值','总取下中位数'][kind];
    return V.question(`对 ${n} 个互异元素快排，每次${policy}。长 m 的划分比较 m−1 次，忽略选主元的成本。平均共比较几次？可填分数或四舍五入到小数点后两位。`,avg,
      '从两个元素起填表。主元左侧有 j 项时，加上两边规模 j、m−1−j 的期望。只有等概率时才平均所有切口。',
      `规模 0 到 ${n} 的平均次数依次约为 ${levels.map(x=>fmt(x,2)).join('、')}。${kind?'选定名次的切口只有一个。':`最后一层对 ${counts.length} 种首切口等权平均。`}`,null,.005000001);
  };
  const edgeNames=(edges,alphabet='ABCDEF')=>edges.map(([i,j])=>alphabet[i]+'–'+alphabet[j]).join('、');
  labs.a21.predict=({edges,bad,set})=>V.question(
    `边为 ${edgeNames(edges)}。集合 {${set.map(i=>'ABCDE'[i]).join('、')}} 内部有多少条边的两个端点都在集合中？`,bad.length,
    '逐条核对，只有两个端点都入选才计数。空集也可以试。',
    `集合内部共 ${bad.length} 条边。${bad.length?'这些边都没有端点落在补集里，补集无法覆盖它们。':'它是独立集，补集覆盖每一条边。'}`);
  labs.a22.predict=({edges,chosen,match},[,order])=>{
    const sequence=order?[0,3,1,4,2,5].filter(i=>i<edges.length):list(edges.length);
    return V.question(`依次扫 ${edgeNames(sequence.map(i=>edges[i]))}，遇到两端都未选的边就同时选入它的两个端点。最后选了几个点？`,chosen.length,
      '一条边只要有一端已选就跳过。数收下的边，再乘 2。',
      `收下 ${edgeNames(match.map(i=>edges[i]))}，互不共端点。覆盖用了 2 × ${match.length} = ${chosen.length} 个点。`);
  };
  labs.a23.predict=({p,b,max,opt})=>V.question(
    `0 ≤ x ≤ 4，0 ≤ y ≤ 3，x + y ≤ ${b}。利润 ${p}x + 2y 的最大值是多少？`,max,
    '比较两种资源每单位利润。先把较高的那种装到上限，再分配剩余配额。利润相同时沿配额线移动也行。',
    `取 (x,y) = (${opt[0]})，可得 ${max}。下一帧用约束给出同样高的上界。`,0);
  labs.a24.predict=({edges,match})=>V.question(
    `可行分配 ${edgeNames(edges,'甲乙丙XYZ')}。每人最多一项，每项最多一人，最多可配几对？`,match.length,
    '先排只有一种选择的人。若任务被占，试着把原人选改派到另一项。没有任何边的任务不能计入。',
    `方案 ${edgeNames(match.map(i=>edges[i]),'甲乙丙XYZ')} 达到 ${match.length} 对。${match.length===3?'所有人都已配对。':'Z 没有候选人，最多只能用两个任务。'}`);
  return labs;
});
