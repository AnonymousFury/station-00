// 全部音效都用 Web Audio 即時合成，不需要任何音檔。
import { lerp } from './util.js';
import { getAnomaly, intensity } from './state.js';

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.voice = true;
    this.staticLevel = 0;
  }

  init() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    this.white = this.noiseBuffer(false);
    this.brown = this.noiseBuffer(true);

    // 雨
    this.rainGain = this.gain(0);
    this.rainLP = this.filter('lowpass', 4200);
    const rainHP = this.filter('highpass', 450);
    this.loop(this.white).connect(rainHP).connect(this.rainLP).connect(this.rainGain).connect(this.master);

    // 風
    this.windGain = this.gain(0);
    this.windBP = this.filter('bandpass', 350, 0.6);
    this.loop(this.brown).connect(this.windBP).connect(this.windGain).connect(this.master);

    // 室內電器嗡嗡聲
    const hum = this.gain(0.012);
    hum.connect(this.master);
    this.osc('sine', 60).connect(hum);
    const hum2 = this.gain(0.004);
    hum2.connect(this.master);
    this.osc('sine', 180).connect(hum2);

    // 異常時的低頻拍頻
    this.droneGain = this.gain(0);
    const droneLP = this.filter('lowpass', 150);
    droneLP.connect(this.droneGain).connect(this.master);
    this.osc('sawtooth', 41).connect(droneLP);
    this.osc('sawtooth', 41.7).connect(droneLP);

    // 無線電雜訊
    this.staticGain = this.gain(0);
    this.loop(this.white).connect(this.filter('bandpass', 1700, 0.8)).connect(this.staticGain).connect(this.master);
  }

  noiseBuffer(brown) {
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr * 3, sr);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  filter(type, freq, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  osc(type, freq) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.start();
    return o;
  }

  loop(buf) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start(0, Math.random() * buf.duration);
    return src;
  }

  update(s, dt) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const t = s.time;
    const curtain = s.fx.curtain;
    const reverse = getAnomaly(s, 'reverse_rain');
    const fog = getAnomaly(s, 'sentient_fog');
    const ph = getAnomaly(s, 'phantom_storm');

    let lp = lerp(4200, 900, curtain);
    if (reverse) lp *= 1 + 0.35 * Math.sin(t * 2.3); // 不自然的週期起伏
    this.rainGain.gain.setTargetAtTime(0.2 * (s.view === 0 ? 1 : 0.7) * (1 - curtain * 0.4), now, 0.3);
    this.rainLP.frequency.setTargetAtTime(lp, now, 0.2);

    this.windGain.gain.setTargetAtTime(0.06 + (s.weather.wind / 40) * 0.12, now, 0.5);
    this.windBP.frequency.setTargetAtTime(300 + 150 * Math.sin(t * 0.21) + 80 * Math.sin(t * 0.73), now, 0.5);

    let drone = fog ? intensity(fog) * 0.14 + 0.02 : 0;
    if (ph) drone = Math.max(drone, s.view === 3 && s.controls.radarOn ? 0.05 + intensity(ph) * 0.1 : 0.02);
    this.droneGain.gain.setTargetAtTime(drone, now, 1.2);

    this.staticLevel = Math.max(0, this.staticLevel - dt * 0.5);
    const base = s.integrity <= 1 && s.phase !== 'title' ? 0.012 : 0;
    this.staticGain.gain.setTargetAtTime(this.staticLevel * 0.18 + base, now, 0.05);
  }

  // ---- 單次音效 ----
  env(node, peak, attack, decay, at = this.ctx.currentTime) {
    node.gain.setValueAtTime(0.0001, at);
    node.gain.exponentialRampToValueAtTime(peak, at + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  burst(dur = 0.5) {
    if (!this.ctx) return;
    this.staticLevel = Math.max(this.staticLevel, dur);
  }

  beep() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [i, f] of [[0, 1000], [1, 1350]]) {
      const g = this.gain(0);
      g.connect(this.master);
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      o.connect(g);
      this.env(g, 0.04, 0.005, 0.08, t + i * 0.12);
      o.start(t + i * 0.12);
      o.stop(t + i * 0.12 + 0.12);
    }
  }

  click() {
    if (!this.ctx) return;
    const g = this.gain(0);
    g.connect(this.master);
    const o = this.ctx.createOscillator();
    o.frequency.value = 1800;
    o.connect(g);
    this.env(g, 0.05, 0.002, 0.03);
    o.start();
    o.stop(this.ctx.currentTime + 0.05);
  }

  noiseHit(freq, peak, decay, at = this.ctx.currentTime) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.white;
    const f = this.filter('lowpass', freq);
    const g = this.gain(0);
    src.connect(f).connect(g).connect(this.master);
    this.env(g, peak, 0.004, decay, at);
    src.start(at, Math.random());
    src.stop(at + decay + 0.1);
  }

  clunk(pitch = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseHit(700 * pitch, 0.25, 0.07, t);
    const g = this.gain(0);
    g.connect(this.master);
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(140 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(60 * pitch, t + 0.1);
    o.connect(g);
    this.env(g, 0.2, 0.003, 0.12, t);
    o.start(t);
    o.stop(t + 0.2);
  }

  swish() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.white;
    const f = this.filter('bandpass', 2200, 0.6);
    f.frequency.setValueAtTime(1400, t);
    f.frequency.linearRampToValueAtTime(3200, t + 0.5);
    const g = this.gain(0);
    src.connect(f).connect(g).connect(this.master);
    this.env(g, 0.12, 0.15, 0.45, t);
    src.start(t, Math.random());
    src.stop(t + 0.8);
  }

  step() {
    if (!this.ctx) return;
    this.noiseHit(300, 0.08, 0.09);
  }

  ping() {
    if (!this.ctx) return;
    const g = this.gain(0);
    g.connect(this.master);
    const o = this.ctx.createOscillator();
    o.frequency.value = 1250;
    o.connect(g);
    this.env(g, 0.025, 0.005, 0.25);
    o.start();
    o.stop(this.ctx.currentTime + 0.35);
  }

  thunder(delay = 0, vol = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.brown;
    const f = this.filter('lowpass', 500);
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(120, t + 4);
    const g = this.gain(0);
    src.connect(f).connect(g).connect(this.master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9 * vol, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.35 * vol, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 5);
  }

  knock(strength = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const vol = 0.35 + strength * 0.4;
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * (0.34 - strength * 0.08);
      const g = this.gain(0);
      g.connect(this.master);
      const o = this.ctx.createOscillator();
      o.frequency.setValueAtTime(115, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
      o.connect(g);
      this.env(g, vol, 0.003, 0.18, t);
      o.start(t);
      o.stop(t + 0.25);
      this.noiseHit(900, vol * 0.5, 0.05, t);
    }
  }

  speak(text) {
    if (!this.voice || !('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => /zh[-_]TW/i.test(x.lang)) || voices.find((x) => /^zh/i.test(x.lang));
    if (!v) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[（）()…]/g, ''));
    u.voice = v;
    u.lang = v.lang;
    u.rate = 0.92;
    u.pitch = 0.7;
    u.volume = 0.7;
    speechSynthesis.speak(u);
  }

  silence() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
}
