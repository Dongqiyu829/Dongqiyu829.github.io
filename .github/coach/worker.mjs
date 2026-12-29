import { DurableObject } from "cloudflare:workers";
import { relayPeer, useStationProof } from "./relay.mjs";
import { DEVICE_LIMITS, acceptDevice, deviceInfo, hasActiveBrowser, manageDevices, proof } from "./devices.mjs";
import { LIMIT, DAILY, catalog, select, sample, stationTask, callGemma, block } from "./notes.mjs";
import { chatJob, CHAT_LIMIT, CHAT_CLOUD, CHAT_NODE } from "./chat.mjs";
const ORIGIN = "https://dongqiyu829.github.io";
const DAY = 86400000,
  MAX_LESSON_NODE = 30, MAX_RESERVE_CHECKS = 6;
const STAGES = "station-stages-v1";
const FRESH_MS = 45000, ANSWER_MS = 21300;

// Only the authenticated owner can read these bounded, content-free events.
// No received fields, IDs, questions, answers or exception strings go to storage.
function recentStages(kv) {
  const since = Date.now() - DAY;
  return (kv.get(STAGES) || []).filter((r) => r.at >= since);
}
function recordStage(kv, event) {
  try {
    kv.put(STAGES, [...recentStages(kv).slice(-15), event]);
  } catch { /* A diagnostic failure must not change delivery or retry behavior. */ }
}
function ageMs(stamp, now) {
  return Number.isSafeInteger(stamp) && stamp >= 0 && stamp <= now ? now - stamp : null;
}
function heartbeatAge(ctx, socket, now) {
  try {
    return ageMs(ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime(), now);
  } catch {}
  return null;
}
// Trusted requests count toward their own 300/50 daily limits. They do not
// displace the ordinary 90/30 allocations. Keep one device, one job at a time.
const nodeBudget = (d,chat,trusted) => trusted || (chat
  ? (d.chatNode || 0) - (d.deviceChats || 0) < CHAT_NODE
  : d.node - (d.chatNode || 0) - (d.deviceLessons || 0) < MAX_LESSON_NODE);
