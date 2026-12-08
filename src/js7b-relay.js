// ---------- online on the website: public relay servers instead of claude.ai's room ----------
// A tiny MQTT 3.1.1 client over WebSocket (connect, subscribe, publish, ping) and a "room" built on it with the
// same shape the game already uses: presence(patch) and onPeers(fn). It joins two free public brokers at once so
// one being down does not split players up; messages carry a sequence number so the copy from the second broker
// is dropped. Everything received is untrusted and goes through readPresence's checks like any other presence.
const RELAY_URLS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const RELAY_NS = 'sunlinecity-6q2/v1/p/';
const _enc = new TextEncoder(), _dec = new TextDecoder();

function mqttStr(s) { const b = _enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
function mqttPacket(head, body) {
  const len = []; let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = head; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
}
function mqttConn(url, clientId, will, onMsg) {
  const c = { url, ws: null, ok: false, buf: new Uint8Array(0), retry: 2, timer: 0, closed: false, lastSend: 0 };
  const send = p => { if (c.ws && c.ws.readyState === 1) { try { c.ws.send(p); c.lastSend = performance.now(); } catch (e) { } } };
  const later = () => { if (c.closed) return; clearTimeout(c.timer); c.timer = setTimeout(open, c.retry * 1000); c.retry = Math.min(30, c.retry * 2); };
  const handle = (h, p) => {
    const type = h >> 4;
    if (type === 2) { // CONNACK
      if (p.length < 2 || p[1] !== 0) { try { c.ws.close(); } catch (e) { } return; }
      c.ok = true; c.retry = 2;
      send(mqttPacket(0x82, Uint8Array.from([0, 1, ...mqttStr(RELAY_NS + '+'), 0])));
    } else if (type === 3) { // PUBLISH
      if (p.length < 2) return;
      const tl = (p[0] << 8) | p[1]; let off = 2 + tl;
      if (off > p.length) return;
      if ((h >> 1) & 3) off += 2; // packet id (we only subscribe at QoS 0, but be safe)
      if (p.length - off > 6000) return;
      onMsg(_dec.decode(p.subarray(2, 2 + tl)), _dec.decode(p.subarray(off)));
    }
  };
  const feed = chunk => {
    const b = new Uint8Array(c.buf.length + chunk.length); b.set(c.buf); b.set(chunk, c.buf.length);
    let i = 0;
    while (b.length - i >= 2) {
      let mul = 1, len = 0, j = i + 1, d, whole = true;
      do { if (j >= b.length) { whole = false; break; } d = b[j++]; len += (d & 127) * mul; mul *= 128; } while ((d & 128) && mul <= 2097152);
      if (!whole || j + len > b.length) break;
      handle(b[i], b.subarray(j, j + len));
      i = j + len;
    }
    c.buf = b.slice(i);
    if (c.buf.length > 65536) c.buf = new Uint8Array(0);
  };
  const open = () => {
    if (c.closed) return;
    let ws;
    try { ws = new WebSocket(url, ['mqtt']); } catch (e) { later(); return; }
    c.ws = ws; c.buf = new Uint8Array(0); ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const wp = _enc.encode(will.payload);
      // clean session + a last will (QoS 0, not retained), 30 s keep-alive
      const body = [...mqttStr('MQTT'), 4, 0x02 | 0x04, 0, 30, ...mqttStr(clientId), ...mqttStr(will.topic), wp.length >> 8, wp.length & 255, ...wp];
      send(mqttPacket(0x10, Uint8Array.from(body)));
    };
    ws.onmessage = e => { if (e.data instanceof ArrayBuffer) feed(new Uint8Array(e.data)); };
    ws.onclose = () => { c.ok = false; if (c.ws === ws) c.ws = null; later(); };
    ws.onerror = () => { };
  };
  c.publish = (topic, text) => {
    if (!c.ok) return;
    const t = _enc.encode(topic), m = _enc.encode(text), body = new Uint8Array(2 + t.length + m.length);
    body[0] = t.length >> 8; body[1] = t.length & 255; body.set(t, 2); body.set(m, 2 + t.length);
    send(mqttPacket(0x30, body));
  };
  c.keepAlive = () => { if (c.ok && performance.now() - c.lastSend > 15000) send(Uint8Array.from([0xc0, 0])); };
  c.close = () => { c.closed = true; clearTimeout(c.timer); if (c.ws) { send(Uint8Array.from([0xe0, 0])); try { c.ws.close(); } catch (e) { } } c.ok = false; };
  open();
  return c;
}

function makeRelayRoom(urls) {
  const me = ('p' + Math.random().toString(36).slice(2, 11) + Date.now().toString(36).slice(-5)).slice(0, 20);
  const topic = RELAY_NS + me, bye = JSON.stringify({ bye: 1 });
  const peers = new Map(); // id -> { e, seq, heard, byeAt }
  let mine = {}, seq = 0, cb = null;
  const self = () => ({ peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: true, presence: mine });
  const emit = (joined, left, updated) => { if (cb) try { cb({ peers: [self(), ...[...peers.values()].map(x => x.e)], joined, left, updated }); } catch (e) { console.error(e); } };
  const onMsg = (t, text) => {
    if (t.slice(0, RELAY_NS.length) !== RELAY_NS) return;
    const id = t.slice(RELAY_NS.length);
    if (id === me || !/^[a-z0-9]{4,23}$/.test(id)) return;
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    const now = performance.now() / 1000, x = peers.get(id);
    if (m.bye) { if (x) x.byeAt = now; return; }
    const q = Number.isFinite(m.q) ? m.q : 0;
    if (x && q <= x.seq) return; // the same message through the other broker, or an old one
    if (!x && peers.size >= 24) return;
    const e = { peer: id, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: true, presence: m };
    if (x) { x.e = e; x.seq = q; x.heard = now; x.byeAt = 0; emit([], [], [e]); }
    else { peers.set(id, { e, seq: q, heard: now, byeAt: 0 }); emit([e], [], []); }
  };
  const conns = urls.map(u => mqttConn(u, me, { topic, payload: bye }, onMsg));
  const sweep = setInterval(() => {
    const now = performance.now() / 1000, gone = [];
    for (const [id, x] of peers) if ((x.byeAt && now - x.heard > 1.2) || now - x.heard > 8) { peers.delete(id); gone.push(x.e); }
    if (gone.length) emit([], gone, []);
    for (const c of conns) c.keepAlive();
  }, 1000);
  const room = {
    relay: true,
    presence: async patch => {
      mine = Object.assign({}, mine, patch); seq++;
      const text = JSON.stringify(Object.assign({}, mine, { q: seq }));
      if (text.length > 4000) return;
      for (const c of conns) c.publish(topic, text);
    },
    onPeers: fn => { cb = fn; setTimeout(() => emit([self()], [], []), 0); return () => { cb = null; }; },
    connected: () => conns.some(c => c.ok),
    leave: () => { for (const c of conns) { c.publish(topic, bye); c.close(); } clearInterval(sweep); peers.clear(); cb = null; }
  };
  addEventListener('pagehide', () => { for (const c of conns) c.publish(topic, bye); });
  return room;
}
