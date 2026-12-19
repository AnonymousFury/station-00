import { W, H, lerp, approach } from './util.js';
import {
  ANOMALIES, HOUR_LEN, REPORT_OPEN, WARN_AT, HOURS,
  createState, beginHour, evaluate, endingFor, getAnomaly, intensity,
} from './state.js';
import * as front from './render/window.js';
import * as instruments from './render/instruments.js';
import * as door from './render/door.js';
import * as radar from './render/radar.js';
import { initPost, applyPost } from './render/post.js';
import { GameAudio } from './audio.js';
import { ui } from './ui.js';
import { BROADCAST, CAPTIONS, ENDINGS, ENDING_COUNT, SPEAKER, STATUS, VIEW_NAMES } from './text.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const VIEWS = [front, instruments, door, radar];
const audio = new GameAudio();

let s;
let viewFade = 0;
let hover = null;
let lastSweep = 0;

const hh = (h) => String(h).padStart(2, '0');

function newState() {
  s = createState();
  VIEWS.forEach((v) => v.init(s));
  viewFade = 0;
  hover = null;
  ui.setView(VIEW_NAMES[0]);
  ui.setReportEnabled(false);
  ui.clearSay();
}

/** Run fn later only if the same run is still going. */
function later(ms, fn) {
  const run = s;
  setTimeout(() => { if (run === s) fn(); }, ms);
}

function broadcast(text) {
  ui.say(text, SPEAKER, () => {
    audio.beep();
    audio.burst(0.6);
    audio.speak(text);
  });
}

// ---------------- 流程 ----------------

function startHour() {
  beginHour(s);
  s.phase = 'card';
  ui.closeModals();
  ui.hourCard(`${hh(s.hour)}:00`);
  audio.burst(1.4);
  ui.setClock(`${hh(s.hour)}:00`);
  later(1800, () => {
    ui.hide('hourcard');
    s.phase = 'playing';
    ui.setReportEnabled(false);
    broadcast(BROADCAST.hourStart(s.hour));
    if (s.hour === 0) broadcast(BROADCAST.firstHour);
  });
}

function submit(report) {
  if (s.phase !== 'playing') return;
  if (report !== null && !s.flags.open) return;
  s.phase = 'resolving';
  ui.closeModals();
  ui.setReportEnabled(false);
  audio.click();
  const res = evaluate(s, report);
  let msg = res.missed ? BROADCAST.missed : res.ok ? BROADCAST.ackOk : res.reportOk ? BROADCAST.ackActions : BROADCAST.ackWrong;
  if (!res.ok && s.integrity === 1) msg += BROADCAST.lowSignal;
  ui.clearSay();
  broadcast(msg);
  later(4200, () => {
    const end = endingFor(s);
    if (end) showEnding(end);
    else {
      s.hour += 1;
      startHour();
    }
  });
}

function showEnding(id) {
  s.phase = 'ending';
  audio.silence();
  audio.burst(2.5);
  ui.clearSay();
  ui.closeModals();
  ui.hide('hud');
  const e = ENDINGS[id];
  const found = Object.keys(ENDINGS).indexOf(id) + 1;
  ui.$('ending-tag').textContent = `ENDING ${found} / ${ENDING_COUNT}`;
  ui.$('ending-title').textContent = e.name;
  ui.$('ending-text').textContent = e.text;
  const correct = s.history.filter((h) => h.ok).length;
  ui.$('ending-stats').textContent = `值班紀錄：撐到 ${hh(id === 'dawn' ? 6 : s.hour + 1)}:00 ／ 正確回報 ${correct} / ${s.history.length}`;
  ui.show('ending');
}

function beginShift() {
  ui.hide('note');
  ui.show('hud');
  s.hour = 0;
  startHour();
}

// ---------------- 每幀更新 ----------------

function updateWeather(dt) {
  const w = s.weather;
  const t = s.time;
  const base = 12.4 - (s.hour + s.hourTime / HOUR_LEN) * 0.55;
  w.backup = base + Math.sin(t * 0.05) * 0.15;
  w.temp = getAnomaly(s, 'faulty_thermo')
    ? -50 + Math.abs(Math.sin(t * 7)) * 0.6
    : w.backup + 0.1 + Math.sin(t * 0.11) * 0.05;
  w.pressure = 1013.2 + Math.sin(t * 0.017) * 0.8 - s.hour * 0.3;
  w.wind = Math.max(0, 8 + Math.sin(t * 0.13) * 2.2 + Math.sin(t * 0.41) * 1.1);
  const fog = getAnomaly(s, 'sentient_fog');
  w.humid = lerp(91 + Math.sin(t * 0.07) * 2, 100, fog ? Math.min(1, 0.4 + intensity(fog) * 1.5) : 0);
  const rr = getAnomaly(s, 'reverse_rain');
  w.rain += dt * (rr ? 0.08 * (1 + intensity(rr) * 2) : 0.012);
}

