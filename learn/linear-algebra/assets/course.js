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
      button.textContent = done ? "取消完成标记" : "标记本课已完成";
      button.setAttribute("aria-pressed", String(done));
      const status = button.parentElement.querySelector("[data-completion-status]");
      if (status) status.textContent = storageNote || (done ? "已在本浏览器标记，可随时取消。" : "可选，仅保存在本浏览器。所有课程均可直接阅读。");
    });
  }

  document.querySelectorAll("[data-quiz]").forEach((quiz) => {
    const feedback = quiz.querySelector("[data-feedback-output]");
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
    button.addEventListener("click", () => {
      const target = document.querySelector(button.dataset.revealTarget);
      if (!target) return;
      const visible = target.classList.toggle("visible");
      button.setAttribute("aria-expanded", String(visible));
      button.textContent = visible ? "收起解析" : "查看解析";
    });
  });

  document.querySelectorAll("[data-number-check]").forEach((exercise) => {
    const fields = [...exercise.querySelectorAll("input[data-expected]")];
    // A phone's decimal keypad may have neither “−” nor “/”. Keep the full
    // keyboard available for typed answers; leave all lab controls alone.
    fields.forEach(field => {
      field.type = "text";
      field.removeAttribute("inputmode");
      field.spellcheck = false;
    });
    const output = exercise.querySelector("[data-check-output]");
    exercise.querySelector("[data-check-values]").addEventListener("click", () => {
      const incomplete = fields.filter((field) => !field.value.trim() || !Number.isFinite(number(field.value)));
      if (incomplete.length) {
        fields.forEach(field => field.setAttribute("aria-invalid", String(incomplete.includes(field))));
        output.className = "feedback incorrect";
        const name = incomplete[0].closest("label")?.textContent.trim() || incomplete[0].getAttribute("aria-label");
        output.textContent = "请检查「" + (name || "标出的格子") + "」。空白和 0 不同。可以填负数或分数，如 −1/2，分母不能为 0。";
        return;
      }
      const wrong = fields.filter((field) => Math.abs(number(field.value)-Number(field.dataset.expected)) > 1e-8);
      fields.forEach((field) => field.setAttribute("aria-invalid", String(wrong.includes(field))));
      output.className = `feedback ${wrong.length ? "incorrect" : "correct"}`;
      output.textContent = wrong.length ? `已有 ${fields.length-wrong.length} / ${fields.length} 格正确。再检查${wrong.map(field => field.closest("label")?.textContent.trim() || field.getAttribute("aria-label")).join("、")}。${exercise.dataset.hint}` : exercise.dataset.success;
    });
    fields.forEach((field) => field.addEventListener("input", () => {
      fields.forEach((peer) => peer.removeAttribute("aria-invalid"));
      output.textContent = ""; output.className = "feedback";
    }));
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
