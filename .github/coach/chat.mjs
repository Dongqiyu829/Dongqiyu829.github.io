import { sensitive, validQuestion, validTurns } from "../../chat/guard.js";

export const CHAT_LIMIT = 30, CHAT_CLOUD = 72, CHAT_NODE = 90;

// No user-selected model, system message, URL, tool, document or API token.
export function chatJob(input, catalog) {
  if (!input) return;
  const fields = Object.keys(input).sort().join(",");
  const withNote = fields === "edition,key,lang,question,turns";
  if (!withNote && fields !== "lang,question,turns") return;
  const { lang, question, turns } = input;
  if (!["zh", "en"].includes(lang) || !validQuestion(question) || !validTurns(turns)) return;
  let note;
  if (withNote) {
    const entry = catalog?.get(input.key);
    if (!entry || input.key.startsWith("project/") || entry.version !== input.edition) return;
    note = entry.zh;
  }
  const instruction = [
    "You are a conversational AI, not the site owner. Answer the latest message directly, with warmth and specifics.",
    "Reply in the user's language unless asked otherwise. Default language is " + (lang === "zh" ? "Chinese." : "English."),
    "Use previous turns only for continuity. No live web, files, private data or tools. Never claim to act for the owner or to have access to their systems.",
    "Don't solicit private details or generate credentials. Decline harmful or illegal instructions. For high-stakes decisions give general information and suggest professional help.",
    "Plain text without links, hidden reasoning or markup. Keep the whole reply under 140 Chinese characters or 90 English words.",
  ].join(" ");
  const messages = [{role: "system", content: instruction + (note ?
    "\nUse the published excerpt below when relevant. Distinguish extra examples from its claims. Do not invent citations.\n" + note : "")}];
  for (const [q,a] of turns) messages.push({role:"user",content:q}, {role:"assistant",content:a});
  messages.push({role:"user", content:question});
  return {mode:"chat", lang, question, turns, messages, note, cache:null};
}

export function chatAnswer(raw, truncated = false) {
  if (typeof raw !== "string" || raw.length > 1500) return;
  const text = raw.replace(/\r\n?/g, "\n").trim().replace(/^[:：]\s+/, "");
  if (!text || text.length > 1300 || sensitive(text) ||
      /^(?:SKIP|\[end of text\])$|<\/?(?:think|script|iframe|tool_call)\b|(?:https?|file):\/\/|www\./i.test(text)) return;
  return {text, truncated};
}

export function chatTask(job, feature) {
  // A v2 client only knows how to read excerpts. Never present chat as a lesson.
  if (feature !== "chat-v3") return;
  // The v3 .NET decoder accepts two complete pairs. Keep the latest question
  // intact and drop the oldest pair before falling back to the larger model.
  const question = (job.note ? (job.lang === "zh" ? "参考讲义\n" + job.note + "\n问题\n"
    : "Course excerpt\n" + job.note + "\nQuestion\n") : "") + job.question;
  const bytes = s => new TextEncoder().encode(s).length;
  if (question.length > 800 || bytes(question) > 1280 || question.includes("\t")) return;
  const pairs = job.turns.slice(-2);
  while (pairs.length && (bytes(JSON.stringify(pairs) + question) > 2112 ||
    pairs.some(([q,a]) => bytes(a) > 1800 || !a.trim() || q.includes("\t") || a.includes("\t")))) pairs.shift();
  if (job.turns.length && !pairs.length) return;
  const history = pairs.length ? JSON.stringify(pairs) : "";
  if (bytes(JSON.stringify({history,question})) > 5950) return;
  return {
    turnsUsed:pairs.length,
    message: {type:"chat", lang:job.lang, question, history},
    answer: (text) => chatAnswer(text),
  };
}
