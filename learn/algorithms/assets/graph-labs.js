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

  // Draw the stated graph, not a stock illustration. Edges remember their direction.
  function link(a,b,c=C.rule,directed=true,label='',offset=[0,0],dash='',width=1.9){
    const [x,y]=a,[u,v]=b,h=Math.hypot(u-x,v-y),dx=16*(u-x)/h,dy=16*(v-y)/h;
    let edge=directed?arrow(x+dx,y+dy,u-dx,v-dy,c,width,dash):line(x,y,u,v,c,width,dash);
    if(label!==''){
      const m=(x+u)/2+offset[0],n=(y+v)/2+offset[1],w=String(label).length*8+10;
      edge+=rect(m-w/2,n-10,w,20,C.cream,'none',4)+text(m,n+5,label,14,c===C.rule?C.ink:c);
    }
    return edge;
  }
  labs.a15={
    knobs:[choice('起点',['A','C','F']),choice('边',['原图','加 A→F','断开出口'])],
    run(start,mode){
      const p=[[29,65],[112,24],[112,108],[212,24],[212,108],[307,65]],ids='ABCDEF';
      const edges=[[0,1],[0,2],[1,3],[2,3],[2,4]];
      if(mode===1)edges.push([0,5]);
      if(mode!==2)edges.push([3,5],[4,5]);
      const source=[0,2,5][start],d=Array(6).fill(Infinity),queue=[source],parents=Array(6).fill(null),seen=[];
      const out=ids.split('').map(()=>[]);
      for(const [u,v] of edges)out[u].push(v);
      let head=0;
      const frames=[];d[source]=0;
      function save(active,added){
        let s=edges.map(([a,b])=>link(p[a],p[b],parents[b]===a?C.teal:C.rule,true,'',[0,0],mode===1&&a===0&&b===5?'4 3':'')).join('');
        p.forEach(([x,y],i)=>{s+=node(x,y,ids[i],active===i?'mark':queue.includes(i,head)?'active':seen.includes(i)?'keep':'plain');});
        s+=text(12,146,'队列　'+(queue.slice(head).map(i=>ids[i]).join(' → ')||'空'),14,C.slate,600,'start')+
          row(d.map((v,i)=>ids[i]+(isFinite(v)?v:'∞')),159,i=>i===active?'mark':added.includes(i)?'keep':'plain',{size:14});
        frames.push(frame(s,active===-1?'起点先入队，距离为 0':`弹出队首 ${ids[active]}`,
          `本轮入队　${added.map(i=>ids[i]).join('、')||'无'}\n已出队 ${seen.length} 个点`,
          head===queue.length?'队列已空。仍是 ∞ 的点无法从起点到达。箭头只能顺着走。':
          '下排字母后的数字为最少边数。第一次入队就记录距离和来源边，以后遇到已入过队的点就跳过。',
          {source,active,queue:queue.slice(head),edges,d:d.slice(),parents:parents.slice(),added}));
      }
      save(-1,[source]);
      while(head<queue.length){
        const u=queue[head++],added=[];
        seen.push(u);
        for(const b of out[u])if(!isFinite(d[b])){
          d[b]=d[u]+1;parents[b]=u;queue.push(b);added.push(b);
        }
        save(u,added);
      }
      return frames;
    }
  };

  labs.a16={
    knobs:[choice('补一条回边',['不补','D → A','F → C','F → A']),choice('从哪出发',['A','C','E'])],
    run(mode,start){
      const source=start*2,ids='ABCDEF',p=list(6).map(i=>[26+i*56.8,67]);
      const edges=[[0,1],[1,0],[1,2],[2,3],[3,2],[3,4],[4,5],[5,4]];
      const back=[null,[3,0],[5,2],[5,0]][mode];if(back)edges.push(back);
      const nodes=list(6),forward=nodes.map(()=>[]),backward=nodes.map(()=>[]);
      for(const [a,b] of edges){forward[a].push(b);backward[b].push(a);}
      function reachable(v,adjacent) {
        const seen=new Set([v]);
        for(const u of seen)for(const w of adjacent[u])seen.add(w);
        return nodes.filter(i=>seen.has(i));
      }
      const out=reachable(source,forward),inc=reachable(source,backward);
      function intersect(left,right){
        const set=new Set(right);return left.filter(v=>set.has(v));
      }
      const both=intersect(out,inc);
      // For the final illustration, repeat the two searches on this tiny graph.
      const groups=[],assigned=new Set();
      for(const v of nodes)if(!assigned.has(v)){
        const group=both.includes(v)?both:intersect(reachable(v,forward),reachable(v,backward));
        groups.push(group);
        for(const w of group)assigned.add(w);
      }
      const names=g=>g.map(i=>ids[i]).join('');
      return [out,inc,both].map((hot,j)=>{
        let s='';
        if(back){
          const x=p[back[0]][0],end=p[back[1]][0];
          s+=path([[x,50],[x,19],[end,19]],C.gold,2)+arrow(end,19,end,49,C.gold,2)+text((x+end)/2,40,'回边',12,C.gold);
        }
        for(let i=0;i<5;i++){
          const [x,y]=p[i],u=p[i+1][0],pair=i%2===0;
          s+=arrow(x+15,y-(pair?5:0),u-15,y-(pair?5:0),C.slate,1.6);
          if(pair)s+=arrow(u-15,y+5,x+15,y+5,C.slate,1.6);
        }
        p.forEach(([x,y],i)=>{s+=node(x,y,ids[i],source===i?'mark':hot.includes(i)?'active':'plain');});
        if(j<2) {
          s+=text(168,121,j===0?'沿原方向出发':'反向找来源，画面仍是原图',14,C.slate)+
            row(list(6).map(i=>hot.includes(i)?'✓':'·'),143,i=>hot.includes(i)?'keep':'faded');
        } else {
          s+=text(168,119,'把每个互通组缩成一点',14,C.slate);
          const w=312/groups.length;
          groups.forEach((g,i)=>{
            if(i)s+=arrow(4+w*i,159,20+w*i,159,C.slate,1.8);
            s+=box(23+i*w,140,w-22,38,names(g),g.includes(source)?'keep':'plain');
          });
        }
        return frame(s,['先找能去的','再找能回来的','两份名单取交集'][j],
          [`${ids[source]} 能到 ${names(out)}`,`${names(inc)} 能到 ${ids[source]}`,`${names(out)} ∩ ${names(inc)} = ${names(both)}\n全图有 ${groups.length} 个分量`][j],
          ['橙圈是起点，起点通过零条边也能到自己。先猜哪些点不能沿原图回到它。','可以先在纸上把箭头全部调头，再从同一点找一次可达点。','同组的两个点可经起点互达。换一条回边看它能闭合哪一段，未必所有分量都一起并入。'][j],
          {edges,source,j,out,inc,both,groups,hot});
      });
    }
  };

  labs.a17={
    knobs:[range('B → C 的权重',-6,4,-3),choice('C → B',['无回边','权重 2'])],
    run(w,back){
      const p=[[28,70],[152,19],[152,120],[306,70]],ids='SBCD',edges=[[0,1,5],[0,2,3],[1,2,w],[1,3,6],[2,3,2]];
      if(back)edges.push([2,1,2]);
      let d=[0,Infinity,Infinity,Infinity];
      return list(5).map(h=>{
        const prev=d.slice(),update={};
        if(h) for(const [u,v,w] of edges)if(prev[u]+w<d[v]){
          d[v]=prev[u]+w;update[v]=u;
        }
        const cycle=h===4&&d.some((v,i)=>v<prev[i]);
        let s='';
        for(const [i,j,c] of edges){
          const mid=i===1&&j===2||i===2&&j===1;
          const x=mid&&back?(i===1?-7:7):0;
          s+=link([p[i][0]+x,p[i][1]],[p[j][0]+x,p[j][1]],update[j]===i?C.gold:C.slate,true,fmt(c),
            mid?[i===1?-14:14,0]:[0,0]);
        }
        p.forEach(([x,y],i)=>{s+=node(x,y,ids[i],i===0?'active':i in update?'mark':'plain');});
        const show=v=>isFinite(v)?fmt(v):'∞';
        s+=row(d.map((v,i)=>ids[i]+' '+show(v)),154,i=>i in update?'mark':'plain');
        const j=Number(Object.keys(update)[0]),i=update[j],edge=edges.find(e=>e[0]===i&&e[1]===j);
        const formula=edge?`${ids[i]} → ${ids[j]}　${show(prev[i])} + (${fmt(edge[2])})\n= ${show(d[j])} < ${show(prev[j])}`:'S 的距离为 0';
        return frame(s,h===4?(cycle?'还能变小，发现可达负环':'第 4 轮检查，没有改善'):`最多用 ${h} 条边`,
          cycle?`B → C → B 的环重\n${fmt(w)} + 2 = ${fmt(w+2)} < 0`:h>0&&!edge?'这一轮所有旧值都保留':formula,
          cycle?'B、C 和它们能到达的 D 没有有限的最小距离。表里只是限制边数时的暂定值。':
            h===4?'可达点中每条最短路都能去掉环，留下不超过 3 条边。':h?'用上一轮旧值加一条边。橙色标出改善项，本轮的新结果要到下一轮才可使用。':'初始只在 S，其他点记 ∞。先判断加入负边之后，C 的暂定值会不会变小。',
          {edges,h,prev,d:d.slice(),cycle},198);
      });
    }
  };

  labs.a18={
    knobs:[range('边 A–C 的权重',1,6,2),choice('同权时',['按字母顺序','逆字母顺序'])],
    run(w,rev){
      const p=[[52,28],[284,28],[52,151],[284,151]],ids='ABCD';
      const edges=[[0,1,2],[0,2,w],[1,3,3],[2,3,3],[1,2,2]].sort((x,y)=>x[2]-y[2]||(rev?-1:1)*(x[0]-y[0]||x[1]-y[1]));
      const parent=[0,1,2,3],size=[1,1,1,1],chosen=[];
      const find=i=>{while(i!==parent[i])i=parent[i];return i;};
      let cost=0,components=parent.length;
      return edges.map(([u,v,z],j)=>{
        // Copy each component label for the trace only. The forest itself
        // needs two finds and, for an accepted edge, one parent change.
        const before=parent.map((_,i)=>find(i));
        let a=find(u),b=find(v);
        const accept=a!==b;
        if(accept){
          if(size[a]>size[b])[a,b]=[b,a];
          parent[a]=b;size[b]+=size[a];components--;
          chosen.push(j);cost+=z;
        }
        const g=parent.map((_,i)=>find(i));
        let s=edges.map(([i,h,z],k)=>link(p[i],p[h],chosen.includes(k)?C.teal:k===j?C.red:C.rule,false,z,[0,0],k===j&&!accept?'5 3':'',chosen.includes(k)?3.3:2)).join('');
        p.forEach(([x,y],i)=>{s+=node(x,y,ids[i],u===i||v===i?'mark':'plain');});
        s+=text(168,197,'已选  '+chosen.map(k=>ids[edges[k][0]]+ids[edges[k][1]]).join('  '),14,C.teal);
        return frame(s,`${ids[u]}–${ids[v]}　${accept?'连接两组':'会成环，跳过'}`,
          `边权 ${z}，累计 ${cost}\n剩 ${components} 个分量`,
          accept?'这条边跨过当前分量的边界，且没有更轻的跨界边。相同权重的安全选择可能有多个。':
          '已有一条选中的路径连通两端。把这条边加进去会产生环。图中继续扫描余边用于核验。',
          {edges,j,before,g,chosen:chosen.slice(),cost,accept,u,v},212);
      });
    }
  };

  labs.a19={
    knobs:[range('A → B 的容量',0,5,2),choice('源点一侧',['只放 S','S、A','S、B','S、A、B'],1)],
    run(c,mask){
      const ids='SABT',p=[[31,90],[166,22],[166,162],[306,90]];
      const edges=[[0,1,4],[0,2,1],[1,3,1],[2,3,4],[1,2,c]];
      const side=[true,!!(mask&1),!!(mask&2),false];
      const inside=(i,j)=>side[i]&&!side[j];
      const cap=edges.filter(([i,j])=>inside(i,j)).map(e=>e[2]),total=sum(cap);
      const through=Math.min(c,3),f=[1+through,1,1,1+through,through],flow=2+through;
      return [0,1].map(step=>{
        let s=edges.map(([i,j,v],k)=>link(p[i],p[j],inside(i,j)?C.gold:side[j]&&!side[i]?C.blue:C.rule,true,
          step?f[k]+'/'+v:v,i===1&&j===2?[26,0]:[0,0],!side[i]&&side[j]?'4 3':'',inside(i,j)?3:1.8)).join('');
        p.forEach(([x,y],i)=>{s+=node(x,y,ids[i],side[i]?'active':'plain');});
        s+=text(168,201,step?'边上标的是 流量 / 容量':'橙线流出源侧，蓝虚线流入源侧',13,C.slate);
        return frame(s,step?'与可行流对照':'先计算你选的割',
          step?`可行流值 ${flow} ${flow===total?'=':'<'} 割容量 ${total}`:`流出边容量\n${cap.join(' + ')} = ${total}`,
          step?flow===total?'上界和下界碰到一起。这就同时证明该流最大、该割最小。':'这个割给出的上界还不紧。试着把 A 或 B 换到另一侧。':'实心节点属于源点一侧。只加从这侧出去的原边容量。反向的边不能加到上界里。',
          {edges,mask,f,flow,total,side,cap,step},216);
      });
    }
  };

  function describe(edges,labels,directed=true){
    return edges.map(([a,b,w])=>labels[a]+(directed?'→':'–')+labels[b]+(w==null?'':'('+fmt(w)+')')).join('、');
  }
  labs.a15.predict=({edges,source,d})=>{
    const reach=d.filter(Number.isFinite).length;
    return V.question(`六个顶点 A 到 F，有向边 ${describe(edges,'ABCDEF')}。从 ${'ABCDEF'[source]} 出发，包括自己，能到达几个点？`,reach,
      '先标记起点。每发现一个新点就标记并加入队尾，同一个点不重复计入。',
      `A 到 F 的距离分别为 ${d.map(x=>Number.isFinite(x)?x:'∞').join('、')}。有限的有 ${reach} 个。`);
  };
  labs.a16.predict=({edges,source,out,inc,both})=>{
    const names=g=>g.map(i=>'ABCDEF'[i]).join('、');
    return V.question(`有向边 ${describe(edges,'ABCDEF')}。能和 ${'ABCDEF'[source]} 相互到达的顶点有几个？包括它自己。`,both.length,
      '沿原方向走一次，反转所有箭头再走一次，取两份名单的交集。',
      `能去 {${names(out)}}，能回 {${names(inc)}}。交集 {${names(both)}} 有 ${both.length} 个点。`);
  };
  labs.a17.predict=({edges},[w],frames)=>V.question(
    `有向边权 ${describe(edges,'SBCD')}。从 S 到 C 最多走两条边时，最小总权是多少？`,frames[2].data.d[2],
    '只读上一轮的距离。列出直达和经 B 的路线，更长的绕行不算。',
    `直达花 3，经 B 花 5 + (${fmt(w)}) = ${5+w}，取较小值 ${frames[2].data.d[2]}。这是有边数限制的答案。`,2);
  labs.a18.predict=({edges,chosen,cost})=>V.question(
    `无向边及权重按扫描顺序为 ${describe(edges,'ABCD',false)}。Kruskal 选出的生成树总权是多少？`,cost,
    '只在两个端点还属于不同的连通分量时收下该边。四个点连成树需要三条边。',
    `选中 ${describe(chosen.map(i=>edges[i]),'ABCD',false)}，总权 ${cost}。同权时换顺序可能换边，但最小总权不变。`);
  labs.a19.predict=({edges,side,cap,total})=>V.question(
    `容量 ${describe(edges,'SABT')}。源侧为 {${list(4).filter(i=>side[i]).map(i=>'SABT'[i]).join('、')}}，这个割的容量是多少？`,total,
    '用笔圈住源侧，只加从圈内指向圈外的容量，不计反向边和圈内边。',
    `从源侧流出的边合计 ${cap.join(' + ')} = ${total}，给出最大流的一个上界。`,0);
  return labs;
});
