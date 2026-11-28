// The page part of the jump comparison. It reads and writes only the section marked data-jump="root".
// The boards are painted from real runner states. With reduced motion the replay does not run by itself.
import { paintSvg, type Viewport } from '@kit/core';
import { makeRunnerDef } from '../apps/runner/src/def';
import { runnerTheme } from '../apps/runner/theme';
import {
  VIEW_FROM,
  VIEW_TO,
  courseOf,
  describe,
  jumpWindow,
  originalInputs,
  scenario,
  sceneState,
  type CourseKind,
  type Scenario,
  type Window,
} from './jump-compare';

const VIEWPORT: Viewport = { width: 420, height: 300, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
const TICK_MS = 60;

const seconds = (frames: number): string => `${(frames / 60).toFixed(2)} s`;
const frames = (window: Window): string => `${window.frames} frames (${seconds(window.frames)})`;

export function setupJumpCompare(root: ParentNode = document): void {
  const q = <T extends HTMLElement>(name: string): T | null => root.querySelector<T>(`[data-jump="${name}"]`);
  const widen = q<HTMLButtonElement>('widen');
  const earlier = q<HTMLButtonElement>('earlier');
  const reset = q<HTMLButtonElement>('reset');
  const play = q<HTMLButtonElement>('play');
  const back = q<HTMLButtonElement>('back');
  const step = q<HTMLButtonElement>('step');
  const restart = q<HTMLButtonElement>('restart');
  const range = q<HTMLInputElement>('range');
  const status = q('status');
  const tolerance = q('tolerance');
  if (!widen || !earlier || !reset || !play || !back || !step || !restart || !range || !status || !tolerance) return;

  const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let course: CourseKind = 'original';
  let corrected = false;
  let tick = VIEW_FROM;
  let timer: ReturnType<typeof setInterval> | null = null;
  let left: Scenario = scenario('original', 'old');
  let right: Scenario | null = null;
  let before: Window | null = null;
  let after: Window | null = null;

  range.min = String(VIEW_FROM);
  range.max = String(VIEW_TO);

  const stop = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    play.textContent = 'Play';
    play.setAttribute('aria-pressed', 'false');
  };

  const paint = (side: 'left' | 'right', s: Scenario | null): void => {
    const scene = q(`${side}-scene`)!;
    const text = q(`${side}-text`)!;
    const title = q(`${side}-title`)!;
    if (s === null) {
      scene.replaceChildren();
      scene.hidden = true;
      title.textContent = 'Earlier jump';
      text.textContent = course === 'widened' ? 'Not shown yet. Press "Show the earlier jump".' : 'Widen the gap first.';
      return;
    }
    const state = sceneState(s.run, tick);
    const def = makeRunnerDef([courseOf(s.course)]);
    scene.hidden = false;
    scene.innerHTML = paintSvg(def.view(state, VIEWPORT), { sprites: runnerTheme.sprites });
    title.textContent = `${s.jump === 'old' ? 'Old jump' : 'Earlier jump'} at tick ${s.jumpTick}`;
    text.textContent = describe(state, s.jumpTick);
    text.dataset.phase = state.phase;
  };

  const showTick = (): void => {
    range.value = String(tick);
    range.setAttribute('aria-valuetext', `tick ${tick}`);
    paint('left', left);
    paint('right', right);
    q('tick')!.textContent = `Tick ${tick} of ${VIEW_TO}`;
  };

  const showNumbers = (): void => {
    const lines = [`Before: ${before ? frames(before) : ''} of different ticks in which a jump clears the gap.`];
    lines.push(
      after
        ? `After (gap one tile wider, earlier jump): ${frames(after)}. The window shrank by ${before!.frames - after.frames} frames, from ${seconds(before!.frames)} to ${seconds(after.frames)}.`
        : course === 'widened'
          ? 'After: shown when you press "Show the earlier jump".'
          : 'After: widen the gap to see it.',
    );
    tolerance.textContent = lines.join(' ');
    q('before-value')!.textContent = before ? String(before.frames) : '';
    q('after-value')!.textContent = after ? String(after.frames) : '–';
  };

  const say = (message: string): void => {
    status.textContent = message;
  };

  const refresh = (): void => {
    earlier.disabled = course !== 'widened' || corrected;
    widen.disabled = course === 'widened';
    widen.setAttribute('aria-pressed', String(course === 'widened'));
    earlier.setAttribute('aria-pressed', String(corrected));
    showNumbers();
    showTick();
  };

  const begin = (): void => {
    stop();
    tick = VIEW_FROM;
    refresh();
    if (!reduced()) run();
    else showEnd();
  };

  // With reduced motion the replay does not move by itself. Play jumps to the last tick that matters.
  const showEnd = (): void => {
    tick = VIEW_TO;
    refresh();
  };

  const run = (): void => {
    if (reduced()) {
      showEnd();
      return;
    }
    if (tick >= VIEW_TO) tick = VIEW_FROM;
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => {
      tick += 1;
      showTick();
      if (tick >= VIEW_TO) stop();
    }, TICK_MS);
    showTick();
  };

  const outcome = (s: Scenario): string => (s.run.phase === 'won' ? `wins at tick ${s.run.endTick}` : `loses at tick ${s.run.endTick}`);

  widen.addEventListener('click', () => {
    course = 'widened';
    corrected = false;
    after = null;
    left = scenario('widened', 'old');
    right = null;
    say(`The first gap is one tile wider toward the player. The original inputs, with the jump at tick ${left.jumpTick}, ${outcome(left)}.`);
    begin();
  });

  earlier.addEventListener('click', () => {
    if (course !== 'widened') return;
    corrected = true;
    right = scenario('widened', 'earlier');
    after = jumpWindow('widened', right.inputs);
    say(`The jump moved from tick ${left.jumpTick} to tick ${right.jumpTick}. On the widened course it ${outcome(right)}. A jump now clears the gap in ${after.frames} different frames, down from ${before!.frames}.`);
    begin();
  });

  reset.addEventListener('click', () => {
    course = 'original';
    corrected = false;
    after = null;
    left = scenario('original', 'old');
    right = null;
    say(`Reset. The original course and inputs ${outcome(left)}.`);
    begin();
  });

  play.addEventListener('click', () => {
    if (timer !== null) stop();
    else run();
  });
  step.addEventListener('click', () => {
    stop();
    tick = Math.min(VIEW_TO, tick + 1);
    showTick();
  });
  back.addEventListener('click', () => {
    stop();
    tick = Math.max(VIEW_FROM, tick - 1);
    showTick();
  });
  restart.addEventListener('click', () => {
    stop();
    tick = VIEW_FROM;
    showTick();
  });
  range.addEventListener('input', () => {
    stop();
    tick = Math.min(VIEW_TO, Math.max(VIEW_FROM, Number(range.value)));
    showTick();
  });

  // The first view: the original course, the original inputs, and the real window of the first gap.
  before = jumpWindow('original', originalInputs());
  say(`Original course: the proof inputs jump at tick ${left.jumpTick} and ${outcome(left)}.`);
  stop();
  tick = VIEW_FROM;
  refresh();
  // The earlier tick is computed on the first press only, so page load runs no search.
}