function tick(dt) {
  s.time += dt;
  s.hourTime += dt;
  updateWeather(dt);

  for (const a of s.active) {
    if (!a.appeared && s.hourTime >= a.appearAt) a.appeared = true;
    if (a.appeared) a.age += dt;
  }

  if (!s.flags.open && s.hourTime >= REPORT_OPEN) {
    s.flags.open = true;
    ui.setReportEnabled(true);
    broadcast(BROADCAST.reportOpen);
  }
  if (!s.flags.warn && s.hourTime >= WARN_AT) {
    s.flags.warn = true;
    broadcast(BROADCAST.warning);
  }
  if (s.hourTime >= HOUR_LEN) submit(null);

  s.timers.thunder -= dt;
  if (s.timers.thunder <= 0) {
    s.timers.thunder = 22 + s.rand() * 35;
    const dist = 0.3 + s.rand() * 0.7;
    s.fx.flash = 1 - dist * 0.6;
    audio.thunder(dist * 2.5, 1 - dist * 0.55);
  }

  const fog = getAnomaly(s, 'sentient_fog');
  if (fog) {
    s.timers.knock -= dt;
    if (s.timers.knock <= 0) {
      const k = intensity(fog);
      s.timers.knock = lerp(20, 9, k) + s.rand() * 6;
      audio.knock(k);
      s.fx.doorShake = 1;
      ui.caption(s.view === 2 ? CAPTIONS.knock : CAPTIONS.knockBehind);
    }
  }

  const visible = s.active.some((a) => a.appeared && ANOMALIES[a.id].severity > 0);
  s.fx.glitch = 0.03 + (3 - s.integrity) * 0.07 + (visible ? 0.05 : 0);

  const minute = Math.min(59, Math.floor((s.hourTime / HOUR_LEN) * 60));
  ui.setClock(`${hh(s.hour)}:${hh(minute)}`);
}

function updateFx(dt) {
  s.fx.curtain = approach(s.fx.curtain, s.controls.curtainClosed ? 1 : 0, dt * 1.6);
  s.fx.radarWarm = s.controls.radarOn ? Math.min(1, s.fx.radarWarm + dt * 0.7) : 0;
  s.fx.flash *= Math.exp(-dt * 5);
  s.fx.doorShake *= Math.exp(-dt * 4);
  viewFade = Math.max(0, viewFade - dt * 4);
}

