// main.js — Lantern Loop Grand Prix race loop: countdown, driving physics,
// drift boosts, item crates, rival AI, laps, positions and the finish.
import { buildTrack, findSegment, wrapZ, SEG_LEN, LAPS_TOTAL } from './track.js';
import { makeRacers, aiTargetSpeed, playerPosition } from './karts.js';
import { rollItem, ITEMS } from './items.js';
import { makeInput, readControls } from './input.js';
import { startAudio, engineSound, sfx } from './audio.js';
import { drawScene, W, H, PLAYER_Z } from './render.js';

const canvas = document.getElementById('race');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const MAX_SPEED = SEG_LEN * 62;          // world units per second
const ACCEL = MAX_SPEED / 4.2;
const BRAKE = -MAX_SPEED * 0.9;
const DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED * 0.85;
const CENTRIFUGAL = 0.31;

const track = buildTrack();
const game = {
  track, racers: makeRacers(), phase: 'menu', time: 0, raceTime: 0,
  position: 0, skyOffset: 0, countdown: 3.6, countBeep: 4,
  item: null, itemRoulette: 0, itemCharges: 0, toast: null, flash: 0,
  particles: [], bestLap: Infinity, lapStart: 0, lastLap: 0,
  maxSpeed: MAX_SPEED, finishedAt: 0,
  player: null,
};
function resetPlayer() {
  game.player = {
    x: 0, speed: 0, steerVisual: 0, drifting: false, driftDir: 0,
    driftCharge: 0, boost: 0, spin: 0, shield: 0, inAlley: false,
    distance: 0,
  };
  game.racers[0].distance = 0;
}
resetPlayer();
game.racers.forEach((r, i) => { r.grid = i; });

function toast(text, secs = 2.2) { game.toast = { text, until: game.time + secs }; }
function say(text) { status.textContent = text; }

function startRace() {
  game.racers = makeRacers();
  game.racers.forEach((r, i) => { r.grid = i; });
  for (const seg of track.segments) { seg.peels.length = 0; for (const b of seg.boxes) b.taken = 0; }
  resetPlayer();
  game.position = 0; game.raceTime = 0; game.bestLap = Infinity;
  game.lapStart = 0; game.lastLap = 0; game.item = null; game.itemCharges = 0;
  game.particles.length = 0;
  game.phase = 'countdown'; game.countdown = 3.6; game.countBeep = 4;
  say('On the grid. Three laps, eight karts.');
}

function useItem() {
  if (game.phase !== 'racing' || !game.item || game.itemRoulette > 0) return;
  const p = game.player, me = game.racers[0];
  const kind = game.item;
  if (kind === 'chili' || kind === 'triple') {
    p.boost = Math.max(p.boost, 1.5); sfx.boost(); toast('★ CHILI BOOST!');
    game.itemCharges--;
    if (game.itemCharges <= 0) game.item = null;
    return;
  }
  game.item = null;
  if (kind === 'bubble') { p.shield = 9; toast('★ BUBBLE SHIELD UP'); sfx.shieldPop(); }
  if (kind === 'peel') {
    const seg = findSegment(track, wrapZ(track, me.distance - 1600));
    seg.peels.push({ lane: p.x });
    toast('★ DURIAN PEEL DROPPED'); sfx.pickup();
  }
  if (kind === 'lantern') {
    const ahead = game.racers.filter((r) => !r.isPlayer && r.distance > me.distance)
      .sort((a, b) => a.distance - b.distance)[0];
    if (ahead) {
      if (ahead.shield > 0) { ahead.shield = 0; toast(`🏮 ${ahead.name}'S SHIELD POPPED`); }
      else { ahead.spin = 1.2; toast(`🏮 SEEKER LANTERN HIT ${ahead.name}!`); }
      sfx.spin();
    } else { p.boost = Math.max(p.boost, 1.2); toast('🏮 NO ONE AHEAD — BOOST!'); sfx.boost(); }
  }
}

const input = makeInput(canvas, {
  onKey(code) {
    startAudio();
    if (code === 'Enter' && game.phase === 'menu') startRace();
    else if (code === 'KeyR' && game.phase !== 'menu') startRace();
    else if (code === 'KeyP') {
      if (game.phase === 'racing') game.phase = 'paused';
      else if (game.phase === 'paused') game.phase = 'racing';
    } else if (code === 'KeyE') useItem();
  },
  onClick() {
    startAudio();
    if (game.phase === 'menu' || game.phase === 'finished') startRace();
    else useItem();
  },
});

