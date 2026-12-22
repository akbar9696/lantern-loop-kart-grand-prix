// render.js — sunset pseudo-3D renderer: sky, segmented road, roadside
// lanterns and stalls, item crates, rival karts, the player's kart, HUD.
import { SEG_LEN, ROAD_W, LAPS_TOTAL } from './track.js';
import { ITEMS } from './items.js';
import { raceStandings, playerPosition } from './karts.js';

export const W = 1280, H = 720;
const CAM_H = 1180, CAM_DEPTH = 0.84, DRAW = 120, FOG = 5;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, camX, camY, camZ) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = p.world.y - camY;
  p.camera.z = p.world.z - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function drawSky(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#2b1055'); g.addColorStop(0.45, '#7597de');
  g.addColorStop(0.72, '#ff7e5f'); g.addColorStop(1, '#feb47b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // low sun with glow
  const sunX = W * 0.72 - game.skyOffset * 0.12, sunY = H * 0.40;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(0.25, 'rgba(255,170,90,0.55)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,205,190,0.75)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 293 - game.skyOffset * 0.25) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 46 + (i * 47) % 190, s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 86 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 52 * s, cy + 6, 60 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // two mountain ridges, parallax with steering
  ridge(ctx, H * 0.47, 92, '#4a2a72', game.skyOffset * 0.35, 7);
  ridge(ctx, H * 0.52, 58, '#33204f', game.skyOffset * 0.6, 11);
  // distant festival lantern strings
  for (let i = 0; i < 46; i++) {
    const lx = ((i * 97 - game.skyOffset * 0.8) % (W + 80) + W + 80) % (W + 80) - 40;
    const ly = H * 0.50 + Math.sin(i * 1.7) * 13 + (i % 3) * 9;
    ctx.fillStyle = `hsl(${(i * 47) % 360} 95% 68%)`;
    ctx.beginPath(); ctx.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function ridge(ctx, baseY, amp, color, offset, seed) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, baseY + amp);
  for (let x = 0; x <= W; x += 32) {
    const t = (x + offset) / 190;
    ctx.lineTo(x, baseY - Math.abs(Math.sin(t * seed)) * amp - Math.sin(t * 3.1) * 14);
  }
  ctx.lineTo(W, baseY + amp); ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, x1, y1, w1, x2, y2, w2, seg) {
  const light = seg.color === 'light';
  ctx.fillStyle = light ? '#3f9e4d' : '#379145';
  ctx.fillRect(0, y2, W, y1 - y2);
  const r1 = w1 / 7, r2 = w2 / 7;
  poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, light ? '#f5f6fa' : '#e84118');
  poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, light ? '#e84118' : '#f5f6fa');
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.startLine ? '#2f3542' : (light ? '#4b4b5e' : '#434354'));
  if (seg.startLine) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const ax1 = x1 - w1 + (2 * w1 * i) / cells, ax2 = x1 - w1 + (2 * w1 * (i + 1)) / cells;
      const bx1 = x2 - w2 + (2 * w2 * i) / cells, bx2 = x2 - w2 + (2 * w2 * (i + 1)) / cells;
      poly(ctx, ax1, y1, ax2, y1, bx2, y2, bx1, y2, i % 2 ? '#f5f6fa' : '#1e272e');
    }
  } else if (light) {
    const l1 = w1 / 42, l2 = w2 / 42;
    for (const laneX of [-0.5, 0, 0.5]) {
      poly(ctx, x1 + w1 * laneX - l1, y1, x1 + w1 * laneX + l1, y1,
        x2 + w2 * laneX + l2, y2, x2 + w2 * laneX - l2, y2, 'rgba(255,241,180,0.9)');
    }
  }
  if (seg.alley) { // glowing shortcut lane on the right
    poly(ctx, x1 + w1 * 0.52, y1, x1 + w1 * 1.02, y1, x2 + w2 * 1.02, y2, x2 + w2 * 0.52, y2,
      'rgba(255,190,60,0.34)');
  }
  if (seg.fog > 0) {
    ctx.fillStyle = `rgba(255,170,120,${seg.fog})`;
    ctx.fillRect(0, y2, W, y1 - y2);
  }
}

