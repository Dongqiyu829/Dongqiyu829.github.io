// All steps are ordinary HTML first. JS only controls which ones are shown.
document.querySelectorAll('[data-walk]').forEach(walk => {
  const rows = [...walk.querySelectorAll('li')];
  const prev = walk.querySelector('[data-prev]');
  const next = walk.querySelector('[data-next]');
  const all = walk.querySelector('[data-all]');
  const position = walk.querySelector('[data-position]');
  let step = 0;
  let expanded = false;
  const figures = window.CourseWalk;
  const key = Number(walk.dataset.figure);
  const plate = document.createElement("figure");
  plate.className = "walk-plate";
  if (figures && key) {
    walk.querySelector("ol").before(plate);
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "回到开头";
    reset.dataset.restartWalk = "";
    reset.addEventListener("click", () => { step = 0; expanded = false; update(); });
    position.before(reset);
  }
  function update() {
    rows.forEach((row, i) => { row.hidden = !expanded && i !== step; });
    position.textContent = expanded ? '共 ' + rows.length + ' 步' : (step + 1) + ' / ' + rows.length;
    prev.disabled = expanded || step === 0;
    next.disabled = expanded || step === rows.length - 1;
    all.textContent = expanded ? '逐步看' : '看全部';
    all.setAttribute('aria-pressed', String(expanded));
    if (figures && key) {
      plate.hidden = expanded;
      if (!expanded) figures.render(plate, figures.picture(key, step));
      rows.forEach((row, i) => {
        // Keep every step with its own illustration in the side-by-side reading mode.
        let pic = row.querySelector(".walk-plate");
        if (expanded && !pic) {
          pic = document.createElement("figure");
          pic.className = "walk-plate";
          figures.render(pic, figures.picture(key, i));
          row.append(pic);
        }
        if (pic) pic.hidden = !expanded;
      });
    }
  }
  prev.addEventListener('click', () => { step--; update(); });
  next.addEventListener('click', () => { step++; update(); });
  all.addEventListener('click', () => { expanded = !expanded; update(); });
  update();
  walk.querySelector('[data-controls]').hidden = false;
});


// One changeable input, with all original numbers still available in the lesson.
const examples = {
  rank: {
    label: '在原数组中找第几小？', min: 1, max: 7, value: 6,
    run(k) {
      if (k <= 3) return '留左堆 [1,2,3]，名次仍为 ' + k + '，答案 ' + k + '。';
      if (k <= 5) return '第 4、5 名都在中堆，直接返回 4。';
      return '留右堆 [7,9]，新名次 ' + k + '−5=' + (k-5) + '，答案 ' + (k===6 ? 7 : 9) + '。';
    }
  },
  profit: {
    label: '改一改 C 的收益（元）', min: 1, max: 9, value: 7,
    run(c) {
      const plan = c===4 ? 'A、B、D 与 C、D 并列' : (c<4 ? '选 A、B、D' : '选 C、D');
      return 'F[3] = max(4, ' + c + ') = ' + Math.max(4,c) + '。再接 D，合计 ' + (3+Math.max(4,c)) + ' 元。' + plan + '。';
    }
  },
  distance: {
    label: '改一改 b→a 的边权', min: 0, max: 6, value: 2,
    run(w) {
      const plan = w===3 ? '两条走法同长' : (w<3 ? '走 s→b→a→t' : '走 s→a→t');
      return 'a 的候选距离 min(4, 1+' + w + ') = ' + Math.min(4,1+w) + '。' + plan + '，到 t 最短为 ' + (1+Math.min(4,1+w)) + '。';
    }
  },
  compare: {
    label: '第 1 小的数与第几小的数比较？', min: 2, max: 5, value: 3,
    run(j) {
      return '第 1 到第 ' + j + ' 名里，当且仅当最先当主元的是任一端点，两端才会直接比较，概率 2/' + j + '。' + (j===2 ? '相邻名次一定直接比较。' : '先选到中间任何一个都会把它们分开。');
    }
  }
};
document.querySelectorAll('[data-change]').forEach(box => {
  const example = examples[box.dataset.change];
  const input = box.querySelector('input');
  const output = box.querySelector('output');
  const result = box.querySelector('[data-result]');
  const plate = document.createElement("figure");
  plate.className = "walk-plate";
  if (window.CourseWalk) result.before(plate);
  function update() {
    output.value = input.value;
    if (window.CourseWalk) {
      window.CourseWalk.render(plate, window.CourseWalk.variable(box.dataset.change, input.valueAsNumber));
    }
    result.textContent = example.run(input.valueAsNumber);
  }
  box.querySelector('label').textContent = example.label;
  input.min = example.min;
  input.max = example.max;
  input.value = example.value;
  input.addEventListener('input', update);
  box.querySelector('button').addEventListener('click', () => { input.value=example.value; update(); });
  update();
  box.hidden = false;
});
