// The browser and Worker apply identical input limits. This is a precaution,
// not a guarantee of removing personal information. Keep only complete turns.
const bytes = (s) => new TextEncoder().encode(s).byteLength;
const bad = /[\p{Cc}\p{Cs}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]|<\||\|>|_of_turn|<\/?s>|<(?:bos|eos|pad|unused|start_of|end_of|image|audio)|-----BEGIN|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[ .()\-]?){8}|(?:[a-z]:[\\/](?:users|documents and settings)[\\/]|\/(?:users|home)\/[^/\s]+\/)|(?:^|\s)bearer\s+\S+|(?:password|api[ _-]?key|access[ _-]?token|secret|密码|验证码|密钥|令牌|住址|身份证|手机号)\s*(?:是|为|[=:])\s*\S|(?:sk-|gh[pousr]_|github_pat_|AKIA|AIza)[a-z0-9_-]{10,}|[a-z0-9+/_=-]{36,}/iu;
export function sensitive(s) {
  return typeof s !== "string" || /\b(?:dq[- ]?)?(?:[a-f0-9]{4}[- ]?){7}[a-f0-9]{4}\b/i.test(s) || bad.test(s.normalize("NFKC").replace(/[\n\t]/g, " "));
}
export const length = (s) => Array.from(s).length;
export function validQuestion(s) {
  return typeof s === "string" && s.length <= 800 && s.trim() === s && !!s &&
    length(s) <= 400 && bytes(s) <= 1280 && !sensitive(s);
}
export const MAX_TURNS = 4;
export function validTurns(turns) {
  return Array.isArray(turns) && turns.length <= MAX_TURNS && turns.every((pair) =>
    Array.isArray(pair) && pair.length === 2 && validQuestion(pair[0]) &&
    typeof pair[1] === "string" && pair[1].length > 0 && pair[1].length <= 1300 &&
    !sensitive(pair[1])) && bytes(JSON.stringify(turns)) <= 1800;
}
export function recent(turns) {
  const next = turns.slice(-MAX_TURNS);
  while (next.length && !validTurns(next)) next.shift();
  return next;
}