function burstConfetti(n = 130) {
  const colors = ['#ff4757', '#ffd32a', '#2ed573', '#54c8ff', '#eccc68', '#a55eea'];
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x: Math.random() * W, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 190,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      size: 9 + Math.random() * 11, color: colors[i % colors.length],
    });
  }
}

function hitObstacle(racer, isPlayer) {
  if (racer.shield > 0) {
    racer.shield = 0;
    if (isPlayer) { toast('★ SHIELD SAVED YOU!'); sfx.shieldPop(); }
    return;
  }
  racer.spin = 1.2;                    // exactly one spin, then control returns
  if (isPlayer) { game.player.speed *= 0.32; toast('💫 SPUN OUT!'); sfx.spin(); }
}

function updatePlayer(dt) {
  const p = game.player, me = game.racers[0];
  const seg = findSegment(track, wrapZ(track, game.position + PLAYER_Z));
  const speedPct = p.speed / MAX_SPEED;
  const controls = readControls(input);
  const dx = dt * 2.1 * speedPct;

  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(MAX_SPEED * 0.12, p.speed + DECEL * 1.6 * dt);
  } else {
    const wasDrifting = p.drifting;
    p.drifting = controls.drift && Math.abs(controls.steer) > 0.25 && speedPct > 0.42;
    if (p.drifting) {
      p.driftDir = Math.sign(controls.steer);
      p.driftCharge = Math.min(1.25, p.driftCharge + dt * 0.62);
      p.x += controls.steer * dx * 1.45;
    } else {
      if (wasDrifting && p.driftCharge > 0.38) {
        p.boost = Math.max(p.boost, 0.65 + p.driftCharge * 0.95);
        toast(p.driftCharge > 0.8 ? '🔥 SUPER DRIFT BOOST!' : '💨 DRIFT BOOST!');
        sfx.boost();
      }
      p.driftCharge = Math.max(0, p.driftCharge - dt * 2.4);
      p.x += controls.steer * dx;
    }
    p.steerVisual += (controls.steer - p.steerVisual) * Math.min(1, dt * 9);
    p.x -= dx * speedPct * seg.curve * CENTRIFUGAL * (p.drifting ? 0.45 : 1);

    if (p.boost > 0) {
      p.boost -= dt;
      p.speed += ACCEL * 1.9 * dt;
    } else if (controls.throttle) p.speed += ACCEL * dt;
    else if (controls.brake) p.speed += BRAKE * dt;
    else p.speed += DECEL * dt;
  }

  const offRoad = Math.abs(p.x) > 1.02;
  p.inAlley = seg.alley && p.x > 0.5 && p.x < 1.12;
  if (offRoad && !p.inAlley && p.speed > MAX_SPEED * 0.24) p.speed += OFFROAD_DECEL * dt;
  p.x = Math.max(-2.1, Math.min(2.1, p.x));
  p.speed = Math.max(0, Math.min(p.speed, MAX_SPEED * (p.boost > 0 ? 1.34 : 1)));

  // the alley cuts the corner: same speed, faster progress
  const progress = p.speed * dt * (p.inAlley ? 1.35 : 1);
  me.distance += progress;
  p.distance = me.distance;
  game.position = wrapZ(track, me.distance);
  game.skyOffset += seg.curve * speedPct * dt * 620;

  // item crates
  if (!game.item && game.itemRoulette <= 0) {
    for (const box of seg.boxes) {
      if (box.taken <= game.time && Math.abs(p.x - box.lane) < 0.30) {
        box.taken = game.time + 7;
        game.itemRoulette = 0.85;
        sfx.pickup();
        break;
      }
    }
  }
  if (game.itemRoulette > 0) {
    game.itemRoulette -= dt;
    if (game.itemRoulette <= 0) {
      game.item = rollItem(playerPosition(game.racers), game.racers.length);
      game.itemCharges = game.item === 'triple' ? 3 : 1;
      toast(`${ITEMS[game.item].icon} ${ITEMS[game.item].label}!`);
      say(`Item: ${ITEMS[game.item].label}. Press E to use.`);
    }
  }
  // boost pads
  for (const pad of seg.pads) {
    if (Math.abs(p.x - pad.lane) < 0.34 && p.speed > MAX_SPEED * 0.3) {
      if (p.boost <= 0) { toast('⚡ BOOST PAD!'); sfx.boost(); }
      p.boost = Math.max(p.boost, 1.1);
    }
  }
  // durian peels
  for (let i = seg.peels.length - 1; i >= 0; i--) {
    if (Math.abs(p.x - seg.peels[i].lane) < 0.26 && p.spin <= 0) {
      seg.peels.splice(i, 1);
      hitObstacle(me, true);
      p.spin = me.spin;
    }
  }
  if (p.shield > 0) p.shield -= dt;

  // rival contact: a nudge, not a wall
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const dz = r.distance - me.distance;
    if (Math.abs(dz) < 620 && Math.abs(r.lane - p.x) < 0.30) {
      p.x += (p.x < r.lane ? -1 : 1) * dt * 1.5;
      p.speed = Math.min(p.speed, Math.max(r.speed * 1.02, MAX_SPEED * 0.4));
      r.lane += (r.lane < p.x ? -1 : 1) * dt * 0.8;
    }
  }

  // laps + finish
  const lap = Math.floor(me.distance / track.trackLength);
  if (lap > game.lastLap) {
    game.lastLap = lap;
    const lapTime = game.raceTime - game.lapStart;
    game.lapStart = game.raceTime;
    if (lap >= 1 && lapTime > 5) game.bestLap = Math.min(game.bestLap, lapTime);
    if (lap >= LAPS_TOTAL) finishRace();
    else { toast(lap === LAPS_TOTAL - 1 ? '🔔 FINAL LAP!' : `LAP ${lap + 1}!`); sfx.count(true); }
  }
}

