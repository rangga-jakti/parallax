# PARALLAX

Two views, a handful of lies, and one of them drifts: a spot-the-difference
game where one mutation in every level sits on the wrong depth layer and
slides against its twin as your cursor moves.

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/rangga-jakti/parallax/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/rangga-jakti/parallax/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

An original browser game on one 1280x480 canvas: 4 hand-drawn vector biomes
(night market, dusk harbor, pine cabin, oasis), 12 levels, 5 to 10
mutations per level drawn from 40 registered scene-graph mutations
(emissive, hue shift, node omit, mirror pose, and one depth-diff each).
No libraries, no network, no external assets: hand-written JavaScript,
canvas art and a WebAudio synth.

## How to play

Serve the game and open it in desktop Chrome:

```
node serve.ts
```

Then open http://localhost:8080. `?seed=` picks the mutation draw.
`?shot=market|harbor|forest|oasis` stages a deterministic screenshot scene
through the same state a player reaches.

Click a difference on either panel. The synchronized dual-reticle loupe
magnifies both panels at the same scene coordinates, so you compare texture
against texture. Found differences ring in gold on both panels, the big
counter tracks how many remain, misses cost 5 seconds and break your combo,
and hints pulse the neighbourhood of a hidden difference for 150 points.
Watch for the depth-diff: it drifts as your cursor moves.

## Controls

- Mouse: move the loupe, click to mark a difference
- Arrow keys: move the reticle, Tab swaps panel, Enter marks
- H: hint, L: loupe on/off, R: restart level

## Layout

- `game/` the playable static game (`index.html`, `src/main.js`,
  `src/scenes.js`, `src/audio.js`)
- `main.ts` hands the game in: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` four real renders, one active frame per biome
