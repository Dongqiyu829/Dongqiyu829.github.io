// Authentication for the optional Singapore hop. Existing direct requests are
// unchanged. The only new trust anchor in this Worker is a *public* P-256 point.
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, "0")).join("");
const unhex = x => Uint8Array.from(x.match(/../g), p => parseInt(p, 16));
const unurl = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const digest = async data => hex(await crypto.subtle.digest("SHA-256", data));
const timed = (stamp, seconds) => Math.abs(Date.now() / 1000 - Number(stamp)) <= seconds;
const station = /^Station1 ([0-9]{10})\.([0-9a-f]{32})\.([0-9a-f]{64})$/;
const replayKey = "station-relay-use-v1";
const paths = new Set(["/v1/chat", "/v1/explain", "/v1/device", "/v1/node", "/v1/pair"]);

export async function relayPeer(request, point, path, bytes) {
  // A public requester cannot set a trusted IP, host, station or device proof.
  // No signer's header means use the original Cloudflare path, never XFF.
  try {
    if (!paths.has(path) || typeof point !== "string" || !/^[A-Za-z0-9_-]{87}$/.test(point)) return;
    const packet = /^v1\.([0-9]{10})\.([A-Za-z0-9_-]{4,56})\.([A-Za-z0-9_-]{86})$/.exec(request.headers.get("X-QA-Relay") || "");
    if (!packet || !timed(packet[1], 45)) return;
    const peer = new TextDecoder("utf-8", { fatal: true }).decode(unurl(packet[2]));
    if (!/^[0-9a-f:.]{2,39}$/.test(peer)) return;
    const auth = request.headers.get("Authorization") || "";
    const tag = request.headers.get("X-Site-Device") || "";
    const privateOp = path === "/v1/node" || path === "/v1/pair";
    if (privateOp ? !station.test(auth) || tag : !!auth) return;
    if (path === "/v1/pair" && new TextDecoder().decode(bytes) !== '{"action":"selfcheck"}') return;
    if (tag.length > 320 || request.method !== (path === "/v1/node" ? "GET" : "POST")) return;
    const msg = ["qy-sg-v1", request.method, path, packet[1], peer, auth, tag, await digest(bytes)].join("\n");
    const key = await crypto.subtle.importKey("raw", unurl(point), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unurl(packet[3]), enc.encode(msg));
    if (ok) return peer;
  } catch { /* malformed or not provisioned */ }
}

// Called only from the existing DO after validating a signed gateway request.
// The long-lived token is never transmitted to the relay. An assertion is for
// just one operation and can be consumed once, even across DO hibernation.
export async function useStationProof(kv, assertion, path) {
  try {
    if (path !== "/v1/node" && path !== "/v1/pair") return false;
    const m = station.exec(assertion || ""), paired = kv.get("paired");
    if (!m || !timed(m[1], 90) || typeof paired !== "string" || !/^[0-9a-f]{64}$/.test(paired)) return false;
    const method = path === "/v1/node" ? "GET" : "POST";
    const msg = ["qy-station-v1", method, path, m[1], m[2]].join("\n");
    const key = await crypto.subtle.importKey("raw", unhex(paired), { name:"HMAC", hash:"SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("HMAC", key, unhex(m[3]), enc.encode(msg))) return false;
    const id = (await digest(enc.encode(msg))).slice(0, 32);
    // No await between rechecking the pairing and consuming this assertion.
    const now = Date.now();
    if (!timed(m[1], 90) || paired !== kv.get("paired")) return false;
    const used = (kv.get(replayKey) || []).filter(x => x.expires >= now);
    if (used.length >= 64 || used.some(x => x.id === id)) return false;
    used.push({ id, expires: (+m[1] + 91) * 1000 });
    kv.put(replayKey, used);
    return true;
  } catch { return false; }
}