function finishRace() {
  game.phase = 'finished';
  game.finishedAt = game.raceTime;
  game.racers[0].finished = game.raceTime;
  burstConfetti(playerPosition(game.racers) === 1 ? 220 : 110);
  sfx.fanfare();
  say(`Finished ${playerPosition(game.racers)} of ${game.racers.length}.`);
}

function updateRivals(dt) {
  const me = game.racers[0];
  for (const r of game.racers) {
    if (r.isPlayer) continue;
    const seg = findSegment(track, wrapZ(track, r.distance + 2600));
    if (r.spin > 0) {
      r.spin -= dt;
      r.speed = Math.max(MAX_SPEED * 0.14, r.speed - MAX_SPEED * 0.7 * dt);
    } else {
      const target = aiTargetSpeed(r, me.distance, seg.curve, MAX_SPEED) * (r.boost > 0 ? 1.28 : 1);
      r.speed += Math.max(-MAX_SPEED * 0.5 * dt, Math.min(ACCEL * 0.92 * dt, target - r.speed));
      if (r.boost > 0) r.boost -= dt;
      // wander between racing lines, dodge peels, hunt crates
      r.wobble += dt * 0.7;
      r.laneTarget = Math.sin(r.wobble) * 0.55 - seg.curve * 0.07;
      const here = findSegment(track, wrapZ(track, r.distance));
      for (const peel of here.peels) {
        if (Math.abs(r.lane - peel.lane) < 0.3 && Math.random() < 0.75) r.laneTarget = peel.lane + (r.lane < peel.lane ? -0.65 : 0.65);
      }
      r.lane += Math.max(-dt * 0.9, Math.min(dt * 0.9, r.laneTarget - r.lane));
      // occasional item use keeps the pack spicy
      if (Math.random() < dt * 0.05) {
        const roll = Math.random();
        if (roll < 0.45) r.boost = 1.3;
        else if (roll < 0.7) r.shield = 8;
        else if (r.distance > me.distance) here.peels.push({ lane: r.lane });
      }
      for (let i = here.peels.length - 1; i >= 0; i--) {
        if (Math.abs(r.lane - here.peels[i].lane) < 0.24 && r.spin <= 0) {
          here.peels.splice(i, 1);
          hitObstacle(r, false);
          if (Math.abs(r.distance - me.distance) < 9000) toast(`💫 ${r.name} SPUN ON A PEEL!`);
        }
      }
    }
    if (r.shield > 0) r.shield -= dt;
    r.distance += r.speed * dt * (seg.alley && r.lane > 0.5 ? 1.22 : 1);
    if (!r.finished && r.distance >= track.trackLength * LAPS_TOTAL) {
      r.finished = game.raceTime;
    }
  }
}

