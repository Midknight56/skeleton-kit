# Implementation Plan

- [x] 1. Logic and page in `site/` with tests `site/jump-compare.test.ts` and `site/jump-compare-ui.test.ts`.
- [x] 2. Browser test `e2e/jump-compare.e2e.ts`.
- [x] 3. Close-out: one press on "Widen the first gap" plays both panels, the "Show the earlier jump" button is removed, the right panel shows the first frame before any press, and the numbers read "Time window for a winning jump" with seconds and frames. Tests in `site/jump-compare-ui.test.ts` and `e2e/jump-compare.e2e.ts` updated.
- [x] 4. Report: clicking the slider track while the comparison plays pauses it at the chosen tick. Browser test added in `e2e/jump-compare.e2e.ts`. It passed with no code change, so no fault was reproduced (see the log row).
