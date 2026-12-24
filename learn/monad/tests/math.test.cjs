// Run with node --test learn/monad/tests/math.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('../assets/math.js');
const id = x => x;
const prod = (xs,ys) => xs.flatMap(x=>ys.map(y=>[x,y]));
const pairs = xs => prod(xs,xs);
const acts = values => [[], ...values.map(M.eta), ...pairs(values)];

test('the ordered four-leaf trees form the pentagon by single bracket rotations', () => {
  const trees = M.trees;
  const rotations = tree => {
    if (!Array.isArray(tree)) return [];
    const [a,b]=tree, moves=[];
    if (Array.isArray(a)) moves.push([a[0],[a[1],b]]);
    if (Array.isArray(b)) moves.push([[a,b[0]],b[1]]);
    return moves.concat(rotations(a).map(t=>[t,b]),rotations(b).map(t=>[a,t]));
  };
  assert.equal(trees.length,5);
  assert.equal(new Set(trees.map(t=>JSON.stringify(t))).size,5);
  for(const [i,tree] of trees.entries()) {
    assert.deepEqual(tree.flat(Infinity),[0,1,2,3]);
    const moves=rotations(tree);
    assert.equal(moves.length,2);
    for (const j of [(i+1)%5,(i+4)%5]) assert.ok(moves.some(v=>JSON.stringify(v)===JSON.stringify(trees[j])));
  }
  const expected = {word:Array(5).fill('abcd'), add:Array(5).fill(17), sub:[3,7,9,7,5],
    avg:[5,4.5,2.5,1.5,3],sat:[47,97,120,120,47],mat:Array(5).fill([0,-1,1,0])};
  for(const [kind,rule] of Object.entries(M.op)) {
    assert.deepEqual(trees.map(t=>M.evaluate(t,kind,rule.seeds).value),expected[kind]);
  }
  // A coincidence does not make subtraction associative.
  assert.deepEqual(trees.map(t=>M.evaluate(t,'sub',[1,0,0,0]).value),Array(5).fill(1));
  assert.equal(M.op.sat.calc(127,127),127);
  assert.equal(M.op.sat.calc(-100,-99),-128);
});

