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
    [[],[[]]]
  ];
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
  function numeric(s) {
    const n = clean(s);
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n) ? Number(n) : NaN;
  }
  const math = { trees, rotations, op, show, evaluate, samples, paths, mu, eta, reverseMu, mapList, kleisli,
    cases, walk, labels, star, compare, witnesses, mixture, clean, numeric };
  if (typeof module !== 'undefined' && module.exports) module.exports = math;
  else scope.MonadMath = math;
})(globalThis);
