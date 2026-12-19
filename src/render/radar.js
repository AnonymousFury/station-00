// 左側：氣象雷達
import { W, H, mulberry32, lerp, wallTexture, circle } from '../util.js';
import { getAnomaly, intensity } from '../state.js';
import { LABELS } from '../text.js';

export const PERIOD = 4; // 秒／圈
const C = { x: 236, y: 182, r: 136 };
const PH_BEARING = 5.3; // 約西北方 304°
const SW = { x: 470, y: 232, w: 84, h: 70 };

let wallTex, cells, phantom;

function makeCell(r, x, y) {
  const size = lerp(0.03, 0.09, r());
  const inten = lerp(0.2, 0.68, r());
  const pts = [];
  const n = Math.round(size * 260);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * size;
    pts.push([Math.cos(a) * d, Math.sin(a) * d * 0.8, inten * lerp(0.6, 1.15, r())]);
  }
  return { x, y, pts };
}

export function init(s) {
  const r = mulberry32(s.seed ^ 0xbeef);
  wallTex = wallTexture(s.seed ^ 0x12, '#0b0f0c');
  cells = [];
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.95;
    cells.push(makeCell(r, Math.cos(a) * d, Math.sin(a) * d));
  }
  // 不存在的風暴：巨大、高強度、形狀不自然地完整
  phantom = [];
  for (let i = 0; i < 520; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.2;
    phantom.push([Math.cos(a) * d, Math.sin(a) * d, lerp(0.75, 1.0, 1 - d / 0.2) + r() * 0.05]);
  }
}

const colorFor = (v) => (v > 0.78 ? [230, 90, 60] : v > 0.55 ? [220, 200, 80] : [70, 220, 110]);

export function sweepAngle(t) {
  return ((t / PERIOD) * Math.PI * 2) % (Math.PI * 2);
}

