/* Full directory and fragment links still work with scripting disabled. */
(() => {
  'use strict';
  const find=document.querySelector('.find');
  const input=find.querySelector('#query'),status=find.querySelector('[role="status"]');
  const aliases={algorithms:'COMP3711H algorithm',linear:'线代 linear algebra',knots:'结理论 knot theory',monad:'范畴论 category theory'};
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·–—-]+/g,'');
  const groups=Array.from(document.querySelectorAll('main section'),section=>{
    const name=section.querySelector('h2').textContent;
    const rows=Array.from(section.querySelectorAll('li'),li=>{
      const number=li.querySelector('span').textContent;
      const words=[name,li.dataset.terms,li.textContent,section.id,aliases[section.id]];
      if(/^\d/.test(number))words.push('第'+number+'课','第'+parseInt(number,10)+'课');
      return {li,number:normalize(number),terms:normalize(words.join(' '))};
    });
    return {section,rows};
  });
  const filter=()=>{
    const terms=input.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    let count=0;
    for(const {section,rows} of groups){
      for(const item of rows){
        item.li.hidden=!terms.every(t=>{
          const match=t.match(/^(?:第|lesson)?(\d{1,2})([bt]?)课?$/);
          if(!match)return item.terms.includes(t);
          const code=match[1].padStart(2,'0')+match[2];
          return match[2]?item.number===code:item.number.startsWith(code);
        });
        if(!item.li.hidden)count++;
      }
      section.hidden=rows.every(r=>r.li.hidden);
    }
    status.textContent=!terms.length?'':count?'找到 '+count+' 个实验。':'没有匹配的实验。可以换成课号或更短的关键词。';
  };
  const clear=()=>{input.value='';filter();};
  for(const a of document.querySelectorAll('.subjects a'))a.addEventListener('click',clear);
  window.addEventListener('hashchange',()=>{
    const section=groups.find(g=>'#'+g.section.id===location.hash)?.section;
    if(section?.hidden){clear();section.scrollIntoView();}
  });
  find.querySelector('#clear').addEventListener('click',()=>{clear();input.focus();});
  input.addEventListener('input',filter);
  window.addEventListener('pageshow',filter);
  find.hidden=false;
  filter();
})();
