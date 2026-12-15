import { DurableObject } from "cloudflare:workers";
import { LIMIT, DAILY, select, sample, stationTask, callGemma, block } from "./notes.mjs";
const ORIGIN = "https://dongqiyu829.github.io";
const DAY = 86400000,
  MAX_BOX = 30;
const encoder = new TextEncoder();
const hash = async (s) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(s))), (n) =>
    n.toString(16).padStart(2, "0")
  ).join("");
const response = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": ORIGIN,
      "Vary": "Origin",
    },
  });
const reject = (status = 403) => response({ state: "local" }, status);
const credential = (req) =>
  /^Bearer [A-Za-z0-9_-]{16,90}$/.test(req.headers.get("Authorization") || "")
    ? req.headers.get("Authorization").slice(7)
    : "";
function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function body(req) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("Content-Type") || "")) return;
  const n = Number(req.headers.get("Content-Length"));
  if (!Number.isInteger(n) || n < 2 || n > 384) return;
  const data = await req.text();
  if (data.length > 384) return;
  try {
    return JSON.parse(data);
  } catch {
    return;
  }
}
export default {
  async fetch(req, env) {
    try {
      const u = new URL(req.url),
        path = u.pathname,
        origin = req.headers.get("Origin");
      if (u.search || !env.SERVER_KEY || env.SERVER_KEY.length < 40) return reject(404);
      if (path === "/v1/explain") {
        if (origin !== ORIGIN) return reject();
        if (req.method === "OPTIONS")
          return new Response(null, {
            status: 204,
            headers: {
              "Access-Control-Allow-Origin": ORIGIN,
              "Access-Control-Allow-Methods": "POST",
              "Access-Control-Allow-Headers": "Content-Type",
              "Access-Control-Max-Age": "600",
              "Vary": "Origin",
            },
          });
        if (req.method !== "POST") return reject(405);
      } else if (
        !["/v1/pair", "/v1/owner", "/v1/node"].includes(path) ||
        origin ||
        (path === "/v1/node"
          ? req.method !== "GET" || req.headers.get("Upgrade")?.toLowerCase() !== "websocket"
          : req.method !== "POST")
      )
        return reject(404);
      const net = block(req.headers.get("CF-Connecting-IP"));
      if (!net || !(await env.BURST.limit({ key: (path === "/v1/explain" ? "q:" : "a:") + net })).success)
        return reject(429);
      // Credentials for the private operations are never sent to the model.
      if (path === "/v1/owner" && !equal(credential(req), env.SERVER_KEY)) return reject();
      const service = env.GUIDE.get(env.GUIDE.idFromName("public-study-v1"));
      if (path === "/v1/node") return service.fetch(req);
      const data = await body(req);
      if (!data) return reject(400);
      if (path === "/v1/owner") return response(await service.owner(data));
      if (path === "/v1/pair") return response(await service.pair(credential(req), data));
      if (!select(data)) return reject(400);
      // The canonical address is supplied by Cloudflare, never by request JSON.
      const visitor = await hash(env.SERVER_KEY + "|daily|" + Math.floor(Date.now() / DAY) + "|" + net);
      return response(await service.explain(visitor, data));
    } catch {
      return reject(503);
    }
  },
};

