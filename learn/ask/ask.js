(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const form = $("ask"), field = $("question"), answers = $("answers"), scope = $("scope");
  const from = new URL(location.href).searchParams.get("from");
  const release = new URL(document.currentScript.src).searchParams.get("v");
  const ui = new URL(document.currentScript.src).searchParams.get("ui");
  const catalogs = {a:"算法", l:"线性代数", k:"结理论"};
  const examples = {
    a01: "[1,2,2,4]，x=2 的 lower_bound 是多少？",
    a03: "倍增循环 n=10，内层共跑多少次？",
    a05: "T(n)=2T(n/2)+n^2，哪一层最重？",
    a06: "[2,4,1,3,5] 有几个逆序对？",
    a17: "没有负环，Dijkstra 就一定可靠吗？",
    l04t: "[[3,1],[4,2]] 的迹是多少？",
    l06: "[[2,1],[4,2]] 可逆吗？",
    l07: "[[1,2],[3,4]] 的行列式是多少？",
    l08: "(2,1) 在 (1,1) 上的投影是多少？",
    l10: "[[2,1],[1,2]] 的特征值是多少？",
    l11: "[[1,1],[1,1]] 是正定矩阵吗？",
    l12: "为什么最小二乘的残差与列空间正交？",
    k: "linking number 为零就能分开两个圈吗？"
  };
  const presets = {all:["a06","l10","a17","k"], a:["a17","a01","a05","a06"], l:["l10","l12","l08","l11"], k:["k"]};
  let reader, previous = null, lesson;
  function node(tag, text, css) {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (css) n.className = css;
    return n;
  }
  function btn(title, click) {
    const n = node("button", title);
    n.type = "button";
    n.addEventListener("click", click);
    return n;
  }
  function caption(id) {
    return catalogs[id[0]] + (id.length > 1 ? " " + id.slice(1).toUpperCase() : "");
  }
  function showSamples() {
    const s = scope.value, box = $("samples");
    box.replaceChildren();
    const sample = (id, prompt) => {
      const b = btn("", () => {
        field.value = prompt;
        respond();
      });
      b.append(node("span", caption(id)), document.createTextNode(prompt));
      box.append(b);
    };
    if (presets[s] && s !== "k") {
      for (const id of presets[s]) sample(id, examples[id]);
    } else {
      const page = reader.pages.get(s);
      if (examples[s]) sample(s, examples[s]);
      const indexes = [0, Math.floor(page.items.length / 2), page.items.length - 1];
      for (const i of indexes) {
        const item = page.items[i];
        sample(s, item.topic);
      }
    }
    $("explore").hidden = false;
    $("try-title").textContent = reader.pages.has(s) ? "这节课可以问" : "试试这样问";
    field.placeholder = reader.pages.has(s) ? "在「" + reader.pages.get(s).title + "」中提问…" :
      s === "l" ? "例如，向量线性无关就一定正交吗？" : "例如，为什么归并时能一次数出好几个逆序对？";
  }
  function url(it) {
    return new URL("../" + reader.pages.get(it.page).path + "#" + it.id, location.href).href;
  }
  function source(it) {
    const page = reader.pages.get(it.page);
    const a = node("a", caption(page.id) + " · 查看讲义原文 ↗", "source");
    a.href = url(it);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = page.title + "（新标签页）";
    a.setAttribute("aria-label", caption(page.id) + " " + it.topic + "，在新标签页查看讲义原文");
    return a;
  }
  function note(it, open) {
    const d = node("details");
    d.open = open;
    d.append(node("summary", it.topic), node("p", it.text), source(it));
    return d;
  }
  function display(row, multi) {
    const box = node("article");
    if (row.question && !row.context) box.append(node("p", row.question, "asked"));
    if (row.context) box.append(node("p", "沿用上次输入 · " + row.context, "asked"));
    if (row.help) {
      box.append(node("h3", "需要换个问法"), node("p", row.help));
    } else if (row.example) {
      const list = node("ol");
      for (const step of row.example.steps) list.append(node("li", step));
      box.append(node("p", "按你的输入试算", "badge"), node("h3", row.example.result), list, note(row.primary, false));
      if (row.more) box.append(note(row.more, false));
    } else if (row.bridge) {
      box.append(node("h3", "对照两段讲义", "badge"), node("p", row.bridge),
        note(row.primary, !multi), note(row.more, false));
    } else {
      box.append(node("p", row.suggestion ? "相关讲义 · 请核对条件" : "讲义解答", "badge"), node("h3", row.primary.topic),
        node("p", row.primary.text), source(row.primary));
      if (row.more) box.append(note(row.more, row.contrast && !multi));
    }
    answers.append(box);
  }

  function edit() {
    field.focus();
    field.select();
  }
  function copyAction(results, question, actions) {
    // No automatic handoff. Include both the worked steps and the actual quoted sources.
    const report = node("p", "", "quiet");
    report.setAttribute("role", "status");
    report.hidden = true;
    const manual = node("textarea");
    manual.setAttribute("aria-label", "手动复制问题、解答和原文出处");
    manual.readOnly = true;
    manual.hidden = true;
    actions.append(btn("复制问题和出处", async () => {
      const lines = ["我的问题", question, ""];
      const sources = new Set();
      for (const row of results) {
        if (row.context) lines.push("沿用上次输入 · " + row.context);
        if (row.example) lines.push(row.example.result, ...row.example.steps, "");
        if (row.bridge) lines.push(row.bridge, "");
        if (row.help) lines.push(row.help, "");
        if (row.primary) sources.add(row.primary);
        if (row.more) sources.add(row.more);
      }
      for (const it of sources) lines.push(caption(it.page) + " · " + it.topic, it.text, url(it), "");
      const text = lines.join("\n").trim();
      try {
        await navigator.clipboard.writeText(text);
        manual.hidden = true;
        report.textContent = "已复制，可自行粘贴追问。";
      } catch {
        report.textContent = "浏览器未允许直接复制，请手动复制下方文字。";
        manual.value = text;
        manual.hidden = false;
        manual.focus();
        manual.select();
      }
      report.hidden = false;
    }));
    answers.append(report, manual);
  }
  function respond() {
    const question = field.value.trim();
    if (!question) return edit();
    const prior = previous;
    const results = reader.ask(question, {previous:prior, from:lesson?.id, scope:scope.value});
    window.studyCoach?.cancel();
    answers.replaceChildren();
    for (const row of results) display(row, results.length > 1);
    previous = results.slice().reverse().find(r => r.primary);
    const actions = node("div");
    actions.id = "actions";
    actions.append(btn("继续提问", edit));
    if (scope.value !== "all" && results.some(row => row.canBroaden)) {
      actions.append(btn("在全部课程中查找", () => {
        previous = prior;
        scope.value = "all";
        showSamples();
        respond();
      }));
    }
    answers.append(actions);
    if (previous) copyAction(results, question, actions);
    const id = previous?.primary?.page;
    if (id && examples[id] && !previous.example && examples[id] !== question) {
      actions.append(btn("试一道相关题", () => {
        field.value = examples[id];
        respond();
      }));
    }
    if (previous?.example) {
      actions.append(btn("看原理", () => {
        const d = answers.querySelectorAll("article")[results.indexOf(previous)].querySelector("details");
        d.open = true;
        d.querySelector("summary").focus();
      }));
    }
    const practice = reader.pages.get(id)?.practice;
    if (practice) {
      const a = node("a", "去做" + caption(id) + " 练习 ↗");
      a.href = url({page:id, id:practice});
      a.rel = "noopener noreferrer";
      a.target = "_blank";
      actions.append(a);
    }
    if (results.length === 1 && previous && !previous.practiceOnly && !previous.bridge) {
      const item = previous.primary;
      window.studyCoach?.attach(answers, {edition:release, key:item.page + "/" + item.id, zh:true,
        automatic:true, question:previous.example || previous.context || previous.suggestion ? null : question});
    }
    answers.hidden = false;
    $("clear").hidden = false;
    $("announce").textContent = previous ? "已找到讲义。" + (previous.example?.result || previous.primary.topic) : results[0].help;
    answers.focus({preventScroll:true});
    const { top, bottom } = answers.getBoundingClientRect();
    if (top < 0 || bottom > innerHeight) answers.scrollIntoView({block:"start"});
  }

  function reset() {
    window.studyCoach?.clear();
    previous = null;
    answers.replaceChildren();
    answers.hidden = true;
    $("clear").hidden = !field.value;
    $("announce").textContent = "";
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    respond();
  });
  field.addEventListener("keydown", event => {
    if (!event.isComposing && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      respond();
    }
  });
  field.addEventListener("input", () => {
    window.studyCoach?.cancel();
    // Keep only the last result for an explicit follow-up. Never show a stale answer.
    answers.hidden = true;
    $("announce").textContent = "";
    $("clear").hidden = !field.value && !previous;
  });
  $("clear").addEventListener("click", () => { field.value = ""; reset(); edit(); });
  scope.addEventListener("change", () => { reset(); showSamples(); });
  async function load() {
    const notice = $("notice");
    notice.textContent = "正在加载课程索引…";
    notice.className = "";
    notice.hidden = false;
    $("retry").hidden = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch("passages.json?v=" + encodeURIComponent(release) + "&ui=" + encodeURIComponent(ui), {
        signal: controller.signal, credentials:"omit", cache:"no-cache", redirect:"error"
      });
      if (!response.ok) throw Error("Index unavailable");
      const data = await response.json();
      if (!data.pages?.length || data.edition !== release || !window.courseExample) throw Error("Version mismatch");
      reader = window.courseQuestions.create(data);
      lesson = reader.pages.get(from);
      if (lesson && lesson.id !== "k") scope.add(new Option("本课 " + lesson.id.slice(1).toUpperCase(), lesson.id), 0);
      if (lesson || from === "a" || from === "l") {
        scope.value = from;
        const back = $("back");
        back.href = "../" + (lesson?.path || (from === "a" ? "algorithms" : "linear-algebra") + "/index.html");
        back.textContent = lesson ? "← 返回本课" : "← 返回目录";
      }
      showSamples();
      notice.hidden = true;
      form.hidden = false;
      window.studyCoach?.mount(form);
    } catch {
      notice.textContent = "课程索引尚未就绪，暂时无法核对出处。可重试或直接打开下方讲义。";
      notice.className = "problem";
      $("retry").hidden = false;
    } finally {
      clearTimeout(timer);
    }
  }
  $("retry").addEventListener("click", load);
  load();
})();
