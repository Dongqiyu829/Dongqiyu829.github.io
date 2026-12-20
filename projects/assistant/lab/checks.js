/* Check two public calculator outputs offline. No network, I/O or dependencies. */
(function (root, make) {
  "use strict";
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MathChecks = api;
})(globalThis, function () {
  "use strict";
  function requireThat(ok, what) {
    if (!ok) throw new Error(what);
  }
  function vec(a, lo, hi) {
    return Array.isArray(a) && a.length === 3 &&
      Array.from(a).every(x => Number.isInteger(x) && lo <= x && x <= hi);
  }

  // The fixture is an orthogonal loading problem with 24 identical side-5 cubes.
  // Lower corners in the same half-open 5 x 5 x 5 cell would force overlap.
  // At most one cube per cell, and the regular grid reaches this bound.
  function packing(d, xyz) {
    requireThat(vec(d, 5, 16) && Array.isArray(xyz) && xyz.length <= 24, "box domain");
    const slots = d.map(x => Math.floor(x / 5));
    const capacity = slots.reduce((a, b) => a * b, 1);
    const optimum = Math.min(capacity, 24);
    const volumeBound = Math.floor(d[0] * d[1] * d[2] / 125);
    for (let i = 0; i < xyz.length; i++) {
      const p = xyz[i];
      requireThat(vec(p, 0, 11) && p.every((v, j) => v + 5 <= d[j]), "outside");
      for (let k = 0; k < i; k++) {
        requireThat(p.some((v, j) => Math.abs(v - xyz[k][j]) >= 5), "overlap");
      }
    }
    return { slots, capacity, optimum, volumeBound, count: xyz.length, exact: xyz.length === optimum };
  }
  function braid(n, word) {
    requireThat(Number.isInteger(n) && n >= 2 && n <= 5 && Array.isArray(word) &&
      word.length <= 10 && Array.from(word).every(i => Number.isInteger(i) && Math.abs(i) > 0 &&
      Math.abs(i) < n), "braid domain");
    const permutation = Array.from({ length: n }, (_, i) => i);
    let writhe = 0;
    for (const a of word) {
      const i = Math.abs(a) - 1;
      [permutation[i], permutation[i + 1]] = [permutation[i + 1], permutation[i]];
      writhe += Math.sign(a);
    }
    let components = 0;
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      if (seen.has(i)) continue;
      components++;
      for (let j = i; !seen.has(j); j = permutation[j]) seen.add(j);
    }
    // Enumerate all smoothings independently. Every layer has n endpoints.
    // Use connected components of the closed diagram, without a TL product table.
    const result = new Map();
    const states = 1 << word.length;
    for (let mask = 0; mask < states; mask++) {
      const parent = Array.from({ length: n * (word.length + 1) }, (_, i) => i);
      let loops = parent.length, power = -2 * writhe, sign = 1;
      function find(i) {
        while (i !== parent[i]) i = parent[i];
        return i;
      }
      function join(i, j) {
        i = find(i);
        j = find(j);
        if (i !== j) { parent[i] = j; loops--; }
      }
      for (let r = 0; r < word.length; r++) {
        const top = r * n, bottom = top + n;
        const k = Math.abs(word[r]) - 1, turn = mask & (1 << r);
        if (turn) {
          // -E_k joins the top two together and the bottom two together.
          sign = -sign;
          join(top + k, top + k + 1);
          join(bottom + k, bottom + k + 1);
        } else {
          power += Math.sign(word[r]); // q^(+1 or -1) times the identity
        }
        for (let j = 0; j < n; j++) {
          if (!turn || (j !== k && j !== k + 1)) join(top + j, bottom + j);
        }
      }
      for (let i = 0; i < n; i++) join(i, word.length * n + i);
      // Reduced convention. One loop contributes 1. Expand (q + q^-1)^(loops - 1).
      let binomial = 1;
      for (let j = 0; j < loops; j++) {
        const exponent = power + loops - 1 - 2 * j;
        const coefficient = (result.get(exponent) || 0) + sign * binomial;
        requireThat(Number.isSafeInteger(coefficient), "coefficient");
        if (coefficient) result.set(exponent, coefficient);
        else result.delete(exponent);
        binomial = binomial * (loops - 1 - j) / (j + 1);
      }
    }
    const terms = [...result.entries()].sort((a, b) => b[0] - a[0]);
    requireThat(terms.reduce((s, x) => s + x[1], 0) === 2 ** (components - 1), "P2(1)");
    return { components, permutation: permutation.map(x => x + 1), terms, states, writhe };
  }
  function variations(n, w) {
    return [
      [n, w.slice()], [n, w.map(x => -x)], [n, [...w, n - 1, 1 - n]],
      [n, [1 - n, ...w, n - 1]], [n + 1, [...w, n]], [n + 1, [...w, -n]]
    ];
  }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function checkAll(samples) {
    let boxCount = 0, optima = 0, volumeGaps = 0, braidCount = 0, relations = 0, stateCount = 0;
    const words = new Set();
    for (let a = 5; a <= 16; a++) for (let b = a; b <= 16; b++) for (let c = b; c <= 16; c++) {
      const [d, xyz] = samples.boxes[boxCount++];
      requireThat(same(d, [a, b, c]), "missing container");
      const r = packing(d, xyz);
      if (r.exact) optima++;
      if (Math.min(24, r.volumeBound) > r.optimum) volumeGaps++;
    }
    requireThat(samples.boxes.length === boxCount && samples.braids.length === 72, "sample count");
    for (let i = 0; i < samples.braids.length; i += 6) {
      const [n, w, reference] = samples.braids[i];
      const base = braid(n, w);
      for (const [j, form] of variations(n, w).entries()) {
        const [m, word, coefficients] = samples.braids[i + j];
        requireThat(same([m, word], form), "transformation");
        words.add(JSON.stringify(form));
        const r = braid(m, word);
        requireThat(same(r.terms, coefficients), "polynomial");
        requireThat(r.components === base.components, "link components");
        const expected = j === 1 ? reference.map(([k, v]) => [-k, v]).reverse() : reference;
        requireThat(same(r.terms, expected), "invariant relation");
        if (j > 0) relations++;
        stateCount += r.states;
        braidCount++;
      }
    }
    requireThat(words.size === braidCount, "duplicate input");
    return { boxCount, optima, volumeGaps, braidCount, relations, stateCount };
  }
  return Object.freeze({ packing, braid, same, variations, checkAll });
});
