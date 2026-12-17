/* The reader stays in control. A submitted question leaves this page only in
   opt-in AI mode. Public explain/quiz buttons never send query text. */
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
  // This inexpensive prefilter is shared with the browser. It catches obvious
  // private strings and prompt control sequences, not every possible secret.
  function safeQuestion(q) {
    return (
      typeof q === "string" &&
      q === q.trim() &&
      q.length >= 2 &&
      q.length <= 220 &&
      new TextEncoder().encode(q).length <= 640 &&
      /[A-Za-z\u3400-\u9fff]/.test(q) &&
      !/[\p{C}@＠]|https?:|www\.|(?:\d[\s-]?){7}|[A-Za-z0-9_-]{32}|<\||\|>|_of_turn|<\/?[a-z]+[ >]|<unused|<start_of|<end_of|(?:password|api[ _-]?key|bearer\s|secret|token\b|ignore (?:all|previous)|system\s*:)|密码|验证码|密钥|手机号|身份证|银行卡|住址|忽略(?:之前|上面|所有)|系统提示/iu.test(
        q.normalize("NFKC")
      )
    );
  }
  let enabled = false,
    modeRoot,
    toggle,
    notice,
    bilingual = true,
    repaint;
  function modeText() {
    if (!modeRoot) return;
    const zh = bilingual;
    const say = (en, cn) => (zh ? cn : en);
    const blocked = until > Date.now();
    toggle.textContent = blocked
      ? say("Local mode", "本机问答")
      : enabled
        ? say("AI answers · on", "AI 问答已开")
        : say("AI answers", "AI 问答");
    toggle.disabled = blocked;
    toggle.setAttribute("aria-pressed", String(enabled && !blocked));
    notice.textContent = blocked
      ? say("Daily limit reached. Back at 00:00 UTC.", "今日额度已用完，北京时间 8 点重置。")
      : enabled
        ? say(
            "Only this question and source ID go via Cloudflare to the site GPU or cloud AI. Leave out private details.",
            "当前问题和资料编号经 Cloudflare 发给站主显卡或云端。请勿填写隐私。"
          )
        : say("Local search. Turn on to send your question.", "本机检索，开启后发送当次提问。");
  }
  function mount(host, zh = true) {
    if (!host) return;
    bilingual = zh;
    if (!modeRoot) {
      modeRoot = el("div", null, "coach-mode");
      toggle = el("button");
      toggle.id = "coach-toggle";
      toggle.type = "button";
      notice = el("small");
      notice.id = "coach-notice";
      toggle.setAttribute("aria-describedby", notice.id);
      toggle.addEventListener("click", () => {
        enabled = !enabled;
        if (!enabled && active?.direct) {
          const refresh = repaint;
          cancel();
          repaint = refresh;
        }
        modeText();
        repaint?.();
      });
      modeRoot.append(toggle, notice);
      host.after(modeRoot);
    }
    modeText();
  }
  const cancel = () => {
    const task = active;
    active = null;
    task?.abort();
    task?.onStop?.();
    repaint = undefined;
  };
  function attach(target, { edition, key, zh, question, automatic = false }) {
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
    const inline = el("div", null, "plus-reply");
    inline.setAttribute("aria-live", "polite");
    const mainStatus = el("div", null, "plus-status");
    const mainResult = el("div", null, "plus-result");
    inline.append(mainStatus, mainResult);
    const safe = safeQuestion(question);
    const choices = ["teach", "quiz"];
    const labels = [say("AI · Explain", "AI 讲解"), say("AI · Quiz", "AI 自测")];
    const cacheKey = (m) => [edition, key, lang, m].join("|");
    const buttons = choices.map((mode, i) => {
      const b = el("button", labels[i]);
      b.type = "button";
      b.dataset.mode = mode;
      b.addEventListener("click", () => run(mode));
      controls.append(b);
      return b;
    });
    const direct = el("button", say("Answer this question", "回答这一问"));
    direct.type = "button";
    direct.dataset.mode = "ask";
    direct.hidden = true;
    direct.addEventListener("click", () => run("ask"));
    controls.prepend(direct);
    let attempted = false;
    function refresh() {
      if (reset && Date.now() >= reset) {
        left = undefined;
        reset = 0;
      }
      const blocked = until > Date.now();
      modeText();
      clearTimeout(wake);
      if (blocked)
        wake = setTimeout(
          () => {
            if (group.isConnected) refresh();
            else modeText();
          },
          until - Date.now() + 100
        );
      const copy = say("Explain & Quiz don’t send your question", "讲解和自测不发提问");
      const limit = blocked
        ? say("Daily limit · local answers until 00:00 UTC", "今日额度已用完，已切回本机，北京时间 8 点重置")
        : left === undefined
          ? say("5 new requests per network daily", "同一网络每天 5 次新生成")
          : say(left + " of 5 new requests left today", "本网络今日剩 " + left + " 次");
      info.textContent = copy + " · " + limit;
      direct.hidden = !enabled || attempted || !safe || blocked;
      direct.disabled = !!active;
      for (const b of buttons) {
        const stored = memory.has(cacheKey(b.dataset.mode));
        b.disabled = !!active || (blocked && !stored);
        b.title = stored
          ? say("Reuse this result", "查看已有结果")
          : say("Use only the published source", "仅解读公开资料，不发送提问");
      }
    }
    function show(data, reused, directAnswer = false) {
      const target = directAnswer ? mainResult : result;
      const source =
        data.via === "station"
          ? say("RTX 3070", "站主 RTX 3070") +
            (data.engine === "qwen35-9b" ? " · Qwen3.5 9B" : data.engine === "qwen35-4b" ? " · Qwen3.5 4B" :
              data.engine === "station" ? "" : " · Gemma 3")
          : "Cloudflare · Gemma 4";
      target.replaceChildren(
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
      if (directAnswer) {
        mainStatus.textContent = "";
        return;
      }
      status.textContent = say("Ready", "可查看");
      status.classList.add("plus-sr");
    }
    function feedback(message, isAsk) {
      if (isAsk) {
        mainStatus.textContent = message + say(" Showing the local answer.", " 已使用下方本机答案。");
        return;
      }
      status.classList.remove("plus-sr");
      status.textContent = message + say(" Using the local answer above.", " 已自动使用上方本机答案。");
    }
    async function run(mode) {
      if (active || !group.isConnected) return;
      const isAsk = mode === "ask";
      if (isAsk && !(enabled && safe)) return;
      // Only exact repeats within this page can reuse a private answer.
      const slot = isAsk ? JSON.stringify([edition, key, lang, mode, question]) : cacheKey(mode),
        saved = memory.get(slot);
      if (saved) {
        if (isAsk) attempted = true;
        show(saved, true, isAsk);
        refresh();
        return;
      }
      const fallback = (message) => feedback(message, isAsk);
      if (until > Date.now()) {
        fallback(say("Daily limit reached.", "今日额度已用完。"));
        refresh();
        return;
      }
      const ac = new AbortController();
      active = ac;
      ac.direct = isAsk;
      const timer = setTimeout(() => ac.abort(), 45000);
      ac.onStop = () => {
        clearTimeout(timer);
        if (isAsk) {
          mainStatus.textContent = "";
          attempted = false;
        }
        refresh();
      };
      if (isAsk) {
        attempted = true;
        mainResult.replaceChildren();
        mainStatus.textContent = say(
          "AI is answering. The local source is ready below.",
          "AI 正在回答，可以先看下方本机解答。"
        );
      } else result.replaceChildren();
      refresh();
      if (!isAsk) {
        status.classList.remove("plus-sr");
        status.textContent = say("Reading the published excerpt…", "正在解读公开资料…");
      }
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
          body: JSON.stringify({ edition, key, lang, mode, ...(isAsk ? { question } : {}) }),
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
          if (left === 0) {
            until = reset;
            enabled = false;
          }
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
        show(data, false, isAsk);
      } catch {
        if (active === ac && group.isConnected)
          fallback(say("No AI response for this excerpt.", "这段资料暂时没有可用的 AI 回复。"));
      } finally {
        clearTimeout(timer);
        if (active === ac) {
          active = null;
          refresh();
        }
      }
    }
    group.append(controls, info, status, result);
    const said = target.querySelector(".said, .asked");
    if (said) said.after(inline);
    else target.prepend(inline);
    repaint = refresh;
    target.append(group);
    refresh();
    if (enabled && automatic) {
      if (safe)
        queueMicrotask(() => {
          if (enabled && group.isConnected) run("ask");
        });
      else if (question)
        mainStatus.textContent = say(
          "Long or sensitive question. Kept on this device.",
          "问题较长或可能含隐私，仅在本机处理。"
        );
      else
        mainStatus.textContent = say(
          "Using the local result for this question.",
          "这道题直接用本机结果，未发送提问。"
        );
    }
    // A tab left open overnight can try again without a page reload.
    group.addEventListener("pointerenter", refresh);
  }
  window.studyCoach = Object.freeze({
    attach,
    cancel,
    mount,
    get enabled() {
      return enabled;
    },
    clear() {
      cancel();
      repaint = undefined;
      memory.clear();
      enabled = false;
      modeText();
    },
  });
})();
