// ---------- settings ----------
const SETTINGS_KEY = 'sunline-settings-v1';
const settings = { hero: 'ray', touch: 'auto', size: 'normal', sens: 1, invert: false, sound: true, graphics: 'auto', weather: 'dynamic', online: true, pvp: false, name: '' };
function loadSettings() {
  try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { }
  try { if (localStorage.getItem('sunline-mute') === '1' && !localStorage.getItem(SETTINGS_KEY)) settings.sound = false; } catch (e) { }
  if (!settings.name) { settings.name = pick(['Gull', 'Pelican', 'Marlin', 'Palm', 'Tide', 'Coral', 'Heron', 'Sandpiper', 'Manatee', 'Osprey', 'Dolphin', 'Stingray']) + ' ' + (10 + Math.floor(Math.random() * 90)); saveSettings(); }
}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { } }
const SROWS = [
  { sec: 'Game', k: 'hero', label: 'Character', opts: [['ray', 'Ray'], ['dani', 'Dani']], note: () => `${hero().bio}. ${hero().perk}: ${hero().perkText}` },
  { k: 'weather', label: 'Weather', opts: [['dynamic', 'Changes'], ['clear', 'Sunny'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Storms']], note: () => 'Changes: sun, cloud, rain and thunderstorms roll through on their own. Wet roads are slippery.' },
  { k: 'sound', label: 'Sound', opts: [[true, 'On'], [false, 'Off']] },
  { sec: 'Controls', k: 'touch', label: 'Touch controls', opts: [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']], note: () => `Joystick and buttons for iPad and phones. Auto ${AUTO_TOUCH ? 'turns them on for this device' : 'leaves them off here because a mouse was detected'}.` },
  { k: 'size', label: 'Button size', opts: [['normal', 'Normal'], ['large', 'Large']], note: () => 'Large is easier to hit on an iPad held in landscape.' },
  { k: 'sens', label: 'Look speed', opts: [[0.6, 'Slow'], [1, 'Normal'], [1.6, 'Fast']] },
  { k: 'invert', label: 'Invert look', opts: [[false, 'Off'], [true, 'On']] },
  { sec: 'Online', k: 'online', label: 'Online play', opts: [[true, 'On'], [false, 'Off']], note: () => ghosts.on && !(ghosts.relay && ghosts.room && !ghosts.room.connected()) ? `Connected. ${ghosts.count ? ghosts.count + ' other player' + (ghosts.count === 1 ? '' : 's') + ' here now.' : 'Nobody else is here right now.'} Press B to chat.` : ghosts.on ? 'Connecting to the online relay…' : window.claude ? 'Everyone who has the game open shares the island.' : 'Everyone playing on this website shares the island, through free public relay servers. Other players see your name, where you are and what you say in chat.' },
  { k: 'name', label: 'Your name online', input: true, show: () => !window.claude, note: () => 'What other players see above your head. Up to 20 letters.' },
  { k: 'pvp', label: 'Player vs player', opts: [[false, 'Off'], [true, 'On']], note: () => 'When you and another player both turn this on, you can shoot each other and run each other over.' },
  { sec: 'Graphics', k: 'graphics', label: 'Graphics', opts: [['auto', 'Auto'], ['ultra', 'Ultra'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], note: () => (settings.graphics === 'auto' ? `Auto picks the best level this device runs smoothly. Now: ${GFX.level[0].toUpperCase() + GFX.level.slice(1)}. ` : '') + 'Ultra adds full-resolution glow, sun rays, sharper shadows and a longer view.' }
];
function renderSettings() {
  const box = $('srows'); if (!box) return;
  box.innerHTML = SROWS.map((r, ri) => r.show && !r.show() ? '' : (r.sec ? `<h3 class="ssec">${r.sec}</h3>` : '') + (r.input ? `<div class="srow"><div class="sl"><b>${r.label}</b><small>${r.note()}</small></div><input id="s-name" class="sname" maxlength="20" autocomplete="nickname" spellcheck="false" aria-label="${r.label}"></div>` : `<div class="srow"><div class="sl"><b>${r.label}</b>${r.note ? `<small>${r.note()}</small>` : ''}</div><div class="seg" role="radiogroup" aria-label="${r.label}">${r.opts.map(([v, t], oi) => `<button type="button" role="radio" aria-checked="${settings[r.k] === v}" data-r="${ri}" data-o="${oi}">${t}</button>`).join('')}</div></div>`)).join('');
  const sn = $('s-name'); if (sn && document.activeElement !== sn) sn.value = settings.name || '';
  const pad = $('padline'); if (pad) pad.textContent = PAD.on ? 'Controller connected.' : 'Controllers work too: sticks to move and look, RT fire or gas, LT aim or brake, A jump, Y vehicle, RB weapon.';
}
function renderHeroPicker() {
  const box = $('heropick'); if (!box) return;
  box.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.h === settings.hero)));
  $('heroperk').textContent = `${hero().perk}: ${hero().perkText}`;
}
function applySettings() {
  TOUCH_UI = settings.touch === 'on' || (settings.touch === 'auto' && AUTO_TOUCH);
  document.body.classList.toggle('touch', TOUCH_UI);
  document.body.classList.toggle('tb-large', settings.size === 'large');
  $('touch').hidden = !(TOUCH_UI && GAME.state !== 'title');
  setMuted(!settings.sound);
  applyGraphics(settings.graphics === 'auto' ? (GFX.autoLevel || (IS_TOUCH ? 'medium' : 'high')) : settings.graphics);
  if (player.m && player.m.heroId !== settings.hero) {
    if (GAME.state !== 'title' && (player.vehicle || player.dead)) settings.hero = player.m.heroId || settings.hero;
    setHero(settings.hero);
  }
  if (settings.online === false) { if (ghosts.on) stopOnline(); } else if (!ghosts.on) { if (ghosts.room) { ghosts.on = true; ghosts.last = null; } else startOnline(); }
  renderSettings(); renderHeroPicker();
}
// the main menu picks solo or online; Settings can still switch it mid-game
function setOnline(on) { if (settings.online !== on) { settings.online = on; saveSettings(); applySettings(); } }
let settingsFrom = null;
function openSettings(from) {
  settingsFrom = from; $('settings').hidden = false; renderSettings();
  const b = $('settings').querySelector('button'); if (b) b.focus();
}
function closeSettings() {
  $('settings').hidden = true;
  if (settingsFrom === 'pause') drawBigMap();
}
function initSettings() {
  loadSettings();
  $('srows').addEventListener('click', e => {
    const b = e.target.closest('button[data-r]'); if (!b) return;
    const r = SROWS[+b.dataset.r], v = r.opts[+b.dataset.o][0];
    if (r.k === 'hero' && (player.vehicle || MS.active) && GAME.state !== 'title') { notify('Switch characters on foot, outside a job.'); return; }
    settings[r.k] = v; saveSettings(); applySettings();
  });
  $('srows').addEventListener('input', e => { if (e.target.id === 's-name') { settings.name = cleanName(e.target.value); saveSettings(); } });
  $('srows').addEventListener('change', e => { if (e.target.id === 's-name') { if (!settings.name) settings.name = 'Player ' + (10 + Math.floor(Math.random() * 90)); e.target.value = settings.name; saveSettings(); } });
  $('srows').addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); } });
  $('srows').addEventListener('keyup', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
  $('heropick').addEventListener('click', e => {
    const b = e.target.closest('button[data-h]'); if (!b) return;
    settings.hero = b.dataset.h; saveSettings(); applySettings();
  });
  $('b-set').onclick = () => openSettings('title');
  $('b-set2').onclick = () => openSettings('pause');
  $('b-sdone').onclick = closeSettings;
  addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('gamepadconnected', () => { notify('Controller connected.'); renderSettings(); });
  applySettings();
}
