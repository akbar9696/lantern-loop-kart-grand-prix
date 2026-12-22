// track.js — builds the Lantern Loop circuit: curves, hills, roadside
// lanterns and stalls, item-box rows, boost pads and the alley shortcut.
export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2300;
export const LAPS_TOTAL = 3;

const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

function addSegment(segs, curve, y) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segs), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [], boxes: [], pads: [], peels: [],
    alley: false, fog: 0, clip: 0, looped: false,
    color: Math.floor(n / RUMBLE) % 2 ? 'dark' : 'light',
  });
}

function addRoad(segs, enter, hold, leave, curve, dy) {
  const startY = lastY(segs);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segs, curve * (n / enter), startY + (endY - startY) * easeInOut(n / total));
  for (let n = 0; n < hold; n++) addSegment(segs, curve, startY + (endY - startY) * easeInOut((enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segs, curve * (1 - n / leave), startY + (endY - startY) * easeInOut((enter + hold + n) / total));
}
const easeInOut = (t) => t * t * (3 - 2 * t);
const straight = (segs, n = 25) => addRoad(segs, n, n, n, 0, 0);
const curveRoad = (segs, n, c, dy = 0) => addRoad(segs, n, n, n, c, dy);
const hill = (segs, n, dy) => addRoad(segs, n, n, n, 0, dy);

export function buildTrack() {
  const segs = [];
  straight(segs, 22);                 // start / finish straight
  curveRoad(segs, 30, 2.2, 8);        // lantern bend, climbing
  hill(segs, 22, -14);                // market dip
  curveRoad(segs, 34, -3.4, 4);       // hairpin left
  straight(segs, 16);
  curveRoad(segs, 26, 4.6, 16);       // switchback right, steep
  hill(segs, 20, -20);                // plunge to the harbour
  curveRoad(segs, 30, -2.0, 0);       // harbour sweep (shortcut zone)
  straight(segs, 18);
  curveRoad(segs, 36, 3.2, 10);       // festival esses
  curveRoad(segs, 30, -4.2, -6);      // final left sweeper
  hill(segs, 16, 6);
  straight(segs, 14);                 // run to the line
  // close the loop back to y=0
  const dy = -lastY(segs) / SEG_LEN;
  addRoad(segs, 12, 12, 12, 0.8, dy);

  const total = segs.length;
  const trackLength = total * SEG_LEN;

  // roadside dressing: lantern poles every few segments, stalls, palms, signs
  for (let i = 0; i < total; i++) {
    const s = segs[i];
    if (i % 4 === 0) {
      s.sprites.push({ kind: 'lantern', offset: -1.55, hue: (i * 37) % 360 });
      s.sprites.push({ kind: 'lantern', offset: 1.55, hue: (i * 53 + 120) % 360 });
    }
    if (i % 17 === 5) s.sprites.push({ kind: 'stall', offset: -2.6, hue: (i * 29) % 360 });
    if (i % 23 === 11) s.sprites.push({ kind: 'stall', offset: 2.7, hue: (i * 41 + 80) % 360 });
    if (i % 9 === 3) s.sprites.push({ kind: 'palm', offset: i % 18 === 3 ? -2.1 : 2.15, hue: 0 });
    if (i % 31 === 7) s.sprites.push({ kind: 'banner', offset: 0, hue: (i * 61) % 360 });
  }
  // start gantry + grid paint zone
  segs[2].sprites.push({ kind: 'gantry', offset: 0, hue: 0 });
  segs[3].startLine = true;

  // item-box rows: five glowing crates across the road, respawning
  for (const at of [46, 128, 214, 318, 402]) {
    const s = segs[at % total];
    for (const lane of [-0.72, -0.36, 0, 0.36, 0.72]) s.boxes.push({ lane, taken: 0 });
  }
  // boost pads on corner exits
  for (const at of [96, 176, 268, 366, 448]) {
    segs[at % total].pads.push({ lane: at % 2 ? -0.42 : 0.42 });
  }
  // Lantern Alley shortcut: harbour sweep, right-hand glowing lane.
  // Riding it (playerX > 0.5) is narrower and off-camber, but the alley
  // cuts the corner: progress counts 35% faster and orbs refill boost.
  const alleyStart = Math.floor(total * 0.52);
  for (let i = alleyStart; i < alleyStart + 42 && i < total; i++) {
    segs[i].alley = true;
    if (i % 3 === 0) segs[i].sprites.push({ kind: 'orb', offset: 0.78, hue: 45 });
  }
  segs[alleyStart - 2].sprites.push({ kind: 'alleySign', offset: 1.9, hue: 45 });

  return { segments: segs, trackLength, alleyStart };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  return track.segments[Math.floor(z / SEG_LEN) % n];
}
export const wrapZ = (track, z) => ((z % track.trackLength) + track.trackLength) % track.trackLength;
