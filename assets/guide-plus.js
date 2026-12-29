/* The reader stays in control. A submitted question leaves this page only in
   opt-in AI mode. Public explain/quiz buttons never send query text. */
(() => {
  "use strict";
  const endpoint = "https://qa-sg.dongqiyu.cn:10443/v1/explain";
  const device = window.siteDevice;
  const chatRoute=new URL("../chat/route.js",document.currentScript.src);
  chatRoute.search=new URL(document.currentScript.src).search;
  const memory = new Map();
  function needsProof() {
    if (device) return device.active();
    // Never silently spend the visitor pool if the signing module failed.
    let active;
    try { active = localStorage.getItem("qiyu-browser-v1") === "active"; } catch {}
    if (active) throw Error("device");
    return false;
  }
  let active = null,
    until = 0,
    toolsUntil = 0,
    withTools = false,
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
      !/\b(?:dq[- ]?)?(?:[a-f0-9]{4}[- ]?){7}[a-f0-9]{4}\b/i.test(q) &&
      new TextEncoder().encode(q).length <= 640 &&
      /[A-Za-z\u3400-\u9fff]/.test(q) &&
      !/[\p{C}@＠]|https?:|www\.|(?:\d[\s-]?){7}|[A-Za-z0-9_-]{32}|<\||\|>|_of_turn|<\/?[a-z]+[ >]|<unused|<start_of|<end_of|(?:password|api[ _-]?key|bearer\s|secret|token\b|ignore (?:all|previous)|system\s*:)|密码|验证码|密钥|手机号|身份证|银行卡|住址|忽略(?:之前|上面|所有)|系统提示/iu.test(
        q.normalize("NFKC")
      )
    );
  }
  let enabled = false,
    modeRoot,
    direct,
    toggle,
    notice,
    bilingual = true,
    repaint;
  window.addEventListener("site-device-change", () => {
    left = undefined;
    reset = until = toolsUntil = 0;
    clearTimeout(wake);
    modeText();
    repaint?.();
  });
  function modeText() {
    if (!modeRoot) return;
    const zh = bilingual;
    const say = (en, cn) => (zh ? cn : en);
    const now = Date.now();
    const coursesOut = until > now, chatOut = toolsUntil > now;
    clearTimeout(wake);
    if (coursesOut || chatOut) {
      const next = Math.min(coursesOut ? until : Infinity, chatOut ? toolsUntil : Infinity);
      wake = setTimeout(() => {
        if (repaint) repaint();
        else modeText();
      }, next - now + 100);
    }
    const blocked = coursesOut && (!withTools || chatOut);
    if (direct) {
      direct.hidden=!enabled || chatOut;
      if (direct.hidden) direct.setAttribute("aria-pressed","false");
      const one=direct.getAttribute("aria-pressed")==="true";
      direct.textContent=(one?"✓ ":"")+say("Ask AI","直问 AI");
      direct.title=say("One message only. Uses chat quota.","只对下一条生效，使用聊天额度");
    }
    toggle.textContent = blocked
      ? say("Local mode", "本机问答")
      : coursesOut
        ? enabled ? say("Online tools · on", "在线试算已开") : say("Online tools", "在线试算")
        : enabled
          ? say("AI answers · on", "AI 问答已开")
          : say("AI answers", "AI 问答");
    toggle.disabled = blocked;
    toggle.setAttribute("aria-pressed", String(enabled && !blocked));
    if (blocked) {
      notice.textContent = say("Daily limit reached. Back at 00:00 UTC.", "今日额度已用完，北京时间 8 点重置。");
      return;
    }
    if (direct?.getAttribute("aria-pressed")==="true") {
      notice.textContent=say("Next message only. The question and any check summary go via Cloudflare. Uses chat quota.",
        "仅下一条。经 Cloudflare 发送本题和可能的网页验算摘要，使用聊天额度。");
      return;
    }
    if (coursesOut) {
      notice.textContent = enabled
        ? say("Lessons stay local. Online tools and written AI replies use chat quota.",
          "课程留在本机。在线试算和 AI 文字回复使用聊天额度。")
        : say("Lesson limit reached. Online tools and Ask AI are still available.",
          "课程额度已用完。仍可开启在线试算和直问 AI。");
      return;
    }
    if (withTools && chatOut) {
      notice.textContent = enabled
        ? say("Tools stay local. AI lesson requests still go through Cloudflare.", "聊天额度已用完，试算留在本机。课程问答仍经 Cloudflare 转发。")
        : say("Tools stay local. Turn on to send AI lesson requests.", "聊天额度已用完，试算留在本机。仍可开启课程问答。");
      return;
    }
    notice.textContent = enabled
        ? say(
            "Cloudflare relays questions. Online calculations and direct AI replies use chat quota. No private details.",
            "在线请求经 Cloudflare 转发，在线试算和直问 AI 使用聊天额度。请勿填写隐私。"
          )
        : say("Local search. Turn on to send your question.", "本机检索，开启后发送当次提问。");
  }
  function mount(host, zh = true) {
    if (!host) return;
    bilingual = zh;
    withTools = host.id === "guide-form";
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
      if(withTools) {
        direct=el("button",null,"guide-direct");
        direct.type="button";
        direct.id="guide-direct";
        direct.setAttribute("aria-pressed","false");
        direct.setAttribute("aria-describedby",notice.id);
        direct.onclick=()=>{
          direct.setAttribute("aria-pressed",String(direct.getAttribute("aria-pressed")!=="true"));
          modeText();
          host.querySelector("input").focus();
        };
        document.querySelector(".guide-switch")?.append(direct);
      }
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
  // Calculators use the existing v3 chat transport. Never send guide history, a
  // selected example from a prior turn, a lecture excerpt, or a tool invocation.
  function toolReply(target, task, zh, question, interpretation) {
    if (!enabled || !window.siteCalculators || (task?.denied && !interpretation) ||
        window.siteCalculators.localOnly(question)) return;
    const model=!!interpretation;
    if (!model && (task.kind==="identity" || task.kind==="jones" && !task.braid)) return;
    const say = (en, cn) => zh ? cn : en;
    const main = el("div", null, "plus-reply calculator-reply");
    const status = el("div", null, "plus-status");
    const answer = el("div", null, "plus-result");
    main.setAttribute("aria-live", "polite");
    main.append(status, answer);
    target.querySelector(".said")?.after(main);
    if (!safeQuestion(question)) {
      status.textContent = say("Long or sensitive input stayed in this tab.", "问题较长或可能含隐私，仅在本页处理。");
      return;
    }
    queueMicrotask(async () => {
      if (!enabled || active || !main.isConnected) return;
      const localOnly = () => { status.textContent = say("Chat limit reached. No AI reply.","聊天额度已用完，本次没有 AI 回复。"); };
      if (toolsUntil > Date.now()) return localOnly();
      const ac = new AbortController();
      active = ac;
      ac.direct = true;
      const timer = setTimeout(() => ac.abort(), model?45000:24000);
      ac.onStop = () => { clearTimeout(timer); main.remove(); };
      const fallback = () => {
        status.textContent = model ? say("No written AI reply this time. Try again later.", "本次没有收到 AI 文字回复，请稍后再试。") : say("No confirmed reply from the site computer. Browser result below.",
          "本次未收到站主电脑的可核对结果，请看下方浏览器答复。");
      };
      status.textContent = model ? say("Asking AI…","正在直问 AI…") : say("Checking with the site computer…", "正在请求站主电脑，下方浏览器结果可先查看。");
      try {
        let payload={question,lang:zh?"zh":"en",turns:[]}, route, fact, check, subject, references;
        if(model) {
          route=await import(chatRoute.href);
          if (active!==ac || ac.signal.aborted || !enabled || !main.isConnected) return;
          const plan=route.choose(question,{direct:true,helpers:window.siteCalculators,parse:window.siteGuide?.dimensionQuestion});
          const request=plan.mode==="model" && route.modelRequest(question,[],payload.lang,plan,window.siteCalculators);
          if(!request) {status.textContent=say("Check the input. Nothing was sent.","请检查输入，未发送。");return;}
          payload=request.payload;
          fact=request.fact;
          check=plan.check;
          subject=plan.subject;
          if(subject==="model") {
            const api=window.siteCalculators;
            const sources=el("small",api.modelInfo(zh));
            for(const [label,url] of api.profileLinks(subject,zh)) {
              const link=el("a",label+" ↗");
              link.href=url;
              link.target="_blank";
              link.rel="noopener noreferrer";
              sources.append(" ",link);
            }
            references=el("details",null,"model-sources");
            references.open=true;
            references.append(el("summary",say("Site model and sources","本站模型资料与出处")),sources);
            answer.append(references);
          }
        }
        const headers = needsProof() ? await device.headers("/v1/chat", payload) : {"Content-Type":"application/json"};
        if(active!==ac || ac.signal.aborted || !enabled || !main.isConnected) return;
        const init = {
          method: "POST", mode: "cors", credentials: "omit", referrerPolicy: "no-referrer",
          redirect: "error", cache: "no-store", headers,
          signal: ac.signal, body: JSON.stringify(payload)
        };
        const res = await (device?.post ? device.post("/v1/chat",init) : fetch(endpoint.replace(/\/explain$/, "/chat"),init));
        if (!res.ok) throw Error("unavailable");
        const data = await res.json();
        if (active !== ac || !enabled || !main.isConnected) return;
        if (data?.state === "untrusted") {
          device?.rejected();
          status.textContent = say("Check device access.", "请检查受信设备授权。");
          return;
        }
        if (data?.left === 0 && Number.isSafeInteger(data.reset) &&
            data.reset > Date.now() && data.reset < Date.now() + 90000000) {
          toolsUntil = data.reset;
          if (until > Date.now()) enabled = false;
          modeText();
          if (data.state === "limit") return localOnly();
        }
        if(model) {
          if(data?.state==="answer" && data.via==="station" && route.toolReceipt(data)) {
            status.textContent=say("The node only returned a tool message.","旧机仅返回了工具提示，本次没有 AI 解读。");
            return;
          }
          if(!route.textReply(data)) return fallback();
          status.textContent="";
          const origin=data.via==="station" ? say("Site computer","站主设备") : say("Cloud","云端");
          if(fact) answer.append(el("small",say("Browser check · ","网页验算 · ")+fact));
          const warning=route.packingCaution(data.text,check,zh) ||
            route.replyCaution(question,data.text,window.siteCalculators,zh,subject);
          const title=origin+say(" · AI reply"," · AI 解读");
          if(warning) {
            const panel=el("details");
            panel.append(el("summary",title),el("p",data.text));
            answer.append(el("p",warning,"count-warning"),panel);
          } else answer.append(el("strong",title),el("p",data.text));
          if(references) {
            references.open=!!warning;
            answer.append(references);
          }
          return;
        }
        const matched = window.siteCalculators.result(task, data);
        if (!matched) {
          fallback();
          if (data?.state!=="answer") return;
          route=await import(chatRoute.href);
          if(active!==ac || ac.signal.aborted || !enabled || !main.isConnected || !route.textReply(data)) return;
          const panel=el("details");
          const src=data.via==="station"?say("Site computer","站主设备"):say("Cloud","云端");
          panel.append(el("summary",src+say(" · AI text, not verified by the solver"," · AI 文字回复，未经程序核验")),el("p",data.text));
          answer.append(panel);
          return;
        }
        if (matched === "mismatch") {
          status.textContent = say("The two calculations disagree. Check the input and normalization.",
            "两端结果不一致，请核对辫字和归一化约定。");
          return;
        }
        if (matched === "notice" && task.kind === "pack" && target.querySelector(".packing-head")) return fallback();
        status.textContent = "";
        const labels = {
          pack: say("Site computer · C++ packing", "站主电脑 · C++ 装箱程序"),
          jones: say("Site computer · Jones calculator", "站主电脑 · Jones 计算器"),
          both: say("Site computer · Matches the browser calculation", "站主电脑 · 与浏览器计算一致"),
          notice: say("Site computer · Input check", "站主电脑 · 参数检查"),
        };
        if (matched === "both") {
          status.textContent = labels.both;
        } else {
          answer.append(el("strong", labels[matched]), el("p", data.text));
        }
      } catch {
        if (active === ac && enabled && main.isConnected) fallback();
      } finally {
        clearTimeout(timer);
        if (active === ac) active = null;
      }
    });
  }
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
      const copy = say("Explain & Quiz don’t send your question", "讲解和自测不发提问");
      const limit = blocked
        ? say("Lesson limit · local answers until 00:00 UTC", "课程额度已用完，已切回本机，北京时间 8 点重置")
        : device?.active()
          ? left === undefined
            ? say("Trusted browser · 50 lesson requests daily", "受信设备每天 50 次课程问答")
            : say(left + " of 50 left on this browser", "本设备今日剩 " + left + " / 50 次")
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
        fallback(say("Daily lesson limit reached.", "课程额度已用完。"));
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
        const payload = { edition, key, lang, mode, ...(isAsk ? { question } : {}) };
        const headers = needsProof() ? await device.headers("/v1/explain", payload) : { "Content-Type": "application/json" };
        const init = {
          method: "POST",
          mode: "cors",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          cache: "no-store",
          headers,
          signal: ac.signal,
          body: JSON.stringify(payload),
        };
        const res = await (device?.post ? device.post("/v1/explain",init) : fetch(endpoint,init));
        if (!res.ok) throw Error("offline");
        const data = await res.json();
        if (active !== ac || !group.isConnected) return;
        if (data?.state === "untrusted") {
          device?.rejected();
          fallback(say("Check device access. No quota used.", "请检查设备授权，未扣次数。"));
          return;
        }
        if (
          Number.isInteger(data.left) &&
          data.left >= 0 &&
          data.left <= (data.scope === "device" ? 50 : 5) &&
          Number.isSafeInteger(data.reset) &&
          data.reset > Date.now() &&
          data.reset < Date.now() + 90000000
        ) {
          left = data.left;
          reset = data.reset;
          if (left === 0) {
            until = reset;
            if (!withTools || toolsUntil > Date.now()) enabled = false;
          }
        }
        if (data.state === "budget") {
          fallback(say("Shared service capacity is exhausted.", "在线服务的共享额度暂时不可用。"));
          return;
        }
        if (data.state === "limit") {
          fallback(say("Daily lesson limit reached.", "课程额度已用完。"));
          return;
        }
        if (data.state === "busy" || data.state === "cooldown") {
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
    if (enabled && automatic && until <= Date.now()) {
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
    toolReply,
    takeDirect() {
      if (!enabled || direct?.getAttribute("aria-pressed")!=="true") return false;
      direct.setAttribute("aria-pressed","false");
      modeText();
      return true;
    },
    cancel,
    mount,
    get canChat() {
      return enabled && toolsUntil<=Date.now();
    },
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