test('all commutative diagrams agree with the types in their own proof, including subscripts', () => {
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const diagrams=Array.from(html.matchAll(/<div class="(?:square|triangle)"[^>]*>([\s\S]*?)<\/svg>/g), m=>m[1]);
  const labels = part => [...part.matchAll(/<text [^>]+>(.*?)<\/text>/g)].map(([,s])=>s
    .replace(/<tspan dy="4"[^>]*>/g,'_').replace(/<\/?tspan[^>]*>/g,''));
  // Rows of nodes, followed by top / left (or diagonal) / right / bottom arrows.
  const law = x => ['T³'+x, 'T²'+x, 'T²'+x, 'T'+x, 'T(μ_'+x+')', 'μ_T'+x, 'μ_'+x, 'μ_'+x];
  assert.deepEqual(diagrams.map(labels),[
    ['FX','FY','GX','GY','F(f)','τ_X','τ_Y','G(f)'],
    law('X'),
    ['TX','T²X','TX','η_TX','id_TX','μ_X'],
    ['TX','T²X','TX','T(η_X)','id_TX','μ_X'],
    ['T²A','T²B','TA','TB','T²(u)','μ_A','μ_B','T(u)'],
    ['T²Z','T²(TW)','TZ','T(TW)','T²(h)','μ_Z','μ_TW','T(h)'],
    ['T²Z','T³W','TZ','T²W','T²(h)','μ_Z','μ_TW','T(h)'],
    law('W')
  ]);
  for(const [i,diagram] of diagrams.entries()) {
    const legs=[...diagram.matchAll(/<g class="edge (across|below)[^"]*"><path d="([^"]+)"\/>/g)];
    assert.deepEqual(legs.map(l=>l[1]),i===2||i===3?['across','below','across']:['across','below','across','below']);
    assert.match(legs[0][2],/ H\d+/); // across the top
    assert.match(legs[1][2],i===2||i===3?/ L\d+ /:/ V\d+/);
    assert.match(legs[2][2],/ V\d+/);
    if(legs[3])assert.match(legs[3][2],/ H\d+/);
  }
});

test('an independently composed arrow keeps empty images until the final multiplication', () => {
  const f=()=>['q','p','q','r'], g=y=>({p:[],q:['a','c'],r:['b']})[y];
  const first=M.mapList(g)(f()), final=M.kleisli(g,f)();
  assert.deepEqual(first,[['a','c'],[],['a','c'],['b']]);
  assert.equal(final.join(''),'acacb');
  assert.ok(M.checkSubstitution('ac 0 ac b',final.join(''))[0]);
  assert.ok(M.checkSubstitution('[[a,c],[],[a,c],[b]]','[a,c,a,c,b]')[0]);
  assert.match(M.checkSubstitution('acacb','acacb')[1],/提前/);
  assert.match(M.checkSubstitution('ac ac b','acacb')[1],/空词/);
  assert.match(M.checkSubstitution('ac 0 b','acb')[1],/两次/);
  assert.match(M.checkSubstitution('ac b ac 0','acbac')[1],/第 2 项/);
  assert.equal(M.checkSubstitution('ac 0 ac b','ac0acb')[0],false);
});

test('equal lengths do not determine the two whiskered components', () => {
  const a=M.paths(M.samples[3]);
  assert.deepEqual(a.inner,[['a','b'],[]]);
  assert.deepEqual(a.outer,[['a'],['b']]);
  assert.deepEqual(a.viaInner, a.viaOuter);
  const b=M.paths(M.practice);
  assert.deepEqual(b.inner,[['a','b'],[],['c','a']]);
  assert.deepEqual(b.outer,[['a'],['b'],['c','a']]);
  assert.deepEqual(b.viaOuter,['a','b','c','a']);
  assert.deepEqual(b.viaInner,b.viaOuter);
  assert.equal(b.inner.length, b.outer.length);
});

test('two-level word entry keeps empty groups, word boundaries and letter order', () => {
  assert.deepEqual(M.readWords('[]'),[]);
  assert.deepEqual(M.readWords('[[]]'),[[]]);
  for (const [first,second] of [
    ['ab 0 ca','a b ca'],['ab | [] | ca','a|b|ca'],
    ['[[a,b], [], [c,a]]','[[a], [b],[c,a]]'],
    ['［［Ａ，Ｂ］，［］，［Ｃ，Ａ］］','【【a】、【b】、【c，a】】']
  ]) {
    assert.equal(M.checkMiddle(first,second)[0],true);
    assert.match(M.checkMiddle(second,first)[1],/颠倒/);
  }
  for (const wrong of ['','[a,b,c,a]','[[[a,b]],[],[c,a]]','[a b]', '[[],', '[[a,bc],[]]', 'ab||ca','4']) {
    assert.equal(M.readWords(wrong),null);
    assert.equal(M.checkMiddle(wrong,'a b ca')[0],false);
  }
  assert.match(M.checkMiddle('ab ca','a b ca')[1],/空词/);
  assert.match(M.checkMiddle('ab 0 ca','a b 0 ca')[1],/多出了空词/);
  assert.match(M.checkMiddle('abca','a b ca')[1],/到底/);
  assert.match(M.checkMiddle('ab 0 ac','a b ca')[1],/次序/);
  assert.match(M.checkMiddle('ab 0 ca','ab c a')[1],/边界/);
});

test('three substitutions: only rewriting the direct route introduces the common triple list', () => {
  const {inner,direct,outer}=M.substitutionPaths();
  const f=()=>['p','q'],g=y=>y==='p'?['r','s']:['t'],h=z=>({r:['a','b'],s:['c'],t:['d']})[z];
  assert.deepEqual(inner[0],[['r','s'],['t']]);
  assert.deepEqual(inner[1],M.samples[0]);
  assert.deepEqual(inner[1],outer[1]);
  assert.deepEqual(direct[1],['r','s','t']);
  assert.deepEqual(inner[2],M.mapList(M.kleisli(h,g))(f()));
  assert.deepEqual(inner[2],[['a','b','c'],['d']]);
  assert.deepEqual(outer[2],[['a','b'],['c'],['d']]);
  assert.deepEqual(outer[2],direct[2]);
  assert.notDeepEqual(inner[2],direct[2]);
  assert.deepEqual(inner[3],M.kleisli(M.kleisli(h,g),f)());
  assert.deepEqual(direct[3],M.kleisli(h,M.kleisli(g,f))());
  for (const route of [inner,outer,direct]) assert.deepEqual(route[3],['a','b','c','d']);
});

test('naturality at k:P→TQ needs the component at TQ even when T(μ_Q) has matching types', () => {
  const k=u=>u==='u'?['a']:['b'];
  const input=[['u','v'],[]];
  const first=M.mapList(M.mapList(k))(input);
  assert.deepEqual(first,M.samples[3]);
  const target=M.mapList(k)(M.mu(input));
  assert.deepEqual(M.mu(first),target);
  assert.notDeepEqual(M.mapList(M.mu)(first),target);
  assert.deepEqual(M.mapList(M.mu)(first),[['a','b'],[]]);
  for (const x of acts(acts(['u','v']))) {
    assert.deepEqual(M.mapList(k)(M.mu(x)),M.mu(M.mapList(M.mapList(k))(x)));
  }
});

test('merging neighbours gives 24 histories but 14 bracketings on five inputs',()=>{
  const starts=[0,1,2,3,4], results=[];
  function visit(forest) {
    if (forest.length===1) {results.push(forest[0]);return;}
    for (let i=0;i<forest.length-1;i++) {
      const next=M.mergeNeighbors(forest,i);
      assert.deepEqual(next.flat(Infinity),starts);
      assert.equal(next.length,forest.length-1);
      visit(next);
    }
  }
  visit(starts);
  assert.equal(results.length,24);
  assert.equal(new Set(results.map(t=>JSON.stringify(t))).size,14);
  assert.deepEqual(starts,[0,1,2,3,4]);
  for(const i of [-1,1.5,4,5])assert.throws(()=>M.mergeNeighbors(starts,i),RangeError);
  const tree=[1,2,1,0].reduce(M.mergeNeighbors,starts)[0];
  const steps=M.leftSteps(tree);
  assert.deepEqual(steps.map(({active,right})=>[active,right]),[[5,[4,2]],[5,[2,1]],[3,[2,1]]]);
  assert.deepEqual(steps.map(x=>x.blocks),[[0,[1,2],[3,4]],[[0,[1,2]],3,4],[0,1,2]]);
  const written=t=>M.evaluate(t,'word','abcde').text.slice(1,-1);
  assert.deepEqual([tree,...steps.map(s=>s.after)].map(written),['a((bc)(de))','(a(bc))(de)','((a(bc))d)e','(((ab)c)d)e']);
  assert.deepEqual(M.leftSteps([[[[0,1],2],3],4]),[]);
});

test('animated rotations keep leaves fixed, move the R edge and end at the exact next tree',()=>{
  const all=xs=>xs.length===1?xs:xs.slice(1).flatMap((_,i)=>prod(all(xs.slice(0,i+1)),all(xs.slice(i+1))));
  const leaves=[0,1,2,3,4];
  const xy=({x,y})=>({x,y});
  // An undirected edge can reverse orientation when a child becomes the root.
  const segment=(a,b)=>[a.x+','+a.y,b.x+','+b.y].sort().join('|');
  const expected=nodes=>Array.from(nodes.values()).filter(n=>n.parent!=null)
    .map(n=>segment(n,nodes.get(n.parent))).sort();
  let count=0;
  for (const tree of all(leaves)) for (const step of M.leftSteps(tree)) {
    const {nodes}=M.forestLayout([step.before],step.blocks);
    const after=M.forestLayout([step.after],step.blocks).nodes;
    const frame=M.rotationFrames(nodes,step);
    const r=[...nodes.values()].find(n=>n.tree===step.blocks[1]);
    const oldParent=nodes.get(r.parent), newParent=nodes.get(oldParent.parent);
    assert.equal(after.get(r.id).parent,newParent.id);
    assert.deepEqual(frame(0).pin,xy(oldParent));
    assert.deepEqual(frame(1).pin,xy(after.get(newParent.id)));
    for (const [t,layout] of [[0,nodes],[1,after]]) {
      const edges=[...frame(t).edges.values()].map(e=>segment(e.start,e.end)).sort();
      assert.deepEqual(edges,expected(layout));
    }
    for(let i=0;i<=100;i++) {
      const {points,edges,pin}=frame(i/100);
      assert.equal(points.size,9);
      assert.equal(edges.size,8);
      assert.deepEqual(edges.get(r.id).start,pin);
      for (const leaf of leaves) assert.deepEqual(points.get(leaf),{x:32+64*leaf,y:198});
      for (const [id,p] of points) {
        if (nodes.get(id).role>=0) assert.deepEqual(p,xy(nodes.get(id)));
        assert.ok(p.x>=16 && p.x<=304 && p.y>=16 && p.y<=206);
        for (const q of points.values()) if (q!==p) assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=32);
      }
      count++;
    }
  }
  assert.equal(count,28*101);
});

