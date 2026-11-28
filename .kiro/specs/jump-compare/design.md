# Design

- `site/jump-compare.ts` holds the logic. It imports the committed `proofs/runner/r01.json`, the runner def, `courses.json` and `obstacleWindows`. It widens the tile before the first gap, plays inputs with `def.step`, and picks the earlier jump from the original window ticks that win the widened course (about 20 short runs, on the first press only). The middle of those ticks is used.
- `site/jump-compare-ui.ts` paints states with `paintSvg` and the runner theme sprites, and writes the text.
- Known values on the shipped data: first jump at tick 252, original wins at 687, widened loses at 241, jump at 235 wins at 687, window 22 frames before and 10 after. The widened window is ticks 231 to 240.
- The earlier jump is not the earliest winning tick (231). It is the middle one, 235.
