# lantern-loop-kart-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/akbar9696/lantern-loop-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/akbar9696/lantern-loop-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Loop Grand Prix** — a sunset kart racer through a lantern festival:
8 karts on a staggered grid, 3 laps of hairpins, hills and harbour sweepers,
drift-charged boosts, ?-crate items that favour whoever is behind (chili
boost, bubble shield, durian peel, seeker lantern, triple chili), boost pads,
and the glowing Lantern Alley shortcut for drivers brave enough to ride the
right-hand lane. Live standings, minimap, lap counter and a confetti finish.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no build step.

- **↑ / W** accelerate · **↓ / S** brake · **← → / A D / mouse** steer
- **Shift / Space** drift — release to spend the charge as a boost
- **E / click** use item · **P** pause · **R** restart

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in bundle check
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
