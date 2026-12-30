document.addEventListener("DOMContentLoaded", () => {
  const progressKey = "intro-linear-algebra-progress-v1";
  // Preserve unknown IDs and never replace an unreadable record.
  let temporary = null;
  let storageNote = "";
  function loadProgress() {
    if (temporary) return temporary;
    try {
      const raw = localStorage.getItem(progressKey);
      const data = JSON.parse(raw ?? "[]");
      if (Array.isArray(data) && data.every(id => typeof id === "string")) {
        storageNote = "";
        return [...new Set(data)];
      }
    } catch { /* Storage blocked, or old record unreadable. */ }
    storageNote = "无法读取原进度，本页临时记录，未覆盖原数据。";
    temporary = [];
    return temporary;
  }
  function saveProgress(items) {
    if (!temporary) {
      try {
        localStorage.setItem(progressKey, JSON.stringify(items));
        return;
      } catch {
        storageNote = "无法保存进度，标记仅在本页有效。";
      }
    }
    temporary = items;
  }
  const number=raw=>window.LAStudy?window.LAStudy.parseNumber(raw):window.LABeginner?window.LABeginner.parseNumber(raw):Number(raw);

  function renderProgress() {
    const completed = loadProgress();
    document.querySelectorAll("[data-course-progress]").forEach((node) => {
      const known = new Set([...document.querySelectorAll("[data-lesson-id]")].map(card => card.dataset.lessonId));
      const done = completed.filter(id => known.has(id)).length;
      node.textContent = storageNote || done + " / " + known.size + " 核心单元已标记（本机）";
    });
    document.querySelectorAll("[data-lesson-id]").forEach((card) => {
      const done = completed.includes(card.dataset.lessonId);
      card.classList.toggle("completed", done);
      const status = card.querySelector("[data-lesson-status]");
      if (status) status.textContent = done ? "已标记完成" : "可直接开始";
    });
    const next = document.querySelector("[data-next-core]");
    if (next) {
      const cards = [...document.querySelectorAll("[data-lesson-id]")];
      const firstOpen = cards.find(card => !completed.includes(card.dataset.lessonId));
      const link = (firstOpen || document.querySelector("[data-core-review-card]"))?.querySelector("a");
      if (link) {
        next.href = link.href;
        const id = firstOpen?.dataset.lessonId.replace("linear-", "").toUpperCase();
        next.textContent = !id ? "进入核心综合复习 →" :
          id === "00" ? "从第 00 课开始 →" : "继续第 " + id + " 课 →";
      }
    }
    document.querySelectorAll("button[data-complete-lesson]").forEach((button) => {
      const done = completed.includes(button.dataset.completeLesson);
      button.disabled = false;
      button.textContent = done ? "取消完成标记" : "标记本课已完成";
      button.setAttribute("aria-pressed", String(done));
      const status = button.parentElement.querySelector("[data-completion-status]");
      if (status) status.textContent = storageNote || (done ? "已在本浏览器标记，可随时取消。" : "可选，仅保存在本浏览器。所有课程均可直接阅读。");
    });
  }

  document.querySelectorAll("[data-quiz]").forEach((quiz) => {
    const feedback = quiz.querySelector("[data-feedback-output]");
    feedback.setAttribute("aria-live", "polite");
    quiz.querySelectorAll("button[data-answer]").forEach((button) => {
      button.addEventListener("click", () => {
        quiz.querySelectorAll("button[data-answer]").forEach((peer) => peer.setAttribute("aria-pressed", "false"));
        button.setAttribute("aria-pressed", "true");
        const correct = button.dataset.answer === "correct";
        feedback.textContent = button.dataset.message || (correct ? "正确。" : "再想一步。");
        feedback.className = `feedback ${correct ? "correct" : "incorrect"}`;
      });
    });
  });

  document.querySelectorAll("button[data-reveal-target]").forEach((button) => {
    const label = button.textContent;
    button.addEventListener("click", () => {
      const target = document.querySelector(button.dataset.revealTarget);
      if (!target) return;
      const visible = target.classList.toggle("visible");
      button.setAttribute("aria-expanded", String(visible));
      button.textContent = visible ? "收起解析" : label;
    });
  });

  document.querySelectorAll("[data-number-check]").forEach((exercise) => {
    const fields = [...exercise.querySelectorAll("input[data-expected]")];
    const output = exercise.querySelector("[data-check-output]");
    const check = exercise.querySelector("[data-check-values]");
    const name = field => field.closest("label")?.textContent.trim() || field.getAttribute("aria-label") || "标出的格子";
    const matches = window.LAStudy?.matchesAnswer || ((v, expected) => Math.abs(v-expected) <= 1e-8);
    const solution = exercise.querySelector("[data-reveal-target]");
    const solutionLabel = solution?.textContent;
    output.setAttribute("aria-live", "polite");
    function clear() {
      fields.forEach(field => field.removeAttribute("aria-invalid"));
      output.textContent = "";
      output.className = "feedback";
    }
    fields.forEach(field => {
      // A mobile number keypad can lack both the minus sign and fraction slash.
      field.type = "text";
      field.removeAttribute("inputmode");
      field.spellcheck = false;
      field.autocomplete = "off";
      field.addEventListener("input", clear);
      field.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.isComposing) {
          event.preventDefault();
          check.click();
        }
      });
    });
    check.addEventListener("click", () => {
      clear();
      const values = fields.map(field => field.value.trim() ? number(field.value) : null);
      const invalid = fields.filter((_,i) => values[i] !== null && !Number.isFinite(values[i]));
      const missing = fields.filter((_,i) => values[i] === null);
      if (invalid.length || missing.length === fields.length) {
        invalid.forEach(field => field.setAttribute("aria-invalid", "true"));
        output.className = "feedback incorrect";
        output.textContent = invalid.length ?
          "请检查「" + name(invalid[0]) + "」。填一个数或分数，如 −1/2，分母不能为 0。过大或过小的数无法读取。" :
          "先试填「" + name(fields[0]) + "」。可先核对一格，空白不当作 0。分数可以写成 −1/2。";
        return;
      }
      const wrong = fields.filter((field,i) => values[i] !== null && !matches(values[i], Number(field.dataset.expected)));
      fields.forEach((field,i) => {
        if (values[i] !== null) field.setAttribute("aria-invalid", String(wrong.includes(field)));
      });
      const completed = fields.length - missing.length;
      if (wrong.length) {
        const field = wrong[0], i = fields.indexOf(field), expected = Number(field.dataset.expected);
        const near = Math.abs(values[i]-expected) < 0.001;
        const precision = expected === 0 ? "本格需要精确值。一个很小的非零数仍不等于零。" :
          "数值很接近。先别舍入中间结果，试着把答案写成分数。";
        const reason = near ? precision : field.dataset.why ||
          window.LAPractice?.diagnose(exercise.dataset.checkMethod || exercise.dataset.transferId, values, i) || exercise.dataset.hint;
        output.className = "feedback incorrect";
        output.textContent = "已填 " + completed + " 格，其中 " + (completed-wrong.length) + " 格正确。先检查「" + name(field) + "」。" + reason;
      } else if (missing.length) {
        output.className = "feedback partial";
        output.textContent = "已填的 " + completed + " 格都算对了。下一步试试「" + name(missing[0]) + "」，还剩 " + missing.length + " 格。";
      } else {
        output.className = "feedback correct";
        output.textContent = exercise.dataset.success;
      }
    });
    const retry = document.createElement("button");
    retry.type = "button";
    retry.dataset.checkRetry = "";
    retry.textContent = "重新计算";
    retry.addEventListener("click", () => {
      clear();
      fields.forEach(field => {field.value = "";});
      if (solution) {
        document.querySelector(solution.dataset.revealTarget)?.classList.remove("visible");
        solution.setAttribute("aria-expanded", "false");
        solution.textContent = solutionLabel;
      }
      exercise.querySelectorAll("details[open]").forEach(d => {d.open = false;});
      fields[0].focus();
    });
    check.after(retry);

  });

  document.querySelectorAll("button[data-complete-lesson]").forEach((button) => {
    button.addEventListener("click", () => {
      const completed = loadProgress();
      const id = button.dataset.completeLesson;
      saveProgress(completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id]);
      renderProgress();
    });
  });
  renderProgress();
  window.addEventListener("pageshow", renderProgress);
  window.addEventListener("storage", event => {
    if (event.key === progressKey || event.key === null) {
      temporary = null;
      renderProgress();
    }
  });
});
