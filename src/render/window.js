// 正面：觀測窗
import { W, H, mulberry32, makeCanvas, lerp, blobSprite, wallTexture, circle } from '../util.js';
import { getAnomaly, intensity } from '../state.js';
import { LABELS } from '../text.js';

export const WIN = { x: 110, y: 40, w: 420, h: 226 };
const DESK_Y = WIN.y + WIN.h + 14;

let ridge, treeLayers, drops, glass, clouds, stars, mist, fogBlobs;
let fogSprite, mistSprite, cloudSprite, moonGlow, wallTex;

export function init(s) {
  const r = mulberry32(s.seed ^ 0x51a7);

  ridge = [];
  for (let i = 0; i <= 28; i++) {
    const x = WIN.x - 10 + ((WIN.w + 20) * i) / 28;
    const y = WIN.y + WIN.h * 0.5 + Math.sin(i * 0.55) * 12 + r() * 12 - 6;
    ridge.push([x, y]);
  }

  const cfg = [
    { count: 34, base: WIN.y + WIN.h * 0.66, hmin: 16, hmax: 32, color: '#13201a' },
    { count: 20, base: WIN.y + WIN.h * 0.84, hmin: 36, hmax: 64, color: '#0b1511' },
    { count: 8, base: WIN.y + WIN.h + 8, hmin: 95, hmax: 160, color: '#040806' },
  ];
  treeLayers = cfg.map((c) => {
    const trees = [];
    for (let i = 0; i < c.count; i++) {
      const h = lerp(c.hmin, c.hmax, r());
      trees.push({
        x: WIN.x - 24 + r() * (WIN.w + 48),
        base: c.base + r() * 6,
        h,
        w: h * lerp(0.36, 0.5, r()),
        ph: r() * Math.PI * 2,
        flex: lerp(0.7, 1.3, r()),
      });
    }
    trees.sort((a, b) => a.base - b.base);
    return { color: c.color, trees };
  });

  drops = [];
  for (let i = 0; i < 260; i++) {
    drops.push({
      x: WIN.x + r() * WIN.w,
      y: WIN.y + r() * WIN.h,
      len: lerp(5, 12, r()),
      spd: lerp(260, 420, r()),
      a: lerp(0.12, 0.38, r()),
    });
  }

  glass = [];
  for (let i = 0; i < 36; i++) {
    glass.push({
      x: WIN.x + 6 + r() * (WIN.w - 12),
      y: WIN.y + 6 + r() * (WIN.h - 12),
      r: lerp(0.8, 2.1, r()),
      hold: r() * 8,
      v: 0,
    });
  }

  clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({ x: WIN.x - 60 + r() * (WIN.w + 120), y: WIN.y + 4 + r() * 70, s: lerp(0.8, 1.7, r()), a: lerp(0.55, 0.9, r()) });
  }

  stars = [];
  for (let i = 0; i < 40; i++) stars.push({ x: WIN.x + r() * WIN.w, y: WIN.y + r() * WIN.h * 0.4, b: r() });

  mist = [];
  for (let i = 0; i < 10; i++) mist.push({ x0: r() * (WIN.w + 200), dy: r() * 10 - 5, s: lerp(0.6, 1.2, r()) });

  fogBlobs = [];
  for (let i = 0; i < 22; i++) fogBlobs.push({ x0: r() * (WIN.w + 260), dy: (r() - 0.5) * 26, s: lerp(0.7, 1.4, r()), sp: lerp(0.8, 1.25, r()) });

  fogSprite = blobSprite(48, '168,182,172', 0.9);
  mistSprite = blobSprite(40, '120,140,130', 0.6);
  moonGlow = blobSprite(60, '215,210,170', 0.35);
  cloudSprite = makeCloud(r);
  wallTex = wallTexture(s.seed ^ 0x77, '#0c110e');
}

function makeCloud(r) {
  const c = makeCanvas(180, 70);
  const g = c.getContext('2d');
  const b = blobSprite(34, '24,32,29', 1);
  for (let i = 0; i < 14; i++) {
    const s = lerp(0.6, 1.3, r());
    g.drawImage(b, 20 + r() * 110, 4 + r() * 20, 68 * s, 68 * s * 0.7);
  }
  return c;
}

