// karts.js — the eight racers: names, colours, AI pace and rubber-banding.
export const RACERS = [
  { name: 'YOU',        body: '#ff4757', trim: '#ffd32a', helmet: '#ffffff', skill: 1.0 },
  { name: 'Mango',      body: '#ffa502', trim: '#2f3542', helmet: '#ff6b81', skill: 0.965 },
  { name: 'Basil',      body: '#2ed573', trim: '#ffffff', helmet: '#1e90ff', skill: 0.95 },
  { name: 'Indigo',     body: '#5352ed', trim: '#ffa502', helmet: '#ffffff', skill: 0.975 },
  { name: 'Papaya',     body: '#ff7f50', trim: '#3742fa', helmet: '#2ed573', skill: 0.94 },
  { name: 'Orchid',     body: '#eccc68', trim: '#e84118', helmet: '#5352ed', skill: 0.955 },
  { name: 'Teal',       body: '#1abc9c', trim: '#f5f6fa', helmet: '#e84118', skill: 0.93 },
  { name: 'Plum',       body: '#a55eea', trim: '#fed330', helmet: '#20bf6b', skill: 0.945 },
];

export function makeRacers() {
  return RACERS.map((r, i) => ({
    ...r,
    isPlayer: i === 0,
    // staggered grid: player starts last, pole sitter furthest ahead
    distance: i === 0 ? 0 : (8 - i) * 1400,
    lane: i === 0 ? 0 : (i % 2 ? -0.45 : 0.45),
    laneTarget: 0, speed: 0, spin: 0, shield: 0, boost: 0,
    finished: 0, wobble: Math.random() * Math.PI * 2,
  }));
}

// AI pace: skill, curve caution, and gentle rubber-banding so the pack
// stays in sight — leaders ease a touch, trailers get a comeback tow.
export function aiTargetSpeed(racer, playerDistance, curveAhead, maxSpeed) {
  const gap = racer.distance - playerDistance;
  let pace = racer.skill;
  if (gap > 26000) pace -= 0.045;
  if (gap < -26000) pace += 0.05;
  pace -= Math.min(0.16, Math.abs(curveAhead) * 0.028);
  return maxSpeed * pace;
}

export function raceStandings(racers) {
  return [...racers].sort((a, b) =>
    (b.finished ? 1e12 - b.finished : b.distance) - (a.finished ? 1e12 - a.finished : a.distance));
}
export const playerPosition = (racers) =>
  raceStandings(racers).findIndex((r) => r.isPlayer) + 1;
