(function (root) {
  "use strict";

  const POLYNOMIALS = {
    unknot: { name: "平凡结 U", display: "1", terms: [[1, 0]] },
    positive: { name: "三叶结 J₊", display: "x² + x⁶ − x⁸", terms: [[1, 2], [1, 6], [-1, 8]] },
    negative: { name: "镜像三叶结 J₋", display: "x⁻² + x⁻⁶ − x⁻⁸", terms: [[1, -2], [1, -6], [-1, -8]] }
  };

  const STUDY_KEYS = ["terms", "derivative", "detector", "correction", "product", "comprehensive"];
  const STORAGE_KEY = "knot-second-order-study-v2";

  const PRODUCT_STEPS = [
    { title: "1. 先收集在 x=1 的数据", html: "<p><span class=\"math\">δ=−(x+x⁻¹)</span>，所以 <span class=\"math\">δ(1)=−2, δ′(1)=0, δ″(1)=−2</span>。</p><p>当 <span class=\"math\">lk(M)=0</span> 时，<span class=\"math\">f<sub>M</sub>(1)=−2, f′<sub>M</sub>(1)=0</span>。</p>" },
    { title: "2. 完整展开 (δf<sub>M</sub>)″", html: "<p><span class=\"math\">(δf<sub>M</sub>)″=δ″f<sub>M</sub>+2δ′f′<sub>M</sub>+δf″<sub>M</sub></span>。</p><p>代入 1：<span class=\"math\">(−2)(−2)+2·0·0+(−2)f″<sub>M</sub>=4−2f″<sub>M</sub></span>。中间项写出来后才因 0 消失。</p>" },
    { title: "3. 用校正公式替换 f″<sub>M</sub>", html: "<p>在 <span class=\"math\">lk=0</span> 时，校正公式给 <span class=\"math\">f″<sub>M</sub>=−2−2(a+b)</span>。</p><p>因此 <span class=\"math\">(δf<sub>M</sub>)″=4−2[−2−2(a+b)]=8+4(a+b)</span>。</p>" },
    { title: "4. 单独算清 (δ²)″(1)=8", html: "<p><span class=\"math\">δ²=(x+x⁻¹)²=x²+2+x⁻²</span>。</p><p>所以 <span class=\"math\">(δ²)′(1)=2−2=0</span>，<span class=\"math\">(δ²)″(1)=2+6=8</span>。其中 6 来自 <span class=\"math\">x⁻²</span> 的二阶贡献。</p>" },
    { title: "5. 完整展开 (δ²p)″", html: "<p><span class=\"math\">(δ²p)″=(δ²)″p+2(δ²)′p′+δ²p″</span>。</p><p>用 <span class=\"math\">p(1)=1,p′(1)=0,p″(1)=a+b,δ²(1)=4</span>：<span class=\"math\">8·1+2·0·0+4(a+b)=8+4(a+b)</span>。</p>" },
    { title: "6. 合并两部分", html: "<p><span class=\"math\">S″<sub>M</sub>=(δf<sub>M</sub>)″+(δ²p)″</span></p><p><span class=\"math\">=[8+4(a+b)]+[8+4(a+b)]=16+8(a+b)</span>。</p><p><strong>现在每个 8、每个交叉项消失的原因都有出处。</strong></p>" }
  ];

  function evaluateAtOne(terms, order) {
    return terms.reduce(function (sum, term) {
      const coefficient = term[0]; const exponent = term[1];
      if (order === 0) return sum + coefficient;
      if (order === 1) return sum + coefficient * exponent;
      if (order === 2) return sum + coefficient * exponent * (exponent - 1);
      throw new Error("Only derivative orders 0, 1, and 2 are supported.");
    }, 0);
  }

  function correctionLab(k) {
    const deltaSecond = -48 * k - 18; const squareCorrection = 24 * (2 * k + 1); const linearCorrection = -6;
    return { k, deltaSecond, squareCorrection, linearCorrection, total: deltaSecond + squareCorrection + linearCorrection };
  }

  function finalInvariant(a, b) { return 16 + 8 * (a + b); }

  function checkDerivativePractice(first, second) {
    if (!Number.isFinite(first) || !Number.isFinite(second)) return { correct: false, reason: "missing" };
    if (first !== -10) return { correct: false, reason: "first" };
    if (second !== 12) return { correct: false, reason: "second" };
    return { correct: true, reason: "correct" };
  }

  function checkComprehensive(values) {
    const numericKeys = ["a", "b", "s", "difference"];
    if (numericKeys.some(function (key) { return !Number.isFinite(values[key]); }) || !values.conclusion) return { correct: false, reason: "missing" };
    if (values.a !== -24) return { correct: false, reason: "a" };
    if (values.b !== 0) return { correct: false, reason: "b" };
    if (values.s !== -176) return { correct: false, reason: "s" };
    if (values.difference !== -192) return { correct: false, reason: "difference" };
    if (values.conclusion !== "different-polynomial") return { correct: false, reason: "conclusion" };
    return { correct: true, reason: "correct" };
  }

  function formatSigned(n) { return n < 0 ? "−" + Math.abs(n) : String(n); }

  function setFeedback(element, correct, message) {
    element.textContent = message; element.className = "feedback " + (correct ? "correct" : "incorrect"); element.dataset.result = correct ? "correct" : "incorrect";
  }

  function clearFeedback(element) { element.textContent = ""; element.className = "feedback"; delete element.dataset.result; }

  function createProgressTracker(doc) {
    const completed = new Set();
    const count = doc.querySelector("[data-study-progress]");
    const bar = doc.querySelector("[data-progress-bar]");
    const note = doc.querySelector("[data-progress-note]");
    const reset = doc.querySelector("[data-reset-progress]");
    const links = doc.querySelector("[data-progress-links]");
    let unavailable = false;
    function read() {
      try {
        const record = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || "[]");
        if (Array.isArray(record)) return record;
      } catch (_) { /* Keep exercises usable without storage. */ }
      unavailable = true;
      return [];
    }
    function update(keys) {
      completed.clear();
      for (const key of keys) if (STUDY_KEYS.includes(key)) completed.add(key);
    }
    update(read());
    function render() {
      if (count) count.textContent = completed.size + " / " + STUDY_KEYS.length;
      if (bar) bar.style.width = (completed.size / STUDY_KEYS.length * 100) + "%";
      if (note) note.textContent = unavailable ? "本页可以作答，记录暂时无法保存到设备。" :
        completed.size === STUDY_KEYS.length ? "六项都已记录。下次可从八字结换题开始。" : "点题号直接前往。只记录核对通过的题，不限制阅读。";
      if (links) {
        const names = ["条件","求导","推论","校正","乘积","综合"];
        const ids = ["terms-check","derivative-practice","detector-check","correction-practice","product-check","comprehensive-practice"];
        links.replaceChildren();
        STUDY_KEYS.forEach((key,i)=>{
          const a=doc.createElement("a");
          const done=completed.has(key);
          a.setAttribute("href","#"+ids[i]);
          a.textContent=(i+1)+" "+names[i]+(done?" ✓":"");
          a.setAttribute("aria-label","第 "+(i+1)+" 题，"+names[i]+(done?"，已记录":"，未记录"));
          if (done) a.className="recorded";
          links.append(a);
        });
      }
    }
    function save(clear=false) {
      const previous=read();
      if (!clear) update([...previous,...completed]);
      const other=previous.filter(key=>!STUDY_KEYS.includes(key));
      if (!unavailable) {
        try { root.localStorage.setItem(STORAGE_KEY,JSON.stringify([...other,...completed])); }
        catch (_) { unavailable=true; }
      }
      render();
    }
    function mark(key) {
      if (!STUDY_KEYS.includes(key) || completed.has(key)) return;
      completed.add(key);
      save();
    }
    if (reset) reset.addEventListener("click",()=>{
      if (completed.size && root.confirm("清除这六道题的完成记录？页面里已填的答案会保留。")) {
        completed.clear();
        save(true);
      }
    });
    root.addEventListener("storage", event=>{
      if (!unavailable && (event.key===STORAGE_KEY || event.key===null)) { update(read()); render(); }
    });
    render();
    if (count) count.closest(".progress-card").hidden=false;
    return { mark };
  }

  function initDerivativeLab(doc) {
    const lab = doc.querySelector("[data-derivative-lab]"); if (!lab) return;
    const buttons = Array.from(lab.querySelectorAll("[data-poly]")); const name = lab.querySelector("[data-poly-name]"); const formula = lab.querySelector("[data-poly-formula]"); const body = lab.querySelector("[data-term-body]"); const result = lab.querySelector("[data-derivative-result]");
    function render(key) {
      const polynomial = POLYNOMIALS[key]; buttons.forEach(function (button) { button.setAttribute("aria-pressed", String(button.dataset.poly === key)); }); name.textContent = polynomial.name; formula.textContent = "f(x) = " + polynomial.display;
      body.innerHTML = polynomial.terms.map(function (term) { const c = term[0]; const n = term[1]; return "<tr><td>" + formatSigned(c) + " · x<sup>" + formatSigned(n) + "</sup></td><td>" + formatSigned(c * n) + "</td><td>" + formatSigned(c * n * (n - 1)) + "</td></tr>"; }).join("");
      const first = evaluateAtOne(polynomial.terms, 1); const second = evaluateAtOne(polynomial.terms, 2);
      result.innerHTML = "<strong>合计：</strong> f′(1) = " + formatSigned(first) + "；f″(1) = " + formatSigned(second) + (key === "unknot" ? "。" : "。注意：两种手性的二阶值相同，不表示多项式相同。");
    }
    buttons.forEach(function (button) { button.addEventListener("click", function () { render(button.dataset.poly); }); }); render("unknot");
  }

  function readNumber(field) {
    const raw = field.value.normalize("NFKC").replace(/−/g, "-").trim();
    return raw.length <= 16 && /^[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(raw) ? Number(raw) : NaN;
  }

  // Positive means that the shorter turn from over to under is counterclockwise.
  // SVG y increases downwards. The two circles have radius 80, centre separation 96.
  function crossingModel(left = 1, right = 1, swap = false) {
    function crossing(top, leftOver) {
      const dy = top ? -64 : 64;
      const tangent = (name, dx, dir) => {
        const x = -dy * dir, y = dx * dir;
        const arrow = y > 0 ? (x > 0 ? "↘" : "↙") : (x > 0 ? "↗" : "↖");
        return {name, x, y, arrow};
      };
      const l = tangent("左圈", 48, left), r = tangent("右圈", -48, right);
      const [over, under] = leftOver ? [l,r] : [r,l];
      const sign = Math.sign(over.y * under.x - over.x * under.y);
      return {over, under, sign, leftOver, top};
    }
    const a = crossing(true, !swap), b = crossing(false, false);
    return {a, b, lk:(a.sign+b.sign)/2};
  }

  function initCrossings(doc) {
    const lab = doc.querySelector("[data-crossing-lab]");
    if (!lab) return;
    const at = name => lab.querySelector(name);
    const form = at("form"), feedback = at("[data-cross-feedback]");
    const fields = [at('[data-cross-sign="a"]'),at('[data-cross-sign="b"]'),at("[data-cross-lk]")];
    let left = 1, right = 1, swap = false, current;
    const signed = n => n > 0 ? "+" + n : formatSigned(n);
    const turn = p => p.over.arrow + " 转到 " + p.under.arrow;
    const reason = p => turn(p) + (p.sign > 0 ? " 逆时针，记 +1。" : " 顺时针，记 −1。");
    const read = p => p.over.name + p.over.arrow + " 在上，" + p.under.name + p.under.arrow + " 在下";
    const parts = p => p.name + p.arrow;
    function draw() {
      const {a,b} = current;
      function point(cx,angle) {
        return (cx+80*Math.cos(angle)).toFixed(3)+" "+(110+80*Math.sin(angle)).toFixed(3);
      }
      function bridge(p) {
        const cx = p.leftOver ? 102 : 198;
        const angle = Math.atan2(p.top ? -64 : 64,150-cx);
        const arc = "M"+point(cx,angle-.24)+" A80 80 0 0 1 "+point(cx,angle+.24);
        return '<path d="'+arc+'" class="crossing-gap"/><path d="'+arc+'" class="rope'+(p.leftOver?"":" alt")+'"/>';
      }
      function tip(isLeft, top) {
        const cx=isLeft?102:198;
        const dir=isLeft?left:right;
        const angle=Math.atan2(top?-64:64,150-cx)+(top?-1:1)*(isLeft?1:-1)*.39;
        return '<path class="ring-tip'+(isLeft?'':' alt')+'" d="M10 0 L-8 -9 L-8 9 Z" transform="translate('+
          point(cx,angle)+') rotate('+(angle*180/Math.PI+dir*90)+')"/>';
      }
      const desc = "上面 A，"+read(a)+"。下面 B，"+read(b)+"。";
      at("[data-crossing-picture]").innerHTML =
        '<svg viewBox="0 0 300 220" role="img" aria-label="'+desc+'">'+
        '<circle class="rope" cx="102" cy="110" r="80"/>'+
        '<circle class="rope alt" cx="198" cy="110" r="80"/>'+
        bridge(a)+bridge(b)+tip(true,true)+tip(true,false)+tip(false,true)+tip(false,false)+
        '<text x="150" y="24">A</text><text x="150" y="209">B</text></svg>';
    }
    function update() {
      current=crossingModel(left,right,swap);
      const {a,b,lk}=current;
      form.reset();
      clearFeedback(feedback);
      lab.querySelectorAll("details").forEach(d=>d.open=false);
      const orientation = dir => dir===1 ? "顺时针" : "逆时针";
      at("[data-crossing-state]").textContent = "左圈"+orientation(left)+"，右圈"+orientation(right)+"。A 的上方是"+a.over.name+"，B 的上方是"+b.over.name+"。";
      at("[data-cross-help]").textContent = "A 处从 "+parts(a.over)+" 转向 "+parts(a.under)+"。B 处从 "+parts(b.over)+" 转向 "+parts(b.under)+"。请分别取小于半圈的转角。";
      at("[data-cross-answer]").textContent = "A 从 "+reason(a)+"B 从 "+reason(b)+"lk = [("+signed(a.sign)+") + ("+signed(b.sign)+")] ÷ 2 = "+formatSigned(lk)+"。";
      draw();
    }
    const actions={
      one(){left*=-1;},
      both(){left*=-1;right*=-1;},
      switch(){swap=!swap;},
      reset(){left=right=1;swap=false;}
    };
    lab.querySelectorAll("[data-cross-action]").forEach(button=>{
      button.addEventListener("click",()=>{actions[button.dataset.crossAction](); update();});
    });
    form.addEventListener("input",()=>clearFeedback(feedback));
    form.addEventListener("submit",e=>{
      e.preventDefault();
      const {a,b,lk}=current;
      const warn = msg=>setFeedback(feedback,false,msg);
      if (!fields[0].value || !fields[1].value) return warn("先给 A 和 B 各选一个符号。断开的一段在下方。");
      if (+fields[0].value!==a.sign) return warn("再看 A。从上方的 "+reason(a));
      if (+fields[1].value!==b.sign) return warn("A 判对了。B 处从 "+reason(b));
      const value=readNumber(fields[2]);
      if (!Number.isFinite(value)) return warn("两个符号都对。请填入缠绕数，即使抵消也请写 0。");
      if (value!==lk) return warn("两个符号都对。先算带符号的和 "+formatSigned(a.sign+b.sign)+"，再除以 2。");
      setFeedback(feedback,true,"正确。"+at("[data-cross-answer]").textContent+(swap?"现在右圈在两处都从上方经过，可以把它整体抬离。":"试试只换 A，估计 lk 会增加还是减少。"));
    });
    update();
    lab.hidden=false;
  }

  function initIndependent(doc,progress) {
    for (const card of doc.querySelectorAll("[data-knot-case]")) {
      const form=card.querySelector("form"), feedback=form.querySelector("[role=status]");
      const fields=form.querySelectorAll("input");
      const correction=card.dataset.knotCase==="correction";
      const clear=()=>clearFeedback(feedback);
      form.addEventListener("input",clear);
      form.addEventListener("reset",()=>{
        clear();
        card.querySelectorAll("details").forEach(d=>d.open=false);
        fields[0].focus();
      });
      form.addEventListener("submit",e=>{
        e.preventDefault();
        const a=readNumber(fields[0]), b=readNumber(fields[1]);
        const warn=msg=>setFeedback(feedback,false,msg);
        if (!Number.isFinite(a)||!Number.isFinite(b)) return warn("请填写两个数。负号可用 − 或 -，零要写 0。");
        if (correction) {
          const {deltaSecond,squareCorrection,linearCorrection}=correctionLab(5);
          if (a!==deltaSecond) return warn("先算 Δf″。k 指换叉前的 5，代入 −48k−18，两个负号都要保留。");
          if (b!==squareCorrection+linearCorrection) return warn("第一格正确。第二格要做差，24(6²−5²) 还要减去 6(6−5)。");
          progress.mark("correction");
          setFeedback(feedback,true,"正确。−258 与 +258 相消，f″+C 保持不变。反向换叉时，这两个变化量同时变号。");
        } else {
          const claim=form.querySelector("select").value;
          const second=evaluateAtOne([[1,4],[-1,2],[1,0],[-1,-2],[1,-4]],2);
          if (a!==second) return warn("检查倒数两项。−x⁻² 给 −6，x⁻⁴ 给 20。前两项还要算 4×3 和 −2×1。");
          if (b!==finalInvariant(-24,second)) return warn("八字结算对了。三叶结的二阶值是 −24。把两项先相加，再乘 8，最后加 16。");
          if (!claim) return warn("数值算对了。请选出单靠二阶值能作出的判断。");
          if (claim==="equal") return warn("加上 (x−1)³ 不改变 1 处的二阶值。相同的二阶值还不足以断定多项式相同。");
          if (claim==="different") return warn("知道分量不同，并不能保证这个检测量能分辨它们。你算出的 16 与对照值相同。");
          setFeedback(feedback,true,"正确。−24 和 24 相消。二阶检测这次没有区分出两个候选，若想比较 S 还得找别的证据。");
        }
      });
      form.hidden=false;
    }
  }

  function initDerivativePractice(doc, progress) {
    const box = doc.querySelector("[data-derivative-practice]"); if (!box) return;
    const first = box.querySelector("[data-derivative-first]"); const second = box.querySelector("[data-derivative-second]"); const feedback = box.querySelector("[data-derivative-feedback]");
    box.addEventListener("input", () => clearFeedback(feedback));
    box.querySelector("[data-check-derivative]").addEventListener("click", function () {
      const outcome = checkDerivativePractice(readNumber(first), readNumber(second));
      const messages = { missing: "请在两格里填写数字，负号可用 - 或 −。建议把每个单项式的一阶、二阶贡献分别写在纸上，再求和。", first: "一阶还不对。2x⁻³ 的贡献是 2·(−3)=−6，−x⁴ 的贡献是 −4，常数贡献 0；请把三项相加后再试。", second: "一阶已经对了，二阶还需检查。负幂项用 2·(−3)·(−4)=24；−x⁴ 的贡献是 −4·3=−12。不要把 n(n−1) 写成 n²。", correct: "正确：g′(1)=−10，g″(1)=12。你已正确处理负幂、负系数和常数项。" };
      setFeedback(feedback, outcome.correct, messages[outcome.reason]); if (outcome.correct) progress.mark("derivative");
    });
    box.querySelector("[data-reset-derivative]").addEventListener("click", function () { first.value = ""; second.value = ""; clearFeedback(feedback); first.focus(); });
  }

  function initCorrectionLab(doc) {
    const lab = doc.querySelector("[data-correction-lab]"); if (!lab) return;
    const slider = lab.querySelector("[data-k-slider]"); const value = lab.querySelector("[data-k-value]"); const raw = lab.querySelector("[data-raw-change]"); const square = lab.querySelector("[data-square-change]"); const linear = lab.querySelector("[data-linear-change]"); const total = lab.querySelector("[data-total-change]"); const coverage = lab.querySelector("[data-correction-coverage]"); const viewed = new Set([0]);
    function render(fromInput) {
      const data = correctionLab(Number(slider.value)); value.textContent = "k = " + data.k; raw.textContent = formatSigned(data.deltaSecond); square.textContent = formatSigned(data.squareCorrection); linear.textContent = formatSigned(data.linearCorrection); total.textContent = formatSigned(data.total);
      if (fromInput && [-1, 0, 1].includes(data.k)) viewed.add(data.k); if (coverage) coverage.textContent = "关键值 k=−1,0,1 已查看 " + viewed.size + " / 3。";
    }
    slider.addEventListener("input", function () { render(true); }); render(false);
  }

  function initStepper(doc) {
    const stepper = doc.querySelector("[data-product-stepper]"); if (!stepper) return;
    const stage = stepper.querySelector("[data-step-stage]"); const previous = stepper.querySelector("[data-step-prev]"); const next = stepper.querySelector("[data-step-next]"); const reset = stepper.querySelector("[data-step-reset]"); const count = stepper.querySelector("[data-step-count]"); let index = 0;
    function render() { const step = PRODUCT_STEPS[index]; stage.innerHTML = "<h3>" + step.title + "</h3>" + step.html; count.textContent = "第 " + (index + 1) + " / " + PRODUCT_STEPS.length + " 步"; previous.disabled = index === 0; next.disabled = index === PRODUCT_STEPS.length - 1; }
    previous.addEventListener("click", function () { if (index > 0) { index -= 1; render(); } }); next.addEventListener("click", function () { if (index < PRODUCT_STEPS.length - 1) { index += 1; render(); } }); reset.addEventListener("click", function () { index = 0; render(); stage.focus(); }); render();
  }

  function initQuizzes(doc, progress) {
    Array.from(doc.querySelectorAll("[data-quiz]")).forEach(function (quiz) {
      const output = quiz.querySelector("[data-feedback]");
      Array.from(quiz.querySelectorAll("button[data-answer]")).forEach(function (button) { button.addEventListener("click", function () { const correct = button.dataset.answer === "correct"; setFeedback(output, correct, button.dataset.message); if (correct && quiz.dataset.progressKey) progress.mark(quiz.dataset.progressKey); }); });
    });
  }

  function initFinalCalculator(doc) {
    const calc = doc.querySelector("[data-final-calculator]"); if (!calc) return;
    const buttons = Array.from(calc.querySelectorAll("[data-components]")); const aOut = calc.querySelector("[data-a]"); const bOut = calc.querySelector("[data-b]"); const sumOut = calc.querySelector("[data-sum]"); const resultOut = calc.querySelector("[data-final-result]");
    function render(value) { const pair = value.split(",").map(Number); const answer = finalInvariant(pair[0], pair[1]); buttons.forEach(function (button) { button.setAttribute("aria-pressed", String(button.dataset.components === value)); }); aOut.textContent = formatSigned(pair[0]); bOut.textContent = formatSigned(pair[1]); sumOut.textContent = formatSigned(pair[0] + pair[1]); resultOut.textContent = formatSigned(answer); }
    buttons.forEach(function (button) { button.addEventListener("click", function () { render(button.dataset.components); }); }); render("0,0");
  }

  function initComprehensive(doc, progress) {
    const box = doc.querySelector("[data-comprehensive-exercise]"); if (!box) return;
    const fields = { a: box.querySelector("[data-answer-a]"), b: box.querySelector("[data-answer-b]"), s: box.querySelector("[data-answer-s]"), difference: box.querySelector("[data-answer-difference]"), conclusion: box.querySelector("[data-answer-conclusion]") }; const feedback = box.querySelector("[data-comprehensive-feedback]");
    box.addEventListener("input", () => clearFeedback(feedback));
    box.querySelector("[data-check-comprehensive]").addEventListener("click", function () {
      const values = { a: readNumber(fields.a), b: readNumber(fields.b), s: readNumber(fields.s), difference: readNumber(fields.difference), conclusion: fields.conclusion.value }; const outcome = checkComprehensive(values);
      const messages = { missing: "请填完每个数字，负号可用 - 或 −。按 a、b → 代入 S″ → 与 16 作差 → 选择逻辑结论的顺序完成。", a: "a 是第一分量 J₋ 的二阶数据。回看逐项表：6+42−72=−24。", b: "b 来自第二分量 U。fU=1 是常数，所以一、二阶导数都为 0。", s: "a、b 已对，但 S″ 代入有误：16+8(−24+0)=16−192=−176。", difference: "前面的值已对。题目规定顺序是 S″L−S″L′，所以应算 −176−16，而不是取绝对值或倒序。", conclusion: "二阶数值不同能推出两个 S 多项式不相等；但这并没有解决所有 Jones 多项式碰撞。请选择恰好由本题数据支持的结论。", correct: "整题正确：a=−24，b=0，S″L=−176，差为 −192，因此两个 S 多项式不相等。" };
      setFeedback(feedback, outcome.correct, messages[outcome.reason]); if (outcome.correct) progress.mark("comprehensive");
    });
    box.querySelector("[data-reset-comprehensive]").addEventListener("click", function () { Object.keys(fields).forEach(function (key) { fields[key].value = ""; }); clearFeedback(feedback); fields.a.focus(); });
  }

  function init(doc) {
    const progress=createProgressTracker(doc);
    initCrossings(doc);
    initDerivativeLab(doc);
    initDerivativePractice(doc,progress);
    initCorrectionLab(doc);
    initIndependent(doc,progress);
    initStepper(doc);
    initQuizzes(doc,progress);
    initFinalCalculator(doc);
    initComprehensive(doc,progress);
    for (const lab of doc.querySelectorAll(".lab[hidden]")) lab.hidden=false;
    for (const card of doc.querySelectorAll("[data-comprehensive-exercise], [data-derivative-practice]")) {
      card.addEventListener("keydown",e=>{
        if (e.target.matches("input") && e.key==="Enter" && !e.isComposing) {
          e.preventDefault();
          card.querySelector("button.primary").click();
        }
      });
      card.querySelector("[data-reset-comprehensive],[data-reset-derivative]").addEventListener("click",()=>{
        card.querySelectorAll("details").forEach(panel=>panel.open=false);
      });
    }
  }

  const api = { crossingModel, POLYNOMIALS, PRODUCT_STEPS, STUDY_KEYS, evaluateAtOne, correctionLab, finalInvariant, checkDerivativePractice, checkComprehensive, readNumber, init };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.KnotLesson = api;
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(document); }); else init(document); }
})(typeof globalThis !== "undefined" ? globalThis : this);