// ---- roadside sprites, drawn as bold shapes that read at speed ----
function drawSprite(ctx, kind, x, y, scale, hue, time) {
  const s = scale * W / 2;
  if (s < 0.004) return;
  if (kind === 'lantern') {
    const hgt = 2600 * s, wdt = 130 * s;
    ctx.fillStyle = '#3a2b4f'; ctx.fillRect(x - wdt * 0.16, y - hgt, wdt * 0.32, hgt);
    const bob = Math.sin(time * 2 + x * 0.01) * 40 * s;
    const glow = ctx.createRadialGradient(x, y - hgt + bob, 2, x, y - hgt + bob, 620 * s);
    glow.addColorStop(0, `hsla(${hue} 100% 72% / 0.85)`); glow.addColorStop(1, 'hsla(40 100% 60% / 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - hgt + bob, 620 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `hsl(${hue} 95% 64%)`;
    ctx.beginPath(); ctx.ellipse(x, y - hgt + bob, 300 * s, 380 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,30,60,0.55)'; ctx.lineWidth = Math.max(1, 26 * s);
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(x, y - hgt + bob, Math.abs(f) * 300 * s + 8 * s, 380 * s, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffd32a'; ctx.fillRect(x - 120 * s, y - hgt + bob - 430 * s, 240 * s, 70 * s);
  } else if (kind === 'stall') {
    const wdt = 2400 * s, hgt = 1500 * s;
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(x - wdt / 2, y - hgt * 0.62, wdt, hgt * 0.62);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f5f6fa' : `hsl(${hue} 85% 55%)`;
      poly(ctx, x - wdt * 0.62 + (wdt * 1.24 * i) / 6, y - hgt * 0.62,
        x - wdt * 0.62 + (wdt * 1.24 * (i + 1)) / 6, y - hgt * 0.62,
        x - wdt * 0.5 + (wdt * (i + 1)) / 6, y - hgt, x - wdt * 0.5 + (wdt * i) / 6, y - hgt, ctx.fillStyle);
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `hsl(${(hue + i * 60) % 360} 95% 65%)`;
      ctx.beginPath(); ctx.arc(x - wdt * 0.36 + i * wdt * 0.18, y - hgt * 0.34, 150 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'palm') {
    const hgt = 3000 * s;
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(1, 150 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 260 * s, y - hgt * 0.6, x + 520 * s, y - hgt); ctx.stroke();
    ctx.strokeStyle = '#1e9e57'; ctx.lineWidth = Math.max(1, 110 * s);
    for (let i = 0; i < 7; i++) {
      const a = -0.3 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(x + 520 * s, y - hgt);
      ctx.quadraticCurveTo(x + 520 * s + Math.cos(a) * 900 * s, y - hgt + Math.sin(a) * 620 * s - 260 * s,
        x + 520 * s + Math.cos(a) * 1450 * s, y - hgt + Math.sin(a) * 900 * s + 340 * s);
      ctx.stroke();
    }
  } else if ((kind === 'banner' || kind === 'gantry') && s < 0.055) {
    const span = ROAD_W * 2.5 * s, top = y - 2900 * s;
    ctx.fillStyle = '#2f3542';
    ctx.fillRect(x - span / 2, top, 150 * s, 2900 * s);
    ctx.fillRect(x + span / 2 - 150 * s, top, 150 * s, 2900 * s);
    if (kind === 'gantry') {
      const cells = 14, bh = 520 * s;
      for (let i = 0; i < cells; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#f5f6fa' : '#1e272e';
        ctx.fillRect(x - span / 2 + (span * i) / cells, top + (bh * j) / 2, span / cells, bh / 2);
      }
      if (s > 0.02) {
        ctx.fillStyle = '#ff4757'; ctx.fillRect(x - span * 0.30, top - 560 * s, span * 0.60, 520 * s);
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(340 * s)}px system-ui, sans-serif`;
        ctx.fillText('LANTERN LOOP GP', x, top - 190 * s);
      }
    } else {
      ctx.fillStyle = `hsl(${hue} 85% 52%)`;
      ctx.fillRect(x - span / 2, top, span, 430 * s);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = `hsl(${(hue + i * 40) % 360} 95% 68%)`;
        ctx.beginPath(); ctx.ellipse(x - span / 2 + (span * (i + 0.5)) / 9, top + 620 * s, 130 * s, 175 * s, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'alleySign') {
    const wdt = 1900 * s, hgt = 1250 * s;
    ctx.fillStyle = '#3a2b4f'; ctx.fillRect(x - 70 * s, y - hgt, 140 * s, hgt);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, y - hgt); ctx.lineTo(x + wdt * 0.22, y - hgt);
    ctx.lineTo(x + wdt / 2, y - hgt + hgt * 0.26); ctx.lineTo(x + wdt * 0.22, y - hgt + hgt * 0.52);
    ctx.lineTo(x - wdt / 2, y - hgt + hgt * 0.52); ctx.closePath(); ctx.fill();
    if (s > 0.015) {
      ctx.fillStyle = '#3a1c00'; ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(300 * s)}px system-ui, sans-serif`;
      ctx.fillText('SHORTCUT', x - wdt * 0.05, y - hgt + hgt * 0.36);
    }
  } else if (kind === 'orb') {
    const bob = Math.sin(time * 3 + y * 0.02) * 90 * s;
    const glow = ctx.createRadialGradient(x, y - 700 * s + bob, 2, x, y - 700 * s + bob, 480 * s);
    glow.addColorStop(0, 'rgba(255,220,120,0.95)'); glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 700 * s + bob, 480 * s, 0, Math.PI * 2); ctx.fill();
  }
}

function drawItemBox(ctx, x, y, scale, time) {
  const s = scale * W / 2;
  if (s < 0.004) return;
  const size = 780 * s, bob = Math.sin(time * 3.2 + x * 0.013) * 130 * s;
  const cy = y - 760 * s + bob;
  ctx.save(); ctx.translate(x, cy); ctx.rotate(Math.sin(time * 2.4 + x * 0.01) * 0.18);
  const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(120,240,255,0.92)'); g.addColorStop(0.5, 'rgba(70,160,255,0.85)');
  g.addColorStop(1, 'rgba(190,90,255,0.92)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, 60 * s); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(size * 0.72)}px system-ui, sans-serif`;
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

// ---- a kart seen from behind: wheels, body, spoiler, driver, flames ----
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const { steer = 0, drift = 0, boost = 0, spin = 0, shield = 0, time = 0 } = opts;
  const h = w * 0.62;
  ctx.save();
  ctx.translate(x, y);
  if (spin > 0) ctx.rotate(Math.sin(spin * Math.PI * 2) * 0.9);
  ctx.rotate(steer * 0.045 + drift * 0.16);
  // shadow
  ctx.fillStyle = 'rgba(10,8,30,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.56, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // boost flames
  if (boost > 0) {
    for (const fx of [-w * 0.20, w * 0.20]) {
      const fl = h * (0.55 + Math.sin(time * 40 + fx) * 0.16);
      const fg = ctx.createLinearGradient(0, -h * 0.16, 0, fl);
      fg.addColorStop(0, '#fff6b7'); fg.addColorStop(0.4, '#ffb020'); fg.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.075, -h * 0.14); ctx.lineTo(fx + w * 0.075, -h * 0.14);
      ctx.lineTo(fx, fl); ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  for (const wx of [-w * 0.46, w * 0.46]) {
    ctx.fillStyle = '#17171f';
    ctx.beginPath(); ctx.roundRect(wx - w * 0.115, -h * 0.42, w * 0.23, h * 0.42, w * 0.05); ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath(); ctx.arc(wx, -h * 0.20, w * 0.062, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f3542';
    ctx.beginPath(); ctx.arc(wx, -h * 0.20, w * 0.028, 0, Math.PI * 2); ctx.fill();
  }
  // body shell
  const bg = ctx.createLinearGradient(0, -h * 0.78, 0, 0);
  bg.addColorStop(0, racer.trim); bg.addColorStop(0.35, racer.body); bg.addColorStop(1, shade(racer.body, -38));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.06);
  ctx.quadraticCurveTo(-w * 0.47, -h * 0.52, -w * 0.30, -h * 0.60);
  ctx.lineTo(w * 0.30, -h * 0.60);
  ctx.quadraticCurveTo(w * 0.47, -h * 0.52, w * 0.42, -h * 0.06);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,40,0.5)'; ctx.lineWidth = Math.max(1, w * 0.012); ctx.stroke();
  // racing stripe + number plate
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-w * 0.07, -h * 0.60, w * 0.14, h * 0.54);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(-w * 0.17, -h * 0.46, w * 0.34, h * 0.30, w * 0.04); ctx.fill();
  ctx.fillStyle = '#1e272e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(h * 0.24)}px system-ui, sans-serif`;
  ctx.fillText(String((racer.grid ?? 0) + 1), 0, -h * 0.30);
  // exhausts
  ctx.fillStyle = '#57606f';
  for (const ex of [-w * 0.20, w * 0.20]) {
    ctx.beginPath(); ctx.arc(ex, -h * 0.13, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17171f';
    ctx.beginPath(); ctx.arc(ex, -h * 0.13, w * 0.026, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57606f';
  }
  // seat + driver torso + arms to the wheel
  ctx.fillStyle = '#2f3542';
  ctx.beginPath(); ctx.roundRect(-w * 0.21, -h * 0.94, w * 0.42, h * 0.42, w * 0.07); ctx.fill();
  ctx.fillStyle = shade(racer.body, 24);
  ctx.beginPath(); ctx.roundRect(-w * 0.16, -h * 0.92, w * 0.32, h * 0.36, w * 0.08); ctx.fill();
  ctx.strokeStyle = shade(racer.body, 24); ctx.lineWidth = w * 0.085; ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.15, -h * 0.82);
    ctx.quadraticCurveTo(dir * w * 0.30, -h * 0.72, dir * w * 0.24 + steer * w * 0.05, -h * 0.58);
    ctx.stroke();
  }
  // helmet with visor stripe
  const hx = steer * w * 0.045;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(hx, -h * 1.06, w * 0.175, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,40,0.45)'; ctx.lineWidth = Math.max(1, w * 0.01); ctx.stroke();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(hx, -h * 1.06, w * 0.175, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.roundRect(hx - w * 0.035, -h * 1.235, w * 0.07, h * 0.30, w * 0.03); ctx.fill();
  ctx.fillStyle = 'rgba(30,39,46,0.85)';
  ctx.beginPath(); ctx.roundRect(hx - w * 0.155, -h * 1.02, w * 0.31, h * 0.055, w * 0.025); ctx.fill();
  // spoiler
  ctx.fillStyle = '#2f3542';
  ctx.fillRect(-w * 0.26, -h * 0.80, w * 0.06, h * 0.20);
  ctx.fillRect(w * 0.20, -h * 0.80, w * 0.06, h * 0.20);
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.roundRect(-w * 0.40, -h * 0.88, w * 0.80, h * 0.11, w * 0.04); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-w * 0.40, -h * 0.88, w * 0.80, h * 0.04);
  if (shield > 0) {
    ctx.strokeStyle = 'rgba(140,230,255,0.9)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(140,230,255,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.62, h * 0.78, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => clamp(v + amt, 0, 255);
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function drawScene(ctx, game) {
  const { track, racers, player } = game;
  const segs = track.segments, total = segs.length;
  drawSky(ctx, game);
  const base = segs[Math.floor(game.position / SEG_LEN) % total];
  const basePct = (game.position % SEG_LEN) / SEG_LEN;
  const playerSeg = segs[Math.floor((game.position + PLAYER_Z) / SEG_LEN) % total];
  const playerPct = ((game.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  let maxY = H, x = 0, dx = -(base.curve * basePct);

  const visible = [];
  for (let n = 0; n < DRAW; n++) {
    const seg = segs[(base.index + n) % total];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW, 2) * 0.55;
    seg.clip = maxY;
    const camZ = game.position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, player.x * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, player.x * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w, seg);
    maxY = seg.p1.screen.y;
    visible.push(seg);
  }

  // far-to-near: sprites, crates, pads, peels, rival karts
  const wrap = (z) => ((z % track.trackLength) + track.trackLength) % track.trackLength;
  for (let i = visible.length - 1; i >= 0; i--) {
    const seg = visible[i];
    const scale = seg.p1.screen.scale;
    for (const spr of seg.sprites) {
      const sx = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      drawSprite(ctx, spr.kind, sx, seg.p1.screen.y, scale, spr.hue, game.time);
    }
    for (const pad of seg.pads) {
      const px = seg.p1.screen.x + scale * pad.lane * ROAD_W * W / 2;
      const pw = seg.p1.screen.w * 0.42;
      poly(ctx, px - pw, seg.p1.screen.y, px + pw, seg.p1.screen.y,
        seg.p2.screen.x + seg.p2.screen.scale * pad.lane * ROAD_W * W / 2 + seg.p2.screen.w * 0.42, seg.p2.screen.y,
        seg.p2.screen.x + seg.p2.screen.scale * pad.lane * ROAD_W * W / 2 - seg.p2.screen.w * 0.42, seg.p2.screen.y,
        'rgba(64,224,255,0.75)');
    }
    for (const box of seg.boxes) {
      if (box.taken > game.time) continue;
      drawItemBox(ctx, seg.p1.screen.x + scale * box.lane * ROAD_W * W / 2, seg.p1.screen.y, scale, game.time);
    }
    for (const peel of seg.peels) {
      const px = seg.p1.screen.x + scale * peel.lane * ROAD_W * W / 2;
      const s = scale * W / 2;
      if (s > 0.004) {
        ctx.fillStyle = '#8a6d1f';
        ctx.beginPath(); ctx.ellipse(px, seg.p1.screen.y - 130 * s, 330 * s, 190 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c9a227';
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.moveTo(px - 300 * s + k * 110 * s, seg.p1.screen.y - 240 * s);
          ctx.lineTo(px - 240 * s + k * 110 * s, seg.p1.screen.y - 470 * s);
          ctx.lineTo(px - 180 * s + k * 110 * s, seg.p1.screen.y - 240 * s);
          ctx.fill();
        }
      }
    }
    for (const r of racers) {
      if (r.isPlayer) continue;
      const rz = wrap(r.distance);
      if (Math.floor(rz / SEG_LEN) % total !== seg.index) continue;
      const pct = (rz % SEG_LEN) / SEG_LEN;
      const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) +
        lerp(scale, seg.p2.screen.scale, pct) * r.lane * ROAD_W * W / 2;
      const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
      const kw = lerp(seg.p1.screen.w, seg.p2.screen.w, pct) * 0.34;
      if (kw < 6 || sy > seg.clip + kw) continue;
      drawKart(ctx, sx, sy, kw, r, {
        steer: clamp((r.laneTarget - r.lane) * 2, -1, 1),
        boost: r.boost > 0 ? 1 : 0, spin: r.spin > 0 ? (1.2 - r.spin) / 1.2 : 0,
        shield: r.shield, time: game.time,
      });
      if (kw > 46) {
        ctx.font = `800 ${Math.round(clamp(kw * 0.16, 11, 22))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(20,14,44,0.72)';
        const label = r.name;
        const tw = ctx.measureText(label).width + 16;
        ctx.beginPath(); ctx.roundRect(sx - tw / 2, sy - kw * 0.86 - 26, tw, 24, 8); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillText(label, sx, sy - kw * 0.86 - 8);
      }
    }
  }

  drawPlayerKart(ctx, game);
  drawParticles(ctx, game);
  drawHud(ctx, game);
  if (game.phase === 'menu') drawMenu(ctx, game);
  if (game.phase === 'countdown') drawCountdown(ctx, game);
  if (game.phase === 'finished') drawFinish(ctx, game);
  if (game.phase === 'paused') drawPaused(ctx);
  if (game.toast && game.time < game.toast.until) drawToast(ctx, game.toast.text);
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${game.flash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawPlayerKart(ctx, game) {
  const p = game.player;
  const bounce = Math.sin(game.time * 31) * 2.2 * (p.speed / game.maxSpeed);
  const x = W / 2 + p.steerVisual * 26;
  const y = H - 26 + bounce;
  // drift smoke + sparks
  if (p.drifting && p.speed > game.maxSpeed * 0.3) {
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const t = (game.time * 3 + i * 0.23) % 1;
        ctx.fillStyle = `rgba(240,240,250,${0.4 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(x + dir * (150 + t * 130), y - 8 - t * 46, 16 + t * 42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.driftCharge > 0.75 ? '#54c8ff' : '#ffb020';
      for (let i = 0; i < 6; i++) {
        const a = game.time * 37 + i * 2.4;
        ctx.fillRect(x + dir * 158 + Math.cos(a) * 26, y - 14 + Math.sin(a) * 12, 5, 5);
      }
    }
  }
  // speed lines while boosting
  if (p.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const lx = ((i * 173 + game.time * 2600) % W);
      const ly = 90 + (i * 89) % 480;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 90, ly); ctx.stroke();
    }
  }
  drawKart(ctx, x, y, 360, game.racers[0], {
    steer: p.steerVisual, drift: p.drifting ? p.driftDir : 0,
    boost: p.boost > 0 ? 1 : 0, spin: p.spin > 0 ? (1.2 - p.spin) / 1.2 : 0,
    shield: p.shield, time: game.time,
  });
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    ctx.fillStyle = pt.color;
    ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot);
    ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.62);
    ctx.restore();
  }
}


// item icons drawn as shapes, so they read on any system font
function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'chili' || kind === 'triple') {
    const n = kind === 'triple' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate((i - (n - 1) / 2) * size * 0.42, 0); ctx.rotate(-0.5);
      ctx.fillStyle = '#e84118';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.34);
      ctx.quadraticCurveTo(size * 0.34, -size * 0.05, size * 0.10, size * 0.42);
      ctx.quadraticCurveTo(-size * 0.16, size * 0.10, -size * 0.14, -size * 0.30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2ed573';
      ctx.beginPath(); ctx.ellipse(0, -size * 0.36, size * 0.17, size * 0.09, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'bubble') {
    const g = ctx.createRadialGradient(-size*0.15, -size*0.18, 2, 0, 0, size*0.48);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(140,230,255,0.45)');
    g.addColorStop(1, 'rgba(80,160,255,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.46, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bff1ff'; ctx.lineWidth = 3; ctx.stroke();
  } else if (kind === 'peel') {
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.ellipse(0, size * 0.08, size * 0.44, size * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6d1f';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.34, size * 0.08 + Math.sin(a) * size * 0.26);
      ctx.lineTo(Math.cos(a) * size * 0.54, size * 0.08 + Math.sin(a) * size * 0.46);
      ctx.lineTo(Math.cos(a + 0.5) * size * 0.34, size * 0.08 + Math.sin(a + 0.5) * size * 0.26);
      ctx.fill();
    }
  } else if (kind === 'lantern') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.62);
    g.addColorStop(0, 'rgba(255,220,130,0.95)'); g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.34, size * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,40,20,0.6)'; ctx.lineWidth = 2.5;
    for (const f of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(f) * size * 0.34 + 2, size * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#ffd32a';
    ctx.fillRect(-size * 0.18, -size * 0.52, size * 0.36, size * 0.11);
    ctx.fillRect(-size * 0.18, size * 0.41, size * 0.36, size * 0.11);
  }
  ctx.restore();
}