test('all binary trees through eight leaves normalize by the exact local rule P(RS) → (PR)S', () => {
  function all(xs) {
    if (xs.length===1) return [xs[0]];
    return xs.slice(1).flatMap((_,i) => prod(all(xs.slice(0,i+1)),all(xs.slice(i+1))));
  }
  const expected=[1,1,2,5,14,42,132,429];
  for (let n=1;n<=8;n++) {
    const text='abcdefgh'.slice(0,n);
    const options=all(Array.from({length:n},(_,i)=>i));
    assert.equal(options.length,expected[n-1]);
    for (const tree of options) {
      assert.equal(M.evaluate(tree,'word',text.split('')).value,text);
      const count=t=>[t].flat(Infinity).length;
      assert.equal(count(tree),n);
      const steps=M.leftSteps(tree);
      let current=tree;
      for (const {before,after,blocks,active,right} of steps) {
        assert.deepEqual(before,current);
        const [p,r,s]=blocks;
        const suffix=Array.from({length:n-active},(_,i)=>active+i);
        const restore=t=>suffix.reduce((x,last)=>[x,last],t);
        assert.deepEqual(before,restore([p,[r,s]]));
        assert.deepEqual(after,restore([[p,r],s]));
        assert.equal(right[0]-right[1],count(r));
        assert.equal(right[1],count(s));
        assert.ok(right[0]>right[1] && right[1]>0);
        assert.equal(M.evaluate(after,'word',text).value,text);
        current=after;
      }
      assert.deepEqual(current,Array.from({length:n},(_,i)=>i).reduce((l,r)=>[l,r]));
    }
  }
});

