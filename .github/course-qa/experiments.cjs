/* Node-side inventory for both the mathematics and browser checks. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..','learn');
const models=Object.assign({}, ...[
 ...['growth-labs','balanced-trees','further-labs','design-labs','graph-labs','decision-labs'].map(f=>'algorithms/assets/'+f),
 'linear-algebra/assets/transfer-visuals','knot-theory/assets/invariant-labs','monad/assets/composition-labs'
].map(file=>require(path.join(root,file+'.js'))));
const run=(name,...values)=>models[name].run(...models[name].knobs.map((k,i)=>values[i]??k.start));
function values(k){
 if(k.options)return k.options.map((_,i)=>i);
 return Array.from({length:Math.round((k.max-k.min)/k.step)+1},(_,i)=>+(k.min+i*k.step).toFixed(6));
}
function combinations(model) {
 return model.knobs.reduce((sets,k)=>sets.flatMap(s=>values(k).map(v=>[...s,v])),[[]]);
}

const pages=[];
for (const course of ['algorithms','linear-algebra','knot-theory','monad']){
  for (const part of ['','lessons','reference']){
    const directory=path.join(root,course,part);
    if(!fs.existsSync(directory))continue;
    for(const name of fs.readdirSync(directory).filter(f=>f.endsWith('.html')).sort()){
      const html=fs.readFileSync(path.join(directory,name),'utf8');
      const blocks=Array.from(html.matchAll(/<div id="([\w-]+)" data-studio="(\w+)">([\s\S]*?)class="vs-try" data-verify="([^"]+)"/g));
      const labs=blocks.map(([,id,key,,expected])=>({id,key,expected}));
      if(labs.length)pages.push({url:['learn',course,part,name].filter(Boolean).join('/'),labs});
    }
  }
}
module.exports={root,models,pages,run,combinations,values};
