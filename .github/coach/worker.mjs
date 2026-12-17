import { DurableObject } from "cloudflare:workers";
import { LIMIT, DAILY, catalog, select, sample, stationTask, callGemma, block } from "./notes.mjs";
import { chatJob, CHAT_LIMIT, CHAT_CLOUD, CHAT_NODE } from "./chat.mjs";
const ORIGIN = "https://dongqiyu829.github.io";
const DAY = 86400000,
  MAX_LESSON_NODE = 30;
const nodeReady = (d, chat, now) => chat
  ? (d.chatNode || 0) < CHAT_NODE && !(d.chatNodeAfter > now) &&
      (d.chatWindow || []).filter(t => t > now - 600000).length < 6
  : d.node - (d.chatNode || 0) < MAX_LESSON_NODE;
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
async function body(req, max = 1024) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("Content-Type") || "")) return;
  const n = Number(req.headers.get("Content-Length"));
  if (!Number.isInteger(n) || n < 2 || n > max) return;
  const data = await req.text();
  if (encoder.encode(data).length > max) return;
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
      const chat = path === "/v1/chat";
      const publicRequest = chat || path === "/v1/explain";
      if (publicRequest) {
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
      if (!net || !(await env.BURST.limit({ key: (publicRequest ? "q:" : "a:") + net })).success)
        return reject(429);
      // Credentials for the private operations are never sent to the model.
      if (path === "/v1/owner" && !equal(credential(req), env.SERVER_KEY)) return reject();
      const service = env.GUIDE.get(env.GUIDE.idFromName("public-study-v1"));
      if (path === "/v1/node") return service.fetch(req);
      const data = await body(req, chat ? 4096 : 1024);
      if (!data) return reject(400);
      if (path === "/v1/owner") return response(await service.owner(data));
      if (path === "/v1/pair") return response(await service.pair(credential(req), data));
      if (!(chat ? chatJob(data, catalog) : select(data))) return reject(400);
      // The canonical address is supplied by Cloudflare, never by request JSON.
      const visitor = await hash(env.SERVER_KEY + "|daily|" + Math.floor(Date.now() / DAY) + "|" + net);
      return response(await service.explain(visitor, data, chat));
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
      nodeAnswers: d.nodeAnswers || 0,
      fallbacks: d.fallbacks || 0,
      measured: { calls: d.measured || 0, input: d.input || 0, output: d.output || 0 },
      chat: { accepted: d.chatAccepted || 0, cloud: d.chatCloud || 0, node: d.chatNode || 0, gpuAnswers: d.chatGpuAnswers || 0 },
      accepted: d.accepted,
      failures: d.failures,
      paused: !!this.kv.get("paused"),
      paired: !!this.kv.get("paired"),
      invited: this.kv.get("invite")?.expires > Date.now(),
      connected: !!ws,
      verified: !!ws?.deserializeAttachment()?.checked,
      lastAutoPongAt: ws ? this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? null : null,
      nodeBusy: this.pending.size > 0,
      nodeRetryAt: ws?.deserializeAttachment()?.retryAt || null,
      dailyCloudBlocked: !!d.cloudSpent,
      retryCloudAt: d.retryCloud || null,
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
      if (!ws || this.pending.size || this.kv.get("paused") || !nodeReady(d, false, Date.now())) return { state: "unavailable" };
      if (ws.deserializeAttachment().checked) return { state: "verified" };
      const { feature, engine } = ws.deserializeAttachment();
      const job = stationTask(sample(feature), feature);
      if (!job) return { state: "unavailable" };
      d.node++;
      this.kv.put("counts", d);
      const answer = await this.sendLesson(ws, job);
      if (!answer || this.connection() !== ws || this.kv.get("paused")) return { state: "unavailable" };
      ws.serializeAttachment({ ready: true, checked: true, feature, engine });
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
    if (
      m?.type === "ready" &&
      ["cloze-v1", "qa-v2", "chat-v3"].includes(m.feature) &&
      m.ac === true &&
      !ws.deserializeAttachment()?.ready
    ) {
      const engine = m.feature === "chat-v3"
        ? (["gemma3-4b","qwen35-4b","qwen35-9b"].includes(m.engine) ? m.engine : "station")
        : "gemma3-4b";
      ws.serializeAttachment({ ready: true, feature: m.feature, engine });
      this.kv.put("health", {
        time: Date.now(),
        feature: m.feature,
        engine,
        build: Number.isInteger(m.build) ? m.build : 0,
        ms: Number.isInteger(m.ms) ? m.ms : 0,
      });
      ws.send("ready");
      return;
    }
    const pending = this.pending.get(m?.id);
    if (pending?.socket === ws) pending.receive(m);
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
      const modern = ["qa-v2", "chat-v3"].includes(socket.deserializeAttachment()?.feature);
      let timer,
        started = false;
      const finish = (value, broken = false) => {
        if (!this.pending.delete(id)) return;
        clearTimeout(timer);
        let answer;
        try {
          // Never let stale sockets or late replies win a second response.
          if (broken && socket.readyState === 1)
            socket.serializeAttachment({ ...socket.deserializeAttachment(), retryAt: Date.now() + 60000 });
          else if (!broken && socket === this.connection()) answer = job.answer(value);
        } catch {}
        resolve(answer);
      };
      const dispatch = () => {
        if (started || !this.pending.has(id)) return;
        started = true;
        clearTimeout(timer);
        timer = setTimeout(() => finish(null, true), modern ? 21300 : 24500);
        try {
          if (socket !== this.connection() || this.kv.get("paused")) return finish(null);
          socket.send(
            JSON.stringify(job.message ? { ...job.message, id } : { type: "lesson", id, prompt: job.prompt })
          );
        } catch {
          finish(null, true);
        }
      };
      const receive = (m) => {
        if (!started) {
          if (m.type === "here") dispatch();
          return;
        }
        if (m.type === "here") return;
        finish(job.message ? m.text : m.choice);
      };
      this.pending.set(id, { socket, finish, receive });
      if (!modern) return dispatch();
      // A sleeping laptop may leave a half-open connection behind. Verify that
      // it can receive a job before sending a question or waiting for inference.
      timer = setTimeout(() => finish(null, true), 1800);
      try {
        socket.send(JSON.stringify({ type: "probe", id }));
      } catch {
        finish(null, true);
      }
    });
  }
  async explain(visitor, data, chat = false) {
    const job = chat ? chatJob(data, catalog) : select(data);
    if (!job || !/^[0-9a-f]{64}$/.test(visitor)) return { state: "local" };
    const d = this.day(),
      now = Date.now();
    // Share global ceilings but reserve compute for lessons. Never store chat text.
    const counter = chat ? "chatVisitors" : "visitors";
    const used = d[counter]?.[visitor] || 0;
    const limit = chat ? CHAT_LIMIT : LIMIT;
    // DAILY covers every Workers AI attempt, including invalid outputs and failovers.
    const hasCloud = (v) => v.cloud < DAILY && (!chat || (v.chatCloud || 0) < CHAT_CLOUD);
    const quota = (state, left = limit - used) => ({ state, left, reset: (d.day + 1) * DAY });
    if (this.kv.get("paused")) return quota(chat ? "paused" : "local");
    if (used >= limit) return quota("limit", 0);
    // Private questions have no durable cache, cool-down key or shared result.
    const key = job.cache && "answer:" + job.cache;
    const cached = key && this.kv.get(key);
    if (cached && cached.until > now) return { ...quota("answer"), ...cached.value, cached: true };
    const slot = job.cache || (chat ? "chat:" : "private:") + visitor;
    if (this.jobs.has(slot) || this.jobs.size >= 3 ||
        (chat && [...this.jobs].filter(k => k.startsWith("chat:")).length >= 2)) return quota("busy");
    const ws = this.connection(),
      ready = ws?.deserializeAttachment();
    const task =
      ready?.checked &&
      nodeReady(d, chat, now) &&
      !this.pending.size &&
      !(ready.retryAt > now) &&
      stationTask(job, ready.feature);
    const cooling = chat && ready?.checked && ready.feature === "chat-v3" && (d.chatNode || 0) < CHAT_NODE &&
      !nodeReady(d, true, now);
    if (!task && !hasCloud(d)) return quota(cooling ? "cooldown" : "budget");
    const cloudState = (v) => v.cloudSpent ? "daily" : v.retryCloud > Date.now() ? "throttled" : null;
    if (!task && cloudState(d)) return quota(cooling ? "cooldown" : chat ? cloudState(d) : "local");
    if (!task && key && (this.kv.get("cool:" + job.cache) || 0) > now) return quota("local");
    // Reserve exactly one visitor request, even across a provider switch. The
    // socket slot must be booked before yielding, just like the SQLite counters.
    (d[counter] ??= {})[visitor] = used + 1;
    function reserveCloud(v) {
      v.cloud++;
      if (chat) v.chatCloud = (v.chatCloud || 0) + 1;
    }
    if (task) {
      d.node++;
      if (chat) {
        d.chatNode = (d.chatNode || 0) + 1;
        d.chatWindow = [...(d.chatWindow || []).filter(t => t > now - 600000), now];
        d.chatNodeAfter = now + 12000;
      }
    } else reserveCloud(d);
    this.kv.put("counts", d);
    this.jobs.add(slot);
    let answer,
      via = task ? "station" : "cloud",
      exhausted = false;
    try {
      if (task) {
        answer = await this.sendLesson(ws, task);
        if (!answer) {
          // Several other requests might have consumed the remaining cloud slots.
          const counts = this.day();
          exhausted = !hasCloud(counts);
          counts.fallbacks = (counts.fallbacks || 0) + 1;
          if (!exhausted && counts.day === d.day && !this.kv.get("paused") && !cloudState(counts)) {
            reserveCloud(counts);
            via = "cloud";
          }
          this.kv.put("counts", counts);
        }
      }
      if (via === "cloud") {
        await this.ctx.storage.sync();
        if (!this.kv.get("paused") && d.day === Math.floor(Date.now() / DAY)) {
          answer = await callGemma(this.env.AI, job, (kind) => {
            const live = this.day();
            if (live.day !== d.day) return;
            if (kind === "daily") live.cloudSpent = true;
            else live.retryCloud = Date.now() + 60000;
            this.kv.put("counts", live);
          }, (input, output) => {
            const live = this.day();
            if (live.day !== d.day) return;
            live.measured = (live.measured || 0) + 1;
            live.input = (live.input || 0) + input;
            live.output = (live.output || 0) + output;
            this.kv.put("counts", live);
          });
        }
      }
    } catch {
      // Do not expose model or transport errors to the browser.
    } finally {
      this.jobs.delete(slot);
    }
    const end = this.day();
    const left = limit - (end[counter]?.[visitor] || 0);
    if (!answer || this.kv.get("paused")) {
      end.failures++;
      this.kv.put("counts", end);
      if (key && via === "cloud") this.kv.put("cool:" + job.cache, Date.now() + 180000);
      return quota(!left ? "limit" : exhausted ? "budget" : (chat && cloudState(end)) || "local", left);
    }
    end.accepted++;
    if (chat) {
      end.chatAccepted = (end.chatAccepted || 0) + 1;
      if (via === "station") end.chatGpuAnswers = (end.chatGpuAnswers || 0) + 1;
    } else if (via === "station" && job.mode !== "quiz") end.nodeAnswers = (end.nodeAnswers || 0) + 1;
    this.kv.put("counts", end);
    const engine = via === "cloud" ? "gemma4" : ready?.engine || "gemma3-4b";
    const value = chat ? { ...answer, via, engine, turnsUsed: via === "station" ? task.turnsUsed : job.turns.length,
      ...(job.note ? {key:data.key} : {}) } : { ...answer, via, engine, key: job.key };
    if (key) this.kv.put(key, { value, until: now + 7 * DAY });
    return { ...quota("answer", left), ...value, cached: false };
  }
}
