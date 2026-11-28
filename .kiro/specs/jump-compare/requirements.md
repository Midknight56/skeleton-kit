# Requirements

- The landing page has a section at `#jump-compare` and a link to it in the page nav.
- A judge widens the first gap of r01 by one tile toward the player, replays the original proof inputs on both courses, and sees the old jump lose at the widened gap.
- A judge then sees an earlier jump that wins the widened course, beside the old jump, in a short replay of ticks 220 to 300 with play, back, step, scrub and replay from start, and a Reset.
- The tolerance is the number of different ticks in which a jump clears the gap, from the real `obstacleWindows`, with seconds.
- Every state is played by the real runner rules. No count is typed in. No request is made. Page load runs no search.
- Text states each outcome. With reduced motion the replay does not move by itself.
