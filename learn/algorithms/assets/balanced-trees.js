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

  // Persistent nodes let the same insertion supply both the operation log and the final tree.
  // Height is measured in edges, so leaves have height 0.
  const height=t=>t?t.h:-1, size=t=>t?t.n:0;
  const tree=(v,l=null,r=null)=>({v,l,r,h:1+Math.max(height(l),height(r)),n:1+size(l)+size(r)});
  const delta=t=>height(t.l)-height(t.r);
  const inorder=t=>t?[...inorder(t.l),t.v,...inorder(t.r)]:[];
  const left=t=>tree(t.r.v,tree(t.v,t.l,t.r.l),t.r.r);
  const right=t=>tree(t.l.v,t.l.l,tree(t.v,t.l.r,t.r));
  function put(t,v,avl,report,restore=x=>x) {
    if(!t){
      const leaf=tree(v);
      report(restore(leaf),v,'leaf');return leaf;
    }
    if(v===t.v) return t;
    const side=v<t.v?'l':'r';
    const attach=(x)=>side==='l'?tree(t.v,x,t.r):tree(t.v,t.l,x);
    const b=attach(put(t[side],v,avl,report,x=>restore(attach(x))));
    return avl?repair(b,report,restore):b;
  }
  function repair(b,report,restore) {
    if(Math.abs(delta(b))<=1)return b;
    const first=b.v;
    report(restore(b),first,'imbalance');
    if(delta(b)>1) {
      if(delta(b.l)<0) {
        const child=b.l.v; b=tree(b.v,left(b.l),b.r);
        report(restore(b),b.l.v,'left-pre',child);
      }
      b=right(b);report(restore(b),b.v,'right',first);
    } else {
      if(delta(b.r)>0) {
        const child=b.r.v;b=tree(b.v,b.l,right(b.r));
        report(restore(b),b.r.v,'right-pre',child);
      }
      b=left(b);report(restore(b),b.v,'left',first);
    }
    return b;
  }
  const examples=[
    [10,20,30,40,50,60,70],[30,20,10],[30,10,20],[10,20,30],[10,30,20],
    [40,20,50,10,30,5],[40,20,60,10,30,50,70],[60,30,70,10,50,40,20]
  ];
  const rotations=['递增七个数','左左 LL','左右 LR','右右 RR','右左 RL','带中间子树','本来就平衡','双旋也要接回子树'];
  const grow=(seq,avl=true,log=()=>{})=>seq.reduce((t,v)=>put(t,v,avl,log),null);
  // Report the physical removal and reassemble the current root-to-node path.
  // When lifting the successor, publish the two changes together. No displayed
  // tree ever has the same key in two places.
  function drop(t,key,report,restore=x=>x){
    if(!t)return null;
    if(t.v===key&&(!t.l||!t.r)){
      const replacement=t.l||t.r;
      report(restore(replacement),replacement?.v??null,'cut',key);
      return replacement;
    }
    const side=key<t.v?'l':'r';
    let root=t.v;
    if(t.v===key){
      let next=t.r;
      while(next.l)next=next.l;
      root=next.v;
      key=root;
      report(restore(t),root,'successor',t.v);
    }
    const attach=branch=>side==='l'?tree(root,branch,t.r):tree(root,t.l,branch);
    const b=attach(drop(t[side],key,report,x=>restore(attach(x))));
    report(restore(b),b.v,'check',t.h);
    return repair(b,report,restore);
  }
  // Positions stay in sorted-key order, even as the root changes. The
  // intermediate subtree is now attached to the node that moved down.
  function rewiring(t,op,old){
    if(!/^(left|right)/.test(op))return {child:null,detail:''};
    const becameLeft=op.startsWith('left');
    const former=trailTo(t,old).slice(1).reduce((p,k)=>k<p.v?p.l:p.r,t);
    const middle=becameLeft?former.r:former.l;
    return middle?{child:middle.v,detail:`橙色虚线标出接回的边。${middle.v} 这棵子树现在是 ${old} 的${becameLeft?'右':'左'}子树。`}:
      {child:null,detail:'中间子树为空，原根腾出的孩子位置留空。'};
  }
  function draw(t,keys,focus,{show='key',trail=[],header='',h=238,rejoined=null}={}) {
    const n=keys.length,dx=Math.min(82,300/Math.max(1,n-1)),dy=Math.min(51,(h-78)/Math.max(1,t.h));
    let edges='',nodes='';
    function walk(a,level,parent){
      if(!a)return;
      const x=168+dx*(keys.indexOf(a.v)-(n-1)/2),y=41+level*dy, bad=Math.abs(delta(a))>1, hot=focus===a.v;
      if(parent){
        const moved=a.v===rejoined,used=trail.includes(a.v)||moved;
        edges+=`<g data-from="${parent[2]}" data-to="${a.v}">`+
          line(parent[0],parent[1],x,y,used?C.gold:C.rule,used?3:2,moved?'5 3':'')+'</g>';
      }
      const tone=show==='imbalance'&&bad?'warn':hot?'active':trail.includes(a.v)?'mark':'plain';
      nodes+=`<g data-tree-key="${a.v}">`+node(x,y,a.v,a.v===rejoined?'mark':tone,n>9?12:14,n>9?13:14);
      if(show==='size')nodes+=text(x,y+27,'共'+a.n,12,C.slate);
      nodes+='</g>';
      walk(a.l,level+1,[x,y,a.v]); walk(a.r,level+1,[x,y,a.v]);
    }
    walk(t,0);
    return text(168,15,header,13,C.slate)+edges+nodes;
  }
  const trailTo=(root,k)=>{
    const path=[];
    for(let t=root;t;t=k<t.v?t.l:t.r){path.push(t.v);if(k===t.v)break;}
    return path;
  };

  // Read only the small SVG subtree. A rapid scrub or reset detaches the old
  // diagram; its animation can no longer affect the current frame.
  function moveTree(previous,current){
    const nodes=new Map(),edges=[];
    let shifted=false;
    for(const g of current.querySelectorAll('[data-tree-key]')){
      const key=g.dataset.treeKey,c=g.querySelector('circle');
      const old=previous.querySelector(`[data-tree-key="${key}"] circle`);
      const x=+c.getAttribute('cx'),y=+c.getAttribute('cy');
      const delta=old?+old.getAttribute('cy')-y:0;
      if(delta)shifted=true;
      nodes.set(key,{g,x,y,delta});
    }
    if(!shifted)return;
    for(const link of current.querySelectorAll('[data-from]')){
      const {from,to}=link.dataset;
      const existing=previous.querySelector(`[data-from="${from}"][data-to="${to}"]`);
      edges.push({a:nodes.get(from),b:nodes.get(to),p:link.firstElementChild,existing});
    }
    const start=performance.now();
    function paint(now){
      if(!current.isConnected)return;
      const frac=Math.min(1,Math.max(0,(now-start)/680));
      const remaining=1-frac*frac*(3-2*frac);
      for(const n of nodes.values()){
        n.now=n.y+remaining*n.delta;
        if(n.delta)n.g.setAttribute('transform',`translate(0 ${n.now-n.y})`);
        if(frac===1)n.g.removeAttribute('transform');
      }
      for(const {a,b,p,existing} of edges){
        p.setAttribute('points',`${a.x},${a.now} ${b.x},${b.now}`);
        if(!existing)p.setAttribute('opacity',String(1-remaining));
        if(frac===1)p.removeAttribute('opacity');
      }
      if(frac<1)requestAnimationFrame(paint);
      else delete current.dataset.moving;
    }
    current.dataset.moving='true';
    paint(start);
  }

  labs.a08={
    knobs:[choice('同一批键',['递增插入','先插中间','先拐再转']),choice('维护方式',['普通搜索树','AVL']),range('查找键',5,75,70,5)],
    run(mode,avl,k){
      const seq=examples[[0,6,7][mode]],t=grow(seq,avl),keys=inorder(t),path=trailTo(t,k);
      return path.map((v,i)=>{
        const trail=path.slice(0,i+1),next=k<v?'左':'右',found=v===k,final=trail.length===path.length;
        const s=draw(t,keys,v,{header:'插入 '+seq.join(' → '),trail})+
          text(168,228,'中序  '+keys.join('   '),14,C.teal);
        return frame(s,found?'命中目标':final?'下一棵子树为空':'只走一条分支',
          `${k} ${found?'=':k<v?'<':'>'} ${v}${found?'':'，向'+next+'找'}\n高度 ${t.h}，已比较 ${i+1} 次`,
          found?'按左、根、右递归读出的序列总是递增。切换维护方式，比较找到同一个数的代价。':
          final?'空位置并没有要找的键。每一步都排除了不可能藏着目标的另一边。':
          `${k<v?'右子树的数全部大于当前键':'左子树的数全部小于当前键'}，连同当前键都可排除。图中高亮走过的路径。`,
          {t,seq,path,v,trail,found,k},240);
      });
    }
  };
  labs.rotations={
    transition:moveTree,
    knobs:[choice('插入顺序',rotations,2)],
    run(mode){
      const seq=examples[mode], keys=seq.slice().sort((a,b)=>a-b), frames=[];
      let count=0,rotations=0;
      grow(seq,true,(t,v,op,old)=>{
        if(op==='leaf') count++;
        if(old!==undefined) rotations++;
        const a=trailTo(t,v).slice(1).reduce((p,k)=>k<p.v?p.l:p.r,t);
        const bad=op==='imbalance',first=op.endsWith('-pre'),dir=op.startsWith('left')?'左':'右';
        const title=op==='leaf'?'插入 '+v:bad?`从下往上，在 ${v} 处失衡`:`绕 ${old} ${dir}旋，${v} 上移`;
        let note=op==='leaf'?'新键先放到空位，再向上检查。图中的红框表示左右高度差超过 1。':
          bad?(delta(a)*delta(delta(a)>0?a.l:a.r)<0?'重的一侧向内拐。先转下面的孩子，把折线展开。':'重的一侧继续向外长。一次反向旋转就能修复。'):
          first?'第一转只把内拐改成直线。原来的失衡点还要再转一次。':'中序仍递增。将两棵子树重新接回，再从下往上更新高度。';
        if(op==='leaf'&&count===seq.length&&Math.abs(delta(t))<=1&&t.h===2&&mode===6)note='从头到尾没有节点失衡。满足约束的树可以保持原样。';
        const reconnect=rewiring(t,op,old);
        if(reconnect.detail)note=first?'先把内拐展开。'+reconnect.detail+'下一步转原来的失衡点。':reconnect.detail+'中序次序不变。';
        const s=draw(t,keys,v,{show:'imbalance',h:248,header:'插入 '+seq.join(' → '),rejoined:reconnect.child})+
          text(168,222,'中序  '+inorder(t).join('   '),14,C.teal)+text(168,243,`已插 ${count} 个键  ·  已旋 ${rotations} 次`,13,C.slate);
        frames.push(frame(s,title,`节点 ${v} 的左高 − 右高\n= ${height(a.l)} − (${height(a.r)}) = ${fmt(delta(a))}`,note,{t,v,op,old,count,rotations},254));
      });
      return frames;
    }
  };
  const removals=[
    [[40,20,60,10,30],60],[[40,20,60,10,30,50,70],40],[[40,20,60,10,30,50],60],
    [[40,20,60,30],60],[[40,20,60,50],20],[[8,5,11,3,7,10,12,2,4,6,9,1],12]
  ];
  labs.erase={
    transition:moveTree,
    knobs:[choice('删除情形',['删叶子 60','删根 40','60 有一个孩子','左边内拐','右边内拐','删最右端的 12'])],
    run(mode){
      const [seq,key]=removals[mode],initial=grow(seq), keys=inorder(initial);
      const frames=[];
      let rotations=0;
      function save(t,v,op,old){
        const a=v==null?null:trailTo(t,v).slice(1).reduce((p,k)=>k<p.v?p.l:p.r,t);
        const pivot=a&&Math.abs(delta(a))>1?(delta(a)>0?a.l:a.r):null;
        const first=op.endsWith('-pre');
        const tilted=op.startsWith('left')||op.startsWith('right');
        if(tilted)rotations++;
        let title,formula,note;
        if(op==='start'){
          title=`在树上找 ${key}`;
          formula=`查找路径　${trailTo(t,key).join(' → ')}\n删除前高度 ${t.h}`;
          note='先数待删节点有几个孩子。没有就摘下，一个就接替，两个就找右子树的最小键。';
        }else if(op==='successor'){
          title=`右边最小的是 ${v}`;
          formula=`中序里 ${old} 的后继是 ${v}`;
          note=`${v} 没有左孩子。下一步把它的记录移到原根位置，同时摘掉它在右子树中的旧节点。`;
        }else if(op==='cut'){
          title=old===key?`摘下 ${key}`:`用 ${old} 替代 ${key}，移除旧位置`;
          formula=`还剩 ${t.n} 个节点，当前根为 ${t.v}`;
          note=(v==null?'摘掉的是叶子，留下一个空位。':`唯一的孩子 ${v} 接替它。`)+'接下来从这里的父节点逐个往上检查。';
        }else if(op==='check'||op==='imbalance'){
          const balance=delta(a);
          title=pivot?`${v} 失衡，检查较高孩子 ${pivot.v}`:`回到 ${v}，左右仍然平衡`;
          formula=`${v} 的平衡因子\n${height(a.l)} − (${height(a.r)}) = ${fmt(balance)}`;
          if(pivot){
            const inward=balance*delta(pivot)<0;
            note=`孩子 ${pivot.v} 的平衡因子是 ${fmt(delta(pivot))}。`+(inward?
              '较高的一边朝内拐，先转孩子，再转当前节点。':(delta(pivot)===0?'两侧等高也用单旋。':'外侧较高，做一次单旋。')+(balance>0?'将左孩子提上来。':'将右孩子提上来。'));
          }else note=`这里不用转。此处高度${old===a.h?'不变，祖先不会受影响，演示继续核对到根':'从 '+old+' 降到 '+a.h+'，上方若有祖先还要检查'}。`;
        }else if(tilted){
          title=`绕 ${old} ${op.startsWith('left')?'左':'右'}旋，${v} 上移`;
          formula=`局部新根 ${v}，高度 ${a.h}\n已做 ${rotations} 次单旋`;
          note=first?'折线已展开。还要对原来的失衡点再转一次。':
            '这一处已经平衡。若它的高度比删除前低，父节点也可能失衡。看看接下来还要检查谁。';
        }else{
          title='检查中序和最终高度';
          formula=`整树高度 ${initial.h} → ${t.h}\n共 ${rotations} 次单旋，根为 ${t.v}`;
          note=mode===5?'先修复 11，子树变矮后，8 也失衡。两处各修一次。':
            mode===0?'较高孩子两侧等高。单旋后高度与删前相同。再试“删最右端的 12”。':
            '检查中序只少了指定键，且每个节点的左右高度至多差 1。';
        }
        const reconnect=rewiring(t,op,old);
        if(reconnect.child!==null)note=reconnect.detail+note;
        const s=draw(t,keys,v,{show:'imbalance',h:250,header:`删除 ${key}　·　红圈标出失衡点`,rejoined:reconnect.child})+
          text(168,222,'中序  '+inorder(t).join('  '),14,C.teal)+text(168,243,`当前高度 ${t.h}　·　已旋 ${rotations} 次`,13,C.slate);
        frames.push(frame(s,title,formula,note,{t,v,op,old,seq,key,rotations},254));
      }
      save(initial,key,'start');
      // A separate "check" frame already shows the balance test on the way up.
      const root=drop(initial,key,(...event)=>{if(event[2]!=='imbalance')save(...event);});
      save(root,root.v,'done');
      return frames;
    }
  };
  labs.selectKey={
    knobs:[choice('树形',['满三层','右边较高','双旋后']),range('第 k 小',1,7,5)],
    run(mode,k){
      const t=grow([examples[6],[30,20,50,10,40,60,70],examples[7]][mode]);
      const keys=inorder(t),frames=[],trail=[];
      let rank=k;
      for(let a=t;a;){
        const n=size(a.l),here=n+1;
        trail.push(a.v);
        const s=draw(t,keys,a.v,{show:'size',trail,h:252,header:'“共”指含自己在内的子树大小'})+text(168,246,`原名次 ${k}　·　当前名次 ${rank}`,14,C.teal);
        frames.push(frame(s,`左边有 ${n} 个更小的键`,
          `${a.v} 在这里排第 ${here}\n${rank===here?'命中 '+a.v:rank<here?'进左边，仍找第 '+rank+' 小':'进右边，找第 '+(rank-here)+' 小'}`,
          rank===here?'左子树恰好包含本子树里所有比当前键小的元素。':
          rank<here?'右侧和根都比目标大。丢掉它们不影响名次。':'跳过左子树以及根本身。它们都比目标小，名次需扣掉它们的总数。',
          {t,v:a.v,k,rank,here,trail:[...trail]},258));
        if(rank===here)break;
        if(rank<here)a=a.l;else {rank-=here;a=a.r;}
      }
      return frames;
    }
  };
  labs.heights={
    knobs:[range('允许的节点数',1,60,12)],
    run(n){
      const m=[0,1];while(m.at(-1)<=n)m.push(1+m.at(-1)+m.at(-2));
      const h=m.length-3;
      let s=text(12,17,'高度 h',13,C.slate,600,'start')+text(320,17,'最少节点 m(h)',13,C.slate,600,'end');
      m.slice(1).forEach((v,i)=>{
        const y=29+22*i,x=57,w=219*v/m.at(-1);
        s+=text(29,y+13,i,13)+rect(x,y,w,15,i>h?C.gold:C.teal,'none',1)+text(315,y+13,v,13,C.ink,600,'end');
      });
      const x=57+219*n/m.at(-1);
      s+=line(x,24,x,29+22*(m.length-1),C.gold,1.7,'3 3');
      return [frame(s,`${n} 个节点，树高至多 ${h}`,
        `m(${h}) = ${m.at(-2)} ≤ ${n}\nm(${h+1}) = ${m.at(-1)} > ${n}`,
        '竖线是预算。橙条是第一次超过预算的高度。尝试从 11 拖到 12，观察何时能再多长一层。',{n,h,m},Math.max(150,40+22*(m.length-1)))];
    }
  };

  labs.a08.predict=({seq,path,k,found},[,avl])=>V.question(
    `向${avl?'每次插入后恢复平衡的 AVL 树':'不旋转的二叉搜索树'}依次插入 ${seq.join('、')}。找 ${k} 要比较几次键？空位置不算。`,path.length,
    '先找最终的根。每到非空节点比较一次，小往左、大往右，相等时也算一次。',
    `访问 ${path.join(' → ')}，${found?'最后命中':'接下来遇到空位'}，共比较 ${path.length} 次。`);
  labs.rotations.predict=({t,rotations},_,frames)=>{
    const seq=frames.filter(f=>f.data.op==='leaf').map(f=>f.data.v);
    return V.question(`从空 AVL 树开始依次插入 ${seq.join('、')}。每步恢复平衡后再插下一个，最终根的键是多少？`,t.v,
      '从插入点往回找第一个失衡祖先。外侧更高用单旋，内侧更高先转孩子。旋转可能只影响局部。',
      `共做 ${rotations} 次单旋（双旋计两次）。最终根为 ${t.v}，左边 ${t.l?.n??0} 键，右边 ${t.r?.n??0} 键。`);
  };
  labs.erase.predict=({seq,key,rotations},_,frames)=>{
    const steps=frames.filter(f=>/^(left|right)/.test(f.data.op)).map(f=>f.title);
    return V.question(`从空 AVL 树依次插入 ${seq.join('、')}，再删 ${key}。若有两个孩子，取右子树最小键接替。仅删除阶段要做几次单旋？双旋算两次。`,rotations,
      '在真正摘掉节点的位置往上检查。较高的孩子若两侧等高，单旋就够。修好局部后再看子树高度有没有变小。',
      steps.length?`${steps.join('。')}。共 ${rotations} 次。`:'沿途每个节点的左右高度仍至多差 1，共 0 次旋转。');
  };
  labs.heights.predict=({n,h,m})=>V.question(
    `一棵 AVL 树最多用 ${n} 个节点。以边数计高，单节点高 0。它能有多高？`,h,
    '从空树和单节点的最少节点数 0、1 开始。每个下一项等于前两项加 1。',
    `高度 ${h} 至少用 ${m[h+1]} 个节点，高度 ${h+1} 至少用 ${m[h+2]} 个。只有前者在预算内。`);
  labs.selectKey.predict=({t,k,v,trail})=>{
    const keys=n=>n?[...keys(n.l),n.v,...keys(n.r)]:[];
    const rank=(t.l?.n??0)+1;
    return V.question(`树中有键 ${keys(t).join('、')}，根为 ${t.v}。找第 ${k} 小时，进入下一棵子树后该找第几小？若命中根填 0。`,
      k===rank?0:k<rank?k:k-rank,
      '根的名次等于左边的键数加 1。往右才需要减去已跳过的键。',
      `根排第 ${rank}，${k===rank?'命中，填 0':k<rank?`向左找第 ${k} 小`:`向右找第 ${k-rank} 小`}。访问 ${trail.join(' → ')}，目标是 ${v}。`,0);
  };
  return labs;
});