export class StudyDesk extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.kv = ctx.storage.kv;
    this.pending = new Map();
    this.jobs = new Set();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  day() {
    const today = Math.floor(Date.now() / DAY);
    let d = this.kv.get("counts");
    if (!d || d.day !== today) {
      d = { day: today, visitors: {}, cloud: 0, node: 0, accepted: 0, failures: 0 };
      this.kv.put("counts", d);
      // All visitor counters rotate as one entry. The cache contains public text only.
    }
    return d;
  }
  async owner(data) {
    const d = this.day();
    if (data.action === "enroll" && /^[0-9a-f]{64}$/.test(data.digest)) {
      if (this.kv.get("paired")) return { state: "already-paired" };
      this.kv.put("invite", { digest: data.digest, expires: Date.now() + 24 * 3600000 });
      return { state: "invited" };
    }
    if (data.action === "invite" && /^[0-9a-f]{16}$/.test(data.fingerprint)) {
      if (this.kv.get("paired")) return { state: "already-paired" };
      this.kv.put("invite", { fingerprint: data.fingerprint, expires: Date.now() + 20 * 60000 });
      return { state: "invited" };
    }
    if (data.action === "revoke") {
      for (const socket of this.ctx.getWebSockets()) socket.close(1000, "Disconnected");
      this.kv.delete("paired");
      this.kv.delete("invite");
      this.kv.delete("health");
      return { state: "revoked" };
    }
    if (data.action === "pause" || data.action === "resume") {
      this.kv.put("paused", data.action === "pause");
    }
    const ws = this.connection();
    return {
      day: d.day,
      cloud: d.cloud,
      node: d.node,
      accepted: d.accepted,
      failures: d.failures,
      paused: !!this.kv.get("paused"),
      paired: !!this.kv.get("paired"),
      invited: this.kv.get("invite")?.expires > Date.now(),
      connected: !!ws,
      health: this.kv.get("health") || null,
    };
  }
  async pair(pin, data) {
    if (!pin || !data || typeof data !== "object") return { state: "denied" };
    const fields = Object.keys(data).sort().join(",");
    if (fields === "action" && data.action === "selfcheck") {
      if (!equal(await hash(pin), this.kv.get("paired"))) return { state: "denied" };
      const ws = this.connection(),
        d = this.day();
      if (!ws || this.pending.size || this.kv.get("paused") || d.node >= MAX_BOX) return { state: "unavailable" };
      if (ws.deserializeAttachment().checked) return { state: "verified" };
      const job = stationTask(sample());
      if (!job) return { state: "unavailable" };
      d.node++;
      this.kv.put("counts", d);
      const answer = await this.sendLesson(ws, job);
      if (!answer) return { state: "unavailable" };
      ws.serializeAttachment({ ready: true, checked: true });
      this.kv.put("health", { ...this.kv.get("health"), verifiedAt: Date.now() });
      return { state: "verified" };
    }
    if (data.action !== "register" || !["action", "action,ticket"].includes(fields)) return { state: "denied" };
    const digest = await hash(pin);
    if (equal(digest, this.kv.get("paired"))) return { state: "paired" };
    const ticket =
      typeof data.ticket === "string" && /^[a-f0-9]{64}$/.test(data.ticket) ? await hash(data.ticket) : null;
    // No await between re-reading the invitation, checking it and consuming it.
    const current = this.kv.get("invite");
    if (
      !current ||
      this.kv.get("paired") ||
      current.expires <= Date.now() ||
      !(current.digest ? equal(ticket, current.digest) : equal(digest.slice(0, 16), current.fingerprint))
    )
      return { state: "denied" };
    this.ctx.storage.transactionSync(() => {
      this.kv.put("paired", digest);
      this.kv.delete("invite");
    });
    return { state: "paired" };
  }
  async fetch(req) {
    const token = credential(req);
    if (!token || !equal(await hash(token), this.kv.get("paired"))) return reject();
    for (const ws of this.ctx.getWebSockets()) ws.close(1000, "New connection");
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ready: false });
    server.send("connected");
    return new Response(null, { status: 101, webSocket: client });
  }
  connection() {
    return this.ctx.getWebSockets().find((ws) => ws.readyState === 1 && ws.deserializeAttachment()?.ready);
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > 2050) return ws.close(1003, "Bad frame");
    let m;
    try {
      m = JSON.parse(msg);
    } catch {
      return;
    }
    if (m?.type === "ready" && m.feature === "cloze-v1" && m.ac === true) {
      ws.serializeAttachment({ ready: true });
      this.kv.put("health", {
        time: Date.now(),
        feature: "cloze-v1",
        build: Number.isInteger(m.build) ? m.build : 0,
        ms: Number.isInteger(m.ms) ? m.ms : 0,
      });
      ws.send("ready");
      return;
    }
    const pending = this.pending.get(m?.id);
    if (pending?.socket === ws) pending.finish(m.choice);
  }
  webSocketClose(ws) {
    for (const p of this.pending.values()) if (ws === p.socket) p.finish(null);
  }
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
  sendLesson(socket, job) {
    return new Promise((resolve) => {
      const id = crypto.randomUUID();
      const finish = (text) => {
        if (!this.pending.delete(id)) return;
        clearTimeout(timer);
        resolve(job.answer(text));
      };
      const timer = setTimeout(() => finish(null), 24500);
      this.pending.set(id, { socket, finish });
      try {
        socket.send(JSON.stringify({ type: "lesson", id, prompt: job.prompt }));
      } catch {
        finish(null);
      }
    });
  }
  async explain(visitor, data) {
    const job = select(data);
    if (!job || !/^[0-9a-f]{64}$/.test(visitor)) return { state: "local" };
    const d = this.day(),
      now = Date.now();
    const used = d.visitors[visitor] || 0;
    const quota = (state, left = LIMIT - used) => ({ state, left, reset: (d.day + 1) * DAY });
    if (this.kv.get("paused")) return quota("local");
    if (used >= LIMIT) return quota("limit", 0);
    const key = "answer:" + job.cache;
    const cached = this.kv.get(key);
    if (cached && cached.until > now) {
      // Avoid a storage write on hits, including during a traffic spike.
      return { ...quota("answer"), ...cached.value, cached: true };
    }
    if (this.jobs.has(job.cache) || this.jobs.size >= 3) return quota("busy");
    const task = stationTask(job);
    const laptop = task && d.node < MAX_BOX && !this.pending.size && this.connection();
    if (!laptop && d.cloud >= DAILY) return quota("budget");
    if ((this.kv.get("cool:" + job.cache) || 0) > now) return quota("local");
    // One global SQLite object; there is no await between validation and reservation.
    // Reserve before dispatch even if the remote response times out.
    d.visitors[visitor] = used + 1;
    if (laptop) d.node++;
    else d.cloud++;
    this.kv.put("counts", d);
    this.jobs.add(job.cache);
    let answer;
    try {
      await this.ctx.storage.sync();
      answer = laptop ? await this.sendLesson(laptop, task) : await callGemma(this.env.AI, job);
    } catch {
    } finally {
      this.jobs.delete(job.cache);
    }
    const end = this.day();
    const left = LIMIT - (end.visitors[visitor] || 0);
    if (!answer) {
      end.failures++;
      this.kv.put("counts", end);
      this.kv.put("cool:" + job.cache, Date.now() + 180000);
      return quota(left ? "local" : "limit", left);
    }
    end.accepted++;
    this.kv.put("counts", end);
    const value = { ...answer, via: laptop ? "station" : "cloud", key: job.key };
    this.kv.put(key, { value, until: now + 7 * DAY });
    return { ...quota("answer", left), ...value, cached: false };
  }
}
