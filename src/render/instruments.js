// 右側：氣象儀器面板
import { W, H, clamp, wallTexture, circle } from '../util.js';

let wallTex;

const GAUGES = [
  { key: 'temp', label: 'TEMP', unit: '°C', min: -50, max: 50, digits: 1, x: 130, y: 112 },
  { key: 'backup', label: 'TEMP-B', unit: '°C', min: -50, max: 50, digits: 1, x: 320, y: 112 },
  { key: 'pressure', label: 'PRESS', unit: 'hPa', min: 950, max: 1050, digits: 0, x: 510, y: 112 },
  { key: 'wind', label: 'WIND', unit: 'km/h', min: 0, max: 100, digits: 0, x: 130, y: 250, suffix: ' W' },
  { key: 'humid', label: 'HUMID', unit: '%', min: 0, max: 100, digits: 0, x: 320, y: 250 },
  { key: 'rain', label: 'RAIN', unit: 'mm', min: 0, max: 50, digits: 1, x: 510, y: 250 },
];
const R = 50;
const A0 = Math.PI * 0.75;
const SPAN = Math.PI * 1.5;

export function init(s) {
  wallTex = wallTexture(s.seed ^ 0x99, '#0b0f0c');
}

function gauge(ctx, g, value, t) {
  const { x: cx, y: cy } = g;
  ctx.fillStyle = '#2a302b';
  circle(ctx, cx, cy, R + 6);
  ctx.fillStyle = '#090b09';
  circle(ctx, cx, cy, R + 2);

  const face = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
  face.addColorStop(0, '#c4bea2');
  face.addColorStop(1, '#827d68');
  ctx.fillStyle = face;
  circle(ctx, cx, cy, R);

  ctx.strokeStyle = '#1d1d18';
  for (let i = 0; i <= 50; i++) {
    const a = A0 + (SPAN * i) / 50;
    const major = i % 10 === 0;
    const len = major ? 8 : i % 5 === 0 ? 5 : 2.5;
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R - 3), cy + Math.sin(a) * (R - 3));
    ctx.lineTo(cx + Math.cos(a) * (R - 3 - len), cy + Math.sin(a) * (R - 3 - len));
    ctx.stroke();
    if (major) {
      const v = g.min + ((g.max - g.min) * i) / 50;
      ctx.fillStyle = '#26251e';
      ctx.font = '7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(v)), cx + Math.cos(a) * (R - 17), cy + Math.sin(a) * (R - 17));
    }
  }
  ctx.lineWidth = 1;

  ctx.fillStyle = '#2a281f';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(g.label, cx, cy - 15);
  ctx.font = '7px monospace';
  ctx.fillText(g.unit, cx, cy + 20);

  // 指針（含微小抖動）
  const f = clamp((value - g.min) / (g.max - g.min), 0, 1);
  const jitter = Math.sin(t * 13 + cx) * 0.004 + Math.sin(t * 7.3 + cy) * 0.003;
  const a = A0 + SPAN * clamp(f + jitter, 0, 1);
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 1.5, cy + 2);
  ctx.lineTo(cx + nx * (R - 10) + 1.5, cy + ny * (R - 10) + 2);
  ctx.stroke();
  ctx.strokeStyle = '#9a2b1f';
  ctx.beginPath();
  ctx.moveTo(cx - nx * 8, cy - ny * 8);
  ctx.lineTo(cx + nx * (R - 10), cy + ny * (R - 10));
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#2b2a24';
  circle(ctx, cx, cy, 4);

  // 玻璃反光
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R - 6, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.lineWidth = 1;

  // 液晶讀數
  const lx = cx - 34;
  const ly = cy + R + 10;
  ctx.fillStyle = '#060904';
  ctx.fillRect(lx, ly, 68, 15);
  ctx.strokeStyle = '#2a302b';
  ctx.strokeRect(lx - 0.5, ly - 0.5, 69, 16);
  ctx.fillStyle = '#e0a040';
  ctx.font = '11px monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(value.toFixed(g.digits) + (g.suffix || ''), lx + 64, ly + 8);
}

export function draw(ctx, s, t) {
  ctx.drawImage(wallTex, 0, 0);

  ctx.fillStyle = '#1a1f1b';
  ctx.fillRect(28, 22, W - 56, H - 44);
  ctx.strokeStyle = '#2e352f';
  ctx.strokeRect(28.5, 22.5, W - 57, H - 45);
  ctx.fillStyle = '#3a423b';
  for (const [x, y] of [[36, 30], [W - 36, 30], [36, H - 30], [W - 36, H - 30]]) circle(ctx, x, y, 2.5);

  ctx.fillStyle = '#6f7a6c';
  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STATION 00 ・ METEOROLOGICAL INSTRUMENT PANEL ・ MK-II', 44, 40);

  for (const g of GAUGES) gauge(ctx, g, s.weather[g.key], t);

  // 面板只被檯燈照到一部分
  const light = ctx.createRadialGradient(W * 0.35, H * 1.1, 40, W * 0.4, H * 0.8, 520);
  light.addColorStop(0, 'rgba(255,190,120,0.1)');
  light.addColorStop(0.6, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
}

export function hotspots() {
  return [];
}
