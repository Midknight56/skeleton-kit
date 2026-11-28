# Design

- `site/level-compare.ts` (pure): `PALETTE`, `setSquare`, `changedSquares`, `changeWords`, `routeOutcome`, and `Comparison.outcomes`. The saved file format is unchanged.
- `site/level-compare-editor.ts` (DOM): `createTileGrid` draws a `role="grid"` of buttons (edited) or spans (original) with a roving tab stop, and `createPalette` draws radio buttons.
- `site/level-compare-ui.ts`: a draft of rows is kept apart from the last valid comparison. Each press sets the draft, writes the text box, and compares at once when the draft passes `checkLevel`. Otherwise it shows the problems and marks the edited result `No result`.
- `site/index.html`: the section adds the palette, result boxes, the step status, the search block, and the advanced fold, plus the link `#jump-compare`. Tiles are 52 px, so 5 columns fit at 360 px; a wider grid scrolls inside its own box.
