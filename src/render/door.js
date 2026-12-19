// 後方：觀測站入口
import { W, H, lerp, blobSprite, wallTexture, circle } from '../util.js';
import { getAnomaly, intensity } from '../state.js';
import { LABELS } from '../text.js';

let wallTex, wisp;
const DOOR = { x: 240, y: 46, w: 160, h: 276 };
const VENT = { x: 470, y: 62, w: 120, h: 66 };
const FLOOR_Y = 322;

export function init(s) {
  wallTex = wallTexture(s.seed ^ 0x3d, '#0b0f0c');
  wisp = blobSprite(30, '170,185,175', 0.8);
}

export function draw(ctx, s, t) {
  const c = s.controls;
  const fogA = getAnomaly(s, 'sentient_fog');
  const d = intensity(fogA);
  const shake = s.fx.doorShake;
  const sx = Math.sin(t * 70) * shake * 1.6;

  ctx.drawImage(wallTex, 0, 0);
  ctx.fillStyle = '#090b09';
  ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  ctx.fillStyle = '#171b17';
  ctx.fillRect(0, FLOOR_Y - 6, W, 6);

  // 門框與門
  ctx.fillStyle = '#121512';
  ctx.fillRect(DOOR.x - 12, DOOR.y - 10, DOOR.w + 24, DOOR.h + 10);
  ctx.save();
  ctx.translate(sx, 0);
  ctx.fillStyle = '#1d201b';
  ctx.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
  ctx.strokeStyle = '#2b2f28';
  ctx.strokeRect(DOOR.x + 18.5, DOOR.y + 20.5, DOOR.w - 37, 96);
  ctx.strokeRect(DOOR.x + 18.5, DOOR.y + 140.5, DOOR.w - 37, 116);
  // 窺視孔
  ctx.fillStyle = '#3a3a30';
  circle(ctx, DOOR.x + DOOR.w / 2, DOOR.y + 70, 4);
  ctx.fillStyle = '#030403';
  circle(ctx, DOOR.x + DOOR.w / 2, DOOR.y + 70, 2);
  // 門把
  ctx.fillStyle = '#5a5440';
  circle(ctx, DOOR.x + DOOR.w - 18, DOOR.y + 160, 6);
  // 門鎖（旋鈕：直＝未鎖，橫＝上鎖）
  const lx = DOOR.x + DOOR.w - 18;
  const ly = DOOR.y + 124;
  ctx.fillStyle = '#3d3a30';
  ctx.fillRect(lx - 9, ly - 14, 18, 28);
  ctx.fillStyle = '#6b654e';
  if (c.doorLocked) ctx.fillRect(lx - 7, ly - 2, 14, 4);
  else ctx.fillRect(lx - 2, ly - 7, 4, 14);
  ctx.fillStyle = c.doorLocked ? '#4f9a62' : '#8a3a2c';
  ctx.fillRect(lx - 3, ly - 12, 6, 3);
  ctx.restore();

  // 門縫下的光與霧
  ctx.fillStyle = '#020302';
  ctx.fillRect(DOOR.x, FLOOR_Y - 3, DOOR.w, 3);
  if (fogA) {
    ctx.globalAlpha = Math.min(0.85, 0.2 + d);
    for (let i = 0; i < 9; i++) {
      const px = DOOR.x + 10 + ((i * 37 + t * 9) % (DOOR.w - 20));
      const rise = ((t * 6 + i * 13) % 24) * (0.5 + d);
      const sz = lerp(14, 40, d);
      ctx.drawImage(wisp, px - sz / 2, FLOOR_Y - 6 - rise - sz / 3, sz, sz * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  // 通風口
  ctx.fillStyle = '#1a1e1a';
  ctx.fillRect(VENT.x - 6, VENT.y - 6, VENT.w + 12, VENT.h + 12);
  ctx.fillStyle = '#030403';
  ctx.fillRect(VENT.x, VENT.y, VENT.w, VENT.h);
  const slats = 7;
  const sh = VENT.h / slats;
  ctx.fillStyle = '#2c322c';
  for (let i = 0; i < slats; i++) {
    const thick = c.ventOpen ? 2.5 : sh + 0.5;
    ctx.fillRect(VENT.x, VENT.y + i * sh, VENT.w, thick);
  }
  // 拉桿
  ctx.fillStyle = '#5a5440';
  ctx.save();
  ctx.translate(VENT.x + VENT.w + 14, VENT.y + VENT.h / 2);
  ctx.rotate(c.ventOpen ? -0.6 : 0.6);
  ctx.fillRect(-2, -16, 4, 16);
  circle(ctx, 0, -16, 3.5);
  ctx.restore();
  if (fogA && c.ventOpen) {
    ctx.globalAlpha = Math.min(0.7, 0.15 + d * 0.8);
    for (let i = 0; i < 5; i++) {
      const px = VENT.x + 12 + i * 24;
      const drop = (t * 10 + i * 17) % 40;
      ctx.drawImage(wisp, px - 16, VENT.y + VENT.h - 6 + drop, 32, 20);
    }
    ctx.globalAlpha = 1;
  }

  // 交接紙條
  ctx.save();
  ctx.translate(126, 148);
  ctx.rotate(-0.07);
  ctx.fillStyle = '#b5ae94';
  ctx.fillRect(-32, -42, 64, 84);
  ctx.fillStyle = 'rgba(50,45,35,0.7)';
  for (let i = 0; i < 9; i++) ctx.fillRect(-24, -30 + i * 8, 40 + ((i * 7) % 9), 1);
  ctx.fillStyle = '#8a2a22';
  circle(ctx, 0, -38, 3);
  ctx.restore();

  // 掛鉤上的雨衣
  ctx.fillStyle = '#4a463a';
  ctx.fillRect(186, 86, 6, 3);
  ctx.fillStyle = '#2f2b1c';
  ctx.beginPath();
  ctx.moveTo(189, 88);
  ctx.lineTo(206, 110);
  ctx.lineTo(214, 230);
  ctx.lineTo(166, 232);
  ctx.lineTo(172, 110);
  ctx.closePath();
  ctx.fill();

  // 身後檯燈只照到一點點
  const g = ctx.createRadialGradient(W / 2, H * 0.55, 60, W / 2, H * 0.5, 420);
  g.addColorStop(0, 'rgba(255,190,120,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function hotspots(s) {
  return [
    { id: 'lock', x: DOOR.x + DOOR.w - 34, y: DOOR.y + 104, w: 34, h: 40, label: LABELS.lock(s.controls.doorLocked) },
    { id: 'vent', x: VENT.x - 8, y: VENT.y - 8, w: VENT.w + 36, h: VENT.h + 16, label: LABELS.vent(s.controls.ventOpen) },
    { id: 'note', x: 90, y: 100, w: 74, h: 96, label: LABELS.note() },
  ];
}
