// A visual change only. Keep the exact source (including Python indentation)
// intact for copying, editing, compiler hand-off and no-script reading.
(() => {
  const blocks = [...document.querySelectorAll("main pre")];
  const toggles = new Map();
  function setLineNumbers(pre, visible) {
    const target = pre.querySelector("code") || pre;
    const source = target.textContent;
    if (!visible) {
      target.textContent = source;
      return;
    }
    const content = document.createDocumentFragment();
    source.split("\n").forEach((line, i) => {
      if (i) content.append("\n");
      const marker = document.createElement("span");
      marker.className = "line-number";
      marker.setAttribute("aria-hidden", "true");
      marker.dataset.n = String(i+1);
      content.append(marker, line);
    });
    target.replaceChildren(content);
  }
  function update(pre) {
    if (!pre.clientWidth) return; // inside a closed disclosure
    const useful = pre.classList.contains("wrap-long-code") || pre.scrollWidth > pre.clientWidth + 1;
    toggles.get(pre).classList.toggle("can-wrap", useful);
  }
  const observer = window.ResizeObserver && new ResizeObserver(entries => {
    entries.forEach(({target}) => update(target));
  });
  blocks.forEach((pre, i) => {
    if (!pre.id) pre.id = "code-sample-" + (i+1);
    const bar = document.createElement("div");
    bar.className = "code-reading";
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-controls", pre.id);
    button.setAttribute("aria-pressed", "false");
    button.textContent = "长行自动折行";
    const note = document.createElement("span");
    note.textContent = "也可以横滑读原行。";
    bar.append(button, note);
    // The bar is absent from layout until this example has a measurable long line.
    toggles.set(pre, bar);
    pre.before(bar);
    button.addEventListener("click", () => {
      const wrap = pre.classList.toggle("wrap-long-code");
      setLineNumbers(pre, wrap);
      button.setAttribute("aria-pressed", String(wrap));
      note.textContent = wrap ? "有行号才开始新的一行。复制保留原缩进。" : "也可以横滑读原行。";
      update(pre);
    });
    update(pre);
    observer?.observe(pre);
  });
  if (!observer) {
    window.addEventListener("resize", () => blocks.forEach(update));
    document.addEventListener("toggle", () => blocks.forEach(update), true);
  }
})();