test('a ⋆ b = a + kb: a coincidental equality on c = 0 does not certify associativity',()=>{
  for (const k of [-2,-1,0,0.5,1,2,3]) for (const c of [-2,0,1,2]) {
    const pair = M.regroup(k,c);
    assert.deepEqual(pair,[2+3*k+k*k*c,2+3*k+k*c]);
    assert.equal(pair[0]===pair[1],c===0 || k===0 || k===1);
  }
  for (const s of ['０，１','1 0','0、1','+1.0 −0',' 1, 0 ']) assert.ok(M.checkParameter(s)[0]);
  for (const s of ['','1','0','0,0','∞','1,0,2','2 1','1.0000000000000001 0']) assert.ok(!M.checkParameter(s)[0]);
});

test('composable functions agree pointwise under regrouping, even for distinct domains',()=>{
  const then=(outer,inner)=>x=>outer(inner(x));
  const f=x=>'v'.repeat(x), g=word=>[word.length,word.length+1], h=([x,y])=>y*x;
  for(const x of [0,1,2,3]){
    assert.equal(then(h,then(g,f))(x),x*(x+1));
    assert.equal(then(then(h,g),f)(x),x*(x+1));
  }
  assert.ok(M.checkComposition('６','16','36')[0]);
  for(const values of [['','',''],['5','16','36'],['6','36','36'],['6','16','16'],['6','16','25']])
    assert.equal(M.checkComposition(...values)[0],false);
  assert.match(M.checkComposition('5','16','36')[1],/f ∘ g/);
  assert.match(M.checkComposition('6','36','36')[1],/多做/);
});

