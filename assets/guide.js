/* Home guide. Local retrieval and calculators. Optional AI actions are isolated in guide-plus.js. No query ever goes into a URL. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const root = $("ask"),
    form = $("guide-form"),
    field = $("guide-input"),
    welcome = $("welcome");
  const langButton = $("switch-lang"),
    reset = $("new-chat"),
    log = $("conversation"),
    status = $("guide-status");
  const about = $("guide-about"),
    infoPanel = $("guide-info");
  const guideDocs = "https://github.com/Dongqiyu829/Dongqiyu829.github.io/tree/main/.github/course-qa";
  const history = $("guide-history"),
    past = history.querySelector("div");
  const source = document.currentScript,
    version = new URL(source.src).searchParams.get("v");
  const courseVersion = source.dataset.courseVersion;
  const starters = [
    ["Will a 4×2×3 box fit in a 3×4×2 container?", "4×2×3 的箱子能放进 3×4×2 的容器吗？"],
    ["How does the knot calculator check its results?", "结理论计算器怎么核对结果？"],
    ["Find the eigenvalues of [[2,1],[1,2]]", "[[2,1],[1,2]] 的特征值是多少？"],
  ];
  const projectQuestions = {
    pack: ["How do Fast and Optimize differ?", "装箱软件的 Fast 和 Optimize 有什么区别？", "pack/hybrid"],
    knots: ["How are knot invariants checked?", "结理论计算器如何独立核验？", "knots/check"],
    svd: ["What did SVD-DNN investigate?", "SVD-DNN 研究了什么？", "svd"],
  };
  const topicLabels = {
    "pack": ["3D packing", "三维装箱"],
    "pack/rotate": ["Which rotations are allowed?", "允许哪些朝向？"],
    "pack/hybrid": ["Fast vs. Optimize", "Fast 和 Optimize 有什么区别？"],
    "pack/ml": ["Is it trained?", "用到机器学习了吗？"],
    "profile": ["About Qiyu", "关于董骐与"],
    "pack/check": ["How is a layout checked?", "怎样检查布局？"],
    "pack/cp": ["How are constraints modeled?", "怎么建模？"],
    "pack/hint": ["Are hints binding?", "提示是硬约束吗？"],
    "pack/fast": ["How does Fast work?", "Fast 怎样选布局？"],
    "pack/optimal": ["Is it optimal?", "能保证最优吗？"],
    "pack/bench": ["Benchmark data", "测试数据从哪来？"],
    "pack/results": ["What did the tests show?", "实验结果呢？"],
    "pack/app": ["Get the packing app", "下载装箱软件"],
    "knots": ["Knot calculator", "结理论计算器"],
    "knots/braid": ["How do I enter a braid?", "怎么输入辫子？"],
    "knots/r": ["R vs. check-R", "R 和 check-R 的区别？"],
    "knots/check": ["Independent checks", "怎样独立核验？"],
    "knots/jones": ["Which invariants?", "支持哪些不变量？"],
    "knots/fast": ["Why scalar mode?", "为什么使用标量模式？"],
    "knots/app": ["Get the knot calculator", "下载结理论计算器"],
    "svd": ["SVD-DNN", "图像二分类"],
    "learn/svd": ["What is SVD?", "什么是奇异值分解？"],
    "demo": ["Try other dimensions", "换组尺寸试试"],
    "projects": ["All projects", "所有项目"],
    "learn": ["Find a lesson", "课程路线"],
    "algorithms": ["Algorithms", "算法"],
    "linear": ["Linear algebra", "线性代数"],
    "knotCourse": ["Knot theory", "结理论"],
    "about": ["How this works", "助手原理"],
  };
  let zh = /^zh/i.test(navigator.language),
    changed = false,
    previous = null,
    current = null,
    token = 0;
  let projects, reader, shared, courses;
  const copy = (a, b) => (zh ? b : a);
  const pick = (pair) => pair[zh ? 1 : 0];
  const make = (tag, str, cls) => {
    const el = document.createElement(tag);
    if (str) el.textContent = str;
    if (cls) el.className = cls;
    return el;
  };
  const button = (str, fn) => {
    const el = make("button", str);
    el.type = "button";
    el.addEventListener("click", fn);
    return el;
  };
  function link(txt, href) {
    const a = make("a", txt + (href.startsWith("#") ? " ↓" : " ↗"));
    a.href = href;
    if (!href.startsWith("#")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    return a;
  }
  const addRefs = (out, pairs) => {
    const box = make("div", "", "refs");
    for (const [label, href] of pairs) box.append(link(label, href));
    out.append(box);
  };
  // Copy only the current grounded answer. No history, draft or extra suggestions.
  function offerCopy(out) {
    const refs = out.querySelector(":scope > .refs");
    if (!refs) return;
    const lines = Array.from(out.querySelectorAll(":scope > :is(p,h3,ol)"), (n) =>
      n.tagName === "OL"
        ? Array.from(n.children, (li, i) => i + 1 + ". " + li.textContent).join("\n")
        : n.dataset.plain || n.textContent
    );
    const sources = new Set(Array.from(out.querySelectorAll(".refs a"), (a) => a.href));
    const text = [...lines, "", ...sources].join("\n");
    const action = button(copy("Copy Q&A", "复制问答"), async () => {
      try {
        await navigator.clipboard.writeText(text);
        action.textContent = copy("Copied with sources", "已复制，含来源");
      } catch {
        if (!log.contains(action)) return;
        const manual = make("textarea");
        manual.readOnly = true;
        manual.rows = 4;
        manual.value = text;
        manual.setAttribute("aria-label", copy("Select and copy the answer and sources", "手动复制问答与来源"));
        action.replaceWith(manual);
        manual.focus();
        manual.select();
      }
    });
    action.className = "copy-answer";
    action.title = copy("Copy this question, answer and sources", "复制这条问答与来源");
    refs.append(action);
  }
  function buttons(out, values) {
    if (!values.length) return;
    // Typed follow-ups and suggested questions share the same history.
    const box = make("div", "", "again");
    for (const v of values) {
      const id = typeof v === "string" ? v : null,
        title = pick(id ? topicLabels[id] : v);
      const control = button(title, () => {
        if (id === "demo") {
          field.value = copy("Does 3×2×2 fit in 4×2×1?", "3×2×2 能放进 4×2×1 吗？");
          field.focus();
          field.select();
          return;
        }
        submit(control.textContent, id && id !== "learn/svd" ? id : null);
      });
      box.append(control);
    }
    out.append(box);
  }
  function readyMessage() {
    return copy("Privacy & limits", "隐私与额度");
  }
  function labels() {
    const locale = zh ? "zh-Hans" : "en";
    root.lang = locale;
    window.studyCoach?.mount(form, zh);
    $("ask-label").textContent = copy("AI guide", "AI 站内助手");
    const switcher = root.querySelector(".guide-switch");
    if (switcher) {
      switcher.querySelector("span").textContent = copy("Site guide", "站内问答");
      switcher.querySelector("a").textContent = copy("Open chat ↗", "自由聊天 ↗");
    }
    const chatLink = document.querySelector(".nav-chat");
    if (chatLink) chatLink.textContent = copy("Chat", "聊天");
    for (const action of document.querySelectorAll(".ask-project")) {
      action.lang = locale;
      action.textContent = copy("Ask about this ↑", "问这个项目 ↑");
      action.setAttribute("aria-label", pick(projectQuestions[action.dataset.topic]));
    }
    langButton.textContent = copy("中文", "EN");
    langButton.lang = zh ? "en" : "zh-Hans";
    langButton.setAttribute("aria-label", copy("切换至中文", "Switch to English"));
    reset.textContent = copy("Reset", "清空");
    log.setAttribute("aria-label", copy("Conversation", "当前对话"));
    history.querySelector("summary").textContent = copy("Previous messages", "之前的对话");
    welcome.querySelector("p").textContent = copy("What would you like to explore?", "想从哪里开始？");
    const choices = welcome.querySelector(".starters");
    choices.replaceChildren();
    for (const pair of starters) {
      const question = pick(pair);
      const item = button(question, () => submit(question));
      const arrow = make("span", "↗");
      arrow.setAttribute("aria-hidden", "true");
      item.append(arrow);
      choices.append(item);
    }
    field.placeholder = copy("Ask about this site…", "问项目、课程或试算…");
    form.querySelector("label").textContent = copy("Ask about this site", "询问项目或课程");
    form.querySelector("button").setAttribute("aria-label", copy("Send", "发送"));
    root.querySelector(".guide-foot a").textContent = copy("Course Q&A ↗", "课程问答 ↗");
    status.textContent = readyMessage();
    about.title = pick(topicLabels.about);
    about.setAttribute("aria-label", readyMessage() + " · " + about.title);
    infoPanel.replaceChildren(
      make("p", pick(homeNotes.about)),
      link(copy("Implementation notes", "实现说明"), guideDocs)
    );
    const nav = document.querySelector(".nav-ask");
    nav.lang = locale;
    nav.firstChild.textContent = copy("Ask ", "提问 ");
    nav.href = "#ask";
  }
  // The visitor opens the guide first. The indexed material and classifier are loaded on demand.
  async function resource(url, edition, script = false) {
    const path =
      url +
      "?v=" +
      encodeURIComponent(edition) +
      (["learn/ask/retrieve.js", "learn/ask/passages.json"].includes(url) ? "&ui=" + encodeURIComponent(version) : "");
    if (script)
      return new Promise((resolve, reject) => {
        const node = make("script");
        node.src = path;
        node.referrerPolicy = "no-referrer";
        const timer = setTimeout(() => {
          node.remove();
          reject(Error("Timeout"));
        }, 9000);
        node.onload = () => {
          clearTimeout(timer);
          resolve();
        };
        node.onerror = () => {
          clearTimeout(timer);
          node.remove();
          reject(Error("Script unavailable"));
        };
        document.head.append(node);
      });
    const abort = new AbortController(),
      timer = setTimeout(() => abort.abort(), 9000);
    try {
      const r = await fetch(path, {
        signal: abort.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
      });
      if (!r.ok) throw Error("Data unavailable");
      const doc = await r.json();
      if (doc.edition !== edition) throw Error("Release mismatch");
      return doc;
    } finally {
      clearTimeout(timer);
    }
  }
  async function loadGuide() {
    if (!shared)
      shared = (async () => {
        const [data, model] = await Promise.all([
          resource("assets/guide-data.json", version),
          resource("assets/guide-model.json", version).catch(() => null),
          window.siteGuide || resource("assets/guide-core.js", version, true),
        ]);
        try {
          projects = window.siteGuide.build(data, model);
        } catch {
          projects = window.siteGuide.build(data);
        }
        projects.sources = data.sources;
      })().catch((e) => {
        shared = null;
        throw e;
      });
    return shared;
  }
  async function loadCourses() {
    if (!courses)
      courses = (async () => {
        const [data] = await Promise.all([
          resource("learn/ask/passages.json", courseVersion),
          (async () => {
            if (!window.courseExample) await resource("learn/ask/examples.js", courseVersion, true);
            if (!window.courseQuestions) await resource("learn/ask/retrieve.js", courseVersion, true);
            if (!window.guideCourses) await resource("assets/guide-courses.js", version, true);
          })(),
        ]);
        if (!data.pages?.length || !window.courseExample || !window.guideCourses)
          throw Error("Course reader unavailable");
        reader = window.courseQuestions.create(data);
      })().catch((e) => {
        courses = null;
        throw e;
      });
    return courses;
  }
  function projectRef(id) {
    const group = id.split("/")[0];
    const base = "https://github.com/Dongqiyu829/" + projects.sources[group];
    const repo = base.split("/blob/")[0];
    const item = projects.entries.get(id);
    return [
      [copy("View source", "核对来源"), base + item.ref],
      id.endsWith("/app")
        ? [copy("Releases", "发布页"), repo + "/releases/latest"]
        : [copy("Repository", "项目仓库"), repo],
    ];
  }
  // Optional on-device synthesis. No fetch, model download flow, user text, history
  // or computation results. A model can only receive the two reviewed English notes.
  let explanation;
  function stopExplanation() {
    explanation?.abort();
    explanation = null;
  }
  async function offerExplanation(out, item) {
    const api = window.LanguageModel;
    if (!api?.availability || !api.create) return;
    const id = token;
    const types = [{ type: "text", languages: ["en"] }];
    const options = { expectedInputs: types, expectedOutputs: types, samplingMode: "most-predictable" };
    const ready = async () => (await api.availability(options)) === "available";
    try {
      if (!(await ready()) || id !== token || !log.contains(out)) return;
    } catch {
      return;
    }
    const extra = projects.entries.get(item.also.find((k) => projects.entries.has(k) && !k.endsWith("/app")));
    if (!extra) return;
    const group = make("div", "", "ai-action");
    const note = make("p", "", "guide-hint");
    note.setAttribute("role", "status");
    const run = button(copy("Explain in simple English · on-device AI", "本机 AI 解读 · 英文"), async () => {
      const controller = new AbortController();
      const { signal } = controller;
      explanation = controller;
      run.disabled = true;
      note.textContent = copy("Reading two public notes on this device…", "正在本机阅读两段公开资料…");
      const timer = setTimeout(() => controller.abort(), 18000);
      let session;
      try {
        if (!(await ready()) || signal.aborted) throw Error();
        session = await api.create({ ...options, signal });
        signal.throwIfAborted();
        const prompt = [
          "Explain note A to a beginner in plain English, using note B only as supporting context.",
          "Use two short sentences, under 60 words in total. Keep qualifications. Use only these facts.",
          "No links, markdown, citations or new claims. If evidence is insufficient reply SKIP.",
          "Note A: " + item.en,
          "Note B: " + extra.en,
        ].join("\n");
        const draft = (await session.prompt(prompt, { signal })).trim();
        signal.throwIfAborted();
        const numbers = (s) => s.match(/\d+(?:[.,]\d+)*%?/g) || [];
        const known = numbers(item.en + " " + extra.en);
        if (
          draft.length < 30 ||
          draft.length > 480 ||
          /SKIP|[<>#*]|https?:|www\.|\[[^\]]*\]|[\u3400-\u9fff]/i.test(draft) ||
          numbers(draft).some((n) => !known.includes(n))
        )
          throw Error();
        run.remove();
        note.textContent = copy(
          "On-device AI draft · verify against both sources",
          "本机 AI 草稿 · 请对照两处原文核实"
        );
        const body = make("p", draft);
        body.lang = "en";
        group.append(body);
        addRefs(group, [[copy("Supporting source", "补充来源"), projectRef(extra.id)[0][1]]]);
      } catch {
        note.textContent = copy(
          "No draft available. The cited answer above is still here.",
          "这次未能生成解读，仍可查看上方回答和出处。"
        );
        run.disabled = false;
      } finally {
        clearTimeout(timer);
        if (explanation === controller) explanation = null;
        try {
          session?.destroy();
        } catch {}
      }
    });
    group.append(run, note);
    out.append(group);
  }
  function project(out, info) {
    const item = projects.entries.get(info.id),
      group = info.id.split("/")[0];
    const uncertain = ["related", "overview", "retrieved", "model"].includes(info.kind);
    const heading = pick(topicLabels[group]);
    out.append(make("h3", (uncertain ? copy("Related project · ", "相关项目 · ") : "") + heading));
    out.append(make("p", zh ? item.zh : item.en));
    if (info.id === "knots/braid")
      addRefs(out, [
        ...projectRef(info.id),
        projectRef("knots/r")[0].map((s, i) => (i ? s : copy("Operators", "局部算子"))),
      ]);
    else addRefs(out, projectRef(info.id));
    buttons(out, item.also);
    const choices = out.querySelector(".again");
    if (group === "knots" && choices && window.siteCalculators) {
      const example = copy("Jones of B3 [1,-2,1,-2]", "求 3 股辫 [1,-2,1,-2] 的 Jones 多项式");
      choices.append(button(copy("Compute a Jones polynomial", "试算 Jones 多项式"), () => submit(example)));
    }
    if (!info.id.endsWith("/app") && info.id !== "svd" && !uncertain) offerExplanation(out, item).catch(() => {});
  }

  // Two projections with a common scale make rotations and impossible fits visible.
  function cubes(fit) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 320 135");
    svg.setAttribute("class", "geometry");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      copy(
        "Box before and after testing axis-aligned orientations in a wireframe container.",
        "虚线表示容器，实色标出原朝向与试放朝向的箱子。"
      )
    );
    const shape = (tag, attrs) => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.append(node);
      return node;
    };
    const dims = fit.fits[0] || fit.box;
    const scale = 55 / Math.max(...fit.box, ...fit.container);
    for (let j = 0; j < 2; j++) {
      const box = j ? dims : fit.box;
      const ok = box.every((v, i) => v <= fit.container[i]);
      const project = ([x, y, z]) => [
        80 + j * 160 + (x - y) * 0.86 * scale,
        72 + (x + y) * 0.38 * scale - z * scale,
      ];
      const corners = ([a, b, c]) =>
        [
          [0, 0, 0],
          [a, 0, 0],
          [a, b, 0],
          [0, b, 0],
          [0, 0, c],
          [a, 0, c],
          [a, b, c],
          [0, b, c],
        ].map(([x, y, z]) => project([x, y, z]));
      const pts = corners(box),
        frame = corners(fit.container);
      const colors = ok ? ["#439b8d", "#1e706b", "#96ddc7"] : ["#ce7940", "#a44c2b", "#ffcf93"];
      [
        [1, 2, 6, 5],
        [2, 3, 7, 6],
        [4, 5, 6, 7],
      ].forEach((face, i) => {
        shape("polygon", {
          points: face.map((k) => pts[k].join(",")).join(" "),
          fill: colors[i],
          stroke: ok ? "#11514f" : "#703622",
          "stroke-width": 1,
        });
      });
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ])
        shape("line", {
          x1: frame[a][0],
          y1: frame[a][1],
          x2: frame[b][0],
          y2: frame[b][1],
          stroke: "#0e3439",
          "stroke-dasharray": "3 3",
          "stroke-width": 1,
        });
      const label = shape("text", {
        x: 80 + j * 160,
        y: 126,
        "text-anchor": "middle",
        fill: ok ? "#135a50" : "#893c20",
        "font-size": 12,
        "font-weight": 650,
      });
      label.textContent = box.join("×") + (ok ? " ✓" : " ×");
    }
    return svg;
  }
  function packingExample(out, fit) {
    const { box, container, fits, fixed, count } = fit;
    const match = !!fits.length,
      same = box.every((x, i) => x <= container[i]);
    const verdict = match
      ? same
        ? copy("Yes, as placed.", "可以，原朝向就放得下。")
        : copy("Yes, after a rotation.", "可以，转一下就行。")
      : fixed
        ? copy("No, not in this orientation.", "这个固定朝向放不下。")
        : copy("No axis-aligned orientation fits.", "沿坐标轴旋转也放不下。");
    out.append(make("h3", verdict));
    const given = box.join(" × "),
      dest = container.join(" × ");
    out.append(
      make("p", copy("Box " + given + " → container " + dest + ".", "箱子 " + given + " → 容器 " + dest + "。"))
    );
    const pos = box.findIndex((x, i) => x > container[i]);
    if (pos !== -1)
      out.append(
        make(
          "p",
          copy(
            "Axis " + (pos + 1) + " fails in the original order. ",
            "原朝向的第 " + (pos + 1) + " 条轴放不下，"
          ) +
            box[pos] +
            " > " +
            container[pos] +
            copy(".", "。")
        )
      );
    if (match) {
      const checks = fits[0].map((x, i) => x + " ≤ " + container[i]).join(zh ? "，" : ", ");
      if (!same && Math.max(...box) / Math.min(...box) < 20) out.append(cubes(fit));
      out.append(
        make(
          "p",
          copy(
            "Use " + fits[0].join(" × ") + ". Each side fits its limit. ",
            "按 " + fits[0].join(" × ") + " 摆放，逐轴检查为 "
          ) +
            checks +
            copy(".", "。")
        )
      );
    } else if (!fixed) {
      const sorted = (a) => [...a].sort((x, y) => x - y),
        a = sorted(box),
        b = sorted(container);
      const bad = a.findIndex((n, i) => n > b[i]);
      out.append(
        make(
          "p",
          copy(
            "Sort both triples from shortest to longest. At position " + (bad + 1) + ", ",
            "两组尺寸分别从小到大排，第 " + (bad + 1) + " 位已经有 "
          ) +
            a[bad] +
            " > " +
            b[bad] +
            copy(". Too few container dimensions are long enough.", "。容器里足够长的轴不够用。")
        )
      );
    }
    out.append(
      make(
        "p",
        fixed
          ? copy("One box, fixed axes. No rotation.", "只检查一个箱子，固定朝向。")
          : copy(
              "One box, same units. " + fits.length + " of " + count + " distinct axis-aligned arrangements fit.",
              "只算一个箱子，尺寸单位相同。沿坐标轴去重后，" + count + " 种摆法里有 " + fits.length + " 种可行。"
            ),
        "guide-hint"
      )
    );
    addRefs(out, [projectRef("pack/rotate")[0]]);
    buttons(out, [
      fixed ? ["Allow rotation", "允许旋转"] : ["Without rotation?", "不能旋转呢？"],
      "demo",
      "pack/check",
    ]);
  }
  function packingPlan(out, r) {
    const { total, container, layout, volume, capacity, groups, fixed, state } = r;
    const d = (a) => a.join("×");
    const start = copy(
      fixed ? "Fixed orientation" : "Right-angle turns allowed",
      fixed ? "固定原朝向" : "允许沿坐标轴换向"
    );
    const short = groups.map((g) => g.count + " × (" + d(g.dims) + ")").join(" + ");
    const head =
      state === "fits"
        ? copy("Yes. All " + total + " boxes fit.", total + " 个箱子都能放下。")
        : state === "unsure"
          ? copy("No layout found yet.", "暂时没找到摆法。")
          : copy("They won't all fit.", "无法全部放下。");
    out.append(
      make("h3", head),
      make("p", start + copy(" · Container ", " · 容器 ") + d(container)),
      make("p", short, "guide-hint")
    );
    const group = groups[r.group];
    if (state === "fits") {
      // Describe consecutive equal boxes arranged along a common axis.
      const rows = [];
      for (let i = 0; i < layout.length; ) {
        const a = layout[i],
          b = layout[i + 1];
        const axis = b?.at.findIndex((v, k) => v !== a.at[k]);
        let n = 1;
        if (axis >= 0)
          while (i + n < layout.length) {
            const t = layout[i + n];
            if (
              t.group !== a.group ||
              d(t.dims) !== d(a.dims) ||
              !t.at.every((v, k) => v === a.at[k] + (k === axis ? n * a.dims[k] : 0))
            )
              break;
            n++;
          }
        const span = a.dims.map((v, k) => (k === axis ? v * n : v));
        const origin = "(" + a.at.join(", ") + ")";
        rows.push(
          copy(
            "At " +
              origin +
              " place " +
              n +
              " × " +
              d(a.dims) +
              (n > 1 ? " along " + "XYZ"[axis] + ", occupying " + d(span) : "") +
              ".",
            "从 " +
              origin +
              " 起，" +
              (n > 1
                ? "沿 " + "XYZ"[axis] + " 轴排 " + n + " 个 " + d(a.dims) + "，占 " + d(span)
                : "放 1 个 " + d(a.dims)) +
              "。"
          )
        );
        i += n;
      }
      out.append(
        make(
          "p",
          copy(
            "Start at corner (0, 0, 0). Dimensions and coordinates use X, Y, Z order.",
            "把容器的一角当作 (0, 0, 0)，尺寸和坐标都按 X、Y、Z 顺序读。"
          )
        )
      );
      const steps = make("ol");
      for (const row of rows) steps.append(make("li", row));
      const details = make("details"),
        coords = make("ol");
      for (const t of layout) coords.append(make("li", d(t.dims) + " @ (" + t.at.join(", ") + ")"));
      details.append(make("summary", copy("Check all coordinates", "核对每个箱子的起点")), coords);
      out.append(
        steps,
        details,
        make(
          "p",
          copy("Checked every boundary and pair. Volume ", "已逐个检查边界和两两重叠。体积占用 ") +
            volume +
            " / " +
            capacity +
            copy(". Geometric fit only.", "。只验证几何摆放。"),
          "guide-hint"
        )
      );
    } else if (state === "volume")
      out.append(
        make(
          "p",
          copy("Total box volume exceeds capacity. ", "箱子总体积超过容器容量。") + volume + " > " + capacity
        )
      );
    else if (state === "side")
      out.append(
        make(
          "p",
          copy(
            "Even one " + d(group.dims) + " box cannot fit in the allowed orientations.",
            d(group.dims) + " 的箱子在允许的朝向下，单个也放不下。"
          )
        )
      );
    else if (state === "grid") {
      const bound = d(r.grid) + " = " + r.grid.reduce((a, b) => a * b);
      out.append(
        make(
          "p",
          copy(
            "The " +
              group.count +
              " boxes of size " +
              d(group.dims) +
              " can only use " +
              d(r.dims) +
              ". At most " +
              bound +
              " fit.",
            "这 " +
              group.count +
              " 个 " +
              d(group.dims) +
              " 箱子只能按 " +
              d(r.dims) +
              " 摆。最多放 " +
              bound +
              " 个。"
          )
        )
      );
      out.append(
        make(
          "p",
          copy(
            "Divide each start coordinate by that box side and round down. No two boxes can have the same three indices without overlapping.",
            "把每个箱子的起点坐标分别除以对应边长，向下取整。三个编号都相同的两个箱子一定重叠。"
          ),
          "guide-hint"
        )
      );
    } else
      out.append(
        make(
          "p",
          copy(
            "Volume fits, but that alone proves nothing. The local search stopped at its limit. Other arrangements may work.",
            "体积足够，空间形状还要匹配。本机只搜索部分摆法，仍可能有解。"
          )
        )
      );
    addRefs(out, [projectRef("pack/check")[0]]);
    buttons(out, [fixed ? ["Allow rotation", "允许旋转"] : ["Without rotation?", "不能旋转呢？"], "pack/check"]);
  }

  const homeNotes = {
    projects: [
      "Four projects are here. Try a packing problem, explore the AI assistant, see how knot invariants are checked or read the SVD-DNN study.",
      "这里有四项公开工作。可以试算装箱、体验 AI 问答与聊天、核对结不变量，或查看图像二分类研究。",
      ["pack", "knots", "svd", "about"],
    ],
    profile: [
      "Qiyu Dong studies mathematics at HKUST. His projects cover 3D packing and computational knot theory. His interactive lessons are in Chinese.",
      "董骐与在香港科技大学学习数学，项目涉及三维装箱和计算结理论。本站还提供中文交互讲义。",
      ["projects", "learn"],
    ],
    tech: [
      "Packing uses C++ and Python with OR-Tools CP-SAT. The knot calculator uses Python, SymPy and PySide6. This assistant combines browser retrieval, Qwen3.5 4B on an RTX 3070 Laptop GPU, Cloudflare Workers and the two calculators.",
      "装箱项目用 C++、Python 和 OR-Tools CP-SAT。结理论计算器用 Python、SymPy 和 PySide6。本站助手结合浏览器检索、RTX 3070 Laptop 上的 Qwen3.5 4B、Cloudflare Workers 和这两个计算器。",
      ["pack", "knots"],
    ],
    cv: [
      "The CV is available as a PDF. The projects and coursework are also on this page.",
      "可以直接打开 PDF 简历，也可以在本页浏览项目和修过的课程。",
      ["projects", "profile"],
    ],
    contact: [
      "For a question or correction, use the contact link below. For a lesson, include the page and the step you want to discuss. This chat cannot contact the owner.",
      "建议或勘误可以通过联系页发给站主，最好附上课程链接和具体步骤。此处没有代为发送消息。",
      ["projects", "learn"],
    ],
    apps: [
      "The 3D packing app and the knot calculator both have Windows packages. Which one would you like to try?",
      "装箱和结理论计算器都有 Windows 版本。请选择想试用的程序。",
      ["pack/app", "knots/app"],
    ],
    intro: [
      "I can explain the projects, check a 3D layout, compute a braid’s reduced Jones polynomial or find a step in the notes. Ask in English or Chinese.",
      "我可以解释公开项目、试排多个箱子、计算辫子闭包的 Jones 多项式，也能帮你查一行推导。中英文都可以问。",
      ["projects", "learn", "about"],
    ],
    about: [
      "I’m the guide on Qiyu Dong’s website. Search and calculations run in your browser. The site computer runs Qwen3.5 4B on demand. Opt in to AI answers to send the current question and source ID through Cloudflare to the site GPU, with cloud AI as backup. No chat history. Calculator and assistant-profile requests use the chat quota (30 per network daily) and send only the current question and language. Explain and Quiz send only a public reference, version, language and action. Clear or reload to switch off. Five new course requests per network daily, including failed attempts. Fallback counts once and cached answers are free. Reset at 00:00 UTC.",
      "我是董骐与个人网站的助手，默认在浏览器中检索和试算。站主电脑按需运行 Qwen3.5 4B。开启 AI 问答才会把当前问题和资料编号经 Cloudflare 发给站主显卡或云端，不发对话历史。计算和助手身份查询只发当次问题和语言，用每天 30 次的聊天额度。讲解和自测只发公开资料编号、版本、语言和操作。清空或刷新后回到本机。每个出口网络每天 5 次新课程生成，失败也计入，自动切换只计一次，命中缓存不扣次数。北京时间 8 点重置。",
      ["projects", "learn"],
    ],
    learn: [
      "Start with binary search, a system of equations or the knot theory walkthrough. You can open any lesson directly.",
      "可以从二分搜索、解方程组或结理论的例题入手。任何一课都可以直接打开。",
      ["algorithms", "linear", "knotCourse"],
    ],
    algorithms: [
      "Start with binary search and its loop invariant. Then compare running times and design a faster way to count inversions using merge sort.",
      "先用二分搜索学会说明循环为什么正确。再学习比较运行时间，最后用归并设计更快的逆序对计数法。",
      [
        ["Count inversions in [2,4,1,3,5]", "数一数 [2,4,1,3,5] 的逆序对"],
        ["Can Dijkstra handle negative edges?", "Dijkstra 能有负边吗？"],
      ],
    ],
    linear: [
      "Start with the intersection of two lines. Then use vectors and matrices to describe transformations, projections and eigenvectors.",
      "先看两条直线怎么相交，再用向量和矩阵描述变换、投影与特征向量。",
      [starters[2], ["What does a negative determinant mean?", "负行列式代表什么？"]],
    ],
    knotCourse: [
      "Follow the trefoil example to see why a difference in second derivatives can rule out equal polynomials. You can read the definitions first.",
      "跟着三叶结例题，看看为什么二阶导数不同可以排除两个多项式相等。也可以先读结与链环的定义。",
      [["Does linking number zero imply a split link?", "缠绕数为零就一定能分开吗？"], "knots"],
    ],
    format: [
      "Try “2 boxes 3×3×3 in 8×8×8”. Use the same units and integer sides 1–10,000. Up to 8 groups, 32 boxes. Right-angle rotations or fixed orientation only.",
      "试试「2个 3×3×3 放进 8×8×8」。最多 8 组、共 32 个箱子，尺寸同单位，三边用 1 到 10000 的整数。可沿坐标轴换向或固定原朝向。",
      [starters[0], "pack/rotate"],
    ],
    unknown: [
      "I couldn’t find a reliable answer in this site’s public notes. Try a project name, a math concept or one of the examples below.",
      "没有找到可靠的公开资料。可以补上项目名称、数学概念，或换成下面的例题。",
      ["projects", "learn", "demo"],
    ],
  };
  function home(out, id) {
    if (id === "demo") {
      packingExample(out, window.siteGuide.fit([4, 2, 3], [3, 4, 2]));
      return;
    }
    if (!Object.hasOwn(homeNotes, id)) id = "unknown";
    const row = homeNotes[id];
    out.append(make("p", pick(row)));
    const catalog = {
      algorithms: ["Algorithms · COMP3711H", "算法课", "algorithms/", "a01"],
      linear: ["Linear algebra", "线性代数", "linear-algebra/", "l00"],
      knotCourse: ["Knot theory", "结理论", "knot-theory/", "k"],
    };
    if (Object.hasOwn(catalog, id)) {
      const c = catalog[id],
        refs = [[pick(c), "learn/" + c[2]]];
      if (reader?.pages.has(c[3]))
        refs.push([copy("First lesson", "第一节"), "learn/" + reader.pages.get(c[3]).path]);
      addRefs(out, refs);
    } else if (id === "profile" || id === "cv")
      addRefs(out, [
        [copy("View CV", "简历"), "assets/Qiyu_Dong_CV_AIMed.pdf"],
        [copy("Coursework", "修读课程"), "#coursework"],
      ]);
    else if (id === "contact") addRefs(out, [[copy("Contact", "联系方式"), "#contact"]]);
    else if (id === "projects" || id === "tech")
      addRefs(out, [
        [copy("Projects", "项目简介"), "#projects"],
        [copy("AI architecture", "AI 架构演示"), "projects/assistant/index.html"],
        ["GitHub", "https://github.com/Dongqiyu829"],
      ]);
    else if (id === "learn") addRefs(out, [["Learning Studio", "#learning"]]);
    else if (id === "about") addRefs(out, [
      [copy("Try the architecture demo", "体验架构演示"), "projects/assistant/index.html"],
      [copy("Chat about other topics", "自由聊天"), "chat/index.html"],
      [copy("How it works", "实现说明"), guideDocs],
    ]);
    else if (id === "unknown") {
      const chat = make("a", copy("Start a separate chat ↗", "到自由聊天另开话题 ↗"), "off-topic");
      chat.href = "chat/index.html";
      out.append(chat);
    }
    buttons(out, row[2]);
  }

  function course(out, results) {
    for (const r of results) {
      if (!r.primary) {
        if (r.help && r.needsInput) out.append(make("p", zh ? r.help : r.englishHelp, "guide-hint"));
        else if (results.length === 1) home(out, "unknown");
        else out.append(make("p", copy("I couldn't verify this part. ", "这部分还没有可靠依据。") + r.question));
        continue;
      }
      const item = r.primary,
        page = reader.pages.get(item.page);
      if (r.practiceOnly) {
        out.append(make("h3", page.title), make("p", item.topic));
        const refs = [[copy("Read the explanation", "查看讲义原文"), "learn/" + page.path + "#" + item.id]];
        if (page.practice)
          refs.push([copy("Try the exercise", "练习题"), "learn/" + page.path + "#" + page.practice]);
        addRefs(out, refs);
        continue;
      }
      const key = item.key;
      const ex = r.example;
      const text = !zh && window.guideCourses.summary(r);
      if (r.context)
        out.append(
          make(
            "p",
            copy("Same input · ", "沿用输入 · ") + (r.context.match(/\[\[.*?\]\]/)?.[0] || r.context),
            "guide-hint"
          )
        );
      if (ex) {
        const en = zh ? null : window.guideCourses.worked(ex);
        out.append(make("h3", en?.result || ex.result));
        const list = make("ol");
        for (const step of en?.steps || ex.steps) list.append(make("li", step));
        out.append(list);
      } else {
        if (r.suggestion || (!zh && !text))
          out.append(
            make("p", copy("Related notes · check the conditions", "相关讲义 · 请核对条件"), "guide-hint")
          );
        if (text) out.append(make("p", text));
        else if (r.bridge) out.append(make("p", r.bridge));
        else {
          out.append(make("h3", item.topic));
          const p = make("p", item.text);
          p.lang = "zh-Hans";
          out.append(p);
        }
      }
      const levels =
        item.page[0] === "a"
          ? copy("Algorithms", "算法")
          : item.page === "k"
            ? copy("Knot theory", "结理论")
            : copy("Linear algebra", "线代");
      const caption = (levels + " " + item.page.slice(1).toUpperCase()).trim();
      const original = (it) => {
        const details = make("details");
        details.append(make("summary", copy("Notes (中文) · ", "讲义 · ") + it.topic), make("p", it.text));
        details.lastChild.lang = "zh-Hans";
        const next = reader.pages.get(it.page);
        addRefs(details, [[copy("Read in context", "定位原文"), "learn/" + next.path + "#" + it.id]]);
        out.append(details);
      };
      if (ex || r.bridge || text) original(item);
      if (r.more) original(r.more);
      const links = [[caption + " · " + copy("Source", "原文"), "learn/" + page.path + "#" + item.id]];
      if (page.practice) links.push([copy("Practice", "练习"), "learn/" + page.path + "#" + page.practice]);
      addRefs(out, links);
      if (results.length === 1) {
        let next = [];
        if (ex && r.input?.includes("[["))
          next = [
            ...(item.page === "l07" ? [["Eigenvalues?", "特征值呢？"]] : [["Determinant?", "行列式呢？"]]),
            ...(item.page === "l04t" ? [["Rank?", "秩呢？"]] : [["Trace?", "迹呢？"]]),
          ];
        else if (item.page === "a06")
          next = ex
            ? [
                ["Do equal values count?", "相等的算吗？"],
                ["How does merging count inversions?", "归并为什么能一次数多个逆序对？"],
              ]
            : [["Count inversions in [2,2,1]", "[2,2,1] 有几个逆序对？"]];
        else if (item.page === "a17") {
          const shift = ["Why not add a constant to all edges?", "每条边加同一个常数行吗？"];
          next =
            key === "a17/edge-shift"
              ? [["Why nonnegative weights?", "Dijkstra 为何需要非负边？"]]
              : key === "a17/19"
                ? [["Show a counterexample", "给我看一个反例"], shift]
                : [shift];
        } else if (item.page === "l10" || item.page === "l07") next = [starters[2]];
        else if (item.page === "k") next = ["knots/check", "knotCourse"];
        else if (item.page === "l12") next = ["svd"];
        buttons(out, next);
      }
    }
  }

  function busy(flag) {
    form.querySelector("button").disabled = flag;
    form.setAttribute("aria-busy", String(flag));
    langButton.disabled = flag;
    status.textContent = flag ? copy("Checking sources…", "正在查找来源…") : readyMessage();
  }
  function scrollToQuestion() {
    // Show the complete current turn in the document flow, even at 200% zoom.
    const rect = root.getBoundingClientRect();
    const height = window.visualViewport?.height || innerHeight;
    if (rect.top < 50 || rect.bottom > height - 5)
      root.scrollIntoView({ block: rect.height + 68 > height ? "start" : "center", behavior: "instant" });
  }
  function calculator(out, task, info) {
    const api = window.siteCalculators;
    if (task.kind === "pack" && !task.denied && (info?.multi || info?.fit)) {
      out.append(make("small", copy("Browser calculation · independently arranged", "浏览器计算 · 本页独立试排"), "plus-info"));
      if (info.multi) packingPlan(out, info.multi);
      else packingExample(out, info.fit);
      return;
    }
    const title = task.kind === "identity" ? copy("About this assistant", "关于本站助手") :
      task.kind === "jones" ? copy("Browser calculation · Jones", "浏览器计算 · Jones 多项式") :
      task.kind === "pack" ? copy("3D packing · inputs", "三维装箱 · 输入格式") : copy("Check the input", "请核对输入");
    const raw = api.local(task, zh);
    const cls = task.kind === "identity" ? "static-profile" : "";
    const body = make("p", api.display(raw), cls);
    body.dataset.plain = raw;
    out.append(make("h3", title, cls), body);
    if (task.kind === "jones") {
      addRefs(out, [[copy("Normalization and implementation", "核对归一化与实现"),
        "https://github.com/Dongqiyu829/Calculator-of-Knots-and-Links/blob/cac0420934a0fa62e4f4d4119b9f2a22426ef1ca/src/invariants/temperley_lieb.py"]]);
    } else if (task.kind === "pack") addRefs(out, [projectRef("pack/check")[0]]);
    else if (task.kind === "identity") addRefs(out, [[copy("How the assistant works", "了解本站助手"), "projects/assistant/"]]);
  }
  function render({ q, selected, info, results, error, tool }, automatic = false) {
    const out = make("article");
    out.lang = zh ? "zh-Hans" : "en";
    const said = make("p", q, "said");
    said.lang = /[\u3400-\u9fff]/.test(q) ? "zh-Hans" : "en";
    out.append(said);
    if (error) {
      out.append(
        make(
          "p",
          copy(
            "The guide couldn't load all its sources. Retry, or open a page directly.",
            "资料加载失败。请重试，也可以直接打开原页。"
          )
        )
      );
      addRefs(out, [
        [copy("Projects", "项目"), "#projects"],
        [copy("Lessons", "课程"), "#learning"],
      ]);
      out.append(button(copy("Retry", "重试"), () => submit(q, selected)));
    } else if (tool) calculator(out, tool, info);
    else if (info?.multi) packingPlan(out, info.multi);
    else if (info?.fit) packingExample(out, info.fit);
    else if (projects.entries.has(info?.id)) project(out, info);
    else if (info?.id) home(out, info.id);
    else course(out, results);
    if (!error && (tool || info?.fit || info?.multi || projects.entries.has(info?.id) || results?.some((r) => r.primary)))
      offerCopy(out);
    if (!error && tool) {
      if (automatic) window.studyCoach?.toolReply?.(out, tool, zh, q);
    } else if (!error && window.studyCoach) {
      if (projects.entries.has(info?.id))
        window.studyCoach.attach(out, {
          edition: version,
          key: "project/" + info.id,
          zh,
          automatic,
          question: info.kind === "related" ? null : q,
        });
      else if (results?.length === 1 && results[0].primary && !results[0].practiceOnly && !results[0].bridge) {
        const it = results[0].primary;
        window.studyCoach.attach(out, {
          edition: courseVersion,
          key: it.page + "/" + it.id,
          zh,
          automatic,
          question: results[0].example || results[0].context || results[0].suggestion ? null : q,
        });
      }
    }
    return out;
  }
  async function submit(query, selected = null) {
    const q = query.trim();
    if (!q || q.length > 300 || form.getAttribute("aria-busy") === "true") return;
    if (!changed) {
      if (/[\u3400-\u9fff]/.test(q)) zh = true;
      else if (q.match(/[a-z]{3,}/gi)?.length >= 1) zh = false;
      labels();
    }
    const automatic = window.studyCoach?.enabled === true;
    const id = ++token,
      prior = previous;
    let out;
    field.value = "";
    if (document.activeElement === field && matchMedia("(pointer:coarse)").matches) field.blur();
    busy(true);
    reset.hidden = false;
    window.studyCoach?.cancel();
    stopExplanation();
    const turn = { q, selected, tool:selected ? null : window.siteCalculators?.classify(q) };
    let info,
      next = null,
      pass = true;
    try {
      await loadGuide();
      if (id !== token) return;
      const route = selected ? { answer: { id: selected } } : projects.route(q, prior);
      info = route.answer;
      if (!turn.tool && (!info || route.checkTitle || ["linear", "algorithms"].includes(info.id))) {
        try {
          await loadCourses();
          if (id !== token) return;
          if (route.checkTitle && window.guideCourses.prefer(reader, q, projects.entries.has(info.id)))
            info = null;
        } catch (e) {
          if (!info) throw e;
        }
      }
      turn.info = info;
      if (turn.tool && !info?.fit && !info?.multi) next = turn.tool.kind==="jones" ? {id:"knots/jones"} : null;
      else if (info?.fit || info?.multi || projects.entries.has(info?.id)) next = info;
      else if (info?.id === "demo") next = { fit: window.siteGuide.fit([4, 2, 3], [3, 4, 2]) };
      else if (!info) {
        turn.results = window.guideCourses.ask(reader, q, prior?.course);
        const last = turn.results.filter((r) => r.primary).at(-1);
        if (last) next = { course: last };
      }
      out = render(turn, automatic);
    } catch {
      pass = false;
      turn.error = !turn.tool;
      out = render(turn);
    }
    if (id !== token) return;
    current = turn;
    if (pass) previous = next;
    for (const s of log.querySelectorAll(
      ".again, article > button, .study-plus, .plus-reply .plus-status, .ai-action, .copy-answer, .refs textarea"
    ))
      s.remove();
    if (log.firstElementChild) {
      const last = log.firstElementChild;
      for (const d of last.querySelectorAll("details")) d.open = false;
      past.append(last);
      if (past.children.length > 7) past.firstElementChild.remove();
      history.open = false;
      history.hidden = false;
    }
    log.append(out);
    welcome.hidden = true;
    log.hidden = false;
    busy(false);
    scrollToQuestion();
    if (!field.value && !matchMedia("(pointer:coarse)").matches) {
      if (form.getBoundingClientRect().bottom <= innerHeight) field.focus({ preventScroll: true });
      else log.focus({ preventScroll: true });
    }
  }
  function clear() {
    token++;
    previous = null;
    current = null;
    stopExplanation();
    busy(false);
    log.replaceChildren();
    log.hidden = true;
    history.hidden = true;
    history.open = false;
    past.replaceChildren();
    window.studyCoach?.clear();
    welcome.hidden = false;
    reset.hidden = true;
    field.value = "";
    if (matchMedia("(pointer:coarse)").matches) langButton.focus({ preventScroll: true });
    else field.focus({ preventScroll: true });
  }
  langButton.addEventListener("click", () => {
    changed = true;
    zh = !zh;
    labels();
    if (current && form.getAttribute("aria-busy") !== "true") {
      stopExplanation();
      window.studyCoach?.cancel();
      log.replaceChildren(render(current));
      scrollToQuestion();
    }
  });
  about.addEventListener("click", () => {
    infoPanel.hidden = !infoPanel.hidden;
    about.setAttribute("aria-expanded", String(!infoPanel.hidden));
  });
  reset.addEventListener("click", clear);
  document.querySelector(".nav-ask").addEventListener("click", () => {
    if (!matchMedia("(pointer:coarse)").matches) field.focus({ preventScroll: true });
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit(field.value);
  });
  for (const card of document.querySelectorAll("#projects [data-guide]")) {
    const key = card.dataset.guide;
    const actions = make("div", "", "project-actions");
    const question = projectQuestions[key];
    const open = button("", () => {
      if (form.getAttribute("aria-busy") === "true") return;
      submit(pick(question), question[2]);
    });
    open.className = "ask-project";
    open.dataset.topic = key;
    actions.append(card.querySelector(".textlink"), open);
    card.append(actions);
  }
  labels();
  langButton.hidden = false;
  root.querySelector(".guide-foot").hidden = false;
  form.hidden = false;
})();
