/* The same calculations drive the diagrams, answer checks and the Node tests. */
(function (scope) {
  'use strict';

  // Each edge in this cyclic order changes precisely one pair of brackets.
  const trees = [
    [[[0, 1], 2], 3], [[0, [1, 2]], 3], [0, [[1, 2], 3]],
    [0, [1, [2, 3]]], [[0, 1], [2, 3]]
  ];
  const rotations = ['a, b, c', 'a, (bc), d', 'b, c, d', 'a, b, (cd)', '(ab), c, d'];
  const op = {
    word: { seeds: ['a', 'b', 'c', 'd'], calc: (a, b) => a + b, sign: '', title: '顺序拼接字母，保留先后次序。' },
    add: { seeds: [2, 3, 5, 7], calc: (a, b) => a + b, sign: '+', title: '每个字母代表一个整数。' },
    sub: { seeds: [10, 4, 2, 1], calc: (a, b) => a - b, sign: '−', title: '每个节点都按左边的值减右边的值来算。' },
    avg: { seeds: [0, 0, 4, 8], calc: (a, b) => (a + b) / 2, sign: '⋆', title: '每一步都取两个输入的平均值，a ⋆ b = (a+b)/2。' },
    sat: { seeds: [100, 100, -50, -30], calc: (a, b) => Math.min(127, Math.max(-128, a + b)), sign: '⊕',
      title: '每次加法后，超过 127 就改成 127，低于 −128 就改成 −128。' },
    mat: { seeds: [[1,1,0,1],[1,0,1,1],[0,-1,1,0],[2,1,1,1]],
      calc: ([a,b,c,d], [e,f,g,h]) => [a*e+b*g, a*f+b*h, c*e+d*g, c*f+d*h],
      sign: '·', title: '固定四个矩阵。方括号内用斜杠分隔第一行与第二行。' }
  };
  function evaluate(tree, kind, values) {
    const rule = op[kind];
    if (!Array.isArray(tree)) return { text: 'abcd'[tree], value: values[tree], leaf: tree };
    const [left, right] = tree.map(t => evaluate(t, kind, values));
    return { text: '(' + left.text + rule.sign + right.text + ')',
      value: rule.calc(left.value, right.value), left, right };
  }
  const show = x => Array.isArray(x) ? '[' + x[0] + ' ' + x[1] + ' / ' + x[2] + ' ' + x[3] + ']' : String(x).replace('-', '−');
  const samples = [
    [[['a','b'],['c']], [['d']]],
    [[[],['p']], [], [['q','p'],[]]],
    [[],[[]]],
    [[['a'],['b']],[]]
  ];
  const practice = [[['a'],['b']],[],[['c','a']]];
  const eta = x => [x];
  const mu = words => words.flat(1);
  const reverseMu = words => [...words].reverse().flat(1);
  const mapList = f => xs => xs.map(f);
  const kleisli = (g, f, multiply = mu) => x => multiply(f(x).map(g));
  function paths(t, multiply = mu) {
    const inner = t.map(multiply), outer = multiply(t);
    return { inner, outer, viaInner: multiply(inner), viaOuter: multiply(outer) };
  }
  const cases = [
    { f: ['p','q','p'], p: ['a','b'], q: ['c'] },
    { f: ['q','p','q'], p: ['b','a'], q: [] },
    { f: [], p: ['a'], q: ['a','b'] }
  ];
  function walk(i) {
    const data = cases[i];
    const f = () => data.f, g = x => data[x];
    return [f(), mapList(g)(f()), kleisli(g, f)()];
  }

  // Three substitutions. The direct right bracketing flattens before applying h.
  // Naturality moves that flattening past h. Only then is the common prefix K visible.
  function substitutionPaths() {
    const f = () => ['p','q'];
    const g = p => p === 'p' ? ['r','s'] : ['t'];
    const h = r => ({r:['a','b'], s:['c'], t:['d']})[r];
    const pairs = mapList(g)(f());
    const triple = mapList(mapList(h))(pairs);
    const joined = mu(pairs);
    const {inner,outer,viaInner,viaOuter} = paths(triple);
    const direct = mapList(h)(joined);
    return {
      inner: [pairs,triple,inner,viaInner],
      direct: [pairs,joined,direct,mu(direct)],
      outer: [pairs,triple,outer,viaOuter]
    };
  }

  // Labels in T(X) = X × M. An inner label is multiplied by the outer one.
  const labels = ['e','a','b'];
  const badTable = ['eab', 'aba', 'bba'];
  const goodTable = ['eab', 'abe', 'bea']; // addition mod 3, e=0, a=1, b=2
  const star = (x, y, good = false) => (good ? goodTable : badTable)[labels.indexOf(x)][labels.indexOf(y)];
  function compare(h, g, f, good = false) {
    const hg = star(h, g, good), gf = star(g, f, good);
    return { hg, gf, left: star(hg, f, good), right: star(h, gf, good) };
  }
  function witnesses(good = false) {
    const failures = [];
    for (const h of labels) for (const g of labels) for (const f of labels) {
      const { left, right } = compare(h, g, f, good);
      if (left !== right) failures.push([h, g, f]);
    }
    return failures;
  }
  // Integers in tenths. Neither route uses rounded intermediate probabilities.
  function mixture(p, u, v) {
    const red = [9, 3, 6, 1];
    const weights = [p*u, p*(10-u), (10-p)*v, (10-p)*(10-v)];
    const group1 = u*red[0] + (10-u)*red[1];
    const group2 = v*red[2] + (10-v)*red[3];
    return { weights, group1, group2, inside: p*group1+(10-p)*group2,
      outside: weights.reduce((sum, w, i) => sum + w*red[i], 0) };
  }
  const clean = s => s.normalize('NFKC').trim().replace(/−/g, '-');
  // Each entry is one word. In particular [] and [[]] must stay distinct.
  function readWords(raw) {
    const s = clean(raw).toLowerCase().replace(/【/g,'[').replace(/】/g,']').replace(/、/g,',');
    const list = s.replace(/\s/g,'');
    if (list === '[]') return [];
    if (list.startsWith('[[')) {
      if (!list.endsWith(']]')) return null;
      const parts = list.slice(2,-2).split('],[');
      if (!parts.every(p => !p || /^[a-c](?:,[a-c])*$/.test(p))) return null;
      return parts.map(p => p ? p.split(',') : []);
    }
    const words = s.split(/\s*\|\s*|\s+/);
    if (!words.every(p => /^(?:[a-c]+|0|\[\])$/.test(p))) return null;
    return words.map(p => p === '0' || p === '[]' ? [] : p.split(''));
  }
  function checkMiddle(rawInner, rawOuter) {
    const a = readWords(rawInner), b = readWords(rawOuter);
    const {inner, outer, viaInner} = paths(practice);
    const same = (x,y) => JSON.stringify(x) === JSON.stringify(y);
    if (!a || !b) return [false, (!a ? '第一' : '第二')+'格的格式还读不出来。每个词内部连写，词与词用空格分开，空词写 0。也可以写完整的两层方括号。'];
    if (same(a,outer) && same(b,inner)) return [false,'两张表写对了，顺序颠倒了。T 在左时，最外层的组仍在，每组各拼出一个词。'];
    for (const [actual, expected, isInner] of [[a,inner,true],[b,outer,false]]) {
      if (same(actual,expected)) continue;
      const clue = isInner ? '第一格' : '第一格正确。第二格';
      if (same(actual,[viaInner])) return [false,clue+'已经拼到底了。退回一步，保留中间的分词。'];
      if (!same(mu(actual),viaInner)) return [false,clue+'的字母或次序变了。遮住所有括号比较输入和答案，别漏掉末尾重复的 a。'];
      if (isInner && !actual.some(w=>!w.length)) return [false,clue+'漏了空词。中间那一组没有词，拼完仍要为这一组写一个空词。'];
      if (!isInner && actual.some(w=>!w.length)) return [false,clue+'多出了空词。空组里没有可抄的词，只有含一个空词的组才会贡献一个空词。'];
      return [false,clue+(isInner ? '要让每一组对应一个词。第一组里的 a 和 b 需要放在一起。' : '要保留每个短词原来的边界。第一组有两个单字母词，末组只有一个双字母词。')];
    }
    return [true,'两张中间表都对。第一张的三项来自三个组，第二张的三项来自三个词。再拼一次，两边都得到 [a,b,c,a]。'];
  }
  function checkSubstitution(raw, final) {
    const f=()=>['q','p','q','r'], g=y=>({p:[],q:['a','c'],r:['b']})[y];
    const expected = mapList(g)(f()), result = kleisli(g,f)();
    const words = readWords(raw);
    if (!words) return [false,'第一格写两层列表，或用空格分词、0 代写空词。这里只会出现 a、b、c。'];
    if (words.length===1 && words[0].join('')===result.join('')) return [false,'第一格提前做了拼接。T(g) 只逐项替换，先把各个词分开。'];
    if (words.length!==expected.length) {
      if (!words.some(w=>!w.length)) return [false,'第一格还要保留 p 的位置。g(p) 虽然是空词，仍然占一项。'];
      return [false,'第一格应当有四项。q 出现两次，每次都要替换。'];
    }
    const mismatch = words.findIndex((w,i)=>w.join('')!==expected[i].join(''));
    if (mismatch>=0) return [false,'检查第一格第 '+(mismatch+1)+' 项。这个位置的原字母是 '+f()[mismatch]+'，把它换成 g 给出的整个词。'];
    const s = clean(final).toLowerCase().replace(/\s/g,'');
    if (s.includes('0') || s.includes('[]') || s.includes('[[')) return [false,'第一格正确。最后只读字母，空词不再占位置，也不保留分组。'];
    const word = /^\[[a-c](?:,[a-c])*\]$/.test(s) ? s.slice(1,-1).replaceAll(',','') : s;
    if (word!==result.join('')) return [false,'第一格正确。再从左到右读出所有字母，两次 q 的像都不能丢。'];
    return [true,'两步都对。T(g) 保留四个位置，拼接后第二个词贡献零个字母，最终得到五个字母 acacb。'];
  }
  function numeric(s) {
    const n = clean(s);
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n) ? Number(n) : NaN;
  }
  const math = { trees, rotations, op, show, evaluate, samples, practice, readWords, checkMiddle, checkSubstitution, paths, mu, eta, reverseMu, mapList, kleisli,
    cases, walk, substitutionPaths, labels, star, compare, witnesses, mixture, clean, numeric };
  if (typeof module !== 'undefined' && module.exports) module.exports = math;
  else scope.MonadMath = math;
})(globalThis);
