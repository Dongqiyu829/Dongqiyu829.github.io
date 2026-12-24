(() => {
  'use strict';
  const M = window.MonadMath;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const on = (selector, fn) => $(selector).addEventListener('click', fn);
  const text = (selector, value) => { $(selector).textContent = value; };
  const el = (tag, value = '', className = '') => {
    const item = document.createElement(tag);
    item.textContent = value;
    if (className) item.className = className;
    return item;
  };
  const answer = (node, ok, message) => {
    node.dataset.ok = String(ok);
    node.textContent = message;
    node.hidden = false;
  };
  function clear(node) {
    node.hidden = true;
    node.replaceChildren();
    delete node.dataset.ok;
  }
  function choose(selector, button) {
    $$(selector).forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }
  const list = data => JSON.stringify(data).replaceAll('"', '');
  const gloss = $('#glossary');
  gloss.append($('#notation-page dl').cloneNode(true));
  on('#lookup', () => { gloss.showModal(); gloss.scrollTop = 0; });
  on('#print', () => window.print());
  let previous = [], savedTable, savedUnit, savedOpening;
  window.addEventListener('beforeprint', () => {
    previous = $$('details:not([open])');
    previous.forEach(d => { d.open = true; });
    // Match the examples in the handout without erasing unfinished work.
    savedTable = $('#labels table').cloneNode(true);
    savedUnit = $('#units .formulae').cloneNode(true);
    savedOpening = $('#open-l').textContent;
    if (subtract) $('#swap').click();
    if (goodTable) {
      text('#table-name','表 A · 左查行，右查列');
      $$('#table-body td').forEach((cell,i) => {
        cell.textContent = M.star(M.labels[Math.floor(i/3)],M.labels[i%3]);
      });
    }
    text('#unit-in','[a,b] → [[a],[b]] → [a,b]');
    text('#unit-out','[a,b] → [[a,b]] → [a,b]');
  });
  window.addEventListener('afterprint', () => {
    previous.forEach(d => { d.open = false; });
    if (savedTable) $('#labels table').replaceWith(savedTable);
    if (savedUnit) $('#units .formulae').replaceWith(savedUnit);
    if (savedOpening && $('#open-l').textContent !== savedOpening) $('#swap').click();
  });
  const nav = $$('.bar nav a');
  const stops = nav.map(a => $(a.hash));
  let requested = false;
  function updateNav() {
    let active = -1;
    stops.forEach((s, i) => { if (s.getBoundingClientRect().top < 125) active = i; });
    nav.forEach((a, i) => {
      if (i === active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    requested = false;
  }
  window.addEventListener('scroll', () => {
    if (!requested) { requested = true; requestAnimationFrame(updateNav); }
  }, { passive: true });
  window.addEventListener('resize', updateNav);
  updateNav();

  let subtract = false;
  on('#swap', () => {
    subtract = !subtract;
    text('#open-l', subtract ? '(8−3)−2' : '(ab)c');
    text('#open-eq', subtract ? '≠' : '=');
    text('#open-r', subtract ? '8−(3−2)' : 'a(bc)');
    text('#open-note', subtract ? 'a=8，b=3，c=2。左树得到 3，右树得到 7。' : '按顺序拼接字母，两边都读作 abc。');
    text('#swap', subtract ? '换回字母拼接' : '把拼接换成减法');
  });

  // Tree nodes keep the left-to-right leaf order. The value in each node is computed,
  // never inferred from the currently selected operation's claimed properties.
  const points = [[150,28],[252,100],[214,205],[86,205],[48,100]];
  const treeState = { index: 3, kind: 'word', previous: null, data: [] };
  function svg(tag, attrs, value = '') {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, v] of Object.entries(attrs)) node.setAttribute(key, v);
    node.textContent = value;
    return node;
  }
  function drawTree(root) {
    const board = $('#tree');
    const lines = [], groups = [], steps = [];
    const matrix = treeState.kind === 'mat';
    function draw(node, depth) {
      const leaf = node.leaf !== undefined;
      const y = leaf ? 205 : 22 + depth * 58;
      let x;
      if (leaf) x = 38 + node.leaf * 75;
      else {
        const l = draw(node.left, depth+1), r = draw(node.right, depth+1);
        x = (l.x+r.x)/2;
        for (const end of [l,r]) lines.push(svg('line',{x1:x,y1:y,x2:end.x,y2:end.y}));
        steps.push(node.text + ' = ' + M.show(node.value));
      }
      const value = matrix ? leaf ? node.text : 'P' + steps.length : M.show(node.value);
      const w = Math.min(71, Math.max(36, value.length*10+12));
      const g = svg('g', {class: depth ? 'branch' : 'root'});
      g.append(svg('rect',{x:x-w/2,y:y-17,width:w,height:34,rx:7}));
      g.append(svg('text',{x,y:y+6,'text-anchor':'middle','font-size': Math.min(19, 99/value.length)}, value));
      groups.push(g);
      return { x,y };
    }
    draw(root,0);
    board.replaceChildren(...lines,...groups);
    board.setAttribute('aria-label','从底部向上算。' + steps.join('，'));
    text('#tree-heading', '第 ' + (treeState.index+1) + ' 棵 · 由下往上算');
    text('#tree-eval', steps.at(-1));
    text('#tree-detail', matrix ? steps.map((s,i) => 'P' + (i+1) + ' = ' + s).join('。') : steps.slice(0,2).join('，'));
  }
  function renderTree() {
    const { index, kind, previous: prev, data } = treeState;
    const operation = M.op[kind];
    const isNum = !['word','mat'].includes(kind);
    const limit = kind === 'sat' ? [-128,127] : [-99,99];
    const values = isNum ? $$('#tree-inputs input').map(f => M.numeric(f.value)) : data;
    const invalid = values.some(v => isNum && (!Number.isInteger(v) || v<limit[0] || v>limit[1]));
    $('#tree-board').hidden = invalid;
    $('#tree-change').hidden = invalid;
    if (invalid) {
      answer($('#tree-error'), false, '请为四个字母各填一个 ' + limit[0] + ' 到 ' + limit[1] + ' 之间的整数。空白不会按 0 计算。');
      return;
    }
    clear($('#tree-error'));
    const roots = M.trees.map(t => M.evaluate(t,kind,values));
    const results = roots.map(t => M.show(t.value));
    const equal = results.every(v => v === results[0]);
    $$('#corners button').forEach((b,i) => {
      b.setAttribute('aria-pressed', String(i === index));
      b.setAttribute('aria-label', '第 ' + (i+1) + ' 种括号，' + roots[i].text);
      b.replaceChildren(el('b', String(i+1)), document.createTextNode(M.evaluate(M.trees[i], 'word', M.op.word.seeds).text));
    });
    drawTree(roots[index]);
    const adjacent = prev !== null && [1,4].includes(Math.abs(prev-index));
    const edge = $('#edge');
    edge.style.display = adjacent ? 'block' : 'none';
    let transition = '';
    if (adjacent) {
      const e = (prev+1)%5 === index ? prev : index;
      for (const [attr,v] of Object.entries({x1:points[prev][0],y1:points[prev][1],x2:points[index][0],y2:points[index][1]})) edge.setAttribute(attr,v);
      transition = '第 ' + (prev+1) + ' → ' + (index+1) + ' 棵。改括号的三块是 ' +
        M.rotations[e].replace(/\(([abc])([bcd])\)/g,'($1'+operation.sign+'$2)') +
        '。这一步的值' + (results[prev] === results[index] ? '不变。' : '从 ' + results[prev] + ' 变成 ' + results[index] + '。');
    }
    const status = equal
      ? '这组输入的五棵树都得到 ' + results[0] + '。' +
        (kind==='word' ? '拼接保留字母的次序，换括号不等于交换字母。' : '这只能说明本组结果相等。')
      : '按 1 到 5 的顺序，值为 ' + results.join('、') + '。出现不同的值，说明此运算不满足结合律。';
    text('#tree-change', transition + status);
  }
  function moveTree(to) {
    treeState.previous = treeState.index;
    treeState.index = (to+5)%5;
    renderTree();
  }
  for (let i=0;i<5;i++) {
    const b = el('button');
    b.addEventListener('click', () => moveTree(i));
    $('#corners').append(b);
  }
  function resetTree() {
    const kind = $('#operation').value;
    Object.assign(treeState,{kind, data:M.op[kind].seeds, previous:null, index:3});
    const inputs = $('#tree-inputs');
    inputs.replaceChildren();
    text('#tree-rule', M.op[kind].title + ' 五边形中并排表示当前运算。');
    if (kind !== 'word') treeState.data.forEach((value,i) => {
      if (kind === 'mat') {
        inputs.append(el('span','abcd'[i] + ' = ' + M.show(value),'matrix'));
        return;
      }
      const l = el('label','abcd'[i] + ' = ');
      const field = el('input');
      field.type = 'text';
      field.inputMode = 'text';
      field.value = String(value);
      field.maxLength = 6;
      field.addEventListener('input', () => { treeState.previous = null; renderTree(); });
      l.append(field);
      inputs.append(l);
    });
    renderTree();
  }
  on('#tree-prev', () => moveTree(treeState.index-1));
  on('#tree-next', () => moveTree(treeState.index+1));
  $('#operation').addEventListener('change', resetTree);
  on('#tree-reset', () => { $('#operation').value = 'word'; resetTree(); });
  resetTree();

  // First build an ordered forest, then normalize that very tree. A step
  // stores the whole expression, even if the change is deep in its left side.
  function setupMerges() {
    const leaves = [0,1,2,3,4];
    const letters = 'abcde';
    const shape = t => M.evaluate(t,'word',letters).text;
    const mergeOrder = [1,2,1,0]; // bc, de, (bc)(de), a((bc)(de))
    const board=$('#merge-tree'), play=$('#merge-play'), seek=$('#merge-seek'), speed=$('#merge-speed');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    // Keep the student's forest history. Seeking never discards choices.
    // Only choosing a different pair after going back starts a new history.
    let guided, states, moves, position, drawFrame, end, ticket, lastTime, single;
    let replayChoice=false;
    let action, motion, previousT;
    const actionLabel=$('#merge-action'), back=$('#merge-back'), next=$('#merge-next');
    const limit=()=>states.length-1+Math.max(0,2*moves.length-1);
    const phase=()=>Math.floor(position);
    const glide=x=>x*x*(3-2*x);
    function restartMerge(withExample) {
      stop();
      guided=withExample;
      replayChoice=false;
      states=[leaves];
      moves=[];
      if (guided) {
        for (const i of mergeOrder) states.push(M.mergeNeighbors(states.at(-1),i));
        moves=M.leftSteps(states.at(-1)[0]);
      }
      choose('.merge-picks button',$(guided?'#merge-example':'#merge-free'));
      show(0,true);
    }
    function previewForest(trees, blocks, fresh, pair, rotation) {
      const {nodes,roots}=M.forestLayout(trees,blocks);
      const lines=new Map(), joints=new Map();
      const preview=svg('g',{class:'preview','aria-hidden':'true'});
      const glow=svg('circle',{class:'glow',r:20,opacity:0});
      const pin=svg('circle',{class:'pin',r:4.5,opacity:0});
      for (const node of nodes.values()) {
        const {id,tree,x,y,role,parent}=node, leaf=!Array.isArray(tree);
        const color=role<0?'':'chunk-'+role;
        if (parent!=null) {
          const start=nodes.get(parent);
          const stroke=start.role<0?'':'chunk-'+start.role;
          lines.set(id,svg('line',{x1:start.x,y1:start.y,x2:x,y2:y,
            class:tree===blocks[1]?'attach':stroke}));
        }
        const g=svg('g',{class:(leaf?'seed ':'joint ')+(color || (fresh===tree?'fresh':''))});
        g.append(svg('circle',{cx:x,cy:y,r:leaf?16:13}),svg('text',{x,y:y+(leaf?6:5),'text-anchor':'middle'},leaf?letters[tree]:'⋆'));
        joints.set(id,g);
        if (tree===blocks[1]) {
          glow.setAttribute('cx',x);
          glow.setAttribute('cy',y);
        }
      }
      board.replaceChildren(preview);
      if (rotation) board.append(glow);
      board.append(...lines.values());
      if (rotation) board.append(pin);
      board.append(...joints.values());
      const expression=$('#merge-expression');
      expression.replaceChildren();
      function write(t) {
        const i=blocks.indexOf(t);
        if (i>=0) expression.append(el('span',shape(t),'chunk-'+i));
        else if (Array.isArray(t)) {
          expression.append('(');write(t[0]);write(t[1]);expression.append(')');
        } else expression.append(letters[t]);
      }
      trees.forEach((t,i)=>{ if (i) expression.append('　'); write(t); });
      board.setAttribute('aria-label','从下往上合并。当前'+trees.length+'棵树，'+expression.textContent);
      function mark(i) {
        preview.replaceChildren();
        if (i==null) return;
        const l=roots[i], r=roots[i+1];
        const x=32+32*(l.min+r.max), y=Math.min(l.y,r.y)-44;
        for (const end of [l,r]) preview.append(svg('line',{x1:x,y1:y,x2:end.x,y2:end.y}));
        preview.append(svg('circle',{cx:x,cy:y,r:13}),svg('text',{x,y:y+6,'text-anchor':'middle'},'?'));
      }
      mark(pair);
      // Update just the moving geometry, never rebuild the SVG, live text
      // or keyboard controls on a requestAnimationFrame tick.
      if (rotation) {
        const at=M.rotationFrames(nodes,rotation);
        drawFrame=t=>{
          const {points,edges,pin:p}=at(t);
          for (const [id,{x,y}] of points) {
            const old=nodes.get(id);
            if (x!==old.x || y!==old.y) joints.get(id).setAttribute('transform','translate('+(x-old.x)+' '+(y-old.y)+')');
            else joints.get(id).removeAttribute('transform');
          }
          for (const [id,{start,end}] of edges) {
            const edge=lines.get(id);
            edge.setAttribute('x1',start.x);
            edge.setAttribute('y1',start.y);
            edge.setAttribute('x2',end.x);
            edge.setAttribute('y2',end.y);
          }
          pin.setAttribute('cx',p.x);
          pin.setAttribute('cy',p.y);
          pin.setAttribute('opacity',t>0 && t<1?1:0);
          glow.setAttribute('opacity',.26*Math.sin(Math.PI*t));
        };
      } else if (pair!=null) {
        const fork=preview.querySelector('circle'), label=preview.querySelector('text');
        const legs=Array.from(preview.querySelectorAll('line'),line=>{
          const overlay=line.cloneNode();
          overlay.classList.add('growing');
          line.after(overlay);
          const length=line.getTotalLength();
          overlay.style.strokeDasharray=length+' '+length;
          return [overlay,length];
        });
        drawFrame=t=>{
          for (const [line,length] of legs) {
            line.style.strokeDashoffset=String(-length*(1-t));
            line.style.opacity=t?1:0;
          }
          const symbol=t>.88?'⋆':'?';
          if (label.textContent!==symbol) label.textContent=symbol;
          fork.style.fill=t>.88?'var(--ice)':'';
          preview.style.setProperty('--tint',t>.88?'var(--teal)':'var(--rust)');
        };
      } else drawFrame=null;
      return mark;
    }
    function paintMerge() {
      const n=Math.min(phase(),4), frame=phase()-n, parts=states[n];
      const building=parts.length>1, changed=frame%2===1, index=Math.floor(frame/2);
      const step=building?null:moves[index];
      const complete=!building && (!step || (changed && index===moves.length-1));
      const free=building && !guided;
      const display=step ? [changed ? step.after : step.before] : parts;
      const fresh=n ? parts.find(t=>!states[n-1].includes(t)) : null;
      const pair=building && states[n+1]?parts.findIndex((t,i)=>states[n+1][i]!==t):null;
      const mark=previewForest(display,step?.blocks || [],building ? fresh : null,pair,changed?null:step);
      text('#merge-count',building?'已合并 '+n+' / 4':complete?'全左结合':'换括号 '+(index+1)+' / '+moves.length);
      const options=$('#merge-options');
      options.hidden=!free;
      options.replaceChildren();
      next.hidden=free && pair==null;
      next.disabled=complete;
      next.textContent=complete?'已全左结合':building?'合并下一对':changed?'看下一处':'换一次括号';
      let hint, note;
      motion='';
      const caption=$('#merge-caption');
      caption.replaceChildren();
      if (building) {
        const choices=parts.slice(1).map((right,i)=>shape(parts[i])+' 与 '+shape(right));
        hint=pair!=null?'从下往上看。'+choices[pair]+' 合成一项后，还剩几项？':
          '选两个相邻块，在上方加一个分叉。随时可以回放你的合并顺序。';
        action=pair==null?'选一对邻居':'下一对 · '+choices[pair];
        motion='两枝合为一项';
        if (free) choices.forEach((label,i)=>{
          const button=el('button',label);
          button.type='button';
          button.addEventListener('focus',()=>{if (pair==null) mark(i);});
          button.addEventListener('blur',()=>{if (pair==null) mark(null);});
          button.addEventListener('mouseenter',()=>{if (pair==null) mark(i);});
          button.addEventListener('mouseleave',()=>{if (pair==null) mark(null);});
          button.addEventListener('click',()=>{
            stop();
            states.length=n+1;
            states.push(M.mergeNeighbors(parts,i));
            moves=n===3?M.leftSteps(states.at(-1)[0]):[];
            show(n+1,true);
            replayChoice=true;
            updatePlayer();
            const after=options.children[Math.min(i,options.children.length-1)];
            (after || (next.disabled?back:next)).focus({preventScroll:true});
          });
          options.append(button);
        });
        note=fresh?'刚合成的 '+shape(fresh)+' 算一项。现在有 '+parts.length+' 项。':
          '从五片叶子开始。每个 ⋆ 表示一次运算，把相邻的两项合成一项。';
        if (pair!=null) {
          const join=el('div','','merge-calc');
          join.append(el('span',shape(parts[pair])),' ⋆ ',el('span',shape(parts[pair+1])));
          caption.append(join);
        }
      } else if (step) {
        const part=step.active===5?'整棵树':'左边 '+step.active+' 片叶子的子树';
        hint=changed?'看'+part+'。现在先合 P 和 R，S 单独留在右边。':
          '看'+part+'。跟着橙色的 R，想想右边会少几片叶子。';
        action=changed?'先合 P 和 R':'先合 R 和 S';
        motion='把 R = '+shape(step.blocks[1])+' 接到 P 旁';
        const key=el('div','','block-key');
        step.blocks.forEach((t,i)=>key.append(el('span','PRS'[i]+' = '+shape(t),'chunk-'+i)));
        const law=el('div','','merge-law');
        law.append(el('span','P(RS)',changed?'':'current'),el('b','→'),el('span','(PR)S',changed?'current':''));
        caption.append(key,law);
        if (changed) {
          note='右边从 '+step.right[0]+' 片减到 '+step.right[1]+' 片。'+
            (complete?'每个分叉右边都只剩一片。读出的词仍是 abcde。':
              step.right[1]===1?'末项固定了。接下来只看左边。':'右边还可以再拆。');
        } else {
          note=(step.active===5?'':'只数彩色部分。')+'原来右边有 '+step.right[0]+' 片。'+
            (Array.isArray(step.blocks[1])?'R 内部的分叉不动，只改上方的连接。':'只改连接，字母顺序不变。');
        }
      } else {
        hint='从下往上读。每次合并都只在右边接一个新字母。';
        note='一开始就得到了全左结合的树，无需换括号。试试先合并 d 和 e，看怎样回到这里。';
        action='读作 abcde';
      }
      text('#merge-instruction',hint);
      actionLabel.textContent=action;
      caption.append(el('p',note));
    }
    function updatePlayer() {
      const playing=ticket!=null;
      play.disabled=seek.disabled=!end;
      play.dataset.playing=String(playing);
      play.textContent=playing?'暂停':replayChoice?'回放全程':position===end && end?'重新播放':
        position%1?'继续播放':'播放动画';
    }
    function show(value,refresh=false) {
      replayChoice=false;
      const old=phase();
      end=limit();
      position=Math.min(end,Math.max(0,value));
      if (refresh || phase()!==old) {
        paintMerge();
        previousT=undefined;
        seek.max=String(Math.max(1,end*100));
      }
      const fraction=position-phase();
      const t=drawFrame && !reduced.matches ? glide(Math.max(0,(fraction-.24)/.76)) : 0;
      if (t!==previousT) {
        if (drawFrame) drawFrame(t);
        if (previousT==null || Boolean(t)!==Boolean(previousT)) {
          actionLabel.textContent=t?motion:action;
          board.parentElement.classList.toggle('in-motion',t>0);
          $('#merge-caption').classList.toggle('in-motion',t>0);
          seek.setAttribute('aria-valuetext',$('#merge-count').textContent+'，'+actionLabel.textContent);
        }
        previousT=t;
      }
      if (back.disabled!==(position===0)) back.disabled=position===0;
      seek.value=String(Math.floor(position*100+1e-7));
      if (refresh || phase()!==old) updatePlayer();
    }
    function stop() {
      if (ticket==null) return;
      cancelAnimationFrame(ticket);
      ticket=null;
      updatePlayer();
    }
    function tick(now) {
      const elapsed=Math.max(0,Math.min(100,now-lastTime));
      lastTime=now;
      // Let the reader see each completed tree before choosing new P,R,S.
      const duration=single!=null?(phase()<4?800:1650):phase()<4?1750:phase()%2?2200:3700;
      const focusedNext=document.activeElement===next;
      show(Math.min(single??end,position+elapsed*Number(speed.value)/duration));
      if (position>=(single??end)) {
        stop();
        if (next.disabled && focusedNext) back.focus({preventScroll:true});
      }
      else ticket=requestAnimationFrame(tick);
    }
    function start(until) {
      single=until;
      lastTime=performance.now();
      ticket=requestAnimationFrame(tick);
      updatePlayer();
    }
    on('#merge-play',()=>{
      if (ticket!=null) return stop();
      if (replayChoice || position===end) show(0);
      start();
    });
    seek.addEventListener('pointerdown',stop);
    seek.addEventListener('input',()=>{
      stop();
      show(Number(seek.value)/100);
      updatePlayer();
    });
    on('#merge-example',()=>restartMerge(true));
    on('#merge-free',()=>restartMerge(false));
    on('#merge-reset',()=>restartMerge(guided));
    on('#merge-back',()=>{
      stop();
      show(Math.ceil(position)-1);
      updatePlayer();
    });
    on('#merge-next',()=>{
      if (ticket==null && drawFrame && !reduced.matches && position===phase()) {
        start(phase()+1);
        return;
      }
      stop();
      show(phase()+1);
      if (next.disabled) back.focus({preventScroll:true});
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) stop(); });
    window.addEventListener('pagehide',stop);
    reduced.addEventListener?.('change',()=>{ stop(); show(position,true); });
    restartMerge(true);
  }
  setupMerges();

  function probeStar() {
    const k=Number($('#star-k').value), c=Number($('#star-c').value);
    const [right,left]=M.regroup(k,c);
    const cText=c<0?'('+M.show(c)+')':String(c);
    const status=$('#star-output');
    status.replaceChildren(el('div','2 ⋆ (3 ⋆ '+cText+') = '+M.show(right),'m'),
      el('div','(2 ⋆ 3) ⋆ '+cText+' = '+M.show(left),'m'),
      el('p',right!==left?'这一组就是反例。k = '+M.show(k)+' 时，⋆ 不满足结合律。':
        c===0?'末项是 0。试把它换成 1，检查结论是否还成立。':'这组相等。要对所有输入下结论，还得推导一般式。','aside'));
  }
  for (const id of ['#star-k','#star-c']) $(id).addEventListener('change',probeStar);
  probeStar();

  let current = 0;
  function layers(data, level = 0) {
    if (!Array.isArray(data)) return document.createTextNode(data);
    // Keep outer brackets and commas with their groups at narrow widths.
    if (level === 0 && data.length) {
      const groups = el('span','','level0');
      data.forEach((group,i) => {
        const chunk = el('span',i ? '' : '[','cluster');
        chunk.append(layers(group,1),i===data.length-1 ? ']' : ',');
        if (i) groups.append(' ');
        groups.append(chunk);
      });
      return groups;
    }
    const span = el('span','[','level'+level);
    data.forEach((d,i) => {
      if (i) span.append(level===2 ? ',' : ', ');
      span.append(layers(d,level+1));
    });
    span.append(']');
    return span;
  }
  function resetPaths() {
    $('#nested').replaceChildren(layers(M.samples[current]));
    for (const side of ['in','out']) {
      text('#' + side + '-result','');
      $('#' + side + '-step').setAttribute('aria-expanded', 'false');
    }
    $('#path-result').replaceChildren();
  }
  function showPath(side) {
    const result = M.paths(M.samples[current]);
    const part = side === 'in' ? result.inner : result.outer;
    const dest = $('#' + side + '-result');
    dest.replaceChildren(el('strong',list(part)), el('span','中间表共 ' + part.length + ' 项。'));
    $('#' + side + '-step').setAttribute('aria-expanded','true');
  }
  $$('#samples button').forEach(b => b.addEventListener('click', () => {
    choose('#samples button', b);
    current = Number(b.dataset.sample);
    resetPaths();
  }));
  on('#in-step', () => showPath('in'));
  on('#out-step', () => showPath('out'));
  on('#paths-reset',resetPaths);
  on('#join', () => {
    showPath('in');showPath('out');
    const {viaInner,viaOuter} = M.paths(M.samples[current]);
    const explanation = [
      '第一步得到了两项与三项。第二步拼成同一个词，四个位置的顺序都保留。',
      '空列表不贡献字母，重复的 p 仍占两个位置。',
      '第一步得到两个空词与一个空词。两边都没有字母，最后得到同一个空词。',
      '两张中间表都是两项。第一张把 a、b 拼成一个词，空组变成空词。第二张留下两个单字母词，空组没有贡献。项数相同仍可能是不同的列表。'
    ][current];
    const results = el('strong');
    results.append(el('span','先内后外 ' + list(viaInner)),el('span','先外后内 ' + list(viaOuter)));
    $('#path-result').replaceChildren(results,el('p',explanation));
  });
  resetPaths();
  $('#middle-start').replaceChildren(layers(M.practice));
  exercise('#middle-words',raw => M.checkMiddle(raw.grouped, raw.ungrouped));
  exercise('#apply-rules',raw => M.checkSubstitution(raw.words,raw.word));
  $$('[data-unit]').forEach(b => b.addEventListener('click', () => {
    choose('[data-unit]',b);
    const source = b.dataset.unit === '0' ? ['a','b'] : [];
    const route = x => [source,x,M.mu(x)].map(list).join(' → ');
    text('#unit-in',route(source.map(M.eta)));
    text('#unit-out',route(M.eta(source)));
    text('#unit-note',source.length ? '逐个处理得到两项，整体处理得到一项。再拼接，都回到原列表。' : '空表没有字母可逐个处理。把它整体当作一项就得到 [[]]。两条路线最后都回到 []。');
  }));

  let example = 0, position = 0;
  function renderWalk() {
    const data = M.cases[example];
    text('#rules', 'f(x) = ' + list(data.f) + '，g(p) = ' + list(data.p) + '，g(q) = ' + list(data.q) + '。');
    const rows = [el('li','起点 X 中的 x')];
    const labels = ['f　到 TY','T(g)　到 T²Z','μ_Z　到 TZ'];
    M.walk(example).slice(0,position).forEach((v,i) => {
      const row = el('li');
      const caption = el('b');
      caption.append(...typeset(labels[i]));
      row.append(caption,el('span',list(v),'list'));
      rows.push(row);
    });
    $('#walk-output').replaceChildren(...rows);
    $('#walk-back').disabled = position === 0;
    $('#walk-next').disabled = position === 3;
    text('#walk-next',['施加 f','逐项做 T(g)','用 μ 拼接','已到终点'][position]);
  }
  $$('[data-case]').forEach(b => b.addEventListener('click',() => {
    choose('[data-case]',b);
    example = Number(b.dataset.case); position = 0; renderWalk();
  }));
  on('#walk-next', () => { position = Math.min(3,position+1); renderWalk(); });
  on('#walk-back', () => { position = Math.max(0,position-1); renderWalk(); });
  on('#walk-reset', () => { position=0; renderWalk(); });
  renderWalk();
  // Only fixed formulas defined in the lesson use this short subscript syntax.
  function typeset(formula) {
    return formula.split(/_([A-Z]+)/).map((s,i) => i%2 ? el('sub',s) : s);
  }
  const substitutions = M.substitutionPaths();
  const branches = {
    inner: ['甲。把 h • g 中的拼接留到 h 已经逐项作用之后。', ['T²(h)','逐词换字母'], ['T(μ_W)','每组拼一次']],
    direct: ['乙。按定义先算 g • f，再逐项做 h。先看第一次拼接合并的是哪一层。', ['μ_Z','先拼为一个词'], ['T(h)','逐字母替换']],
    outer: ['改写乙。对同一张两层表先换字母再拼组。比较它和乙的第三行。', ['T²(h)','逐词换字母'], ['μ_TW','拼组，保留词']]
  };
  const branchDepth = {inner:[2,3,2,1], direct:[2,1,2,1], outer:[2,3,2,1]};
  let branch = 'inner', step = 0;
  function renderBranch() {
    const [why, first, second] = branches[branch];
    text('#branch-why',why);
    const captions = [['T(g) ∘ f','起点'], first, second, ['μ_W','最后一次拼接']];
    const depths = branchDepth[branch];
    const output = $('#branch-steps');
    output.replaceChildren();
    substitutions[branch].slice(0,step+1).forEach((data,i) => {
      const row = el('div');
      const [formula, action] = captions[i];
      const label = el('b');
      label.append(...typeset(formula), ' · ' + action);
      const value = el('div','','list strata');
      value.append(layers(data,3 - depths[i]));
      row.append(label, value);
      output.append(row);
    });
    $('#branch-back').disabled = step===0;
    $('#branch-next').disabled = step===3;
    text('#branch-next',step===3 ? '已算到终点' : '算下一步');
  }
  $$('[data-branch]').forEach(button => button.addEventListener('click', () => {
    choose('[data-branch]',button);
    branch = button.dataset.branch;
    step = 0;
    renderBranch();
  }));
  on('#branch-next',()=>{step=Math.min(3,step+1);renderBranch();});
  on('#branch-back',()=>{step=Math.max(0,step-1);renderBranch();});
  on('#branch-reset',()=>{step=0;renderBranch();});
  renderBranch();

  function trace(id, describe) {
    const box = $(id), note = box.querySelector('.trace-note');
    const both = note.cloneNode(true);
    $$(id+' [data-path]').forEach(button => button.addEventListener('click', () => {
      const path = button.dataset.path;
      choose(id+' [data-path]',button);
      box.dataset.trace = path;
      const output = path === 'both' ? Array.from(both.cloneNode(true).childNodes) : describe(path);
      note.replaceChildren(...output);
    }));
  }
  trace('#naturality', path => [path === 'below' ?
    '等号左边。① τ 在 X 处的分量从 FX 到 GX。② G(f) 从 GX 到 GY。' :
    '等号右边。① F(f) 从 FX 到 FY。② τ 在 Y 处的分量把 FY 送到 GY。']);
  trace('#associativity', path => {
    const a = M.paths(M.samples[0]), first = path === 'across';
    return [
      el('b', first ? '① 先右，逐组拼词' : '① 先下，保留每个词'),
      el('span',list(first ? a.inner : a.outer),'list'),
      el('b', first ? '② 再下，拼成一个词' : '② 再右，拼成一个词'),
      el('span',list(first ? a.viaInner : a.viaOuter),'list')
    ];
  });
  function showNaturality(button) {
    choose('[data-nat]',button);
    $$('[data-square]').forEach(square => { square.hidden = square.dataset.square !== button.dataset.nat; });
  }
  $$('[data-nat]').forEach(button => button.addEventListener('click', () => showNaturality(button)));
  showNaturality($('[data-nat="0"]'));

  const natural = $('#natural-form');
  function readNatural(reset = false) {
    const choice = name => {
      const select = natural.elements.namedItem(name);
      if (reset || !select.value) return '□';
      return name==='first' ? select.selectedOptions[0].textContent :
        {left:'T(μ_Q)', single:'μ_Q', right:'μ_TQ'}[select.value];
    };
    $('#natural-read').replaceChildren(...typeset('T(k) ∘ μ_P '),el('span','≟','query-sign'),...typeset(' ' + choice('last') + ' ∘ ' + choice('first')));
  }
  natural.addEventListener('change',() => readNatural());
  natural.addEventListener('reset',() => readNatural(true));
  readNatural();
  exercise('#natural-form',({first,last})=>{
    if (!first || !last) return [false,'要选两步。先走的箭头写在右边，看起点、终点能否接起来。'];
    if (first==='k') return [false,'k 的起点只有 P。现在手里有 T²P，还需让函子作用在 k 上。'];
    if (first==='T') return [false,'T(k) 从 TP 出发，比 T²P 少一层。这个箭头适合放在方块下边。'];
    if (last==='single') return [false,'第一步对了。T²(k) 到达 T³Q，而 μ 在 Q 处的分量只从 T²Q 出发。'];
    if (last==='left') return [false,'类型确实接得上。可是 T 作用于 μ 的 Q 分量会拼内层。自然性要求取 k 的完整终点处的分量，回看 k 的箭头。'];
    return [true,'正确。把整支 k:P→TQ 代入自然性方块，先走上边 T²(k)，再取 μ 在 TQ 处的分量。这里还用不到单子结合律。'];
  });

  const powers = ['W','TW','T²W','T³W','T⁴W'];
  const picks = $$('#probe select');
  const probeFeedback = $('#probe-result');
  let hint = 0;
  function readPicks() { return picks.map(s => s.value === '' ? null : Number(s.value)); }
  function renderProbe() {
    hint = 0;
    const selected = readPicks();
    const lines = ['h','g','f'].map((name,i) => {
      const start = powers[selected[i]] || ['Z','Y','X'][i];
      const end = !i ? 'TW' : selected[i-1] === null ? ['','TZ','TY'][i] : powers[selected[i-1]+1];
      return el('p', name + '　' + start + ' → ' + end);
    });
    $('#probe-live').replaceChildren(...lines);
    clear(probeFeedback);
  }
  picks.forEach(s => {
    s.add(new Option('待选',''));
    powers.slice(0,4).forEach((p,i) => s.add(new Option(p,i)));
    s.addEventListener('change',renderProbe);
  });
  const tips = [
    '先看 h。它在原范畴的终点是 TW，起点 Z 应当写成什么？',
    '取 Z=TW。现在 g 的终点是 T(Z)，把 Z 代入时要再写一个 T。',
    '继续取 Y=T²W，f 的终点就是 T(Y)=T³W。把 X 也选成这个对象，再核对 K。'
  ];
  on('#probe-check', () => {
    const p = readPicks();
    const i = p.findIndex((v,index) => v !== index+1);
    if (i < 0) {
      answer(probeFeedback,true,'三行都能选普通恒等。T²(h)、T(g)、f 现在都是 T³W 上的恒等，所以它们的复合 K 也是 T³W 上的恒等箭头。');
      return;
    }
    const which = ['Z','Y','X'][i];
    const problem = p[i] === null ? '还缺 ' + which + '。' : '检查 ' + 'hgf'[i] + ' 这一行。' + powers[p[i]] + ' 和 ' + powers[i+1] + ' 的 T 层数不同。';
    answer(probeFeedback,false,problem + tips[i]);
  });
  on('#probe-hint', () => {
    const next = readPicks().findIndex((v,i)=>v!==i+1);
    if (next < 0) { answer(probeFeedback,'hint','三个对象都已配好。想一想 T 对恒等箭头做什么，再点核对。');return; }
    hint = Math.max(next,hint);
    answer(probeFeedback,'hint',tips[hint]);
    hint = Math.min(hint+1,2);
  });
  on('#probe-reset', () => { hint=0; picks.forEach(s=>{s.value='';});renderProbe(); });
  renderProbe();

  const tags = $$('#labels select');
  let goodTable = false;
  const tagResult = $('#tag-result');
  function hideComparison() {
    clear(tagResult);
    clear($('#all-tags'));
    $$('#table-body td').forEach(c => { c.classList.remove('used'); });
    $$('#tag-vote button').forEach(b => b.removeAttribute('aria-pressed'));
  }
  function renderTable() {
    hideComparison();
    text('#table-name', goodTable ? '表 B · 模 3 加法' : '表 A · 左查行，右查列');
    text('#table-help', goodTable ? '以 e、a、b 代表 0、1、2。相加后除以 3 取余数。' : '先查括号里的两次运算，再猜两个最终标签是否相同。');
    $$('#table-body td').forEach((cell,i) => {
      const row = M.labels[Math.floor(i/3)], col = M.labels[i%3];
      cell.dataset.xy = row+col;
      cell.textContent = M.star(row,col,goodTable);
    });
  }
  $$('[data-table]').forEach(b=>b.addEventListener('click', () => {
    choose('[data-table]',b);
    goodTable = b.dataset.table === 'good';renderTable();
  }));
  tags.forEach(s=>s.addEventListener('change',hideComparison));
  $$('#tag-vote button').forEach(b=>b.addEventListener('click',() => {
    hideComparison();choose('#tag-vote button',b);
    const [h,g,f] = tags.map(s => s.value);
    const {hg,gf,left,right} = M.compare(h,g,f,goodTable);
    const same = left === right;
    const correct = (b.dataset.vote === 'same') === same;
    const message = same ? (goodTable ? '这组结果一致。再想想模 3 加法为什么对所有输入都成立。' :
      '这组三元组恰好相等。试试避开单位元 e，找一组结果不同的输入。') :
      '这是一组反例，标签不同就说明复合出的箭头不同。';
    const steps = [['(h • g) • f','('+h+' ⋆ '+g+') ⋆ '+f+' = '+hg+' ⋆ '+f+' = '+left],
      ['h • (g • f)',h+' ⋆ ('+g+' ⋆ '+f+') = '+h+' ⋆ '+gf+' = '+right]];
    answer(tagResult,correct,correct ? '预测正确。' : '这次预测没有吻合。先读表中行，再读列。');
    for (const [name,value] of steps) {
      const row=el('p','','stage');
      row.append(el('strong',name),el('span',value));
      tagResult.append(row);
    }
    tagResult.append(el('p',message));
    const keys = [h+g, g+f, hg+f, h+gf];
    $$('#table-body td').forEach(c=>c.classList.toggle('used',keys.includes(c.dataset.xy)));
  }));
  on('#tag-retry',hideComparison);
  on('#enumerate', () => {
    const bad = M.witnesses(goodTable);
    const commentary = bad.length
      ? '不相等的 (r,q,p) 为 ' + bad.map(t => '('+t.join(',')+')').join('、')+'。'
      : '这里标签只有 3 个，所有三元组已检查完。';
    answer($('#all-tags'),'hint','共 3 × 3 × 3 = 27 组。相等 ' + (27-bad.length) + ' 组，不等 ' + bad.length + ' 组。'+commentary);
  });
  on('#tag-reset', () => {
    tags.forEach(s => {
      const selected = Array.from(s.options).findIndex(o => o.defaultSelected);
      s.selectedIndex = selected < 0 ? 0 : selected;
    });
    choose('[data-table]',$('[data-table=bad]'));goodTable=false;renderTable();
  });
  renderTable();

  const sliders = $$('#mixture input');
  function renderMixture() {
    const [p,u,v] = sliders.map(s => Number(s.value));
    const {group1,group2,weights,inside,outside} = M.mixture(p,u,v);
    sliders.forEach(s => {
      const percent = s.value*10 + '%';
      s.setAttribute('aria-valuetext',percent);
      $('output[for="'+s.id+'"]').value = percent;
    });
    text('#pr-inside','甲为 '+group1+'%，乙为 '+group2+'%。按 '+10*p+'% 与 '+(100-10*p)+'% 加权，得到 '+(inside/10).toFixed(1)+'%。');
    text('#pr-outside','路线权重为 '+weights.map(w=>w+'%').join('、')+'。依次乘各自的红色概率再相加，得到 '+(outside/10).toFixed(1)+'%。');
    $('#m-inside').value = inside;$('#m-outside').value=outside;
  }
  sliders.forEach(s=>s.addEventListener('input',renderMixture));
  on('#pr-reset', () => { sliders.forEach(s=>s.value=s.defaultValue);renderMixture(); });
  renderMixture();

  // Each distractor diagnoses a particular mistake. Nothing here gates later acts.
  const questions = {
    arrows: {
      prompt: '随堂检查 · 输入为 ((x,y),z)。只想让右边坐标变成一对，第一步做什么？',
      options: [
        ['先做 m × id','这一步把 x 和 y 相乘，已经丢掉了一个位置。我们现在还要保留三个位置。'],
        ['先做 id × m','m 需要一对输入，而当前的右坐标只有 z。先调整分组。'],
        ['用 α 重新分组','α 把 ((x,y),z) 改写成 (x,(y,z))。它保留三个位置的次序，还没有做乘法。']
      ], correct:2
    },
    whisker: {
      prompt: '随堂检查 · 在 TX 处取 μ 的分量，对应哪一种操作？',
      options: [
        ['Tμ，在每组内部拼词','这里先取 X 处的分量，再把整支箭头交给 T。这是左加边。'],
        ['μT，把每个词当作一个字母来拼组','右边的 T 先作用于对象 X。μ 再以 TX 为下标，起点是 T²(TX)，终点是 T(TX)。'],
        ['直接在 X 处取 μ，不加边','在 X 处的分量起点只有 T²X。题目要求先把下标换成 TX。']
      ], correct:1
    },
    equal: {
      prompt: '随堂检查 · 有人从 μ ∘ Tμ = μ ∘ μT 推出 Tμ = μT。他忽略了什么？',
      options: [
        ['两个中间结果的类型不同','两个结果都在 T²X。回看上面的方块，右上角和左下角标着相同对象。'],
        ['自然性会让两个分量相等','自然性比较的是换对象和施加分量的两条完整路线，不能从中直接推出两个加边相等。'],
        ['最后的 μ 可能把不同输入送到同一结果','列表给出具体反例。[[a,b],[c]] 与 [[a],[b,c]] 都变成 [a,b,c]。不能把 μ 直接约掉。']
      ], correct:2
    },
    natural: {
      prompt: '随堂检查 · 从 T²Z 出发，先走上边的 T²(h)，再沿自然性方块的哪支箭头到达 T²W？',
      options: [
        ['μ 在 TW 处的分量','T²(h) 到达 T³W，即 T²(TW)。μ 在 TW 处的分量正好从这里出发，抵达 T²W。'],
        ['μ 在 W 处的分量','它从 T²W 出发。请先把 h 的终点 TW 再套两次 T，数一数层数。'],
        ['T 作用在 μ 的 W 分量上','类型可以接上，但自然性要用 h 的终点作下标。这条候选箭头在结合律方块中走的是另一条边。']
      ], correct:0
    },
    reverse: {
      prompt: '做完两个单位试验，哪一条对所有列表成立？',
      options: [
        ['只剩 ν ∘ Tη = id','逐项变为单项词时，逆序拼接会把字母次序倒过来。'],
        ['只剩 ν ∘ ηT = id','整体变成唯一的词，反转一项不会改变位置。逐项处理时 [a,b] 会变为 [b,a]。'],
        ['两条单位律都成立','试算 [[a],[b]]。在外层中它有两个词，交换次序后再读。'],
        ['两条都失败','再看 [[a,b]]。外层只有一个词，倒序时词内的 a 和 b 不动。']
      ], correct:1
    },
    algebra: {
      prompt: '随堂检查 · 若 s 对非空有理数列表取平均，空表规定为 0，哪一组输入能推翻分组律？',
      options: [
        ['[[2],[4]]','两边都是 3。这里两组一样长，所以先对各组取平均后，各项的权重仍然相等。'],
        ['[[2,4],[6]]','先分组得到 (3+6)/2 = 4.5。先拼接得到 (2+4+6)/3 = 4。只这一例就排除了它成为列表代数的可能。'],
        ['[[],[]]','两条路线都是 0。分组后得到 [0,0]，直接拼接得到 []。这组数据没有推翻等式。']
      ], correct:1
    },
    unit: {
      prompt: '从 f • η 在起点处的单位律，能直接推出哪条公式？',
      options: [
        ['μ ∘ Tη = id','这对应 η 在目标处的复合。题目中的 η 先发生，因此试着取起点 X=TY。'],
        ['μ ∘ ηT = id','令 f 为 TY 上的普通恒等，起点就变成 TY。η 的下标要同步换成 TY。'],
        ['必须先证明结合律','只涉及两支箭头。取普通恒等后展开一次复合就足够。']
      ], correct:1
    },
    relation: {
      prompt: '若 f(x)={p,q}，g(p)={1,2}，g(q)={2,3}，那么 (g • f)(x) 是什么？',
      options: [
        ['{2}','这是交集。复合关系只要求存在一条路到达终点。'],
        ['[1,2,2,3]','这保留了重复出现的 2。幂集中的元素是子集，相同的终点只计一次。'],
        ['{1,2,3}','取并集得到所有可达终点。p 和 q 都能通向 2，集合里仍只有一个 2。']
      ], correct:2
    }
  };
  $$('[data-question]').forEach(box => {
    const quiz = questions[box.dataset.question];
    const title = el('h4',quiz.prompt);
    title.id = 'q-'+box.dataset.question;
    const options = el('div','','buttons');
    options.setAttribute('role','group');options.setAttribute('aria-labelledby',title.id);
    const message = el('p','','feedback');
    message.setAttribute('role','status');message.hidden = true;
    const retry = el('button','再答一次');
    retry.hidden = true;
    quiz.options.forEach(([label,reason],index) => {
      const b = el('button',label);
      b.addEventListener('click', () => {
        Array.from(options.children).forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
        const ok = index===quiz.correct;
        answer(message,ok,(ok?'正确。':'再想一步。')+reason);
        retry.hidden = false;
      });
      options.append(b);
    });
    retry.addEventListener('click', () => {
      clear(message);
      Array.from(options.children).forEach(n=>n.removeAttribute('aria-pressed'));
      retry.hidden = true;
      options.firstElementChild.focus({preventScroll:true});
    });
    box.append(title,options,message,retry);
  });

  function exercise(selector, grade) {
    const form = $(selector);
    const message = form.querySelector('.feedback');
    form.addEventListener('input',()=>clear(message));
    form.addEventListener('reset',()=>clear(message));
    form.addEventListener('submit',e => {
      e.preventDefault();
      const [correct,reason] = grade(Object.fromEntries(new FormData(form)));
      answer(message,correct,reason);
    });
  }
  exercise('#star-test',raw=>M.checkParameter(raw.roots));
  exercise('#function-test',raw=>M.checkComposition(raw.gf,raw.hg,raw.hgf));
  exercise('#average',raw => {
    const l=M.numeric(raw.left),r=M.numeric(raw.right);
    if (![l,r].every(Number.isFinite)) return [false,'两格都要填数。请用整数或小数，可输入全角数字。'];
    const avg = M.op.avg.calc;
    const a=avg(avg(2,6),14),b=avg(2,avg(6,14));
    if (l===b && r===a) return [false,'两个值都算出来了，位置颠倒了。第一格从 (2 ⋆ 6) 开始。'];
    if (l!==a) return [false,'左边先把 2 和 6 取平均，再与 14 取一次平均。两次除法的顺序会影响权重。'];
    if (r!==b) return [false,'第一格对了。右边先平均 6 和 14，再让这个结果与 2 平均。'];
    return [true,'两次计算都对。左边 9，右边 6。继续比较一般式中 x 与 z 的系数。'];
  });
  exercise('#lengths',raw => {
    const a=M.numeric(raw.inner),b=M.numeric(raw.outer);
    const letters = M.clean(raw.letters).toLowerCase().replace(/\s/g,'');
    if (letters.includes('[[')) return [false,'这还是一列词。最后再拼一次，写成一个词，不能保留中间的分组。'];
    const word = /^(?:\[[uv](?:,[uv])*\]|[uv](?:,?[uv])*)$/.test(letters) ? letters.replace(/[\[\],]/g,'') : '';
    const {inner,outer,viaInner} = M.paths([[['u'],[]],[['v','u'],['v']],[]]);
    if (![a,b].every(Number.isInteger) || !/^[uv]+$/.test(word)) return [false,'前两格填整数，第三格只需按顺序写 u、v 组成的词。'];
    if (a===outer.length && b===inner.length) return [false,'你把两个方向对调了。T 左加边时，组数保持不变。'];
    if (a!==inner.length) return [false,'第一格需要数最外层有几组。空组拼完仍贡献一个空词。'];
    if (b!==outer.length) return [false,'第二格把每个词保留下来。第一组有一个空词，最后一组却完全没有词。'];
    if (word!==viaInner.join('')) return [false,'两项长度正确。请按出现顺序写下每一个字母，重复不能省，空词不用写。'];
    return [true,'正确。两条路中间分别有 3、4 项，最终都读作 uvuv。'];
  });
  document.body.classList.add('interactive');
  updateNav();
})();
