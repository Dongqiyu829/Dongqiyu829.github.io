/* Optional companion to the local result. Accept public identifiers only.
   No access to the question field, conversation, browser storage or clipboard. */
(() => {
  "use strict";
  const endpoint = "https://qiyu-study-guide.1520027980.workers.dev/v1/explain";
  const memory = new Map();
  let active = null,
    until = 0,
    left,
    reset = 0,
    wake;
  const el = (name, value, cls) => {
    const n = document.createElement(name);
    if (value) n.textContent = value;
    if (cls) n.className = cls;
    return n;
  };
  const cancel = () => {
    active?.abort();
    active = null;
  };
  function attach(target, { edition, key, zh }) {
    if (!/^[a-zA-Z0-9_.-]{1,24}$/.test(edition) || !/^[a-zA-Z0-9_./-]{1,85}$/.test(key)) return;
    const lang = zh ? "zh" : "en";
    const say = (en, cn) => (zh ? cn : en);
    const group = el("div", null, "study-plus");
    const controls = el("div", null, "plus-controls");
    const info = el("small", null, "plus-info"),
      status = el("div", null, "plus-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const result = el("div", null, "plus-result");
    const choices = ["teach", "quiz"];
    const labels = [say("Gemma · Explain", "Gemma 讲解"), say("Gemma · Quiz", "Gemma 自测")];
    const cacheKey = (m) => [edition, key, lang, m].join("|");
    const buttons = choices.map((mode, i) => {
      const b = el("button", labels[i]);
      b.type = "button";
      b.dataset.mode = mode;
      b.addEventListener("click", () => run(mode));
      controls.append(b);
      return b;
    });
    function refresh() {
      if (reset && Date.now() >= reset) {
        left = undefined;
        reset = 0;
      }
      const blocked = until > Date.now();
      clearTimeout(wake);
      if (blocked)
        wake = setTimeout(
          () => {
            if (group.isConnected) refresh();
          },
          until - Date.now() + 100
        );
      const copy = say("Public source · no chat sent", "只发资料编号等，不发提问");
      const limit = blocked
        ? say("Daily limit · local answers until 00:00 UTC", "今日额度已用完，已切回本机，北京时间 8 点重置")
        : left === undefined
          ? say("5 new requests per network daily", "同一网络每天 5 次新生成")
          : say(left + " of 5 new requests left today", "本网络今日剩 " + left + " 次");
      info.textContent = copy + " · " + limit;
      for (const b of buttons) {
        const stored = memory.has(cacheKey(b.dataset.mode));
        b.disabled = !!active || (blocked && !stored);
        b.title = stored
          ? say("Reuse this result", "查看已有结果")
          : say("Use Cloudflare for this public source only", "用 Cloudflare 解读这段公开资料");
      }
    }
    function show(data, reused) {
      const source =
        data.via === "station" ? say("Site GPU · Gemma 3", "站主设备 · Gemma 3") : "Cloudflare · Gemma 4";
      result.replaceChildren(
        el(
          "small",
          source +
            (reused || data.cached ? say(" · cached", " · 缓存") : "") +
            say(" · Check against the source", " · 生成内容，请核对原文")
        ),
        el("p", data.text)
      );
      if (data.answer) {
        const d = el("details");
        d.append(el("summary", say("Check my answer", "展开核对答案")), el("p", data.answer));
        result.append(d);
      }
      status.textContent = say("Ready", "可查看");
      status.classList.add("plus-sr");
    }
    function fallback(message) {
      status.classList.remove("plus-sr");
      status.textContent = message + say(" Using the local answer above.", " 已自动使用上方本机答案。");
    }
    async function run(mode) {
      if (active || !group.isConnected) return;
      const slot = cacheKey(mode),
        saved = memory.get(slot);
      if (saved) {
        show(saved, true);
        return;
      }
      if (until > Date.now()) {
        refresh();
        return;
      }
      const ac = new AbortController();
      active = ac;
      const timer = setTimeout(() => ac.abort(), 29000);
      result.replaceChildren();
      refresh();
      status.classList.remove("plus-sr");
      status.textContent = say("Reading the published excerpt…", "正在解读公开资料…");
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          mode: "cors",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          signal: ac.signal,
          body: JSON.stringify({ edition, key, lang, mode }),
        });
        if (!res.ok) throw Error("offline");
        const data = await res.json();
        if (active !== ac || !group.isConnected) return;
        if (
          Number.isInteger(data.left) &&
          data.left >= 0 &&
          data.left <= 5 &&
          Number.isSafeInteger(data.reset) &&
          data.reset > Date.now() &&
          data.reset < Date.now() + 90000000
        ) {
          left = data.left;
          reset = data.reset;
          if (left === 0 || data.state === "budget") until = reset;
        }
        if (data.state === "limit" || data.state === "budget") {
          fallback(say("Daily limit reached.", "今日额度已用完。"));
          return;
        }
        if (data.state === "busy") {
          fallback(say("Service busy.", "服务暂忙。"));
          return;
        }
        if (
          data.state !== "answer" ||
          data.key !== key ||
          !["station", "cloud"].includes(data.via) ||
          typeof data.text !== "string" ||
          !data.text ||
          data.text.length > 650 ||
          (mode === "quiz"
            ? typeof data.answer !== "string" || !data.answer || data.answer.length > 510
            : data.answer !== undefined)
        )
          throw Error("No verified response");
        if (memory.size >= 12) memory.delete(memory.keys().next().value);
        memory.set(slot, data);
        show(data, false);
      } catch {
        if (active === ac && group.isConnected)
          fallback(say("Gemma is unavailable for this excerpt.", "这段资料暂时没有可用的 Gemma 回复。"));
      } finally {
        clearTimeout(timer);
        if (active === ac) {
          active = null;
          refresh();
        }
      }
    }
    group.append(controls, info, status, result);
    target.append(group);
    refresh();
    // A tab left open overnight can try again without a page reload.
    group.addEventListener("pointerenter", refresh);
  }
  window.studyCoach = Object.freeze({
    attach,
    cancel,
    clear() {
      cancel();
      memory.clear();
    },
  });
})();
