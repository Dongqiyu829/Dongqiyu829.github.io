// Only the two short calculations are checked. Written arguments stay with the reader.
(() => {
  "use strict";

  // Small exact answers (including probabilities). No expression evaluator or rounding.
  function parse(raw) {
    const s = raw.normalize("NFKC").replace(/[−﹣]/g, "-").replace(/⁄/g, "/").trim();
    if (!s || s.length > 32) return null;
    const parts = s.split(/\s*\/\s*/);
    if (parts.length > 2) return null;
    function decimal(part) {
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part)) return null;
      const decimals = (part.split(".")[1] || "").length;
      return [BigInt(part.replace(".", "")), 10n ** BigInt(decimals)];
    }
    const n = decimal(parts[0]);
    const d = decimal(parts[1] ?? "1");
    if (!n || !d || d[0] === 0n) return null;
    return [n[0] * d[1], n[1] * d[0]];
  }

  function check(raw, answer) {
    const x = parse(raw);
    const y = parse(answer);
    if (!x || !y) return "invalid";
    return x[0] * y[1] === y[0] * x[1] ? "correct" : "incorrect";
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = {check};
    return;
  }

  for (const card of document.querySelectorAll("[data-quick-check]")) {
    const form = card.querySelector("form");
    const fields = [...form.querySelectorAll("input")];
    const feedback = form.querySelector('[role="status"]');
    const clear = () => {
      for (const field of fields) field.removeAttribute("aria-invalid");
      feedback.textContent = "";
      feedback.className = "feedback";
    };
    form.addEventListener("input", clear);
    form.addEventListener("reset", () => {
      clear();
      for (const panel of card.querySelectorAll("details")) panel.open = false;
      fields[0].focus();
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const results = fields.map(f => check(f.value, f.dataset.value));
      fields.forEach((f,i) => {
        if (f.value.trim()) f.setAttribute("aria-invalid", String(results[i] !== "correct"));
        else f.removeAttribute("aria-invalid");
      });
      const filled = fields.filter(f=>f.value.trim());
      if (filled.length===1 && results.includes("correct")) {
        const next=fields.find(f=>!f.value.trim());
        feedback.className="feedback partial";
        feedback.textContent="已填的这格算对了。接下来试试「"+next.labels[0].textContent+"」。";
        return;
      }
      const index = filled.length ? results.findIndex((r,i) => fields[i].value.trim() && r !== "correct") : 0;
      if (index === -1) {
        feedback.textContent = "两格都对。能解释第二个数是怎么算出来的吗？展开演算可以对照理由。";
        feedback.className = "feedback correct";
        return;
      }
      const f = fields[index];
      const label = f.labels[0].textContent;
      const advice = results[index] === "invalid"
        ? (f.value.trim() ? "请填一个数或分数，如 3/5，分母不能为零。" : "还没有填写。如果算出零，请写 0。")
        : f.dataset.diagnosis + (f.dataset.value.includes("/") ? "请用精确分数，别把小数截短。" : "");
      const ok = results.filter(r => r === "correct").length;
      feedback.textContent = (ok ? "有一格正确。" : "") + "先看「" + label + "」。" + advice;
      feedback.className = "feedback incorrect";
    });
    form.hidden = false;
  }
})();