// ---- HUD: lap, position, standings, minimap, item slot, speed ----
const fmtTime = (t) => {
  if (!isFinite(t) || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(24,16,54,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,42,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
}

function drawHud(ctx, game) {
  const pos = playerPosition(game.racers);
  const lap = clamp(Math.floor(game.player.distance / game.track.trackLength) + 1, 1, LAPS_TOTAL);
  ctx.textBaseline = 'alphabetic';
  // lap + position, top left, huge and readable at thumbnail size
  panel(ctx, 22, 20, 300, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd32a'; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${lap}/${LAPS_TOTAL}`, 42, 62);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(`${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'}`, 42, 122);
  ctx.font = '800 26px system-ui, sans-serif'; ctx.fillStyle = '#c8d6ff';
  ctx.fillText(`/ ${game.racers.length}`, 150, 122);
  // standings strip
  panel(ctx, 22, 150, 196, 8 * 27 + 18, 12);
  raceStandings(game.racers).forEach((r, i) => {
    const y = 182 + i * 27;
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.roundRect(36, y - 15, 22, 16, 4); ctx.fill();
    ctx.font = r.isPlayer ? '900 19px system-ui, sans-serif' : '700 18px system-ui, sans-serif';
    ctx.fillStyle = r.isPlayer ? '#ffd32a' : '#eef2ff';
    ctx.fillText(`${i + 1}  ${r.name}${r.finished ? '  🏁' : ''}`, 68, y);
  });
  // clock, top right
  panel(ctx, W - 322, 20, 300, 92);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(fmtTime(game.raceTime), W - 44, 66);
  ctx.fillStyle = '#c8d6ff'; ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${fmtTime(game.bestLap)}`, W - 44, 96);
  drawMinimap(ctx, game);
  // item slot, bottom left
  panel(ctx, 22, H - 162, 252, 140, 18);
  ctx.textAlign = 'center';
  if (game.itemRoulette > 0) {
    const kinds = Object.keys(ITEMS);
    drawItemIcon(ctx, kinds[Math.floor(game.time * 14) % kinds.length], 148, H - 108, 74);
    ctx.fillStyle = '#ffd32a'; ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText('ROLLING…', 148, H - 52);
  } else if (game.item) {
    drawItemIcon(ctx, game.item, 148, H - 110, 78);
    ctx.fillStyle = '#ffd32a'; ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(ITEMS[game.item].label + (game.item === 'triple' ? ` ×${game.itemCharges}` : ''), 148, H - 54);
    ctx.fillStyle = '#c8d6ff'; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('E / CLICK TO USE', 148, H - 32);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('?', 148, H - 92);
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('HIT A ? CRATE', 148, H - 54);
  }
  // speed, bottom right
  const kmh = Math.round((game.player.speed / game.maxSpeed) * 168);
  panel(ctx, W - 272, H - 162, 250, 140, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.player.boost > 0 ? '#ffb020' : '#ffffff';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 160, H - 84);
  ctx.fillStyle = '#c8d6ff'; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('km/h', W - 72, H - 84);
  // drift charge bar
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(W - 246, H - 58, 198, 16, 8); ctx.fill();
  ctx.fillStyle = game.player.driftCharge > 0.75 ? '#54c8ff' : '#ffb020';
  ctx.beginPath(); ctx.roundRect(W - 246, H - 58, 198 * clamp(game.player.driftCharge, 0, 1), 16, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('DRIFT BOOST CHARGE', W - 147, H - 32);
  if (game.player.inAlley) {
    ctx.fillStyle = '#ffb020'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('🏮 LANTERN ALLEY SHORTCUT!', W / 2, 64);
  }
}

function drawMinimap(ctx, game) {
  const cx = W - 172, cy = 232, rx = 118, ry = 86;
  panel(ctx, cx - rx - 16, cy - ry - 16, (rx + 16) * 2, (ry + 16) * 2, 16);
  const pointAt = (frac) => {
    const a = frac * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + Math.sin(a * 3) * 0.16;
    return [cx + Math.cos(a) * rx * wob * 0.86, cy + Math.sin(a) * ry * wob * 0.86];
  };
  ctx.strokeStyle = '#f5f6fa'; ctx.lineWidth = 13; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const [px, py] = pointAt(i / 72);
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = '#4b4b5e'; ctx.lineWidth = 8; ctx.stroke();
  const [sx, sy] = pointAt(0);
  ctx.fillStyle = '#ffd32a'; ctx.fillRect(sx - 8, sy - 3, 16, 6);
  for (const r of game.racers) {
    const frac = ((r.distance % game.track.trackLength) + game.track.trackLength) % game.track.trackLength / game.track.trackLength;
    const [px, py] = pointAt(frac);
    ctx.fillStyle = r.body;
    ctx.strokeStyle = r.isPlayer ? '#ffd32a' : '#1e272e';
    ctx.lineWidth = r.isPlayer ? 3.5 : 2;
    ctx.beginPath(); ctx.arc(px, py, r.isPlayer ? 9 : 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#c8d6ff'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LANTERN LOOP', cx, cy + ry + 12);
}

// ---- overlays ----
function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(20,10,48,0.42)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = '#2b1055';
  ctx.strokeText('LANTERN LOOP', W / 2, 168);
  const g = ctx.createLinearGradient(0, 90, 0, 180);
  g.addColorStop(0, '#ffe66d'); g.addColorStop(1, '#ff7e5f');
  ctx.fillStyle = g; ctx.fillText('LANTERN LOOP', W / 2, 168);
  ctx.font = '900 54px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.strokeText('GRAND PRIX', W / 2, 232); ctx.fillText('GRAND PRIX', W / 2, 232);
  ctx.font = '700 25px system-ui, sans-serif'; ctx.fillStyle = '#eef2ff';
  ctx.fillText('8 karts · 3 laps · drift boosts · comeback items · one glowing shortcut', W / 2, 282);
  panel(ctx, W / 2 - 330, 470, 660, 168, 20);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('↑ / W  accelerate      ← → / A D / mouse  steer', W / 2, 522);
  ctx.fillText('SHIFT / SPACE  drift (release for boost)      ↓ / S  brake', W / 2, 562);
  ctx.fillText('E / click  use item      P  pause      R  restart', W / 2, 602);
  const pulse = 1 + Math.sin(game.time * 4) * 0.04;
  ctx.save(); ctx.translate(W / 2, 408); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff4757';
  ctx.beginPath(); ctx.roundRect(-240, -38, 480, 76, 38); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER', 0, 13);
  ctx.restore();
}

function drawCountdown(ctx, game) {
  const n = Math.ceil(game.countdown);
  ctx.textAlign = 'center';
  ctx.font = '900 190px system-ui, sans-serif';
  ctx.lineWidth = 22; ctx.strokeStyle = '#2b1055';
  const label = game.countdown <= 0 ? 'GO!' : String(n);
  ctx.strokeText(label, W / 2, 330);
  ctx.fillStyle = game.countdown <= 0 ? '#2ed573' : '#ffd32a';
  ctx.fillText(label, W / 2, 330);
  ctx.font = '900 34px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.strokeText('ON THE GRID — 8 KARTS, 3 LAPS', W / 2, 398);
  ctx.fillText('ON THE GRID — 8 KARTS, 3 LAPS', W / 2, 398);
}

function drawFinish(ctx, game) {
  const pos = playerPosition(game.racers);
  ctx.fillStyle = 'rgba(20,10,48,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = '#2b1055';
  ctx.strokeText('🏁 FINISH!', W / 2, 150);
  ctx.fillStyle = '#ffd32a'; ctx.fillText('🏁 FINISH!', W / 2, 150);
  ctx.font = '900 44px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  const verdict = pos === 1 ? 'YOU WIN THE LANTERN LOOP GP! 🏆'
    : pos <= 3 ? `PODIUM — ${pos}${['st', 'nd', 'rd'][pos - 1]} PLACE!`
    : `YOU FINISHED ${pos}th — THE ALLEY SHORTCUT AWAITS`;
  ctx.strokeText(verdict, W / 2, 216); ctx.fillText(verdict, W / 2, 216);
  panel(ctx, W / 2 - 300, 252, 600, 8 * 40 + 66, 20);
  raceStandings(game.racers).forEach((r, i) => {
    const y = 306 + i * 40;
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.roundRect(W / 2 - 262, y - 24, 34, 26, 6); ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = r.isPlayer ? '900 27px system-ui, sans-serif' : '700 25px system-ui, sans-serif';
    ctx.fillStyle = r.isPlayer ? '#ffd32a' : '#eef2ff';
    ctx.fillText(`${i + 1}.  ${r.name}`, W / 2 - 210, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.isPlayer ? fmtTime(game.raceTime) : r.finished ? fmtTime(r.finished) : 'racing…', W / 2 + 262, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#c8d6ff'; ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText(`BEST LAP ${fmtTime(game.bestLap)}   ·   PRESS R OR CLICK TO RACE AGAIN`, W / 2, 252 + 8 * 40 + 44);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,10,48,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px system-ui, sans-serif'; ctx.fillText('PAUSED', W / 2, 340);
  ctx.font = '800 26px system-ui, sans-serif'; ctx.fillText('P to resume · R to restart', W / 2, 396);
}

function drawToast(ctx, text) {
  ctx.textAlign = 'center';
  ctx.font = '900 42px system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 56;
  panel(ctx, W / 2 - tw / 2, 96, tw, 68, 34);
  ctx.fillStyle = '#ffd32a';
  ctx.fillText(text, W / 2, 142);
}
