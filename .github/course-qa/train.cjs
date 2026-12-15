// Small, deterministic multilingual classifier for project routing. Node only.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../assets");
const { signals } = require(path.join(root, "guide-core.js"));
const source = fs.readFileSync(path.join(root, "guide-data.json"), "utf8");
const data = JSON.parse(source),
  labels = data.topics.map((t) => t.id);
const questions = fs
  .readFileSync(path.join(__dirname, "project-questions.tsv"), "utf8")
  .trim()
  .split(/\r?\n/)
  .map((l) => l.split("\t"));
const inputs = [...questions, ...data.topics.flatMap((t) => [t.ask, t.en, t.zh].map((s) => [t.id, s]))];
const docs = inputs.map(([name, text]) => {
  assert.ok(labels.includes(name) && text && text.length < 600);
  return { label: labels.indexOf(name), features: signals(text, data.neighbors) };
});
const seen = new Map();
for (const row of docs) for (const k of row.features.keys()) seen.set(k, (seen.get(k) || 0) + 1);
const weights = new Map(
  [...seen]
    .filter(([k, n]) => n >= 2 && n < docs.length * 0.35 && !/^\d+$/.test(k))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k]) => [k, new Float64Array(labels.length)])
);
for (const row of docs) {
  const xs = [...row.features].filter(([k]) => weights.has(k));
  const length = Math.sqrt(xs.reduce((acc, [, x]) => acc + x * x, 0)) || 1;
  row.normalized = xs.map(([k, x]) => [weights.get(k), x / length]);
}
// Softmax cross-entropy with weight decay. A fixed shuffle makes rebuilds reproducible.
let seed = 7311;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let epoch = 0; epoch < 38; epoch++) {
  for (let i = docs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [docs[i], docs[j]] = [docs[j], docs[i]];
  }
  const rate = 1.25 / (1 + epoch * 0.051);
  for (const { normalized, label } of docs) {
    const scores = new Float64Array(labels.length);
    for (const [w, x] of normalized) for (let i = 0; i < labels.length; i++) scores[i] += w[i] * x;
    let sum = 0;
    for (let i = 0; i < labels.length; i++) sum += scores[i] = Math.exp(scores[i]);
    for (let i = 0; i < labels.length; i++) scores[i] = rate * ((i === label ? 1 : 0) - scores[i] / sum);
    for (const [w, x] of normalized) for (let i = 0; i < labels.length; i++) w[i] = w[i] * 0.999 + scores[i] * x;
  }
}
// Sparse signed coefficients in hundredths. No runtime dependency or remote tokenization.
const params = Object.create(null);
for (const [term, row] of weights) {
  const w = [];
  row.forEach((v, i) => {
    if (Math.abs(v) >= 0.36) w.push(i, Math.round(v * 100));
  });
  if (w.length) params[term] = w;
}
const text = JSON.stringify({ edition: data.edition, labels, params }) + "\n";
const file = path.join(root, "guide-model.json");
if (process.argv.includes("--check"))
  assert.equal(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"), text, "Rebuild the guide model");
else fs.writeFileSync(file, text);
console.log(
  questions.length,
  "questions,",
  labels.length,
  "topics,",
  Object.keys(params).length,
  "features,",
  Buffer.byteLength(text),
  "bytes"
);
