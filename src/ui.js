// DOM 介面：HUD、字幕、彈出視窗
const $ = (id) => document.getElementById(id);

const MODALS = ['note', 'manual', 'report'];
const queue = [];
let cur = null;
let captionT = 0;

const sub = $('subtitle');
const subSpk = sub.querySelector('.spk');
const subTxt = sub.querySelector('.txt');

export const ui = {
  $,

  show(id) { $(id).hidden = false; },
  hide(id) { $(id).hidden = true; },

  modalOpen() { return MODALS.some((id) => !$(id).hidden); },
  closeModals() { MODALS.forEach((id) => { $(id).hidden = true; }); },

  setClock(text) { $('clock').textContent = text; },
  setView(name) { $('viewname').textContent = name; },

  setReportEnabled(on) {
    const b = $('btn-report');
    b.disabled = !on;
    b.textContent = on ? '提交回報' : '觀測中…';
  },

  /** Queue a typewriter subtitle; onStart fires when it begins displaying. */
  say(text, speaker, onStart) { queue.push({ text, speaker, onStart }); },

  clearSay() {
    queue.length = 0;
    cur = null;
    sub.hidden = true;
  },

  caption(text) {
    $('caption').textContent = text;
    $('caption').hidden = false;
    captionT = 2.6;
  },

  update(dt) {
    if (!cur && queue.length) {
      cur = { ...queue.shift(), n: 0, hold: 0 };
      cur.onStart?.();
      subSpk.textContent = cur.speaker || '';
      sub.hidden = false;
    }
    if (cur) {
      if (cur.n < cur.text.length) cur.n = Math.min(cur.text.length, cur.n + dt * 24);
      else cur.hold += dt;
      subTxt.textContent = cur.text.slice(0, Math.floor(cur.n));
      if (cur.hold > 2 + cur.text.length * 0.035) {
        cur = null;
        if (!queue.length) sub.hidden = true;
      }
    }
    if (captionT > 0) {
      captionT -= dt;
      if (captionT <= 0) $('caption').hidden = true;
    }
  },

  tooltip(text, x, y) {
    const tt = $('tooltip');
    if (!text) { tt.hidden = true; return; }
    tt.textContent = text;
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
    tt.hidden = false;
  },

  hourCard(text) {
    const el = $('hourcard-text');
    el.textContent = text;
    // 重新觸發 CSS 動畫
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    this.show('hourcard');
  },
};