test('left and right translations test both ordinary and mixed associativity',()=>{
  const set=[0,1], tables=Array.from({length:16},(_,mask)=>(x,y)=>(mask>>(2*x+y))&1);
  for(const star of tables) for(const diamond of tables) {
    let associates=true,commutes=true;
    for(const a of set) for(const c of set) {
      const left=x=>star(a,x),right=x=>diamond(x,c);
      const lr=set.map(right).map(left),rl=set.map(left).map(right);
      if (lr.some((v,i)=>v!==rl[i])) commutes=false;
      for (const b of set) if (star(a,diamond(b,c))!==diamond(star(a,b),c)) associates=false;
    }
    assert.equal(commutes,associates);
  }
  assert.equal(1+(2*3),7);assert.equal((1+2)*3,9);
});

test('finite lists: functor, naturality, two different whiskerings, unit laws, empty and repeated letters', () => {
  const words = acts(['a','b']); // lengths 0..2
  const groups = acts(words);
  const f = x => x==='a'?1:2, g=()=>'same';
  const T=M.mapList;
  for (const x of ['a','b']) assert.deepEqual(T(f)(M.eta(x)), M.eta(f(x)));
  for (const word of words) {
    assert.deepEqual(T(id)(word),word);
    assert.deepEqual(T(g)(T(f)(word)),T(x=>g(f(x)))(word));
    assert.deepEqual(M.mu(M.eta(word)),word);
    assert.deepEqual(M.mu(T(M.eta)(word)),word);
  }
  assert.notDeepEqual(M.eta([]),T(M.eta)([]));
  for(const w of groups) for(const a of [f,g]) {
    assert.deepEqual(T(a)(M.mu(w)),M.mu(T(T(a))(w)));
    assert.deepEqual(T(a)(M.reverseMu(w)), M.reverseMu(T(T(a))(w)));
  }
  assert.deepEqual(M.paths(M.samples[0]),{
    inner:[['a','b','c'],['d']],outer:[['a','b'],['c'],['d']],
    viaInner:['a','b','c','d'],viaOuter:['a','b','c','d']
  });
  assert.deepEqual(M.paths(M.samples[2]),{inner:[[],[]],outer:[[]],viaInner:[],viaOuter:[]});
  for(const stack of [...acts(groups),...M.samples]) {
    const {inner,outer,viaInner,viaOuter}=M.paths(stack);
    const expected=[];
    for(const group of stack) for(const word of group) for(const letter of word) expected.push(letter);
    assert.deepEqual(viaInner,expected);assert.deepEqual(viaOuter,expected);
    assert.deepEqual(T(T(g))(inner),T(M.mu)(T(T(T(g)))(stack)));
    assert.deepEqual(T(T(g))(outer),M.mu(T(T(T(g)))(stack)));
  }
});

test('Kleisli expansion: actual list substitutions, identities and unit arrows', () => {
  assert.deepEqual(M.walk(0),[['p','q','p'],[['a','b'],['c'],['a','b']],['a','b','c','a','b']]);
  assert.deepEqual(M.walk(1),[['q','p','q'],[[],['b','a'],[]],['b','a']]);
  assert.deepEqual(M.walk(2),[[],[],[]]);
  const arrows = pairs(acts([0,1])).map(rows=>x=>rows[x]);
  const k=M.kleisli, T=M.mapList;
  for (const f of arrows) for (const x of [0,1]) {
    assert.deepEqual(k(M.eta,f)(x),f(x));
    assert.deepEqual(k(f,M.eta)(x),f(x));
  }
  for (const f of arrows) for (const g of arrows) for (const h of arrows) for(const x of [0,1]) {
    const K=T(T(h))(T(g)(f(x)));
    const left=k(k(h,g),f)(x);
    const right=k(h,k(g,f))(x);
    assert.deepEqual(left,right);
    assert.deepEqual(left,M.mu(T(M.mu)(K)));
    assert.deepEqual(right,M.mu(M.mu(K)));
    assert.deepEqual(T(h)(M.mu(T(g)(f(x)))),M.mu(T(T(h))(T(g)(f(x)))));
  }
});

