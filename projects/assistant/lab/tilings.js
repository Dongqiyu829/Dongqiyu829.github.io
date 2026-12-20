/* Bottom-up slicing layouts. The solver receives item dimensions only. */
(function (root, make) {
  "use strict";
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MixedPacking = api;
})(globalThis, function () {
  "use strict";
  const bin = Object.freeze([10,9,8]);
  const volume = d => d[0]*d[1]*d[2];
  const orders = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const sorted = d => d.slice().sort((a,b)=>a-b).join(",");
  function ensure(ok, where) { if(!ok)throw new Error(where); }
  function domain(items) {
    ensure(Array.isArray(items) && items.length===4, "four items");
    for(const d of items) ensure(Array.isArray(d) && d.length===3 &&
      Array.from(d).every(x=>Number.isInteger(x)&&x>0&&x<=10), "dimensions");
  }
  // Each row is [item ID, x, y, z, oriented length, width, height].
  function check(items, layout) {
    domain(items);
    ensure(Array.isArray(layout) && layout.length<=4,"layout");
    const seen=new Set();
    let used=0;
    for(let i=0;i<layout.length;i++){
      const row=layout[i];
      ensure(Array.isArray(row)&&row.length===7&&Array.from(row).every(Number.isInteger),"row");
      const id=row[0], origin=row.slice(1,4), d=row.slice(4);
      ensure(id>=0&&id<4&&!seen.has(id),"box ID");
      seen.add(id);
      ensure(sorted(items[id])===sorted(d),"orientation");
      ensure(origin.every((x,k)=>x>=0&&x+d[k]<=bin[k]),"bounds");
      for(let j=0;j<i;j++){
        const prev=layout[j];
        ensure(origin.some((x,k)=>x+d[k]<=prev[k+1]||prev[k+1]+prev[k+4]<=x),"overlap");
      }
      used+=volume(d);
    }
    return used;
  }
  function solve(items) {
    domain(items);
    const tables=Array.from({length:16},()=>new Map());
    const insert=(mask,size,path)=>{
      const table=tables[mask], key=size.join(",");
      if(size.every((s,k)=>s<=bin[k])&&!table.has(key))table.set(key,{size,path});
    };
    for(let i=0;i<items.length;i++){
      for(const order of orders){
        const d=order.map(k=>items[i][k]);
        insert(1<<i,d,[[i,0,0,0,...d]]);
      }
    }
    // A mask represents a subset. A state needs only one witness per outer size.
    // Split the subset in two, then place the two sublayouts side by side on each axis.
    for(let set=1;set<16;set++){
      for(let left=(set-1)&set;left;left=(left-1)&set){
        const right=set^left;
        if(left>=right)continue;
        for(const a of tables[left].values())for(const b of tables[right].values()){
          for(let axis=0;axis<3;axis++){
            const d=a.size.map((s,k)=>k===axis ? s+b.size[k] : Math.max(s,b.size[k]));
            if(d.some((s,k)=>s>bin[k])||tables[set].has(d.join(",")))continue;
            const moved=b.path.map(row=>{
              const p=row.slice();
              p[axis+1]+=a.size[axis];
              return p;
            });
            insert(set,d,a.path.concat(moved));
          }
        }
      }
    }
    let best=[],used=0,states=0;
    for(const table of tables){
      states+=table.size;
      // Every witness within this subset has the same total packed volume.
      const first=table.values().next().value;
      if(!first)continue;
      const n=check(items,first.path);
      if(n>used){best=first.path;used=n;}
    }
    return {layout:best,used,states};
  }
  function measure(samples) {
    ensure(Array.isArray(samples)&&samples.length===84,"84 cases");
    const unique=new Set(), sums=[0,0,0,0], full=[0,0,0,0];
    let states=0;
    for(const [items,planar,geometry] of samples){
      ensure(items.reduce((v,d)=>v+volume(d),0)===volume(bin),"stock volume");
      unique.add(items.map(sorted).sort().join(";"));
      const a=check(items,planar),b=check(items,geometry);
      const dp=solve(items);
      const c=check(items,dp.layout);
      ensure(c===dp.used,"witness");
      states+=dp.states;
      [a,b,Math.max(a,b),c].forEach((v,i)=>{
        sums[i]+=v;
        if(v===volume(bin))full[i]++;
      });
    }
    ensure(unique.size===samples.length,"duplicate");
    return {n:samples.length,full,sums,states};
  }
  return Object.freeze({bin,check,solve,measure});
});
