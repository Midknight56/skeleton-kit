import { describe, expect, it } from 'vitest';
import { describe as say, earlierJumpTick, firstJump, jumpWindow, originalInputs, play, scenario, sceneState, widenedCourse, courseOf } from './jump-compare';

// Spec jump-compare. Every number comes from the real runner rules and the committed proof file of r01.
describe('jump compare logic', () => {
  it('widens only the tile before the first gap', () => {
    const before = courseOf('original').ground;
    const after = widenedCourse().ground;
    expect(after.length).toBe(before.length);
    expect([...after].filter((c, i) => c !== before[i])).toHaveLength(1);
    expect(before.indexOf('.')).toBe(22);
    expect(after.slice(21, 23)).toBe('..');
  });

  it('the original inputs win the original course at 687 and the first jump is at 252', () => {
    const inputs = originalInputs();
    expect(firstJump(inputs)).toBe(252);
    const run = play('original', inputs);
    expect(run.phase).toBe('won');
    expect(run.endTick).toBe(687);
  });

  it('the original inputs lose the widened course at tick 241, before the old jump', () => {
    const run = play('widened', originalInputs());
    expect(run.phase).toBe('lost');
    expect(run.endTick).toBe(241);
  });

  it('the earlier jump at tick 235 wins the widened course at 687', () => {
    expect(earlierJumpTick()).toBe(235);
    const s = scenario('widened', 'earlier');
    expect(s.jumpTick).toBe(235);
    expect(s.run.phase).toBe('won');
    expect(s.run.endTick).toBe(687);
  });

  it('counts 22 good frames before and 10 after with obstacleWindows', () => {
    const before = jumpWindow('original', originalInputs());
    const after = jumpWindow('widened', scenario('widened', 'earlier').inputs);
    expect(before.frames).toBe(22);
    expect(after.frames).toBe(10);
    expect(after.goodTicks).toContain(235);
    expect(before.seconds).toBeCloseTo(22 / 60);
  });

  it('describes a lost state in words', () => {
    const run = play('widened', originalInputs());
    expect(say(sceneState(run, 300), 252)).toMatch(/^Tick 241: fell into the gap, run lost; jump at tick 252 not yet taken\.$/);
  });
});