test('identity probe detects a wrong multiplication without cancelling an arbitrary arrow', () => {
  const l=[[['a'],['b']],[['c']]];
  const k=(g,f)=>M.kleisli(g,f,M.reverseMu);
  assert.deepEqual(M.mapList(M.mapList(id))(M.mapList(id)(id(l))),l);
  assert.deepEqual(k(k(id,id),id)(l),['c','b','a']);
  assert.deepEqual(k(id,k(id,id))(l),['b','a','c']);
  const input=['a','b'];
  assert.deepEqual(k(id,M.eta)(input),input);
  assert.deepEqual(k(M.eta,id)(input),['b','a']);
  for(const v of [[],['a','b'],['a','a']]) {
    assert.deepEqual(M.reverseMu([v]),v);
    assert.deepEqual(M.reverseMu(v.map(M.eta)),[...v].reverse());
  }
});

test('two label tables: only A breaks associativity, both satisfy the two units', () => {
  for(const good of [false,true]) {
    const all=[];
    const product=(a,b)=>M.star(a,b,good);
    const mu=([[x,r],s])=>[x,product(r,s)];
    const unit=x=>[x,'e'];
    const T=f=>([x,p])=>[f(x),p];
    const withTag=p=>x=>[x,p];
    const compose=(g,f)=>x=>mu(T(g)(f(x)));
    for(const p of M.labels) {
      const point=[3,p];
      assert.deepEqual(mu(unit(point)),point);
      assert.deepEqual(mu(T(unit)(point)),point);
      for(const q of M.labels) {
        const f=x=>2*x+1;
        assert.deepEqual(T(f)(mu([point,q])),mu(T(T(f))([point,q])));
        for(const r of M.labels) {
          const [h,g,t]=[r,q,p].map(withTag);
          const l=compose(compose(h,g),t)(3);
          const w=compose(h,compose(g,t))(3);
          const layered=[[[3,r],q],p];
          assert.deepEqual(l,mu(T(mu)(layered)));
          assert.deepEqual(w,mu(mu(layered)));
          const {left,right}=M.compare(r,q,p,good);
          assert.deepEqual(l,[3,left]);assert.deepEqual(w,[3,right]);
          if(left!==right)all.push([r,q,p]);
          if(good)assert.equal(left,M.labels[(M.labels.indexOf(r)+M.labels.indexOf(q)+M.labels.indexOf(p))%3]);
        }
      }
    }
    assert.deepEqual(all.sort(),M.witnesses(good).sort());
    assert.equal(all.length,good?0:8);
  }
  assert.deepEqual(M.compare('a','a','a'),{hg:'b',gf:'b',left:'b',right:'a'});
});

test('the two finite mixture routes agree with the expanded weighted sum at all 1331 slider states',()=>{
  for(let p=0;p<=10;p++)for(let u=0;u<=10;u++)for(let v=0;v<=10;v++){
    const r=M.mixture(p,u,v);
    assert.equal(r.inside,r.outside);
    assert.equal(r.weights.reduce((a,b)=>a+b),100);
    assert.equal(r.inside,p*(30+6*u)+(10-p)*(10+5*v));
    assert.ok(r.inside>=100 && r.inside<=900);
  }
  assert.deepEqual(M.mixture(6,7,4),{inside:552,outside:552,weights:[42,18,16,24],group1:72,group2:30});
});

