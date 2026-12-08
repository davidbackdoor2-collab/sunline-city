// ---------- parkour: vaulting, ledge climbing and ladders out of the sea ----------
const _qp = [];
// top of whatever is in the way at (x, z) between y + 0.45 and y + reach; null if clear, 'wall' if too tall to get over
function obstacleTop(x, z, y, reach) {
  let top = null;
  const g = heightAt(x, z);
  if (g > y + 0.45) { if (g > y + reach) return 'wall'; top = g; }
  queryRect(x, z, x, z, _qp);
  for (const c of _qp) {
    if (c.h <= y + 0.45 || x < c.x0 - 0.05 || x > c.x1 + 0.05 || z < c.z0 - 0.05 || z > c.z1 + 0.05) continue;
    if (c.h > y + reach) return 'wall';
    top = top === null ? c.h : Math.max(top, c.h);
  }
  return top;
}
function clearAt(x, z, y) { // standing room for a body with its feet at y
  if (heightAt(x, z) > y + 0.5) return false;
  queryRect(x - 0.3, z - 0.3, x + 0.3, z + 0.3, _qp);
  for (const c of _qp) if (c.h > y + 0.4 && x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3) return false;
  return true;
}
function pkProbe(fromWater) {
  const fx = Math.sin(player.h), fz = Math.cos(player.h);
  const y = fromWater ? WATER_Y - 0.1 : player.y, reach = fromWater ? 1.25 : 2.9;
  if (!fromWater) for (const v of vehicles) { // vault over parked or slow vehicles
    if (v.t.heli || v.t.ski || v.t.H > 2.2 || Math.hypot(v.vx, v.vz) > 2 || Math.abs(v.y - y) > 0.8) continue;
    const s = Math.sin(v.h), c = Math.cos(v.h);
    const inside = d => { const px = player.x + fx * d - v.x, pz = player.z + fz * d - v.z; return Math.abs(px * s + pz * c) < v.t.L / 2 + 0.25 && Math.abs(px * c - pz * s) < v.t.W / 2 + 0.25; };
    let d0 = 0; for (const q of [0.5, 0.8, 1.1, 1.4]) if (inside(q)) { d0 = q; break; }
    if (!d0) continue;
    let d = d0; while (d < 7 && inside(d)) d += 0.25;
    const lx = player.x + fx * (d + 0.45), lz = player.z + fz * (d + 0.45), ly = floorAt(lx, lz, y + 0.6);
    if (Math.abs(ly - y) > 1.2 || !clearAt(lx, lz, ly)) return null;
    return { type: 'vault', x1: lx, z1: lz, y1: ly, top: v.y + v.t.H * 0.85, dur: 0.5 + d * 0.05 };
  }
  for (const dist of [0.45, 0.8, 1.2]) {
    const ax = player.x + fx * dist, az = player.z + fz * dist;
    const top = obstacleTop(ax, az, y, reach);
    if (top === null) continue;
    if (top === 'wall') return null;
    const rise = top - y;
    if (!fromWater && rise <= 1.4) { // low and thin: vault over it
      for (const far of [0.9, 1.5, 2.2, 2.8]) {
        const bx = ax + fx * far, bz = az + fz * far, bt = obstacleTop(bx, bz, y, 30);
        if (bt !== null) continue;
        const lx = bx + fx * 0.45, lz = bz + fz * 0.45, ly = floorAt(lx, lz, top + 0.2); // land clear of the far edge
        if (ly < top - 0.3 && clearAt(lx, lz, ly)) return { type: 'vault', x1: lx, z1: lz, y1: ly, top, dur: 0.5 + far * 0.05 };
        break;
      }
    }
    if (rise <= reach) { // climb up if there is room to stand on top
      for (const step of [0.6, 0.95]) {
        const sx = ax + fx * step, sz = az + fz * step, st = floorAt(sx, sz, top + 0.2);
        if (Math.abs(st - top) < 0.25 && clearAt(sx, sz, top)) return { type: 'climb', x1: sx, z1: sz, y1: top, top, ex: ax - fx * 0.3, ez: az - fz * 0.3, dur: 0.5 + rise * 0.2 };
      }
    }
    return null;
  }
  return null;
}
function ladderNear() {
  for (const L of ladders) if (d2(player.x, player.z, L.x + L.nx * 0.55, L.z + L.nz * 0.55) < 1.9 * 1.9) return L;
  return null;
}
function startParkour(k) {
  player.pk = Object.assign(k, { t: 0, x0: player.x, y0: player.y, z0: player.z });
  player.vx = player.vz = player.vy = 0; player.punchT = 0; player.aimT = 0;
  if (k.type !== 'ladder') sfx.whoosh();
}
function startLadder(L) {
  player.h = Math.atan2(-L.nx, -L.nz);
  const sx = L.x - L.nx * L.inset, sz = L.z - L.nz * L.inset;
  startParkour({ type: 'ladder', L, fx: L.x + L.nx * 0.42, fz: L.z + L.nz * 0.42, x1: sx, z1: sz, y1: heightAt(sx, sz), top: L.top, dur: 1.4 + (L.top - WATER_Y) * 0.35 });
}
function updateParkour(dt) {
  const k = player.pk; k.t += dt;
  const u = Math.min(1, k.t / k.dur);
  if (k.type === 'vault') {
    const e = smooth(0, 1, u), arc = Math.max(0.35, k.top + 0.3 - (k.y0 + k.y1) / 2);
    player.x = lerp(k.x0, k.x1, e); player.z = lerp(k.z0, k.z1, e);
    player.y = lerp(k.y0, k.y1, e) + Math.sin(u * Math.PI) * arc;
  } else if (k.type === 'climb') {
    if (u < 0.55) { const q = smooth(0, 1, u / 0.55); player.x = lerp(k.x0, k.ex, q); player.z = lerp(k.z0, k.ez, q); player.y = lerp(k.y0, k.top - 0.35, q); }
    else { const q = smooth(0, 1, (u - 0.55) / 0.45); player.x = lerp(k.ex, k.x1, q); player.z = lerp(k.ez, k.z1, q); player.y = lerp(k.top - 0.35, k.top, q) + Math.sin(q * Math.PI) * 0.15; }
  } else if (k.type === 'ladder') {
    if (u < 0.12) { const q = u / 0.12; player.x = lerp(k.x0, k.fx, q); player.z = lerp(k.z0, k.fz, q); player.y = lerp(k.y0, WATER_Y - 1.2, q); }
    else if (u < 0.8) { const q = (u - 0.12) / 0.68; player.x = k.fx; player.z = k.fz; player.y = lerp(WATER_Y - 1.2, k.top + 0.05, q); }
    else { const q = smooth(0, 1, (u - 0.8) / 0.2); player.x = lerp(k.fx, k.x1, q); player.z = lerp(k.fz, k.z1, q); player.y = lerp(k.top + 0.05, k.y1, q) + Math.sin(q * Math.PI) * 0.3; }
    player.swim = false;
  }
  if (u >= 1) {
    player.x = k.x1; player.z = k.z1; player.y = k.y1; player.vy = 0;
    if (k.type === 'vault') { player.vx = Math.sin(player.h) * 4.5; player.vz = Math.cos(player.h) * 4.5; player.landT = 0.15; }
    else { player.vx = player.vz = 0; player.landT = 0.12; }
    player.pk = null;
  }
}
// what the HUD should hint at, refreshed a few times a second
function parkourHint(dt, inp) {
  player.pkHintT = (player.pkHintT || 0) - dt;
  if (player.pkHintT > 0) return;
  player.pkHintT = 0.15; player.pkHint = null;
  if (player.vehicle || player.dead || player.pk) return;
  if (player.swim) { if (ladderNear()) player.pkHint = 'ladder'; else { const k = pkProbe(true); if (k) player.pkHint = 'climb'; } return; }
  const k = pkProbe(false); if (k) player.pkHint = k.type;
}