function treePath(ctx, t, sway) {
  const { x, base, h, w } = t;
  const tiers = 4;
  // 每個點存「離中軸的距離 o」與「搖擺位移 k」，右半邊直接鏡像 o
  const pts = [];
  for (let j = 0; j < tiers; j++) {
    const y0 = base - h * (0.12 + j * 0.2);
    const y1 = y0 - h * 0.09;
    const half = (w * (1 - j * 0.22)) / 2;
    pts.push({ o: half, k: ((base - y0) / h) ** 1.6 * sway * h, y: y0 });
    pts.push({ o: half * 0.3, k: ((base - y1) / h) ** 1.6 * sway * h, y: y1 });
  }
  ctx.moveTo(x - w * 0.06, base);
  for (const p of pts) ctx.lineTo(x - p.o + p.k, p.y);
  ctx.lineTo(x + sway * h, base - h);
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(x + pts[i].o + pts[i].k, pts[i].y);
  ctx.lineTo(x + w * 0.06, base);
  ctx.closePath();
}

function drawTrees(ctx, layer, t, wind) {
  ctx.fillStyle = layer.color;
  ctx.beginPath();
  for (const tr of layer.trees) {
    const sway = (wind / 40) * (0.035 + Math.sin(t * 1.3 * tr.flex + tr.ph) * 0.03);
    treePath(ctx, tr, sway);
  }
  ctx.fill();
}

function drawFog(ctx, t, d) {
  // 霧團逆風（向左）飄，越來越近、越來越大
  const bandY = lerp(WIN.y + WIN.h * 0.62, WIN.y + WIN.h * 1.0, d);
  const scale = lerp(0.55, 3.0, d);
  const alpha = lerp(0.22, 0.75, d);
  const span = WIN.w + 260;
  ctx.globalAlpha = alpha;
  for (const b of fogBlobs) {
    const x = WIN.x - 130 + (((b.x0 - t * (12 + d * 10) * b.sp) % span) + span) % span;
    const y = bandY + b.dy * scale;
    const sz = 96 * b.s * scale;
    ctx.drawImage(fogSprite, x - sz / 2, y - sz * 0.35, sz, sz * 0.7);
  }
  ctx.globalAlpha = 1;
}

