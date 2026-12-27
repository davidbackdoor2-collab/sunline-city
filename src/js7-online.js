// ---------- online: everyone who has the game open shares the island ----------
// Each player publishes where they are through the room's presence; everyone else draws them as a "ghost".
// Nothing is authoritative: you only ever change your own game, and damage from another player only lands
// when both of you have PvP switched on.
const ghosts = { list: [], byPeer: new Map(), room: null, user: null, me: null, myId: null, sendT: 0, last: null, names: new Map(), shot: 0, shotAt: null, hits: {}, seenHits: new Map(), chatSeen: new Map(), on: false, count: 0 };
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = s => cleanText(s).replace(/\s+/g, ' ').trim().slice(0, 20);
const cleanText = s => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').slice(0, 120);
const GHOST_LOOKS = { ray: HEROES.ray.look, dani: HEROES.dani.look };
async function startOnline() {
  if (settings.online === false || ghosts.starting) return;
  ghosts.starting = true;
  let room = null, user = null;
  try { if (window.claude && typeof window.claude.use === 'function') { room = await window.claude.use('room'); user = await window.claude.use('user'); } } catch (e) { room = null; }
  // on its own website there is no claude.ai room: use the public relay instead
  if (!window.claude && typeof WebSocket === 'function') { const urls = window.__relayUrls || RELAY_URLS; if (urls.length) room = makeRelayRoom(urls); }
  if (!room) { ghosts.starting = false; return; }
  ghosts.room = room; ghosts.user = user; ghosts.on = true; ghosts.relay = !!room.relay;
  try { ghosts.myId = user ? await user.id() : null; } catch (e) { ghosts.myId = null; }
  room.onPeers(ch => { try { onPeersChange(ch); } catch (e) { console.error(e); } }, () => { ghosts.on = false; clearGhosts(); });
}
function stopOnline() {
  ghosts.on = false; clearGhosts();
  if (ghosts.room && ghosts.room.relay) { ghosts.room.leave(); ghosts.room = null; ghosts.relay = false; ghosts.starting = false; ghosts.last = null; return; }
  if (ghosts.room) ghosts.room.presence({ p: null, vt: '' }).catch(() => { });
}
function clearGhosts() { for (const g of ghosts.list) dropGhost(g); ghosts.list.length = 0; ghosts.byPeer.clear(); updateOnlineTag(); }
function onPeersChange(ch) {
  if (!ghosts.on) return;
  for (const p of ch.peers) if (p.sameTab) ghosts.me = p.peer;
  for (const p of ch.left) { const g = ghosts.byPeer.get(p.peer); if (g) { dropGhost(g); ghosts.byPeer.delete(p.peer); ghosts.list.splice(ghosts.list.indexOf(g), 1); if (g.name) notify(`<b>${escHtml(g.name)}</b> left the island.`); } }
  const need = [];
  for (const p of [...ch.joined, ...ch.updated]) {
    if (p.sameTab || p.kind !== 'viewer') continue;
    let g = ghosts.byPeer.get(p.peer);
    if (!g) { g = newGhost(p); ghosts.byPeer.set(p.peer, g); ghosts.list.push(g); need.push(g); }
    readPresence(g, p.presence || {});
  }
  if (need.length) resolveNames(need);
  updateOnlineTag();
}
async function resolveNames(list) {
  const ids = [];
  for (const g of list) { const id = g.by || (typeof g.pres.uid === 'string' ? g.pres.uid : null); if (id) ids.push(id); g.uid = id; }
  let profs = [];
  try { if (ghosts.user && ids.length) profs = await ghosts.user.profiles(ids); } catch (e) { profs = []; }
  for (const g of list) {
    const pr = profs.find(p => p.id === g.uid);
    g.name = (pr && pr.name) || g.name || 'Someone';
    if (g.tag) g.tag.textContent = g.name;
    if (!g.greeted && g.pres.p) { g.greeted = true; notify(`<b>${escHtml(g.name)}</b> is on the island.`); }
  }
}
function newGhost(p) {
  const g = { peer: p.peer, by: p.by, pres: {}, name: '', x: 0, y: 0, z: 0, h: 0, tx: 0, ty: 0, tz: 0, th: 0, vx: 0, vz: 0, vy: 0, state: 'walk', phase: Math.random() * 6, fall: 0, getUp: 0, swim: false, m: null, veh: null, vtype: '', hero: '', tag: null, pvp: false, dead: false, shot: 0, chat: 0, have: false, seen: false };
  const tag = document.createElement('div'); tag.className = 'tagname'; tag.textContent = '…'; tag.hidden = true; $('tags').appendChild(tag); g.tag = tag;
  return g;
}
function dropGhost(g) { if (g.m) { scene.remove(g.m.g); g.m.free(); } if (g.rider) g.rider.free(); if (g.veh) scene.remove(g.veh.g); if (g.tag) g.tag.remove(); g.m = g.veh = null; }
function readPresence(g, pr) {
  g.pres = pr;
  const known = g.seen; g.seen = true;
  if (ghosts.relay) { const nm = cleanName(pr.n) || 'Someone'; if (nm !== g.name) { g.name = nm; if (g.tag) g.tag.textContent = nm; } }
  // chat
  if (pr.chat && Number.isFinite(pr.chat.t) && pr.chat.t !== g.chat) {
    g.chat = pr.chat.t;
    const msg = cleanText(pr.chat.m);
    if (known && msg) notify(`<b>${escHtml(g.name || 'Someone')}:</b> ${escHtml(msg)}`, 7);
  }
  if (!Array.isArray(pr.p) || pr.p.length < 4 || !pr.p.every(Number.isFinite)) { g.have = false; return; }
  const [x, y, z, h] = pr.p;
  if (!g.have) { g.x = x; g.y = y; g.z = z; g.h = h; }
  g.tx = clamp(x, -2000, 4000); g.ty = clamp(y, -50, 500); g.tz = clamp(z, -2000, 4000); g.th = h; g.have = true;
  g.vx = Number.isFinite(pr.v && pr.v[0]) ? clamp(pr.v[0], -120, 120) : 0; g.vz = Number.isFinite(pr.v && pr.v[1]) ? clamp(pr.v[1], -120, 120) : 0;
  g.state = { w: 'walk', d: 'down', s: 'swim' }[pr.s] || 'walk'; g.swim = pr.s === 's';
  g.pvp = pr.pvp === true; g.dead = pr.dead === true;
  const hero = pr.hero === 'dani' ? 'dani' : 'ray';
  if (hero !== g.hero) { if (g.m) { scene.remove(g.m.g); g.m.free(); } g.m = charMesh(GHOST_LOOKS[hero]); scene.add(g.m.g); g.hero = hero; g.wid = null; }
  const wid = typeof pr.w === 'string' && WID[pr.w] != null ? pr.w : 'fists';
  if (wid !== g.wid) { setCharWeapon(g.m, wid); g.wid = wid; }
  const vt = typeof pr.vt === 'string' && VT[pr.vt] ? pr.vt : '';
  const vc = Number.isFinite(pr.vc) ? pr.vc : 0xffffff;
  if (vt !== g.vtype || (vt && vc !== g.vcol)) {
    if (g.veh) scene.remove(g.veh.g); if (g.rider) { g.rider.free(); g.rider = null; }
    g.veh = vt ? carMesh(vt, vc) : null; if (g.veh) { scene.add(g.veh.g); if (g.veh.beamG) g.veh.beamG.visible = true; }
    if (vt && (VT[vt].bike || VT[vt].ski)) { const r = g.rider = charMesh(GHOST_LOOKS[hero]); poseRider(r, g.veh); g.veh.g.add(r.g); }
    g.vtype = vt; g.vcol = vc;
  }
  g.vpitch = Number.isFinite(pr.vp) ? pr.vp : 0; g.vroll = Number.isFinite(pr.vr) ? pr.vr : 0; g.vspin = Number.isFinite(pr.vs) ? pr.vs : 0;
  // their shots: draw tracers (never damage from here)
  if (Number.isFinite(pr.sh) && pr.sh !== g.shot) {
    g.shot = pr.sh;
    if (known && Array.isArray(pr.sa) && pr.sa.length === 3 && pr.sa.every(Number.isFinite)) {
      const gx = g.tx + Math.sin(g.th) * 0.6, gz = g.tz + Math.cos(g.th) * 0.6, gy = g.ty + 1.4;
      tracer(gx, gy, gz, pr.sa[0], pr.sa[1], pr.sa[2]); FX.flash(gx, gy, gz); sfx.shot(g.tx, g.tz, 0.8, wid);
      g.aimT = 0.5;
    }
  }
  // their hits on me
  const key = 'p_' + (ghosts.me || '');
  if (pr.hits && typeof pr.hits === 'object' && Number.isFinite(pr.hits[key])) {
    const prev = ghosts.seenHits.has(g.peer) ? ghosts.seenHits.get(g.peer) : (known ? 0 : pr.hits[key]);
    const diff = pr.hits[key] - prev;
    ghosts.seenHits.set(g.peer, pr.hits[key]);
    if (diff > 0 && diff < 400 && settings.pvp && g.pvp && !player.dead && GAME.state === 'play') { damagePlayer(diff, 'pvp'); if (player.dead) notify(`<b>${escHtml(g.name || 'Someone')}</b> took you down.`); }
  } else ghosts.seenHits.delete(g.peer);
}
// I hit someone: add to my running total for them; their page applies the difference
function pvpHit(g, dmg) {
  if (!settings.pvp || !g.pvp || g.dead) return;
  const k = 'p_' + g.peer;
  ghosts.hits[k] = Math.round((ghosts.hits[k] || 0) + dmg);
  ghosts.sendT = 0;
}
function pvpBlast(x, z, R, power) {
  for (const g of ghosts.list) { const d = Math.hypot(g.x - x, g.z - z); if (d < R) pvpHit(g, 80 * (1 - d / R) * power); }
}
function noteShot(x, y, z) { ghosts.shot++; ghosts.shotAt = [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10]; ghosts.sendT = 0; }
function sendPresence(dt) {
  if (!ghosts.on || !ghosts.room) return;
  ghosts.sendT -= dt; if (ghosts.sendT > 0) return; ghosts.sendT = ghosts.relay ? 0.15 : 0.1;
  const v = player.vehicle, f = v || player, r2 = n => Math.round(n * 100) / 100;
  const pr = {
    v: [r2(f.vx || 0), r2(f.vz || 0)], p: [r2(f.x), r2(f.y), r2(f.z), r2(v ? v.h : player.h)],
    s: player.dead ? 'd' : player.swim ? 's' : (player.state === 'down' ? 'd' : 'w'),
    hero: settings.hero === 'dani' ? 'dani' : 'ray', w: curWeapon().id, pvp: !!settings.pvp, dead: !!player.dead,
    vt: v ? v.type : '', vc: v ? (v.color | 0) : 0, vp: v ? r2(v.pitch) : 0, vr: v ? r2(v.roll) : 0, vs: v ? r2(v.vf) : 0,
    st: police.heat, sh: ghosts.shot, sa: ghosts.shotAt, hits: ghosts.hits, uid: ghosts.myId || null
  };
  if (ghosts.relay) pr.n = cleanName(settings.name) || 'Player';
  if (GAME.state !== 'play' && GAME.state !== 'paused' && GAME.state !== 'shop') { pr.p = null; pr.vt = ''; }
  const key = JSON.stringify(pr), now = performance.now();
  // the relay forgets you after a few quiet seconds, so repeat yourself about once a second even when standing still
  if (key === ghosts.last && !(ghosts.relay && now - (ghosts.sentAt || 0) > 1000)) return;
  ghosts.last = key; ghosts.sentAt = now;
  ghosts.room.presence(pr).catch(() => { });
}
function sayOnline(text) {
  const m = cleanText(text).trim(); if (!m || !ghosts.on) return;
  ghosts.room.presence({ chat: { t: Date.now(), m } }).catch(() => { });
  notify(`<b>You:</b> ${escHtml(m)}`, 5);
}
// draw and move the other players
const _tagV = new THREE.Vector3();
function updateGhosts(dt) {
  if (!ghosts.on) return;
  const k = 1 - Math.exp(-dt * 10);
  for (const g of ghosts.list) {
    const show = g.have && GAME.state !== 'title';
    if (!show) { if (g.m) g.m.g.visible = false; if (g.veh) g.veh.g.visible = false; g.tag.hidden = true; continue; }
    // smooth toward the last report, nudged along their velocity
    g.tx += g.vx * dt; g.tz += g.vz * dt;
    g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k; g.z += (g.tz - g.z) * k; g.h += angDiff(g.h, g.th) * k;
    if (g.veh) {
      g.veh.g.visible = true; if (g.m) g.m.g.visible = false;
      g.veh.g.position.set(g.x, g.y, g.z); g.veh.g.rotation.set(g.vpitch, g.h, g.vroll);
      for (const wh of g.veh.wheels) wh.w.rotation.x += g.vspin * dt / (g.veh.wr || 0.36);
      lodVehicle(g.veh, true); setFlames(g.veh, VT[g.vtype].bike ? 0.3 + Math.min(0.5, Math.abs(g.vspin) / 50) : Math.abs(g.vspin) > 18 ? 0.45 : 0, dt);
      if (g.veh.rotor) { g.rot = (g.rot || 0) + dt * 30; g.veh.rotor.rotation.y = g.rot; g.veh.trotor.rotation.x = g.rot * 1.4; for (const d of g.veh.discs) d.visible = true; }
      if (g.veh.tracks) g.veh.tracks(g.run = (g.run || 0) + g.vspin * dt, g.h);
    } else if (g.m) {
      g.m.g.visible = true;
      g.aimT = Math.max(0, (g.aimT || 0) - dt);
      animChar(g, dt);
      g.m.g.position.set(g.x, g.y, g.z); g.m.g.rotation.y = g.h;
    }
    // name tag
    _tagV.set(g.x, g.y + (g.veh ? (g.veh.roofY || 2) + 0.9 : 2.5), g.z).project(camera);
    const d = Math.hypot(g.x - camera.position.x, g.z - camera.position.z);
    const vis = _tagV.z < 1 && Math.abs(_tagV.x) < 1.1 && Math.abs(_tagV.y) < 1.1 && d < 260;
    g.tag.hidden = !vis;
    if (vis) { g.tag.style.left = ((_tagV.x * 0.5 + 0.5) * innerWidth) + 'px'; g.tag.style.top = ((-_tagV.y * 0.5 + 0.5) * innerHeight) + 'px'; g.tag.style.opacity = String(clamp(1.6 - d / 160, 0.35, 1)); }
  }
  // bump into other players instead of driving through them
  const v = player.vehicle;
  for (const g of ghosts.list) {
    if (!g.have || g.dead) continue;
    if (v) {
      const r = (v.t.W + (g.veh ? g.veh.g.userData.W || 2 : 0.8)) / 2 + 0.4, dx = v.x - g.x, dz = v.z - g.z, dd = Math.hypot(dx, dz);
      if (dd < r && dd > 0.01 && Math.abs(v.y - g.y) < 2) { const nx = dx / dd, nz = dz / dd, pen = r - dd; v.x += nx * pen; v.z += nz * pen; const vn = v.vx * nx + v.vz * nz; if (vn < 0) { v.vx -= 1.3 * vn * nx; v.vz -= 1.3 * vn * nz; if (-vn > 6) sfx.crash(v.x, v.z, Math.min(1, -vn / 25)); } }
    } else if (!player.dead && g.veh && Math.abs(player.y - g.y) < 2) {
      const dx = player.x - g.x, dz = player.z - g.z, dd = Math.hypot(dx, dz), r = 2.2;
      if (dd < r) { const sp = Math.hypot(g.vx, g.vz); if (sp > 8) { knockPlayer(g.vx * 0.5 + dx / dd * 3, 3, g.vz * 0.5 + dz / dd * 3); if (settings.pvp && g.pvp) damagePlayer(Math.min(60, sp * 2), 'pvp'); } else { player.x += dx / (dd || 1) * (r - dd); player.z += dz / (dd || 1) * (r - dd); } }
    }
  }
}
function updateOnlineTag() {
  ghosts.count = ghosts.list.filter(g => g.have).length;
  const t = $('online-tag'); if (!t) return;
  t.hidden = !ghosts.on || ghosts.count === 0;
  t.textContent = ghosts.count === 1 ? '1 other player online' : `${ghosts.count} other players online`;
  renderTitle();
}
function renderOnlineList() {
  const on = ghosts.on && ghosts.list.some(g => g.have);
  $('onlineh').hidden = !on; const box = $('olist'); box.hidden = !on; box.innerHTML = '';
  if (!on) return;
  for (const g of ghosts.list) {
    if (!g.have) continue;
    const s = document.createElement('span');
    s.textContent = `${g.name || 'Someone'}${g.pvp ? ' · PvP on' : ''} · ${placeName(g.x, g.z)}`;
    box.appendChild(s);
  }
}
// chat box (B, or Enter while it's open)
function openChat() {
  if (!ghosts.on) { notify('Chat works when other players have the game open.'); return; }
  const box = $('chatbox'), inp = $('chatin');
  box.hidden = false; GAME.chat = true;
  try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { }
  setTimeout(() => inp.focus(), 0);
}
function closeChat(send) {
  const box = $('chatbox'), inp = $('chatin');
  if (send) sayOnline(inp.value);
  inp.value = ''; box.hidden = true; GAME.chat = false; inp.blur();
  if (!TOUCH_UI && GAME.state === 'play') tryLock();
}
function initChat() {
  const inp = $('chatin');
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); closeChat(true); } else if (e.key === 'Escape') { e.preventDefault(); closeChat(false); } });
  inp.addEventListener('keyup', e => e.stopPropagation());
}
