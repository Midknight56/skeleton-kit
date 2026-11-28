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

export function setupJumpCompare(root: ParentNode = document): void {
  const q = <T extends HTMLElement>(name: string): T | null => root.querySelector<T>(`[data-jump="${name}"]`);
  const widen = q<HTMLButtonElement>('widen');
  const reset = q<HTMLButtonElement>('reset');
  const play = q<HTMLButtonElement>('play');
  const back = q<HTMLButtonElement>('back');
  const step = q<HTMLButtonElement>('step');
  const restart = q<HTMLButtonElement>('restart');
  const range = q<HTMLInputElement>('range');
  const status = q('status');
  const tolerance = q('tolerance');
  if (!widen || !reset || !play || !back || !step || !restart || !range || !status || !tolerance) return;

  const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let course: CourseKind = 'original';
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
      const first = scenario('original', 'old');
      const preview = sceneState(first.run, VIEW_FROM);
      scene.hidden = false;
      scene.innerHTML = paintSvg(makeRunnerDef([courseOf('original')]).view(preview, VIEWPORT), { sprites: runnerTheme.sprites });
      title.textContent = 'Earlier jump';
      text.textContent = 'Press "Widen the first gap" to see it.';
      delete text.dataset.phase;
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
    const was = `${seconds(before!.frames)} (${before!.frames} frames)`;
    const now = after ? `${seconds(after.frames)} (${after.frames} frames)` : null;
    tolerance.textContent = now
      ? `${was} before, ${now} after. The gap is one tile wider, so fewer frames work.`
      : `${was} before. Widen the first gap to see the time after.`;
    q('before-value')!.textContent = was;
    q('after-value')!.textContent = now ?? '\u2013';
  };

  const say = (message: string): void => {
    status.textContent = message;
  };

  const refresh = (): void => {
    widen.disabled = course === 'widened';
    widen.setAttribute('aria-pressed', String(course === 'widened'));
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
    left = scenario('widened', 'old');
    right = scenario('widened', 'earlier');
    after = jumpWindow('widened', right.inputs);
    say(`The first gap is one tile wider. The old jump at tick ${left.jumpTick} ${outcome(left)}. The earlier jump at tick ${right.jumpTick} ${outcome(right)}. A jump now clears the gap in ${after.frames} frames, down from ${before!.frames}.`);
    begin();
  });

  reset.addEventListener('click', () => {
    course = 'original';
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