function update(dt) {
  game.time += dt;
  if (game.flash > 0) game.flash = Math.max(0, game.flash - dt * 2);
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.rot += pt.vr * dt;
    if (pt.y > H + 40) game.particles.splice(i, 1);
  }
  if (game.phase === 'countdown') {
    game.countdown -= dt;
    const beep = Math.ceil(game.countdown);
    if (beep !== game.countBeep && beep >= 0) { game.countBeep = beep; sfx.count(beep === 0); }
    if (game.countdown <= -0.55) { game.phase = 'racing'; toast('GO! GO! GO!'); }
  } else if (game.phase === 'racing') {
    game.raceTime += dt;
    updatePlayer(dt);
    updateRivals(dt);
  } else if (game.phase === 'finished') {
    updateRivals(dt);
    game.player.speed = Math.max(0, game.player.speed - DECEL * -0.4 * dt);
    game.racers[0].distance += game.player.speed * dt;
    game.player.distance = game.racers[0].distance;
    game.position = wrapZ(track, game.racers[0].distance);
  } else if (game.phase === 'menu') {
    // slow parade lap behind the title
    game.position = wrapZ(track, game.position + MAX_SPEED * 0.16 * dt);
    game.skyOffset += dt * 26;
    game.racers.forEach((r, i) => {
      if (!r.isPlayer) r.distance = game.position + (8 - i) * 1500;
    });
    game.player.speed = MAX_SPEED * 0.16;
  }
  engineSound(game.player.speed / MAX_SPEED, game.phase === 'racing' || game.phase === 'countdown');
}

// ---- deterministic screenshot scenes (?shot=grid|action|item|finish) ----
// Real renders of this same code with the race posed mid-moment.
function poseShot(name) {
  startRace();
  const me = game.racers[0], p = game.player;
  const place = (dist, x, speedPct) => {
    me.distance = dist; p.distance = dist; p.x = x;
    p.speed = MAX_SPEED * speedPct;
    game.position = wrapZ(track, dist);
    game.lastLap = Math.floor(dist / track.trackLength);
  };
  if (name === 'grid') {
    game.phase = 'countdown'; game.countdown = 2.4;
    place(0, 0, 0);
    game.racers.forEach((r, i) => { if (!r.isPlayer) { r.distance = (8 - i) * 2350; r.lane = i % 2 ? -0.45 : 0.45; } });
    game.raceTime = 0;
  } else if (name === 'action') {
    game.phase = 'racing'; game.raceTime = 38.2; game.bestLap = 31.8; game.lapStart = 31.8;
    const d = track.trackLength * 1.34;
    place(d, -0.28, 0.94);
    p.drifting = true; p.driftDir = -1; p.driftCharge = 0.92; p.steerVisual = -0.8; p.boost = 0.8;
    game.item = 'chili'; game.itemCharges = 1;
    const gaps = [15800, 9800, 5400, -2600, -5600, -9200, -13400];
    game.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.distance = d + gaps[i - 1];
      r.lane = [-0.5, 0.42, -0.18, 0.55, -0.62, 0.2, -0.35][i - 1];
      r.laneTarget = r.lane; r.speed = MAX_SPEED * 0.9;
    });
    game.racers[3].boost = 1;
    toast('💨 SUPER DRIFT BOOST!', 99);
  } else if (name === 'item') {
    game.phase = 'racing'; game.raceTime = 84.6; game.bestLap = 29.4; game.lapStart = 58.8;
    const alleyZ = track.alleyStart * SEG_LEN - 5200;
    const d = track.trackLength * 2 + alleyZ;
    place(d, 0.72, 1.02);
    p.inAlley = true; p.boost = 1.1; p.steerVisual = 0.35;
    game.item = 'lantern'; game.itemCharges = 1;
    const gaps = [14200, 4300, 8600, -2800, -6200, -10100, -14600];
    game.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.distance = d + gaps[i - 1];
      r.lane = [0.25, -0.58, 0.45, -0.2, 0.48, -0.58, 0.1][i - 1];
      r.laneTarget = r.lane; r.speed = MAX_SPEED * 0.92;
    });
    game.racers[2].spin = 0.85;
    toast('🏮 SEEKER LANTERN HIT BASIL!', 99);
  } else if (name === 'finish') {
    game.phase = 'finished'; game.raceTime = 91.4; game.bestLap = 28.9;
    const d = track.trackLength * LAPS_TOTAL + 2600;
    place(d, 0.08, 0.88);
    p.boost = 0.9;
    me.finished = 91.4;
    const gaps = [-2400, -5100, -7900, -11200, -14800, -19100, -23800];
    game.racers.forEach((r, i) => {
      if (r.isPlayer) return;
      r.distance = d + gaps[i - 1];
      r.lane = [-0.42, 0.5, -0.15, 0.62, -0.55, 0.25, -0.3][i - 1];
      r.laneTarget = r.lane; r.speed = MAX_SPEED * 0.9;
    });
    burstConfetti(170);
    for (const pt of game.particles) pt.y = Math.random() * H * 0.72;
  }
  game.time = 12.34;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) poseShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { game.time += dt; for (const pt of game.particles) { pt.y += pt.vy * dt; pt.rot += pt.vr * dt; } }
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