function drawEchoes(ctx, list, ox, oy, sweep, warm) {
  for (const [dx, dy, v] of list) {
    const nx = ox + dx;
    const ny = oy + dy;
    if (nx * nx + ny * ny > 1) continue;
    const bearing = (Math.atan2(nx, -ny) + Math.PI * 2) % (Math.PI * 2);
    const diff = (sweep - bearing + Math.PI * 4) % (Math.PI * 2);
    const b = (0.08 + 0.92 * Math.exp(-diff * 1.1)) * warm;
    const [cr, cg, cb] = colorFor(v);
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${b * 0.9})`;
    ctx.fillRect((C.x + nx * C.r) | 0, (C.y + ny * C.r) | 0, 3, 3);
  }
}

export function draw(ctx, s, t, dt) {
  const on = s.controls.radarOn;
  const warm = on ? s.fx.radarWarm : 0;
  const ph = getAnomaly(s, 'phantom_storm');

  ctx.drawImage(wallTex, 0, 0);
  ctx.fillStyle = '#161a16';
  ctx.fillRect(60, 18, 548, 330);
  ctx.strokeStyle = '#262c26';
  ctx.strokeRect(60.5, 18.5, 547, 329);

  ctx.fillStyle = '#0e110e';
  circle(ctx, C.x, C.y, C.r + 14);
  ctx.fillStyle = '#20251f';
  circle(ctx, C.x, C.y, C.r + 7);

  let maxV = 0;
  if (on) {
    const bg = ctx.createRadialGradient(C.x, C.y, 10, C.x, C.y, C.r);
    bg.addColorStop(0, '#07170c');
    bg.addColorStop(1, '#020803');
    ctx.fillStyle = bg;
    circle(ctx, C.x, C.y, C.r);

    ctx.save();
    ctx.beginPath();
    ctx.arc(C.x, C.y, C.r, 0, Math.PI * 2);
    ctx.clip();

    const sweep = sweepAngle(t);
    const drift = (s.weather.wind / 8) * 0.004 * dt;
    for (const c of cells) {
      c.x += drift;
      if (c.x * c.x + c.y * c.y > 1.1 && c.x > 0) c.x = -Math.sqrt(Math.max(0, 1 - c.y * c.y)) - 0.05;
      drawEchoes(ctx, c.pts, c.x, c.y, sweep, warm);
      for (const p of c.pts) maxV = Math.max(maxV, p[2]);
    }

    if (ph) {
      const dist = lerp(0.92, 0.1, intensity(ph));
      const pulse = 1 + Math.sin(t * 1.7) * 0.04;
      const ox = Math.sin(PH_BEARING) * dist;
      const oy = -Math.cos(PH_BEARING) * dist;
      drawEchoes(ctx, phantom.map(([x, y, v]) => [x * pulse, y * pulse, v]), ox, oy, sweep, warm);
      maxV = 1;
    }

    // 掃描線殘影
    for (let k = 0; k < 26; k++) {
      const a = sweep - k * 0.03;
      ctx.strokeStyle = `rgba(90,240,130,${(1 - k / 26) * 0.3 * warm})`;
      ctx.beginPath();
      ctx.moveTo(C.x, C.y);
      ctx.lineTo(C.x + Math.sin(a) * C.r, C.y - Math.cos(a) * C.r);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(80,200,120,${0.25 * warm})`;
    for (const f of [1 / 3, 2 / 3, 1]) {
      ctx.beginPath();
      ctx.arc(C.x, C.y, C.r * f - 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(C.x - C.r, C.y); ctx.lineTo(C.x + C.r, C.y);
    ctx.moveTo(C.x, C.y - C.r); ctx.lineTo(C.x, C.y + C.r);
    ctx.stroke();
    ctx.fillStyle = `rgba(150,255,170,${0.8 * warm})`;
    ctx.fillRect(C.x - 2, C.y, 5, 1);
    ctx.fillRect(C.x, C.y - 2, 1, 5);
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(120,230,150,${0.7 * warm})`;
    ctx.fillText('N', C.x, C.y - C.r + 9);
    ctx.fillText('S', C.x, C.y + C.r - 9);
    ctx.fillText('E', C.x + C.r - 9, C.y);
    ctx.fillText('W', C.x - C.r + 9, C.y);
    ctx.textAlign = 'left';
    ctx.fillText('50km', C.x + 4, C.y - C.r + 22);
    ctx.restore();

    if (warm < 1 && Math.random() < 0.5) {
      ctx.fillStyle = `rgba(120,255,160,${(1 - warm) * 0.25 * Math.random()})`;
      circle(ctx, C.x, C.y, C.r);
    }
  } else {
    ctx.fillStyle = '#030504';
    circle(ctx, C.x, C.y, C.r);
  }
  // 弧面玻璃反光
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(C.x, C.y, C.r - 14, Math.PI * 1.1, Math.PI * 1.4);
  ctx.stroke();
  ctx.lineWidth = 1;

  // ---- 控制台 ----
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7d877a';
  ctx.font = '9px monospace';
  ctx.fillText('WX RADAR  R-84', 430, 46);
  ctx.fillStyle = '#4f594d';
  ctx.fillText('MODE   PRECIP', 430, 64);
  ctx.fillText('RANGE  50 KM', 430, 78);

  const lcd = (label, val, y) => {
    ctx.fillStyle = '#4f594d';
    ctx.font = '8px monospace';
    ctx.fillText(label, 430, y - 4);
    ctx.fillStyle = '#060904';
    ctx.fillRect(430, y, 110, 18);
    ctx.fillStyle = '#e0a040';
    ctx.font = '12px monospace';
    ctx.fillText(val, 436, y + 13);
  };
  const dbz = on && warm > 0.5 ? Math.round(12 + maxV * 48 + (ph ? Math.sin(t * 5) * 2 : 0)) : null;
  lcd('MAX REFLECTIVITY', dbz === null ? '-- dBZ' : `${dbz} dBZ`, 104);
  lcd('SWEEP', on ? `${Math.round((sweepAngle(t) * 180) / Math.PI).toString().padStart(3, '0')}°` : '---°', 146);

  // 電源開關
  ctx.fillStyle = '#4f594d';
  ctx.font = '8px monospace';
  ctx.fillText('PWR', SW.x, SW.y - 6);
  ctx.fillStyle = on ? '#58d07a' : '#1a2a1d';
  circle(ctx, SW.x + 30, SW.y - 9, 3);
  if (on) {
    ctx.fillStyle = 'rgba(88,208,122,0.25)';
    circle(ctx, SW.x + 30, SW.y - 9, 7);
  }
  ctx.fillStyle = '#262b25';
  ctx.fillRect(SW.x, SW.y, SW.w, SW.h);
  ctx.strokeStyle = '#3a4139';
  ctx.strokeRect(SW.x + 0.5, SW.y + 0.5, SW.w - 1, SW.h - 1);
  ctx.fillStyle = '#0c0e0c';
  ctx.fillRect(SW.x + SW.w / 2 - 6, SW.y + 14, 12, SW.h - 28);
  ctx.fillStyle = '#8a8470';
  const ky = on ? SW.y + 12 : SW.y + SW.h - 30;
  ctx.fillRect(SW.x + SW.w / 2 - 9, ky, 18, 18);
  ctx.fillStyle = '#4f594d';
  ctx.fillText('ON', SW.x + 4, SW.y + 14);
  ctx.fillText('OFF', SW.x + 4, SW.y + SW.h - 6);

  const shade = ctx.createLinearGradient(0, 0, W, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.35)');
  shade.addColorStop(1, 'rgba(0,0,0,0.1)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
}

export function hotspots(s) {
  return [{ id: 'radar', x: SW.x - 10, y: SW.y - 22, w: SW.w + 20, h: SW.h + 32, label: LABELS.radar(s.controls.radarOn) }];
}
