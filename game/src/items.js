// items.js — pickup crates and the comeback item table.
// Trailing racers roll stronger items; the leader mostly gets defence.
export const ITEMS = {
  chili:  { label: 'CHILI BOOST', icon: '🌶', blurb: 'Fiery speed burst' },
  bubble: { label: 'BUBBLE SHIELD', icon: '🫧', blurb: 'Blocks one hit' },
  peel:   { label: 'DURIAN PEEL', icon: '🍈', blurb: 'Drop it behind you' },
  lantern:{ label: 'SEEKER LANTERN', icon: '🏮', blurb: 'Slows the kart ahead' },
  triple: { label: 'TRIPLE CHILI', icon: '🔥', blurb: 'Three boosts in a row' },
};

export function rollItem(position, fieldSize, rand = Math.random) {
  const behind = (position - 1) / Math.max(1, fieldSize - 1); // 0 leader → 1 last
  const roll = rand();
  if (behind > 0.7 && roll < 0.34) return 'triple';
  if (behind > 0.45 && roll < 0.55) return 'lantern';
  if (roll < 0.38) return 'chili';
  if (roll < 0.62) return 'bubble';
  if (roll < 0.86) return 'peel';
  return behind > 0.3 ? 'lantern' : 'chili';
}