const nodeReady = (d, chat, now, trusted=false) => nodeBudget(d,chat,trusted) &&
  ((!chat && !trusted) || (!(d.chatNodeAfter > now) &&
    (d.chatWindow || []).filter(t => t > now - 600000).length < 6));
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
async function body(req, max = 1024, captured) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("Content-Type") || "")) return;
  // HTTP/2 and streamed subrequests can omit the length. Enforce the same
  // byte limit while reading instead of buffering an unbounded request.
  const length = req.headers.get("Content-Length");
  if (length !== null && (!/^\d+$/.test(length) || +length < 2 || +length > max)) return;
  if (!req.body) return;
  const reader = req.body.getReader(), bytes = new Uint8Array(max);
  let used = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (used + value.byteLength > max) {
        reader.cancel().catch(() => {});
        return;
      }
      bytes.set(value, used);
      used += value.byteLength;
    }
    if (length !== null && +length !== used) return;
    if (captured) captured.bytes = bytes.subarray(0, used);
    return JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes.subarray(0, used)));
  } catch {
    return;
  } finally {
    reader.releaseLock();
  }
}
export default {
  async fetch(req, env) {
    try {
      const u = new URL(req.url),
        path = u.pathname,
        origin = req.headers.get("Origin");
      const relay = req.headers.has("X-QA-Relay");
      // The previous deployment rejects queries. A rolled-back Worker cannot
      // mistake a relayed request for a direct visitor at the relay's address.
      if (!env.SERVER_KEY || env.SERVER_KEY.length < 40) return reject(404);
      if (relay ? u.search !== "?sg=1" || req.method === "OPTIONS" : !!u.search)
        return reject(relay ? 403 : 404);
      const chat = path === "/v1/chat";
      const device = path === "/v1/device";
      const publicRequest = chat || device || path === "/v1/explain";
      if (publicRequest) {
        if (origin !== ORIGIN) return reject();
        if (req.method === "OPTIONS")
          return new Response(null, {
            status: 204,
            headers: {
              "Access-Control-Allow-Origin": ORIGIN,
              "Access-Control-Allow-Methods": "POST",
              "Access-Control-Allow-Headers": "Content-Type, X-Site-Device",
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
      const assertion = req.headers.get("Authorization");
      if (!relay && assertion?.startsWith("Station1 ")) return reject();
      let net = block(req.headers.get("CF-Connecting-IP"));
      let relayedData;
      if (relay) {
        if (!net || path === "/v1/owner") return reject();
        const captured = { bytes: new Uint8Array(0) };
        if (path !== "/v1/node") {
          relayedData = await body(req, chat ? 4096 : 1024, captured);
          if (!relayedData) return reject(400);
        }
        const original = await relayPeer(req, env.QA_RELAY_P256, path, captured.bytes);
        net = original && block(original);
        if (!net) return reject();
      }
      if (!net || !(await env.BURST.limit({ key: (publicRequest ? "q:" : "a:") + net })).success)
        return reject(429);
      // Credentials for the private operations are never sent to the model.
      if (path === "/v1/owner" && !equal(credential(req), env.SERVER_KEY)) return reject();
      const service = env.GUIDE.get(env.GUIDE.idFromName("public-study-v1"));
      if (path === "/v1/node") return service.fetch(req);
      const data = relay ? relayedData : await body(req, chat ? 4096 : 1024);
      if (!data) return reject(400);
      if (path === "/v1/owner") return response(await service.owner(data));
      if (path === "/v1/pair") return response(await service.pair(relay ? assertion : credential(req), data));
      const signed=req.headers.get("X-Site-Device");
      // Same CORS preflight as activation. No browser identity, DO call or AI.
      if (device && signed==="probe" && data.action==="probe" && Object.keys(data).length===1)
        return response({state:"reachable",time:Date.now()});
      const browser=signed ? await proof(signed,path,data) : undefined;
      if ((device || signed!==null) && !browser) return response({state:"invalid-proof"},403);
      if (device) return response(await service.device(browser,data));
      if (!(chat ? chatJob(data, catalog) : select(data))) return reject(400);
      // Source network comes from Cloudflare or the verified relay envelope only.
      const visitor = await hash(env.SERVER_KEY + "|daily|" + Math.floor(Date.now() / DAY) + "|" + net);
      return response(await service.explain(visitor, data, chat, browser));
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
  device(browser,data) {
    return deviceInfo(this.kv,browser,data,()=>this.day());
  }
  async owner(data) {
    if (data.action === "diagnostics") return { policy: "probe-c2", recent: recentStages(this.kv) };
    if (data.action==="devices" || String(data.action).startsWith("device-")) return manageDevices(this.kv,data);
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
      this.kv.delete(STAGES);
      this.expiredProbe = null;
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
      trustedNode: { chat:d.deviceChats||0, lesson:d.deviceLessons||0 },
      reserveChecks: d.reserveChecks || 0,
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
      const relayed = pin.startsWith("Station1 ");
      if (!(relayed ? await useStationProof(this.kv, pin, "/v1/pair") :
        equal(await hash(pin), this.kv.get("paired")))) return { state: "denied" };
      const ws = this.connection(),
        d = this.day();
      const blocked = (outcome) => {
        recordStage(this.kv, { at: Date.now(), kind: "selfcheck", outcome });
        return { state: "unavailable" };
      };
      if (!ws || this.pending.size || this.kv.get("paused"))
        return blocked(!ws ? "offline" : this.pending.size ? "busy" : "paused");
      if (ws.deserializeAttachment().checked) return { state: "verified" };
      // A reconnect after the ordinary 30 attempts must still be able to
      // verify the station. The paired station alone can use this reserve.
      if (!nodeReady(d, false, Date.now())) {
        if ((d.reserveChecks || 0) >= MAX_RESERVE_CHECKS || !hasActiveBrowser(this.kv))
          return blocked("budget");
        d.reserveChecks = (d.reserveChecks || 0) + 1;
      }
      const { feature, engine } = ws.deserializeAttachment();
      const job = stationTask(sample(feature), feature);
      if (!job) return blocked("unsupported");
      d.node++;
      this.kv.put("counts", d);
      let deliveryTimeout = false;
      const answer = await this.sendLesson(ws, job, "selfcheck",
        outcome => { deliveryTimeout = outcome === "answer-timeout"; });
      if (!answer && relayed && deliveryTimeout && this.connection() === ws && !this.kv.get("paused"))
        return { state: "unavailable", retry: "answer-timeout" };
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
    if (req.headers.has("X-QA-Relay")) {
      if (!await useStationProof(this.kv, req.headers.get("Authorization"), "/v1/node")) return reject();
    } else if (!token || !equal(await hash(token), this.kv.get("paired"))) return reject();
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
    if (pending?.socket === ws) return pending.receive(m);
    if (m?.type !== "here") return;
    const at = Date.now(), expired = this.expiredProbe;
    if (expired && expired.socket === ws && expired.id === m.id && at - expired.at < 60000) {
      this.expiredProbe = null;
      recordStage(this.kv, { at, kind: "here", outcome: "late-here", hereMs: at - expired.at,
        probeMs: expired.probeMs });
    } else if (!this.lastMiss || at - this.lastMiss >= 5000) {
      this.lastMiss = at;
      const outcome = pending ? "other-socket" : this.pending.size ? "unmatched-id" : "no-pending";
      recordStage(this.kv, { at, kind: "here", outcome });
    }
  }
  webSocketClose(ws) {
    this.endSocket(ws, "socket-close");
  }
  webSocketError(ws) {
    this.endSocket(ws, "socket-error");
  }
  endSocket(ws, outcome) {
    if (this.expiredProbe?.socket === ws) this.expiredProbe = null;
    for (const p of this.pending.values()) if (ws === p.socket) p.finish(null, false, outcome);
  }
  sendLesson(socket, job, kind = "lesson", onStage) {
    return new Promise((resolve) => {
      const id = crypto.randomUUID();
      const peer = socket.deserializeAttachment();
      const modern = ["qa-v2", "chat-v3"].includes(peer?.feature);
      const checkedV3 = peer?.feature === "chat-v3" && peer.checked === true;
      const at = Date.now();
      const heartMs = checkedV3 ? heartbeatAge(this.ctx, socket, at) : null;
      const answerAgeMs = checkedV3 ? ageMs(peer.lastAnswerAt, at) : null;
      const active = (heartMs !== null && heartMs <= FRESH_MS) ||
        (answerAgeMs !== null && answerAgeMs <= FRESH_MS);
      const probeMs = !modern ? 0 : active ? 3000 : 1800;
      const stage = { at, kind, heartMs, answerAgeMs, probeMs };
      this.expiredProbe = null;
      let timer,
        started = false;
      const finish = (value, broken = false, outcome) => {
        if (!this.pending.delete(id)) return;
        clearTimeout(timer);
        // Retain just one volatile comparison key, never the job or its data.
        // A late here can be classified but cannot dispatch or revive the slot.
        if (outcome === "probe-timeout") this.expiredProbe = { socket, id, at, probeMs };
        let answer;
        try {
          // Never let stale sockets or late replies win a second response.
          if (broken && socket.readyState === 1)
            socket.serializeAttachment({ ...socket.deserializeAttachment(), retryAt: Date.now() + 60000 });
          else if (!broken && !outcome) {
            if (socket === this.connection()) answer = job.answer(value);
            else outcome = "socket-changed";
          }
        } catch { outcome ||= "invalid-result"; }
        // Only a validated on-socket reply counts. A selfcheck may still be
        // waiting for HTTP confirmation. Never carry activity into a new socket.
        const ended = Date.now();
        if (answer && checkedV3 && kind !== "selfcheck" && stage.replyMs - stage.dispatchMs < ANSWER_MS) {
          try {
            if (!this.kv.get("paused"))
              socket.serializeAttachment({ ...socket.deserializeAttachment(), lastAnswerAt: ended });
          } catch { /* A failed freshness update must not discard an accepted answer. */ }
        }
        stage.endMs = ended - at;
        stage.outcome = outcome || (answer ? "answered" : "invalid-result");
        recordStage(this.kv, stage);
        onStage?.(stage.outcome);
        resolve(answer);
      };
      const dispatch = () => {
        if (started || !this.pending.has(id)) return;
        started = true;
        clearTimeout(timer);
        // The answer keeps its entire budget, independent of the probe.
        timer = setTimeout(() => finish(null, true, "answer-timeout"), modern ? ANSWER_MS : 24500);
        try {
          if (socket !== this.connection()) return finish(null, false, "socket-changed");
          if (this.kv.get("paused")) return finish(null, false, "paused");
          stage.dispatchMs = Date.now() - at;
          socket.send(
            JSON.stringify(job.message ? { ...job.message, id } : { type: "lesson", id, prompt: job.prompt })
          );
          stage.sentMs = Date.now() - at;
        } catch {
          finish(null, true, "dispatch-error");
        }
      };
      const receive = (m) => {
        if (!started) {
          if (m.type === "here") stage.hereMs = Date.now() - at;
          if (checkedV3 && Date.now() - at >= probeMs) return finish(null, true, "probe-expired");
          if (m.type === "here") dispatch();
          return;
        }
        if (m.type === "here") return;
        stage.replyMs = Date.now() - at;
        finish(job.message ? m.text : m.choice);
      };
      this.pending.set(id, { socket, finish, receive });
      if (!modern) return dispatch();
      // A sleeping laptop may leave a half-open connection behind. Verify that
      // it can receive a job before sending a question or waiting for inference.
      timer = setTimeout(() => finish(null, true, "probe-timeout"), probeMs);
      try {
        socket.send(JSON.stringify({ type: "probe", id }));
        stage.probeSentMs = Date.now() - at;
      } catch {
        finish(null, true, "probe-error");
      }
    });
  }
  async explain(visitor, data, chat = false, browser) {
    const job = chat ? chatJob(data, catalog) : select(data);
    if (!job || !/^[0-9a-f]{64}$/.test(visitor)) return { state: "local" };
    const d = this.day(),
      now = Date.now();
    const trusted=!!browser;
    if (trusted) {
      if (!acceptDevice(this.kv,browser)) return {state:"untrusted"};
      visitor="device:"+browser.id;
    }
    // Share global cloud ceilings, never store chat text.
    const counter = chat ? "chatVisitors" : "visitors";
    const used = d[counter]?.[visitor] || 0;
    const limit = trusted ? (chat ? DEVICE_LIMITS.chat : DEVICE_LIMITS.lesson) : (chat ? CHAT_LIMIT : LIMIT);
    // DAILY covers every Workers AI attempt, including invalid outputs and failovers.
    const hasCloud = (v) => v.cloud < DAILY && (!chat || (v.chatCloud || 0) < CHAT_CLOUD);
    const quota = (state, left = limit - used) => ({ state, left, reset: (d.day + 1) * DAY,
      ...(trusted ? {scope:"device",limit} : {}) });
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
      nodeReady(d, chat, now, trusted) &&
      !this.pending.size &&
      !(ready.retryAt > now) &&
      stationTask(job, ready.feature);
    const cooling = (chat || trusted) && ready?.checked && ready.feature === "chat-v3" &&
      nodeBudget(d,chat,trusted) && !nodeReady(d,chat,now,trusted);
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
      if (trusted) {
        const bucket=chat ? "deviceChats" : "deviceLessons";
        d[bucket]=(d[bucket]||0)+1;
      }
      if (chat) d.chatNode = (d.chatNode || 0) + 1;
      if (chat || trusted) {
        d.chatWindow = [...(d.chatWindow || []).filter(t => t > now - 600000), now];
        d.chatNodeAfter = now + 12000;
      }
    } else {
      reserveCloud(d);
      const outcome = !ws ? "offline" : !ready?.checked ? "unverified" :
        !nodeBudget(d, chat, trusted) ? "budget" : cooling ? "pacing" :
        this.pending.size ? "busy" : ready.retryAt > now ? "cooldown" : "unsupported";
      recordStage(this.kv, { at: now, kind: chat ? "chat" : "lesson", outcome });
    }
    this.kv.put("counts", d);
    this.jobs.add(slot);
    let answer,
      via = task ? "station" : "cloud",
      exhausted = false;
    try {
      if (task) {
        answer = await this.sendLesson(ws, task, chat ? "chat" : "lesson");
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
