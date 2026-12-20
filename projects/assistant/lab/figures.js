/* Coordinate-only drawings. All geometry is generated from the checked numeric records. */
(function (root) {
  "use strict";
  const node = (tag, attrs, text) => ({ tag, attrs, text });
  const label = (x, y, text, color = "#264e51", size = 17) =>
    node("text", { x, y, "font-size":size, "font-family":"Segoe UI, sans-serif", "font-weight":650,
      fill:color, "text-anchor":"middle", "dominant-baseline":"middle" }, text);
  const round = x => Math.round(x * 100) / 100;
  function depthOrder(layout) {
    // Looking from the positive octant. If separation goes both ways, the
    // projections cannot overlap along any line of sight parallel to (1,1,1).
    const behind=(a,b)=>[1,2,3].some(i=>a[i]+a[i+3]<=b[i]);
    const pending=layout.slice(), result=[];
    while(pending.length) {
      const i=pending.findIndex(a=>!pending.some(b=>behind(b,a)&&!behind(a,b)));
      if(i===-1)throw new Error("ambiguous occlusion");
      result.push(pending.splice(i,1)[0]);
    }
    return result;
  }
  const colors=[
    ["#91d8c3","#259387","#11606a"],
    ["#f4d29a","#d48b39","#a45e1a"],
    ["#aecce9","#558aca","#30537d"],
    ["#e5b8cd","#bd7094","#874562"]
  ];
  function cubes(d, records, layer, mixed=false) {
    const [a,b,c] = d, output = [];
    const scale = Math.min(427 / ((a + b) * .866), 257 / ((a + b) * .5 + c));
    const at = ([x,y,z]) => [
      round(270 + scale * .866 * (x - y - (a - b) / 2)),
      round(157 + scale * (.5 * (x + y) - z - (a + b) / 4 + c / 2))
    ];
    function corners(x,y,z,l,w,h) {
      return Array.from({length:8}, (_,i) => at([x+(i&1?l:0),y+(i&2?w:0),z+(i&4?h:0)]));
    }
    const bin = corners(0,0,0,a,b,c);
    const pointList = (s, ids) => ids.map(i=>s[i].join(",")).join(" ");
    const skin = (s, ids, fill, line) => output.push(node("polygon", {
      points:pointList(s,ids), fill, stroke:line, "stroke-width":1.45, "stroke-linejoin":"round"
    }));
    function edge(i,j,dash) {
      output.push(node("polyline", {
        points:pointList(bin,[i,j]), fill:"none", stroke:dash?"#6e938c":"#235850",
        "stroke-width":dash?1.25:1.55,"stroke-dasharray":dash?"4 5":"none", "stroke-linecap":"round"
      }));
    }
    skin(bin,[0,1,3,2],"#d6e8e2","#acccc3");
    for (let i=0;i<8;i++) for(const step of [1,2,4]) {
      if (!(i&step)) edge(i,i+step,true);
    }
    let blocks;
    if(mixed)blocks=depthOrder(records);
    else {
      const visible=records.filter(p=>layer===null || p[2]===layer);
      visible.sort((u,v)=>u[0]+u[1]+u[2]-v[0]-v[1]-v[2] || u[2]-v[2] || u[0]-v[0]);
      blocks=visible.map((p,i)=>[Number(i>0&&i===visible.length-1),...p,5,5,5]);
    }
    blocks.forEach(([id,x,y,z,l,w,h])=>{
      const p=corners(x,y,z,l,w,h);
      const line="#f3faf7", [top,left,right]=colors[id];
      skin(p,[2,3,7,6],left,line);
      skin(p,[1,3,7,5],right,line);
      skin(p,[4,5,7,6],top,line);
    });
    for (const [i,j] of [[1,3],[2,3],[1,5],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]]) edge(i,j,false);
    function dim(i,j,dx,dy,str) {
      output.push(label(round((bin[i][0]+bin[j][0])/2+dx),round((bin[i][1]+bin[j][1])/2+dy),str));
    }
    dim(2,3,-12,23,"L "+a); dim(1,3,14,23,"W "+b); dim(2,6,-28,0,"H "+c);
    return output;
  }
  function strands(n,w) {
    const output=[];
    const inks=["#0b7668","#225287","#ab5d12","#8c4163","#513684"];
    const order=Array.from({length:n},(_,i)=>i);
    const step=Math.min(80,144/(n-1));
    const y=i=>round(181+(i-(n-1)/2)*step);
    const a=83,b=457, dx=(b-a)/w.length;
    for(let j=n-1;j>=0;j--) {
      const r=15+j*11, u=a-r,v=b+r, top=y(0)-r;
      const d=["M",b,y(j),"H",v-9,"Q",v,y(j),v,y(j)-9,"V",top+9,
        "Q",v,top,v-9,top,"H",u+9,"Q",u,top,u,top+9,"V",y(j)-9,"Q",u,y(j),u+9,y(j),"H",a].join(" ");
      output.push(node("path",{d,fill:"none",stroke:"#74968c","stroke-width":1.7}));
    }
    function arc(x0,x1,row,dest,over) {
      const d=["M",x0,y(row),"C",round(x0+dx*.44),y(row),round(x1-dx*.44),y(dest),x1,y(dest)].join(" ");
      const line={d,fill:"none",stroke:inks[order[row]],"stroke-width":5.5,"stroke-linecap":"round"};
      if(over) {
        output.push(node("path",{...line,stroke:"#edf5f1","stroke-width":13,
          "stroke-linecap":"butt",pathLength:100,"stroke-dasharray":"0 25 50 25"}));
      }
      output.push(node("path",line));
    }
    w.forEach((value,i)=>{
      const j=Math.abs(value)-1, over=value>0?j:j+1, under=value>0?j+1:j;
      const x0=round(a+i*dx), x1=round(a+(i+1)*dx);
      order.forEach((_,row)=>{ if(row!==under&&row!==over) arc(x0,x1,row,row,false); });
      arc(x0,x1,under,over,false); arc(x0,x1,over,under,true);
      [order[j],order[j+1]]=[order[j+1],order[j]];
      output.push(label(round((x0+x1)/2),291,(value>0?"+":"−")+Math.abs(value),
        value>0?"#145956":"#904a16",17));
    });
    order.forEach((v,j)=>{
      for (const [x,k] of [[a,j],[b,v]]) {
        output.push(node("circle",{cx:x,cy:y(j),r:6,fill:inks[k],stroke:"#edf5f1","stroke-width":1.4}));
      }
    });
    return output;
  }
  function floorPlan(records, z) {
    const out=[], x=115, y=27, scale=31;
    const panels=(x,y,w,h,fill,stroke,width) =>
      out.push(node("rect",{x,y,width:w,height:h,fill,stroke,"stroke-width":width}));
    panels(x,y,310,279,"#f9fcfa","#274e4c",1.8);
    for(const [id,u,v,b,l,w,h] of records){
      if(z<b||z>=b+h)continue;
      const [top,,side]=colors[id];
      panels(x+u*scale,y+v*scale,l*scale,w*scale,top,side,1.7);
    }
    for(let i=1;i<10;i++)out.push(node("path",{d:"M "+(x+i*scale)+" "+y+" v 279",
      stroke:"#204e47","stroke-width":.7,"stroke-opacity":.26,fill:"none"}));
    for(let i=1;i<9;i++)out.push(node("path",{d:"M "+x+" "+(y+i*scale)+" h 310",
      stroke:"#204e47","stroke-width":.7,"stroke-opacity":.26,fill:"none"}));
    for(const [id,u,v,b,l,w,h] of records) {
      if(z<b||z>=b+h)continue;
      out.push(label(x+(u+l/2)*scale,y+(v+w/2)*scale,"ABCD"[id],"#152e35",19));
    }
    out.push(label(77,166,"W 9"),label(270,14,"L 10"),label(476,166,"z = "+z));
    return out;
  }
  const api=Object.freeze({cubes,strands,floorPlan});
  if(typeof module==="object" && module.exports)module.exports=api;
  else root.CheckFigures=api;
})(globalThis);