test('list algebras recover a unit and binary operation, but unweighted averages lose the grouping law',()=>{
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const average = xs => xs.length ? sum(xs)/xs.length : 0;
  const twoRoutes = (s,groups) => [s(M.mapList(s)(groups)),s(M.mu(groups))];
  assert.deepEqual(twoRoutes(sum,[[2,3],[],[7]]),[12,12]);
  assert.deepEqual(twoRoutes(average,[[2],[4]]),[3,3]);
  assert.deepEqual(twoRoutes(average,[[2,4],[6]]),[4.5,4]);
  assert.deepEqual(twoRoutes(average,[[],[]]),[0,0]);
  for(const [s,values] of [[sum,[-2,0,3]], [xs=>xs.join(''),['a','b','ab']]]) {
    const product=(x,y)=>s([x,y]), unit=s([]);
    for(const x of values) {
      assert.equal(s(M.eta(x)),x);
      assert.equal(product(unit,x),x);assert.equal(product(x,unit),x);
      for(const y of values)for(const z of values) {
        assert.equal(product(product(x,y),z),s([x,y,z]));
        assert.equal(product(x,product(y,z)),s([x,y,z]));
      }
    }
    for(const groups of acts(acts(values))) {
      const [a,b]=twoRoutes(s,groups);
      assert.equal(a,b);
      assert.equal(b,M.mu(groups).reduce(product,unit));
    }
  }
});

test('powerset exercise: union of images is relational composition, with both identities and all 16³ triples',()=>{
  const X=[0,1];
  const subsets=[[],[0],[1],X];
  const arrows=pairs(subsets);
  const single=X.map(M.eta);
  const composite=(g,f)=>f.map(row=>[...new Set(row.flatMap(y=>g[y]))].sort());
  const relation=(g,f)=>X.map(x=>X.filter(z=>X.some(y=>f[x].includes(y) && g[y].includes(z))));
  assert.deepEqual(composite([[1,2],[2,3]],[[0,1]]),[[1,2,3]]);
  for(const f of arrows) {
    assert.deepEqual(composite(f,single),f);
    assert.deepEqual(composite(single,f),f);
    for(const g of arrows) {
      assert.deepEqual(composite(g,f),relation(g,f));
      for(const h of arrows) assert.deepEqual(composite(composite(h,g),f),composite(h,composite(g,f)));
    }
  }
});

test('new calculations, and Chinese keyboards',()=>{
  for(const v of ['０９','9.0','+9',' ９ ']) assert.equal(M.numeric(v),9);
  assert.equal(M.numeric('−２'),-2);
  for(const v of ['',' ','3.4.5','NaN','Infinity','0x2','1e4']) assert.ok(Number.isNaN(M.numeric(v)));
  const avg=M.op.avg.calc;
  assert.equal(avg(avg(2,6),14),9);assert.equal(avg(2,avg(6,14)),6);
  const l=M.paths([[['u'],[]],[['v','u'],['v']],[]]);
  assert.deepEqual(l.inner,[['u'],['v','u','v'],[]]);assert.deepEqual(l.outer,[['u'],[],['v','u'],['v']]);
  assert.deepEqual(l.viaInner,['u','v','u','v']);assert.deepEqual(l.viaInner,l.viaOuter);
});

test('local assets, all five acts, cross references, five solutions and homepage entry',()=>{
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,key] of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(key),key);
  for(const n of [1,2,3,4,5]){
    assert.ok(ids.includes('act'+n));assert.ok(ids.includes('ex'+n));
  }
  assert.equal((html.match(/<summary>完整解答<\/summary>/g)||[]).length,5);
  assert.equal((html.match(/data-question="/g)||[]).length,8);
  assert.match(html,/href="monad-notes\.pdf"/);
  assert.match(html,/href="assets\/tree-rotation\.mp4\?v=/);
  const film=fs.readFileSync(path.join(__dirname,'../assets/tree-rotation.mp4'));
  assert.equal(film.subarray(4,8).toString(),'ftyp');
  assert.ok(film.indexOf('moov')>0 && film.indexOf('moov')<film.indexOf('mdat'));
  assert.equal(fs.readFileSync(path.join(__dirname,'../monad-notes.pdf')).subarray(0,5).toString(),'%PDF-');
  for(const [,ref] of html.matchAll(/(?:href|src)="(assets\/[^"?]+)/g))assert.ok(fs.existsSync(path.join(__dirname,'..',ref)));
  assert.match(fs.readFileSync(path.join(__dirname,'../../../index.html'),'utf8'),/href="learn\/monad\/"/);
});