function drawFigure(ctx, t, d) {
  const a = (d - 0.55) * 1.6 * (0.6 + 0.4 * Math.sin(t * 2.7) * Math.sin(t * 1.1));
  if (a <= 0) return;
  const x = WIN.x + WIN.w * 0.53;
  const base = WIN.y + WIN.h - 6;
  const h = lerp(40, 120, (d - 0.55) / 0.45);
  ctx.globalAlpha = Math.min(0.85, a);
  ctx.fillStyle = '#060a08';
  circle(ctx, x, base - h, h * 0.09);
  ctx.beginPath();
  ctx.moveTo(x - h * 0.07, base - h * 0.9);
  ctx.lineTo(x + h * 0.07, base - h * 0.9);
  ctx.lineTo(x + h * 0.11, base);
  ctx.lineTo(x - h * 0.11, base);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawRain(ctx, dt, wind, reverse, strength) {
  const vx = wind * 3.2;
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(170,192,182,1)';
  ctx.beginPath();
  for (const p of drops) {
    if (reverse) {
      p.y -= p.spd * 0.42 * dt;
      p.x += (vx * 0.5 + Math.sin(p.y * 0.05) * 6) * dt;
    } else {
      p.y += p.spd * dt;
      p.x += vx * dt;
    }
    if (p.y > WIN.y + WIN.h) { p.y -= WIN.h; p.x = WIN.x + Math.random() * WIN.w; }
    if (p.y < WIN.y) { p.y += WIN.h; p.x = WIN.x + Math.random() * WIN.w; }
    if (p.x > WIN.x + WIN.w) p.x -= WIN.w;
    if (p.x < WIN.x) p.x += WIN.w;
    const k = p.len / p.spd;
    ctx.moveTo(p.x, p.y);
    if (reverse) ctx.lineTo(p.x - vx * k * 0.5, p.y + p.len * 0.6);
    else ctx.lineTo(p.x - vx * k, p.y - p.len);
  }
  ctx.globalAlpha = 0.3 * strength;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawGlass(ctx, dt, reverse) {
  for (const g of glass) {
    g.hold -= dt;
    if (g.hold <= 0) g.v = 25 + Math.random() * 35;
    if (g.hold < -0.6 - Math.random()) { g.hold = 2 + Math.random() * 8; g.v = 0; }
    g.y += (reverse ? -g.v : g.v) * dt;
    if (g.y > WIN.y + WIN.h - 4) g.y = WIN.y + 6;
    if (g.y < WIN.y + 4) g.y = WIN.y + WIN.h - 6;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    circle(ctx, g.x + 0.6, g.y + 0.8, g.r);
    ctx.fillStyle = 'rgba(190,212,200,0.32)';
    circle(ctx, g.x, g.y, g.r);
  }
}

function curtainPanel(ctx, x, y, w, h) {
  ctx.fillStyle = '#2a261f';
  ctx.fillRect(x, y, w, h);
  const folds = Math.max(3, Math.round(w / 9));
  const fw = w / folds;
  for (let i = 0; i < folds; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.3)' : 'rgba(255,236,200,0.045)';
    ctx.fillRect(x + i * fw, y, fw, h);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x, y + h - 6, w, 6);
}

function drawCurtain(ctx, c) {
  const open = 28;
  const full = WIN.w / 2 + 20;
  const pw = lerp(open, full, c);
  const y = WIN.y - 14;
  const h = WIN.h + 30;
  curtainPanel(ctx, WIN.x - 20, y, pw, h);
  curtainPanel(ctx, WIN.x + WIN.w + 20 - pw, y, pw, h);
  ctx.fillStyle = '#34332c';
  ctx.fillRect(WIN.x - 34, y - 5, WIN.w + 68, 4);
  // 拉繩
  ctx.strokeStyle = '#4a463a';
  ctx.beginPath();
  ctx.moveTo(WIN.x + WIN.w + 28, y);
  ctx.lineTo(WIN.x + WIN.w + 28, y + 120);
  ctx.stroke();
  ctx.fillStyle = '#5a5444';
  ctx.fillRect(WIN.x + WIN.w + 26, y + 120, 4, 7);
}

export function draw(ctx, s, t, dt) {
  const wind = s.weather.wind;
  const reverse = !!getAnomaly(s, 'reverse_rain');
  const fogA = getAnomaly(s, 'sentient_fog');
  const d = intensity(fogA);

  ctx.drawImage(wallTex, 0, 0);

  // ---- 窗外 ----
  ctx.save();
  ctx.beginPath();
  ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h);
  ctx.clip();

  const sky = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
  sky.addColorStop(0, '#04080a');
  sky.addColorStop(0.55, '#121c1a');
  sky.addColorStop(1, '#1a2522');
  ctx.fillStyle = sky;
  ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);

  for (const st of stars) {
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.3 + st.b) + st.b * 10));
    ctx.fillStyle = `rgba(200,210,190,${0.12 * tw})`;
    ctx.fillRect(st.x | 0, st.y | 0, 1, 1);
  }

  const mx = WIN.x + WIN.w * 0.74;
  const my = WIN.y + 48;
  ctx.drawImage(moonGlow, mx - 60, my - 60);
  ctx.fillStyle = '#cfcaa6';
  circle(ctx, mx, my, 12);
  ctx.fillStyle = 'rgba(80,80,60,0.25)';
  circle(ctx, mx - 3, my - 2, 3);
  circle(ctx, mx + 4, my + 4, 2);

  for (const c of clouds) {
    c.x += wind * 0.35 * dt;
    if (c.x > WIN.x + WIN.w + 40) c.x = WIN.x - 200;
    ctx.globalAlpha = c.a;
    ctx.drawImage(cloudSprite, c.x, c.y, 180 * c.s, 70 * c.s);
  }
  ctx.globalAlpha = 1;

  if (s.fx.flash > 0.01) {
    ctx.fillStyle = `rgba(200,220,210,${s.fx.flash * 0.45})`;
    ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  }

  ctx.fillStyle = '#0f1915';
  ctx.beginPath();
  ctx.moveTo(ridge[0][0], WIN.y + WIN.h);
  for (const p of ridge) ctx.lineTo(p[0], p[1]);
  ctx.lineTo(ridge[ridge.length - 1][0], WIN.y + WIN.h);
  ctx.fill();

  // 正常的薄霧：順風（向右）飄
  ctx.globalAlpha = 0.16;
  const span = WIN.w + 200;
  for (const m of mist) {
    const x = WIN.x - 100 + ((m.x0 + t * 6) % span);
    ctx.drawImage(mistSprite, x - 50 * m.s, WIN.y + WIN.h * 0.62 + m.dy - 14, 100 * m.s, 28);
  }
  ctx.globalAlpha = 1;

  drawTrees(ctx, treeLayers[0], t, wind);
  if (fogA && d < 0.45) drawFog(ctx, t, d);
  drawTrees(ctx, treeLayers[1], t, wind);
  if (fogA && d >= 0.45 && d < 0.72) drawFog(ctx, t, d);
  if (fogA) drawFigure(ctx, t, d);
  drawTrees(ctx, treeLayers[2], t, wind);
  if (fogA && d >= 0.72) drawFog(ctx, t, d);

  drawRain(ctx, dt, wind, reverse, 1);
  drawGlass(ctx, dt, reverse);

  // 玻璃反光
  const gl = ctx.createLinearGradient(WIN.x, WIN.y, WIN.x + WIN.w, WIN.y + WIN.h);
  gl.addColorStop(0, 'rgba(255,255,255,0)');
  gl.addColorStop(0.42, 'rgba(255,255,255,0)');
  gl.addColorStop(0.48, 'rgba(200,230,210,0.045)');
  gl.addColorStop(0.56, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
  ctx.restore();

  // ---- 窗框 ----
  ctx.fillStyle = '#1b201c';
  ctx.fillRect(WIN.x - 10, WIN.y - 10, WIN.w + 20, 10);
  ctx.fillRect(WIN.x - 10, WIN.y + WIN.h, WIN.w + 20, 10);
  ctx.fillRect(WIN.x - 10, WIN.y, 10, WIN.h);
  ctx.fillRect(WIN.x + WIN.w, WIN.y, 10, WIN.h);
  ctx.fillRect(WIN.x + WIN.w / 2 - 4, WIN.y, 8, WIN.h);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(WIN.x - 10, WIN.y - 10, WIN.w + 20, 2);

  drawCurtain(ctx, s.fx.curtain);

  // ---- 桌面 ----
  ctx.fillStyle = '#121611';
  ctx.fillRect(0, DESK_Y, W, H - DESK_Y);
  ctx.fillStyle = '#20261f';
  ctx.fillRect(0, DESK_Y, W, 3);
  // 紀錄簿（手冊）
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(150, DESK_Y + 22, 78, 34);
  ctx.fillStyle = '#b4ad94';
  ctx.fillRect(154, DESK_Y + 24, 34, 30);
  ctx.fillRect(190, DESK_Y + 24, 34, 30);
  ctx.fillStyle = 'rgba(60,55,40,0.6)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(157, DESK_Y + 28 + i * 4, 26, 1);
    ctx.fillRect(193, DESK_Y + 28 + i * 4, 22 + (i % 3) * 2, 1);
  }
  // 馬克杯
  ctx.fillStyle = '#26302b';
  ctx.fillRect(470, DESK_Y + 16, 18, 24);
  ctx.strokeStyle = '#26302b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(490, DESK_Y + 27, 5, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.lineWidth = 1;

  // 檯燈暖光
  const lamp = ctx.createRadialGradient(70, 340, 10, 70, 340, 300);
  lamp.addColorStop(0, 'rgba(255,190,120,0.2)');
  lamp.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
}

export function hotspots(s) {
  return [
    { id: 'curtain', x: WIN.x - 20, y: WIN.y - 14, w: WIN.w + 56, h: WIN.h + 26, label: LABELS.curtain(s.controls.curtainClosed) },
    { id: 'manual', x: 146, y: DESK_Y + 18, w: 86, h: 42, label: LABELS.manual() },
  ];
}