function render(t, dt) {
  ctx.save();
  VIEWS[s.view].draw(ctx, s, t, dt);
  ctx.restore();

  if (hover && s.phase === 'playing') {
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(200,235,190,0.35)';
    ctx.strokeRect(hover.x + 0.5, hover.y + 0.5, hover.w, hover.h);
    ctx.restore();
  }
  if (viewFade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${viewFade})`;
    ctx.fillRect(0, 0, W, H);
  }
  applyPost(ctx, s.fx.glitch + viewFade * 0.6);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (s.phase === 'playing') tick(dt);
  updateFx(dt);
  render(t, dt);
  audio.update(s, dt);
  ui.update(dt);

  const rev = Math.floor(t / radar.PERIOD);
  if (rev !== lastSweep) {
    lastSweep = rev;
    if (s.view === 3 && s.controls.radarOn && s.phase === 'playing') audio.ping();
  }
  requestAnimationFrame(frame);
}

// ---------------- 操作 ----------------

const canInteract = () => (s.phase === 'playing' || s.phase === 'resolving') && !ui.modalOpen();

function turn(dir) {
  if (!canInteract()) return;
  s.view = (s.view + dir + 4) % 4;
  viewFade = 0.85;
  hover = null;
  ui.tooltip(null);
  canvas.classList.remove('hot');
  ui.setView(VIEW_NAMES[s.view]);
  audio.step();
}

function act(id) {
  if (s.phase !== 'playing' && s.phase !== 'resolving') return;
  const c = s.controls;
  const locked = s.phase !== 'playing';
  switch (id) {
    case 'curtain': if (locked) return; c.curtainClosed = !c.curtainClosed; audio.swish(); break;
    case 'radar': if (locked) return; c.radarOn = !c.radarOn; audio.clunk(); break;
    case 'vent': if (locked) return; c.ventOpen = !c.ventOpen; audio.clunk(0.7); break;
    case 'lock': if (locked) return; c.doorLocked = !c.doorLocked; audio.clunk(1.3); break;
    case 'note': openNote(false); break;
    case 'manual': ui.show('manual'); audio.click(); break;
    default: return;
  }
  hover = null;
}

function openNote(intro) {
  const btn = ui.$('note-close');
  btn.textContent = intro ? '接班' : '放回去';
  btn.dataset.intro = intro ? '1' : '';
  ui.show('note');
  audio.click();
}

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

function hit(p) {
  return VIEWS[s.view].hotspots(s).find((h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) || null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x;
  const dy = e.clientY - down.y;
  const swipe = Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5;
  down = null;
  if (swipe) { turn(dx < 0 ? 1 : -1); return; }
  if (!canInteract()) return;
  const h = hit(toCanvas(e));
  if (h) act(h.id);
});
canvas.addEventListener('pointermove', (e) => {
  if (!canInteract() || e.pointerType === 'touch') return;
  const h = hit(toCanvas(e));
  hover = h;
  canvas.classList.toggle('hot', !!h);
  const r = ui.$('stage').getBoundingClientRect();
  ui.tooltip(h ? h.label : null, e.clientX - r.left, e.clientY - r.top);
});
canvas.addEventListener('pointerleave', () => { hover = null; ui.tooltip(null); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!ui.$('note').hidden && ui.$('note-close').dataset.intro) return;
    ui.closeModals();
    return;
  }
  if (ui.modalOpen()) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') turn(-1);
  else if (k === 'arrowright' || k === 'd') turn(1);
  else if (k === 'm' && canInteract()) act('manual');
  else if (k === 'r' && s.phase === 'playing' && s.flags.open) openReport();
});

function openReport() {
  ui.$('report-hour').textContent = `${hh(s.hour)}:00 時段`;
  ui.$('report-status').textContent = STATUS(s.controls);
  ui.show('report');
  audio.click();
}

ui.$('btn-left').addEventListener('click', () => turn(-1));
ui.$('btn-right').addEventListener('click', () => turn(1));
ui.$('btn-manual').addEventListener('click', () => { if (canInteract()) act('manual'); });
ui.$('btn-report').addEventListener('click', () => { if (s.phase === 'playing' && s.flags.open) openReport(); });
ui.$('report-cancel').addEventListener('click', () => ui.hide('report'));
ui.$('manual-close').addEventListener('click', () => ui.hide('manual'));
document.querySelectorAll('#report [data-r]').forEach((b) => {
  b.addEventListener('click', () => submit(Number(b.dataset.r)));
});
ui.$('note-close').addEventListener('click', () => {
  if (ui.$('note-close').dataset.intro) beginShift();
  else ui.hide('note');
});
ui.$('btn-voice').addEventListener('click', () => {
  audio.voice = !audio.voice;
  if (!audio.voice) audio.silence();
  ui.$('btn-voice').textContent = `語音：${audio.voice ? '開' : '關'}`;
});
ui.$('btn-start').addEventListener('click', () => {
  audio.init();
  ui.hide('title');
  openNote(true);
});
ui.$('btn-restart').addEventListener('click', () => {
  ui.hide('ending');
  newState();
  ui.show('hud');
  startHour();
});

// 部分瀏覽器的語音清單是非同步載入
if ('speechSynthesis' in window) speechSynthesis.getVoices();

newState();
initPost();
requestAnimationFrame(frame);

// 除錯用：?debug&view=3&anom=all&stage=2&ht=50&report=1&end=echo
const q = new URLSearchParams(location.search);
if (q.has('debug')) {
  window.__station = { get state() { return s; }, HOURS };
  window.addEventListener('error', (e) => console.error('ERR', e.message, e.filename, e.lineno));
  if (q.has('view') || q.has('anom') || q.has('report') || q.has('ht')) {
    ui.hide('title');
    ui.show('hud');
    s.phase = 'playing';
    s.view = Number(q.get('view') || 0);
    s.hourTime = Number(q.get('ht') || 50);
    s.flags.open = s.hourTime >= REPORT_OPEN;
    ui.setReportEnabled(s.flags.open);
    ui.setView(VIEW_NAMES[s.view]);
    const ids = q.get('anom') === 'all' ? Object.keys(ANOMALIES) : (q.get('anom') || '').split(',').filter(Boolean);
    s.active = ids.map((id) => ({ id, stage: Number(q.get('stage') || 1), appearAt: 0, appeared: true, age: Number(q.get('age') || 30) }));
    if (q.has('report')) openReport();
    broadcast(BROADCAST.hourStart(s.hour));
  }
  if (q.has('end')) showEnding(q.get('end'));
}
