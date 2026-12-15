// Node 24, esbuild and Miniflare. All inference is a stub in this test.
const test = require("node:test"),
  assert = require("node:assert/strict");
const { build } = require("esbuild"),
  { Miniflare, convertV4MiniflareOptions } = require("miniflare");
const { createHash, randomBytes } = require("node:crypto"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const digest = (x) => createHash("sha256").update(x).digest("hex");
const notes = require("../../learn/ask/passages.json"),
  projects = require("../../assets/guide-data.json");
const keys = notes.pages.flatMap((p) => p.items.map((x) => p.id + "/" + x.id));
const owner = randomBytes(32).toString("hex"),
  pin = randomBytes(16).toString("hex"),
  token = randomBytes(32).toString("hex");
const origin = "https://dongqiyu829.github.io";
const lesson = (n, mode = "teach") => ({ key: keys[n], edition: notes.edition, mode, lang: "zh" });
const base = "http://localhost/v1/";
const pack = async () => {
  const entry = await build({
    stdin: {
      contents:
        'import handler,{StudyDesk as Desk} from "./worker.mjs";import {select,catalog,clean,block} from "./notes.mjs";' +
        'export class StudyDesk extends Desk {constructor(ctx,env){super(ctx,{...env,AI:{run:async(model,req)=>{if(req.messages[0].content.includes("FAIL_REQUEST"))throw Error();await new Promise(done=>setTimeout(done,15));return {choices:[{finish_reason:"stop",message:{content:"这是一条本机生成的模拟参考解释，只用于验证调用流程。"}}]}}}})} }' +
        "export default {async fetch(r,e){return handler.fetch(r,{...e,BURST:{limit:async()=>({success:true})}})}};",
      resolveDir: __dirname,
    },
    bundle: true,
    platform: "browser",
    external: ["cloudflare:workers"],
    format: "esm",
    write: false,
  });
  const script = entry.outputFiles[0].text;
  return script;
};
const core = async () => {
  const pkg = await build({
    entryPoints: [path.join(__dirname, "notes.mjs")],
    platform: "node",
    bundle: true,
    format: "cjs",
    write: false,
  });
  const module = { exports: {} };
  new Function("module", pkg.outputFiles[0].text)(module);
  return module.exports;
};
test("all public sources fit the prompt bound, untrusted fields and invalid outputs fail closed", async () => {
  const { select, clean, catalog, block, callGemma, stationTask } = await core();
  assert.equal(catalog.size, keys.length + projects.topics.length);
  for (const [key, v] of catalog)
    for (const lang of ["zh", "en"])
      for (const mode of ["teach", "quiz"]) {
        const out = select({ key, lang, mode, edition: v.version });
        assert.ok(out, key);
        assert.ok(Buffer.byteLength(out.prompt) <= 1220);
        const task = stationTask(out);
        if (task) {
          assert.equal(mode, "quiz");
          assert.equal(task.answer(0), undefined);
          assert.equal(task.answer("1"), undefined);
          assert.equal(task.answer(12345), undefined);
          const solved = task.answer(1);
          assert.equal(
            solved.text.split("\n").at(-1).split("____").join(solved.answer),
            out.passage.split("\n").at(-1)
          );
        }
      }
  assert.equal(block("2001:db8::f"), block("2001:db8:0:0:bbbb:cccc:dddd:ffff"));
  assert.notEqual(block("2001:db8:0:1::5"), block("2001:db8::5"));
  for (const bad of [
    null,
    [],
    { ...lesson(0), extra: "extra" },
    { ...lesson(0), key: "__proto__" },
    { ...lesson(0), edition: "old" },
    { ...lesson(1), lang: "XX" },
  ])
    assert.equal(select(bad), undefined);
  const geo = select({ key: "project/pack/check", edition: projects.edition, lang: "zh", mode: "teach" });
  assert.match(geo.cache, /geometry2/);
  assert.ok(clean(geo, "即便体积加起来足够小，两个箱子放在同一位置仍会重叠。"));
  assert.equal(clean(geo, "只要没有检查重叠，即便求解器报成功，也无法通过最终的体积与利用率核验。"), undefined);
  const job = select(lesson(0));
  for (const raw of [
    "支持答案是：999999，完全确定。",
    "<script>not allowed</script>",
    "SKIP",
    "https://example.org/ 这个答案不要显示",
  ])
    assert.equal(clean(job, raw), undefined);
  assert.ok(
    clean(select(lesson(0, "quiz")), "遇到相等元素可以立即停止吗？\n答案：此前还可能有相等元素。")?.answer
  );
  assert.equal(
    await callGemma(
      {
        run: async () => {
          throw new Error("offline");
        },
      },
      job
    ),
    undefined
  );
  assert.equal(
    await callGemma(
      {
        run: async () => ({
          choices: [{ message: { content: "这是被模型截断的一个不能展示的答案。" }, finish_reason: "length" }],
        }),
      },
      job
    ),
    undefined
  );
});
test("real SQLite workerd: concurrency, cache, quota, restart, laptop pairing and recovery", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guide-v1-"));
  const options = {
    name: "guide-local",
    script: await pack(),
    modules: true,
    compatibilityDate: "2026-11-15",
    host: "127.0.0.1",
    port: 0,
    bindings: { SERVER_KEY: owner },
    durableObjects: { GUIDE: { className: "StudyDesk", useSQLite: true } },
    cf: false,
    durableObjectsPersist: dir,
    outboundService: () => {
      throw Error("No outbound calls in tests");
    },
  };
  let mf;
  const start = async () => {
    mf = new Miniflare({
      ...convertV4MiniflareOptions(options),
      resourcePersistencePath: dir,
      telemetry: { enabled: false },
      enableDevRegistry: false,
    });
    await mf.ready;
  };
  const req = (api, data, auth, originHeader = api === "explain" ? origin : null) =>
    mf.dispatchFetch(base + api, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(originHeader ? { Origin: originHeader } : {}),
        ...(auth ? { Authorization: "Bearer " + auth } : {}),
      },
      body: JSON.stringify(data),
    });
  const ask = async (data) => await (await req("explain", data)).json();
  const admin = async (data) => (await req("owner", data, owner)).json();
  const desk = async () => {
    const ns = await mf.getDurableObjectNamespace("GUIDE");
    return ns.get(ns.idFromName("public-study-v1"));
  };
  try {
    await start();
    assert.equal((await req("explain", lesson(0), null, "https://untrusted.invalid")).status, 403);
    assert.equal((await req("owner", { action: "status" })).status, 403);
    assert.equal((await req("explain", { ...lesson(0), prompt: "untrusted" })).status, 400);
    assert.equal((await req("explain", { ...lesson(0), edition: "old" })).status, 400);
    const first = await ask(lesson(0));
    assert.equal(first.state, "answer", JSON.stringify(first));
    assert.equal(first.left, 4);
    assert.equal((await ask(lesson(0))).cached, true);
    assert.equal((await admin({ action: "status" })).cloud, 1);
    for (let n = 1; n < 5; n++) assert.equal((await ask(lesson(n))).left, 4 - n);
    assert.equal((await ask(lesson(6))).state, "limit");
    assert.equal((await ask(lesson(0))).state, "limit");
    await mf.dispose();
    await start();
    assert.equal((await ask(lesson(8))).state, "limit");
    const hub = await desk();
    const query = (i, a) => hub.explain(digest(i), a);
    const many = await Promise.all(Array.from({ length: 12 }, (_, i) => query("race", lesson(i + 8))));
    assert.ok(many.filter((v) => v.state === "answer").length <= 5);
    const together = await Promise.all(Array.from({ length: 6 }, (_, i) => query("other" + i, lesson(24))));
    assert.equal(together.filter((x) => x.state === "answer" && !x.cached).length, 1);
    assert.equal((await admin({ action: "invite", fingerprint: digest(token).slice(0, 16) })).state, "invited");
    const pair = async (key) => (await req("pair", { action: "register" }, key)).json();
    assert.equal((await pair(owner)).state, "denied");
    assert.equal((await pair(token)).state, "paired");
    assert.equal((await pair(pin)).state, "denied");
    assert.equal((await pair(token)).state, "paired");
    const connect = async (t) =>
      mf.dispatchFetch(base + "node", { headers: { Upgrade: "websocket", Authorization: "Bearer " + t } });
    assert.equal((await connect(owner)).status, 403);
    const ws = (await connect(token)).webSocket;
    assert.ok(ws);
    ws.accept();
    let messages = 0;
    ws.addEventListener("message", (ev) => {
      if (!ev.data.startsWith("{")) return;
      const task = JSON.parse(ev.data);
      messages++;
      assert.deepEqual(Object.keys(task).sort(), ["id", "prompt", "type"]);
      ws.send(JSON.stringify({ id: task.id, choice: 1 }));
    });
    ws.send(JSON.stringify({ type: "ready", feature: "cloze-v1", ac: true }));
    for (let i = 0; i < 20 && !(await admin({ action: "status" })).connected; i++)
      await new Promise((done) => setTimeout(done, 50));
    const check = async (key) => (await req("pair", { action: "selfcheck" }, key)).json();
    assert.equal((await check(pin)).state, "denied");
    assert.equal((await check(token)).state, "verified");
    assert.equal((await check(token)).state, "verified");
    assert.equal(messages, 1);
    const one = await query("station", lesson(keys.indexOf("a06/read-12"), "quiz"));
    assert.equal(one.via, "station", JSON.stringify(one));
    assert.equal(messages, 2);
    assert.ok(one.text.includes("____"));
    assert.equal((await admin({ action: "revoke" })).state, "revoked");
    assert.equal((await connect(token)).status, 403);
    assert.equal((await query("station", lesson(22))).via, "cloud");
    const ticket = randomBytes(32).toString("hex");
    assert.equal((await admin({ action: "enroll", digest: digest(ticket) })).state, "invited");
    const enroll = async (id, v) => (await req("pair", { action: "register", ticket: v }, id)).json();
    assert.equal((await enroll(token, owner)).state, "denied");
    assert.equal((await pair(token)).state, "denied");
    assert.equal((await check(token)).state, "denied");
    const race = await Promise.all([enroll(token, ticket), enroll(pin, ticket)]);
    assert.deepEqual(race.map((x) => x.state).sort(), ["denied", "paired"]);
    const winner = race[0].state === "paired" ? token : pin;
    assert.equal((await pair(winner)).state, "paired");
    assert.equal((await check(winner)).state, "unavailable");
    assert.equal((await admin({ action: "revoke" })).state, "revoked");
    assert.equal((await enroll(token, ticket)).state, "denied");
    await admin({ action: "pause" });
    assert.equal((await query("station", lesson(23))).state, "local");
    await admin({ action: "resume" });
    for (let i = 25; i < 134; i++) await query("net" + i, lesson(i));
    assert.equal((await admin({ action: "status" })).cloud, 96);
    assert.equal((await query("last", lesson(148))).state, "budget");
  } finally {
    await mf?.dispose();
  }
});
