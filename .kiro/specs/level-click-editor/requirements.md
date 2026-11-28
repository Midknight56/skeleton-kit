# Requirements

The level comparison on the landing page (spec `level-edit-compare`) gets a click editor.

1. A player edits the copy by pressing squares. A palette of labelled tiles (empty, hedge, web, flower, moth, lantern 1 to 5) picks the tile. Pointer, touch, and keyboard (arrow keys, Home, End, Enter, Space) all place it.
2. Every square has an accessible name with its row, column and tile. A changed square also names the tile on the other board.
3. A square that differs from the original is marked on both boards with a dashed outline and the sign ≠, and listed in one sentence. Colour is never the only sign.
4. Each board shows a large `Won` or `Not won` for the same saved moves. The label comes from the last frame of a real session, never from a middle frame.
5. The search of the whole edited board stays a separate block with its own heading.
6. Stepping announces "Frame view, move N of M. This is one frame, not the final result" and repeats the final results.
7. A half way edit that is not a valid level keeps its tiles and text, shows the reason, and gives the edited board `No result` and a notice that the scene shows the last valid edit.
8. The text box stays under "Advanced: edit as text" and equals the tiles. Restore, Example, Export and Import stay usable.
9. One short link from the section `#compare` leads to the Broom Runner jump check.
10. Boards, palette and controls work at 360 px and on desktop, and with reduced motion. No engine data, rule or file format changes.
