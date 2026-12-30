/* Run with node --test .github/course-qa/visual-math.test.cjs. No browser needed.
 * Small exhaustive oracles (all trees, paths, pairs, subsets, etc.) are
 * deliberately independent of the efficient algorithms taught in the labs. */
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {pages,models,run,combinations}=require('./experiments.cjs');
const {parse}=require('../../learn/algorithms/assets/visual.js');
const eq=assert.deepEqual, ok=assert.ok;
const near=(a,b)=>ok(Math.abs(a-b)<1e-8,'expected '+b+', got '+a);
const seq=n=>Array.from({length:n},(_,i)=>i);
const add=a=>a.reduce((s,v)=>s+v,0);
const sorted=a=>a.slice().sort((a,b)=>a-b);
const factorial=n=>n<=1?1:n*factorial(n-1);
const inv=a=>add(a.map((x,i)=>a.slice(i+1).filter(y=>x>y).length));
const all=(key,check)=>{
  for(const args of combinations(models[key])){
    const data=run(key,...args).map(f=>f.data);
    try {check(data.at(-1),args,data);}
    catch(e){e.message=key+' '+args.join(',')+' '+e.message;throw e;}
  }
};
function subsets(n){
  return seq(2**n).map(mask=>seq(n).filter(i=>mask&(1<<i)));
}
test('All 43 pages bind exactly one model per experiment and all presets can draw',()=>{
  eq(pages.length,43);
  eq(pages.flatMap(p=>p.labs.map(l=>l.key)).sort(),Object.keys(models).sort());
  eq(Object.keys(models).length,57);
  for(const [key,m] of Object.entries(models)){
    for(const args of combinations(m)){
      const frames=run(key,...args);
      ok(frames.length);
      for(const f of frames){
        ok(f.title&&f.note&&f.formula&&f.height>0&&f.svg.includes('<text'),key);
        assert.doesNotMatch([f.svg,f.title,f.note,f.formula].join(' '),/NaN|Infinity|undefined|null|<script|onload=|(?:height|width|r)="-/,key);
      }
    }
  }
});
test('Opening examples show the intended contrasts without a lucky identity',()=>{
  const last=(key,...args)=>run(key,...args).at(-1).data;
  const {a,c,same}=last('natural');
  assert.notDeepEqual(a,c);ok(same);ok(!last('natural',1).same);
  const choose=last('a07');eq(choose.route,'right');ok(choose.k!==choose.p);
  ok(last('a12').ways[6]>1);
  eq(last('a19').flow,last('a19').total);
  ok(last('a19',2).total!==last('a19',3).total);
  const check=last('l02');eq(check.L,check.R);eq(check.mode,2);
  const witness=last('l02',check.mode,1,1);ok(witness.L!==witness.R);
});
test('Input supports signed and full-width fractions, rejects invalid values',()=>{
  eq(parse(' －３／４ '),-.75);eq(parse('−1.5'),-1.5);
  for(const x of ['','--1','3/0','2/','2/3/4','2个',' ','2e5','<span>'])ok(Number.isNaN(parse(x)));
});
test('01 search partitions. 02 decision tree capacity and stable counting sort',()=>{
  all('a01',({a,x,l,r},[,strict],frames)=>{
    const at=a.filter(v=>strict?v<=x:v<x).length;
    eq(l,at);eq(r,at);
    for(const f of frames)ok(f.l<=at&&f.r>=at);
  });
  all('a02',({n,h,orders,leaves})=>{
    eq(orders,factorial(n));eq(leaves,2**h);
    ok(leaves>=orders&&leaves/2<orders);
  });
  all('countsort',({a,result},[,reverse],frames)=>{
    const sorted=(reverse?a.slice().reverse():a.slice()).sort((a,b)=>a.k-b.k);
    eq(result,sorted.map(x=>x.id));
    frames.slice(2).forEach((f,i)=>eq(f.result.filter(x=>x!=='·').length,i+1));
  });
});
test('03 boundary equality. 04 total vs peak. 05 induction. 06 inversion/stability',()=>{
  all('a03',({n,total,work},[,strict])=>{
    eq(total,2**work.length-1);eq(work.length,n===strict?0:1+Math.floor(Math.log2(n-strict)));
  });
  all('a04',({peak,total,n,used},[,early],frames)=>{
    eq(total,n*Math.log2(n));eq(peak,early?2*n-2:n);eq(used,0);
    eq(peak,Math.max(...frames.map(f=>f.used)));
  });
  all('a05',({t,n},[,mode],frames)=>{
    eq(t,add(seq(n+1)));for(const f of frames){eq(f.valid,mode!==0);eq(f.t<=f.b,f.valid);}
  });
  all('a06',({a,initial,swaps,left},[,loose],frames)=>{
    const input=frames[0].a.map(x=>+x[0]);eq(initial,inv(input));eq(left,0);
    eq(a.map(x=>+x[0]),sorted(input));
    let ties=0;
    for(const f of frames){
      eq(inv(f.a.map(x=>+x[0])),f.left);
      if(f.equal)ties++;
      eq(f.left+f.swaps,initial+ties);
    }
    if(!loose){eq(swaps,initial);eq(a,frames[0].a.slice().sort());}
  });
});
test('07 five-element groups, including duplicates. 09 resizing costs',()=>{
  all('a07',({groups,p,l,e,r,k,route})=>{
    const a=sorted(groups.flat());
    eq(p,sorted(groups.map(g=>g[2]))[1]);eq(a.length,l+e+r);
    ok(l+e>=6&&r+e>=6);eq(l,a.filter(x=>x<p).length);eq(r,a.filter(x=>x>p).length);
    eq(route,a[k-1]===p?'hit':a[k-1]<p?'left':'right');
  });
  all('a09',(_, [n,linear],frames)=>{
    eq(frames.length,n);
    for(const {size,capacity,total,copies} of frames){
      eq(capacity,linear?size:2**Math.ceil(Math.log2(size)));
      eq(copies,linear?size*(size-1)/2:capacity-1);eq(total,copies+size);
    }
  });
});
function auditTree(t,balanced=true){
  if(!t)return {keys:[],h:-1};
  const l=auditTree(t.l,balanced),r=auditTree(t.r,balanced);
  const keys=[...l.keys,t.v,...r.keys];
  eq(keys,sorted(keys));eq(t.n,keys.length);eq(t.h,Math.max(l.h,r.h)+1);
  if(balanced)ok(Math.abs(l.h-r.h)<=1);
  return {keys,h:t.h};
}
test('08 and 08B. Heap order, AVL rotations keep all keys, height bounds and selection',()=>{
  all('heapify',({a},args,frames)=>{
    for(let i=1;i<a.length;i++)ok(a[(i-1)>>1]<=a[i]);
    for(const f of frames)eq(sorted(f.a),sorted(a));
  });
  const keys=[10,20,30,40,50,60,70];
  all('a08',({t,k,path,found},[,avl])=>{
    eq(auditTree(t,avl).keys,keys);eq(found,keys.includes(k));
    const walk=[];for(let curr=t;curr;curr=k<curr.v?curr.l:curr.r){
      walk.push(curr.v);if(k===curr.v)break;
    }
    eq(path,walk);
  });
  all('rotations',({t,rotations},[mode],frames)=>{
    const seen=[];
    for(const f of frames){
      if(f.op==='leaf')seen.push(f.v);
      eq(auditTree(f.t,false).keys,sorted(seen));
    }
    auditTree(t);
    if(mode>=1&&mode<=4){eq(t.v,20);eq(rotations,[0,1,2,1,2][mode]);}
    if(mode===5)eq(t.r.l.v,30);
    if(mode===7){eq(rotations,2);eq(t.l.r.v,40);}
  });
  const shapes=new Set();
  all('selectKey',({t,k,v,here,rank})=>{
    shapes.add(t.v);eq(auditTree(t).keys,keys);eq(v,keys[k-1]);eq(here,rank);
  });
  eq(shapes.size,3);
  all('heights',({n,h})=>{
    const min=[1,2,4,7,12,20,33,54,88];
    ok(min[h]<=n&&n<min[h+1]);
  });
});
test('AVL deletion splices a successor exactly once, repairs upward and restores every height',()=>{
  all('erase',({seq,key,t,rotations},[mode],frames)=>{
    eq(auditTree(frames[0].t).keys,sorted(seq));
    let cut=0;
    const moves=[];
    for(const f of frames){
      if(f.op==='cut')cut++;
      const remaining=sorted(seq.filter(i=>!cut||i!==key));
      eq(auditTree(f.t,false).keys,remaining);
      if(/^(left|right)/.test(f.op))moves.push(f.old);
      eq(moves.length,f.rotations);
    }
    eq(cut,1);eq(moves.length,rotations);
    eq(auditTree(t).keys,sorted(seq.filter(x=>x!==key)));
    eq(t.v,[20,50,40,30,50,5][mode]);
    if(mode===0){eq(t.h,frames[0].t.h);eq(t.r.l.v,30);}
    if(mode===1){eq(t.r.v,60);eq(t.r.l,null);}
    if(mode===2)eq(t.r.v,50);
    if(mode===5){eq(moves,[11,8]);eq(t.h,3);}
  });
});
function minMerge(weights){
  if(weights.length===1)return 0;
  const costs=[];
  weights.forEach((a,i)=>weights.forEach((b,j)=>{
    if(i<j)costs.push(a+b+minMerge(weights.filter((_,k)=>k!==i&&k!==j).concat(a+b)));
  }));
  return Math.min(...costs);
}
test('10 room count meets a simultaneous-demand lower bound. 11 prefix codes vs all merges',()=>{
  all('a10',({placed,peak})=>{
    const active=placed.map(({start:t})=>placed.filter(a=>a.start<=t&&t<a.finish));
    eq(peak,Math.max(...active.map(a=>a.length)));
    for(const rooms of active)eq(new Set(rooms.map(r=>r.seat)).size,rooms.length);
  });
  all('a11',({cost,codes},[,heavy])=>{
    for(const a of codes)for(const b of codes)if(a!==b)ok(!b.prefix.startsWith(a.prefix));
    eq(add(codes.map(c=>c.t.w*c.prefix.length)),cost);
    const opt=minMerge(codes.map(c=>c.t.w));
    ok(cost>=opt);if(!heavy)eq(cost,opt);
  });
});
function stairCosts(fees,n){
  if(n===0)return [0];
  if(n<0)return [];
  return [...stairCosts(fees,n-1),...stairCosts(fees,n-2)].map(c=>c+fees[n]);
}
function edits(u,v,c){
  if(!u.length||!v.length)return u.length+v.length;
  return Math.min(1+edits(u.slice(1),v,c),1+edits(u,v.slice(1),c),
    (u[0]===v[0]?0:c)+edits(u.slice(1),v.slice(1),c));
}
function products(d,i,j){
  if(i===j)return [0];
  return seq(j-i).flatMap(m=>{
    const k=m+i;
    return products(d,i,k).flatMap(x=>products(d,k+1,j).map(y=>x+y+d[i]*d[k+1]*d[j+1]));
  });
}
test('12–14 DP entries vs path enumeration, linear scan, edit scripts and every parenthesization',()=>{
  all('a12',({fees,D,ways})=>D.forEach((v,i)=>{
    const paths=stairCosts(fees,i);eq(v,Math.min(...paths));eq(ways[i],paths.filter(p=>p===v).length);
  }));
  all('a13',({s,ends,l,r,strict})=>{eq(l,r);eq(l,ends.filter(t=>strict?t<s:t<=s).length);});
  all('a14',(_,args,frames)=>{
    for(const {u,v,c,i,j,best} of frames)eq(best,edits(u.slice(0,i),v.slice(0,j),c));
  });
  all('chain',(_,args,frames)=>{
    for(const {d,i,j,cost} of frames)eq(cost,Math.min(...products(d,i,j)));
  });
});
// Enumerate bounded walks independently of the BFS queue and all relaxations.
function walks(n,edges,start,limit=n-1){
  const best=seq(n).map(()=>Infinity);
  function walk(i,h,cost){
    best[i]=Math.min(best[i],cost);
    if(h)for(const [a,b,w=1] of edges)if(a===i)walk(b,h-1,cost+w);
  }
  walk(start,limit,0);return best;
}
test('15–17 reachability, SCC, negative cycle witness, all-pairs shortest paths',()=>{
  all('a15',({d,source,edges,parents},args,frames)=>{
    eq(d,walks(6,edges,source));
    for(const f of frames)eq(f.queue.map(v=>f.d[v]),sorted(f.queue.map(v=>f.d[v])));
    parents.forEach((p,i)=>{if(p!=null)eq(d[p]+1,d[i]);});
  });
  all('a16',({edges,source,both,groups})=>{
    const a=seq(6).map(i=>walks(6,edges,i));
    const group=i=>seq(6).filter(j=>Number.isFinite(a[i][j]+a[j][i]));
    eq(sorted(both),group(source));eq(sorted(groups.flat()),seq(6));
    groups.forEach(g=>eq(sorted(g),group(g[0])));
  });
  all('a17',({cycle},[weight,back],frames)=>{
    for(const f of frames)eq(f.d,walks(4,f.edges,0,f.h));
    eq(!!cycle,!!back&&weight+2<0);
  });
  all('floyd',({f,edges})=>eq(f,seq(4).map(i=>walks(4,edges,i))));
});
function connected(edges){
  return walks(4,edges.flatMap(([a,b])=>[[a,b],[b,a]]),0).every(Number.isFinite);
}
test('18 check every tree. 19 flows respect conservation and equal the minimum cut',()=>{
  all('a18',({cost,edges,chosen},args,trace)=>{
    for(const {before,g,u,v,accept,chosen:kept} of trace){
      eq(accept,before[u]!==before[v]);
      eq(new Set(g).size,4-kept.length);
      const pairs=kept.flatMap(i=>{const [a,b]=edges[i];return [[a,b],[b,a]];});
      for(const src of seq(4)){
        eq(walks(4,pairs,src).map(Number.isFinite),g.map(t=>t===g[src]));
      }
      if(accept){
        const moved=g.filter((value,i)=>value!==before[i]).length;
        const count=v=>before.filter(t=>t===before[v]).length;
        eq(moved,Math.min(count(u),count(v)));
      }
    }
    const candidates=subsets(edges.length).filter(s=>s.length===3).map(s=>s.map(i=>edges[i])).filter(connected);
    eq(cost,Math.min(...candidates.map(s=>add(s.map(e=>e[2])))));
    ok(connected(chosen.map(i=>edges[i])));eq(chosen.length,3);
  });
  all('a19',({total,side,f,edges,flow})=>{
    const balance=[0,0,0,0];
    const cut=s=>add(edges.map(([u,v,c])=>s[u]&&!s[v]?c:0));
    eq(total,cut(side));
    edges.forEach(([u,v,c],i)=>{ok(f[i]>=0&&f[i]<=c);balance[u]-=f[i];balance[v]+=f[i];});
    eq(balance,[-flow,0,0,flow]);ok(flow<=total);
    eq(flow,Math.min(...subsets(2).map(s=>cut([true,s.includes(0),s.includes(1),false]))));
  });
});
test('20 random pivots agree with the pairwise comparison probability formula',()=>{
  const balanced=n=>n<2?0:n-1+balanced(Math.floor((n-1)/2))+balanced(Math.floor(n/2));
  all('a20',(_,args,frames)=>frames.forEach(({i,kind,avg})=>{
    const byPairs=add(seq(i-1).map(j=>(i-j-1)*2/(j+2)));
    near(avg,[byPairs,i*(i-1)/2,balanced(i)][kind]);
  }));
});
const covers=(set,edges)=>edges.every(([a,b])=>set.includes(a)||set.includes(b));
const independentEdges=(s,edges)=>new Set(s.flatMap(i=>edges[i])).size===2*s.length;
test('21–23 complement proof, 2-approximation vs exhaustive covers, LP vs half-unit grid',()=>{
  all('a21',({other,set,edges,bad})=>{
    eq(sorted([...other,...set]),seq(5));eq(!bad.length,covers(other,edges));
  });
  all('a22',({chosen,opt,edges,match})=>{
    ok(independentEdges(match,edges));
    ok(covers(chosen,edges)&&covers(opt,edges));
    eq(opt.length,Math.min(...subsets(6).filter(s=>covers(s,edges)).map(s=>s.length)));
    eq(chosen.length,2*match.length);ok(chosen.length<=2*opt.length);
  });
  all('a23',({p,b,max,opt})=>{
    // Integral corner coordinates in these examples. Test edge ties too.
    const scores=seq(9).flatMap(u=>seq(7).filter(v=>u+v<=2*b).map(v=>p*u/2+v));
    eq(max,Math.max(...scores));
    opt.forEach(([x,y])=>{ok(x>=0&&y>=0&&x<=4&&y<=3&&x+y<=b);eq(p*x+2*y,max);});
    eq(opt.length,p===2?2:1);
  });
});
test('24 augmentation vs maximum cardinality and exhaustive blocking pairs',()=>{
  all('a24',({match,edges},args,frames)=>{
    for(const f of frames)ok(independentEdges(f.match,edges));
    eq(match.length,Math.max(...subsets(edges.length).filter(s=>independentEdges(s,edges)).map(s=>s.length)));
  });
  all('stable',({held,sPref,pPref})=>{
    eq(sorted(held),[0,1,2]);
    for(const i of seq(3))for(const p of seq(3)){
      const student=sPref[i].indexOf('ABC'[p])<sPref[i].indexOf('ABC'[held.indexOf(i)]);
      const project=pPref[p].indexOf('甲乙丙'[i])<pPref[p].indexOf('甲乙丙'[held[p]]);
      ok(!(student&&project));
    }
  });
});
const dot=(a,b)=>add(a.map((v,i)=>v*b[i]));
const norm2=a=>dot(a,a);
const trace=M=>add(M.map((row,i)=>row[i]));
// Review what is actually asked, including the off-by-one conventions and the
// intermediate frame indices. The displayed models are checked separately.
test('All prediction questions follow the selected inputs, including degenerate cases',()=>{
  const answers={
    a01:(d,[x,s])=>d.a.filter(n=>s?n<=x:n<x).length,
    a02:d=>Math.ceil(Math.log2(factorial(d.n))),
    a03:(_,[n,s])=>2**Math.ceil(Math.log2(n+1-s))-1,
    a04:(d,[,early])=>early?2*d.n-2:d.n,
    a05:(d,[n,m])=>[n*n/2,n*n,n*(n+1)/2][m]-add(seq(n+1)),
    a06:(d,[,e],f)=>add(f[0].a.map((a,i)=>f[0].a.slice(i+1).filter(b=>e?b[0]<=a[0]:b[0]<a[0]).length)),
    a07:d=>sorted(d.groups.map(g=>sorted(g)[2]))[1],
    a08:d=>d.trail.length,
    a09:(_,[n,p])=>p?n*(n-1)/2:2**Math.ceil(Math.log2(n))-1,
    rotations:(_,[m])=>[40,20,20,20,20,20,40,50][m],
    erase:(_,[m])=>[1,0,0,2,2,2][m],
    heights:({n})=>{let a=0,b=1,h=-1;while(b<=n){h++;[a,b]=[b,a+b+1];}return h;},
    selectKey:({t,k})=>{
      const pos=auditTree(t).keys.indexOf(t.v)+1;
      return k<pos?k:k-pos;
    },
    countsort:({a},[,rev])=>a.filter(x=>x.k<a[0].k||rev&&x.k===a[0].k&&x!==a[0]).length,
    heapify:(_,[m])=>[7,5,0][m],
    chain:d=>Math.min(...products(d.d,0,3)),
    floyd:d=>walks(4,d.edges,0)[3],stable:(_,[m])=>[6,3,7][m],
    a10:d=>Math.max(...seq(10).map(i=>d.events.filter(([a,b])=>a<=i&&i<b).length)),
    a11:(d,[n,h])=>h?(()=>{const w=[2,3,5,n];let c=0;while(w.length>1){w.sort((a,b)=>a-b);const x=w.pop()+w.pop();c+=x;w.push(x);}return c;})():minMerge([2,3,5,n]),
    a12:d=>{const x=stairCosts(d.fees,6);return x.filter(n=>n===Math.min(...x)).length;},
    a13:d=>d.ends.filter(i=>i<=d.s-d.strict).length,
    a14:d=>edits(d.u,d.v,d.c),
    a15:d=>walks(6,d.edges,d.source).filter(Number.isFinite).length,
    a16:d=>seq(6).filter(i=>isFinite(walks(6,d.edges,d.source)[i]+walks(6,d.edges,i)[d.source])).length,
    a17:(_,[w])=>Math.min(3,5+w),
    a18:({edges})=>Math.min(...subsets(edges.length).filter(s=>s.length===3&&connected(s.map(i=>edges[i]))).map(s=>add(s.map(i=>edges[i][2])))),
    a19:({edges,side})=>add(edges.filter(([a,b])=>side[a]&&!side[b]).map(e=>e[2])),
    a20:d=>d.levels[d.n],
    a21:({edges,set})=>edges.filter(e=>e.every(i=>set.includes(i))).length,
    a22:d=>2*d.match.length,
    a23:({p,b})=>Math.max(...seq(5).filter(x=>x<=b).map(x=>p*x+2*Math.min(3,b-x))),
    a24:(_,[m])=>m===2?2:3,
    l00:({a,b})=>b-a,l01:({a,q})=>q[0]-a[0],
    l02:({a,b,mode})=>[0,2*a*b,3*a*b*(a+b)][mode],
    l03:d=>d.target[0]-d.t,l04:d=>dot(d.a[d.i],d.v),l04t:(_,[a])=>a-1,
    l05:d=>2*d.x[0]-d.k*d.x[1],l06:d=>d.w[0]-d.z,
    l07:(_,[a,b])=>a*b,l08:d=>add(d.v)/2,l09:d=>(2+8*d.w)/(1+d.w),
    l10:d=>d.l*d.l*d.l*d.c,l11:d=>d.d-d.b**2,l12:d=>d.sigma>d.tau?1+d.noise/d.sigma:0,
    l13:d=>(1-d.h)**d.n,review:d=>add(d.b)/4+d.t,
    knots:(_,[a,b,x])=>x?(a===b?1:-1):0,
    jet:(_,[m])=>[360,0,-216][m],
    smooth:(_,[outside,m])=>outside===Number(m!==2)?2:1,
    mixed:d=>d.f0-24*d.k**2+6*d.k,
    natural:(_,[op,map,w])=>op&&!map&&w!==2?2:0,
    seams:d=>d.outer?add(d.t.map(g=>g.length)):d.t.length,
    probe:(_,[k,q])=>!q&&k>0?1:0,
    relations:d=>new Set(d.f.flatMap(i=>d.g[i])).size
  };
  eq(Object.keys(answers).sort(),Object.keys(models).sort());
  for(const [key,model] of Object.entries(models)){
    for(const args of combinations(model)){
      const frames=run(key,...args),d=frames.at(-1).data;
      const task=model.predict(d,args,frames);
      ok(task.prompt.length>10&&task.hint.length>8&&task.reason.length>8,key);
      assert.doesNotMatch(JSON.stringify(task),/NaN|Infinity|undefined|<script/);
      ok(task.step===null||frames[task.step],key);
      try{
        near(answers[key](d,args,frames.map(f=>f.data)),task.answer);
        ok(Math.abs(parse(String(task.answer))-task.answer)<=task.tolerance);
      }catch(e){e.message=key+' '+args.join(',')+' '+e.message;throw e;}
    }
  }
});
test('Linear 00–03: solution, displacement, additivity counterexample and redundant generator',()=>{
  all('l00',({a,b,v,shown})=>{eq(v[0],a);eq(add(v),b);eq(shown,Math.abs(v[1])<=4);});
  all('l01',({a,q,diff})=>eq(a.map((v,i)=>v+diff[i]),q));
  all('l02',({a,b,L,R,mode})=>near(L-R,[0,2*a*b,3*a*b*(a+b)][mode]));
  all('l03',({a,b,t,target})=>eq([a+t,b+t],target));
});
test('Linear 04–07: shapes, cyclic trace, coordinate vs actual motion, kernel and signed area',()=>{
  all('l04',({a,v,i,prod,result})=>{
    eq(a[0].length,v.length);eq(result,a.map(r=>dot(r,v)));eq(add(prod),result[i]);
  });
  all('l04t',({A,B,AB,BA,diag,table})=>{
    eq(AB.length,2);eq(BA.length,3);eq(trace(AB),trace(BA));
    eq(add(diag),trace(AB));eq(add(table.flat()),trace(AB));
    A.forEach((r,i)=>r.forEach((x,j)=>near(table[i][j],x*B[j][i])));
  });
  all('l05',({k,x,y,c,d},args,frames)=>{
    const lift=([u,v])=>[u+k*v,v];
    eq(lift(c),x);eq(lift(d),y);eq(y,[2*x[0],x[1]]);
    eq(frames.map(f=>f.v),[x,x,y,y]);eq(frames.map(f=>f.rep),[x,c,d,y]);
    eq(d,[2*c[0]+k*c[1],c[1]]);
  });
  all('l06',({v:[x,y,z],w})=>eq([x+z,y+z],w));
  all('l07',({det,a,b},args,frames)=>{
    near(det,a*b);
    for(const {pts,det} of frames)near((pts[1][0]*pts[2][1]-pts[2][0]*pts[1][1])/2,det);
  });
});
test('Linear 08–11: orthogonality, weighted projection, power iteration, completing the square',()=>{
  all('l08',({r,u,v,foot})=>{
    near(dot(u,r),0);near(norm2(r)+norm2(foot),norm2(v));
  });
  all('l09',({w,c,best,error,min})=>{
    near(2-best+w*(8-best),0);near(error-min,(w+1)*(c-best)**2);
  });
  all('l10',({l,m},args,frames)=>{
    for(const f of frames){
      near(norm2(f.dir),1);
      if(!f.j)continue;
      const [x,y]=frames[f.j-1].x;
      near(f.x[0],((l+m)*x+(l-m)*y)/2);near(f.x[1],((l-m)*x+(l+m)*y)/2);
    }
  });
  all('l11',({b,d,r,witness:[x,y]})=>{
    near(x*x+2*b*x*y+d*y*y,r);
    ok(y!==0);
    for(let v=-5;v<=5;v+=.5)ok(v*v+2*b*v+d>=r);
  });
});
test('Linear 12–13 and core review: threshold equality, exact loss, Euler steps and both minima',()=>{
  all('l12',({raw,keep,estimate,sigma,tau,noise})=>{
    near(raw,sigma===0?0:1+noise/sigma);eq(keep,sigma>tau);
    near(estimate,keep?raw:0);
  });
  all('l13',({h,n,values,tail})=>{
    near(tail,Math.exp(-h*n));near(values[0],1);
    for(let j=1;j<=n;j++)near(values[j],values[j-1]-h*values[j-1]);
  });
  all('review',({b,r,z,t,a})=>{
    near(add(z),a);eq(r,[a,a]);
    near((b[0]-r[0])+(b[1]-r[1]),0);near(norm2(z)-a*a/2,2*t*t);
  });
});
test('Links: signs from tangents, a true crossing change, oriented smoothing and both outside connections',()=>{
  all('knots',(last,[over,rev,swap],frames)=>{
    eq(!!last.swapped,!!swap);
    for(const f of frames){
      if(!f.normal){eq(f.pts.length,1);eq(f.signs,[]);continue;}
      eq(f.signs.length,f.has?2:0);
      f.pts.forEach((x,i)=>{
        near(f.level+(165-f.level)*((x-168)/118)**2,104);
        const dy=(rev?1:-1)*2*(165-f.level)*(x-168)/(118**2);
        const sign=(!!over!==!!(i&&f.swapped)?-1:1)*Math.sign(dy);
        eq(f.signs[i],sign);
      });
      eq(Math.abs(add(f.signs)),f.swapped?2:0);
    }
  });
  all('smooth',({outside,mode,traces})=>{
    eq(traces.length,outside===Number(mode!==2)?2:1);
    eq(sorted(traces.flatMap(t=>t.indices)),[0,1]);
    for(const t of traces)eq(t.r[0],t.r.at(-1));
  });
});
test('Links: mirror agrees up to order two but not three. Mixed-crossing correction telescopes',()=>{
  all('jet',(_, [mode],frames)=>{
    eq(frames.map(f=>f.f),[1,0,-24,-216]);
    eq(frames.map(f=>f.g),[[1,0,-24,360],[1,0,0,0],[1,0,-24,-216]][mode]);
  });
  all('mixed',({f0},args,frames)=>{
    for(const {j,prev,k,f,sum,delta} of frames){
      if(j)eq(Math.abs(k-prev),1);
      eq(sum,f0);eq(f+24*k*k-6*k,f0);eq(f-(frames[j-1]?.f??f0),delta);
    }
  });
});
test('Monad: naturality, empty groups vs empty words, cancellation and relational composition',()=>{
  all('natural',({a,same,l,r},[op,map])=>{
    eq(same,!(op===1&&map===0&&a.length>0));
    eq(String(l)===String(r),same);
  });
  all('seams',({t,middle,flat,outer})=>{
    eq(flat,t.flat(2));eq(middle.length,outer?add(t.map(g=>g.length)):t.length);
    eq(middle,outer?t.flat():t.map(g=>g.flat()));
  });
  all('probe',({u,v,k,q,p,g})=>{
    eq(String(u)===String(v),!!q||k===0);eq(String(p)===String(g),!!q);
  });
  all('relations',({f,g,union,targets})=>{
    eq(union,seq(2).filter(i=>f.some(y=>g[y].includes(i))));
    eq(targets.length,add(f.map(y=>g[y].length)));
  });
  eq(run('relations',2,2)[1].data.members,['']);
  eq(run('relations',3,2)[1].data.members,[]);
});
test('Check all independent hand calculations against the published answer key',()=>{
  const answers={
    a01:[0,2,2,2,2,6,9].findIndex(v=>v>2),a02:Math.ceil(Math.log2(factorial(5))),a03:127,
    a04:32+16+8+4+2,a05:12**2,a06:inv([4,2,2,1]),a07:3*3,a08:6,a09:1+2+4+8+16,
    a10:3,a11:minMerge([1,2,4,8]),a12:stairCosts([0,0,0,0,0,0],5).length,a13:1,
    a14:edits('DOG','DIG',5),a15:2,a16:2,a17:Math.min(1,4-6),a18:3*3,a19:2+6,
    a20:(3+2+3)/3,a21:9-4,a22:2/2,a23:4*5+1,a24:(7-1)/2,
    countsort:3,heapify:3+2*2+4,chain:Math.min(...products([3,8,2,4],0,2)),floyd:Math.min(11,5-2),stable:1,
    rotations:15,heights:54,erase:18,selectKey:18-11-1,
    l00:2*(-2)-3,l01:-1-4,l02:1-4-1,l03:5-2*3,l04:dot([-2,3,1],[4,-1,5]),
    l04t:dot([2,-3,1],[4,1,-2]),l05:3*(1+2*2)-2*2,l06:1+2*2,l07:-3*(-2)*(-.5),
    l08:3-2*(4+6)/5,l09:(1+4*11)/5,l10:2*(-3)**3,l11:7-9,l12:1-.01/.04,
    l13:2*(1-3)**2,review:(6+2)/4,knots:-2+1,jet:-2*(-3)*(-4)*(-5),smooth:1,mixed:-2-24*4-12,
    natural:4,seams:0+2+0+3,probe:3,relations:new Set([1,2,2,3,2,3]).size
  };
  for(const {labs} of pages)for(const {key,expected} of labs)near(parse(expected),answers[key]);
});
