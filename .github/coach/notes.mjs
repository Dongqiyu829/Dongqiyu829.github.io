import courses from "../../learn/ask/passages.json";
import projects from "../../assets/guide-data.json";

// The API accepts a reference, never a browser-supplied prompt or URL.
export const MODEL = "@cf/google/gemma-4-26b-a4b-it",
  LIMIT = 5,
  DAILY = 96;
export const catalog = new Map();
for (const page of courses.pages)
  for (const it of page.items) {
    const key = page.id + "/" + it.id;
    catalog.set(key, { version: courses.edition, zh: it.topic + "\n" + it.text });
  }
for (const it of projects.topics)
  catalog.set("project/" + it.id, { version: projects.edition, zh: it.zh, en: it.en });
export function select(input) {
  if (!input || Object.keys(input).sort().join(",") !== "edition,key,lang,mode") return;
  const { edition, key, lang, mode } = input,
    entry = catalog.get(key);
  if (!entry || entry.version !== edition || !["en", "zh"].includes(lang) || !["teach", "quiz"].includes(mode))
    return;
  // Volume and geometric validity are independent checks. This counterexample
  // also gives the model a constructive way to explain the difference.
  const geometry = key === "project/pack/check" && mode === "teach";
  const hint =
    lang === "zh"
      ? "只解释这个反例。两箱体积之和小于容器体积时，仍可能把两箱放在同一位置，发生重叠。只核对体积不能排除重叠。"
      : "Focus on this counterexample. Two boxes can fit by total volume yet overlap if placed at the same position. Volume alone cannot rule out overlap.";
  const passage = (entry[lang] || entry.zh) + (geometry ? "\n" + hint : "");
  const task =
    lang === "zh"
      ? mode === "teach"
        ? "用两三句中文向新手讲透材料中容易卡住的一步。先点明原因，再说明结果，保留必要条件。不要简单重复原文。最多110字。"
        : "只根据材料，给初学者出一道检验理解的简短自测题。第一行是问题，第二行必须以「答案：」开头并简述理由。中文共100字内。"
      : mode === "teach"
        ? "Explain one tricky step to a beginner in 2 short English sentences. Include the reason and any necessary condition. Use fewer than 60 words."
        : "In English ask a short check-your-understanding question. On a new line give a short reasoned solution starting with Answer: . Use fewer than 60 words total.";
  const prompt =
    task +
    "\nUse only this excerpt. No new facts or numbers. Plain text, no Markdown or links. If insufficient reply SKIP.\n" +
    passage;
  if (new TextEncoder().encode(prompt).length > 1220) return;
  return {
    edition,
    key,
    lang,
    mode,
    prompt,
    passage,
    cache: [edition, key, lang, mode, ...(geometry ? ["geometry2"] : [])].join("|"),
  };
}
// The paired station can verify a round trip against one fixed public lesson.
export function sample() {
  const key = "a06/read-12";
  return select({ edition: courses.edition, key, mode: "quiz", lang: "zh" });
}
// A small home GPU ranks candidate gaps only. The answer always comes verbatim from
// the same signed-off public text. No remote model output becomes the reference.
const terms =
  /时间复杂度|必要条件|充分条件|充分必要|充要条件|非负权|非负|有序|排好序|已排序|严格大于|严格小于|大于|小于|左侧|右侧|左半|右半|两侧|每一层|合并|剩余|逆序对|下界|上界|紧确界|不变量|边界|递归树|递归|相等|二分|连通分量|边权|最短路|生成树|最大流|最小割|残量|增广|反例|归纳|可行|最优|线性无关|线性相关|零空间|列空间|正交|单位向量|张成|对角化|行列式|特征值|特征向量|零向量|零矩阵|可逆|核空间|内积|正定|转置|对称|矩阵|投影|奇异值|链环|辫子|多项式|贪心|体积|约束|启发式|朝向|旋转|重叠|越界|验证|样例|分类|校验|最小|最大|均匀|概率|独立|期望|Θ\([^)]+\)|\b(?:greedy|rotations?|volume|orientations?|invariants?|CP-SAT|overlap|validated|constraints?|optimality|classifier|matrix|polynomial|tensor|layout|inversions?)\b/gi;
export function stationTask(job) {
  if (job.mode !== "quiz" || (job.lang === "en" && !job.key.startsWith("project/"))) return;
  const text = job.passage.split("\n").at(-1);
  const termsFound = [...new Set(text.match(terms) || [])].slice(0, 7);
  if (termsFound.length < 2) return;
  const prompt =
    "Choose the single most useful missing term for a beginner's cloze quiz about this paragraph. Return only its number.\n" +
    text +
    "\n" +
    termsFound.map((t, i) => i + 1 + ". " + t).join("\n");
  if (new TextEncoder().encode(prompt).length > 1220) return;
  return {
    prompt,
    answer(choice) {
      if (!Number.isInteger(choice) || choice < 1 || choice > termsFound.length) return;
      const term = termsFound[choice - 1];
      return {
        text:
          (job.lang === "zh"
            ? "根据原文填空，所有空格填同一个词。\n"
            : "Fill every gap with the same term from the source.\n") + text.split(term).join("____"),
        answer: term,
      };
    },
  };
}
export function clean(job, raw) {
  if (typeof raw !== "string") return;
  const txt = raw.trim().replace(/\*\*/g, "").replace(/\r\n/g, "\n");
  if (
    txt.length < 15 ||
    txt.length > 510 ||
    /SKIP|https?:|www\.|[`#@\\]|\u0000|<\/?[a-z]+[ >]|(?:^|\s)system:|<\|/i.test(txt)
  )
    return;
  if (job.lang === "zh" ? !/[\u3400-\u9fff]{2}/.test(txt) : /[\u3400-\u9fff]/.test(txt)) return;
  if (job.key === "project/pack/check" && job.mode === "teach") {
    const contrast =
      job.lang === "zh"
        ? /体积/.test(txt) &&
          /重叠/.test(txt) &&
          /仍|依然|即便|即使|可能|并不|无法保证|不能保证|不代表|不能排除/.test(txt)
        : /volume/i.test(txt) &&
          /overlap/i.test(txt) &&
          /yet|even|may|could|still|can |cannot|does not|doesn.t/i.test(txt);
    if (
      !contrast ||
      /(?:无法|不能)通过.*(?:体积|利用率)|(?:fails?|prevents?).*(?:volume|utilization) check/i.test(txt)
    )
      return;
  }
  const known = new Set(job.passage.match(/\d+(?:\.\d+)?/g) || []);
  if ((txt.match(/\d+(?:\.\d+)?/g) || []).some((n) => !known.has(n))) return;
  if (job.mode === "quiz") {
    const pair = txt.split(job.lang === "zh" ? /\s*答案\s*[:：]\s*/ : /\s*answer\s*[:：]\s*/i);
    if (pair.length !== 2 || pair.some((s) => s.trim().length < 4)) return;
    return { text: pair[0].trim(), answer: pair[1].trim() };
  }
  return { text: txt };
}
export async function callGemma(ai, job) {
  const req = {
    messages: [{ role: "user", content: job.prompt }],
    temperature: 0.15,
    max_completion_tokens: 220,
    chat_template_kwargs: { enable_thinking: false },
    stream: false,
  };
  let timeout;
  try {
    const r = await Promise.race([
      ai.run(MODEL, req),
      new Promise((resolve) => {
        timeout = setTimeout(() => resolve(null), 15500);
      }),
    ]);
    const top = r?.choices?.[0];
    if (top && top.finish_reason !== "stop") return;
    return clean(job, top?.message?.content ?? r?.response);
  } catch {
    return;
  } finally {
    clearTimeout(timeout);
  }
}
export function block(ip) {
  if (!ip || ip.length > 52) return;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip;
  if (!ip.includes(":") || !/^[0-9a-f:]+$/i.test(ip)) return;
  // Cloudflare provides a canonical address. Count temporary IPv6 addresses from one /64 together.
  const [a, b] = ip.toLowerCase().split("::"),
    left = a ? a.split(":") : [],
    right = b ? b.split(":") : [];
  if (left.length + right.length > 8) return;
  return [...left, ...Array(8 - left.length - right.length).fill("0"), ...right]
    .slice(0, 4)
    .map((x) => parseInt(x, 16).toString(16))
    .join(":");
}
