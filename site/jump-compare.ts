// The jump comparison of the landing page. It widens the first gap of the shipped runner course r01 by one
// tile toward the player, plays the winning inputs of the committed proof file on both courses with the real
// rules of the runner, and counts the good jump frames with the real obstacleWindows. It does no full course
// search and no request. The earlier jump is derived from the committed proof, not typed in.
import type { Json } from '@kit/core';
import { makeRunnerDef } from '../apps/runner/src/def';
import coursesJson from '../apps/runner/src/levels/courses.json';
import { obstacleWindows, obstaclesOf } from '../apps/runner/src/proof';
import type { RawCourse, RunnerState } from '../apps/runner/src/rules/state';
import proofJson from '../proofs/runner/r01.json';

export const LEVEL = 'r01';
export const TPS = 60;
/** The replay shows ticks from here, a few seconds before the gap. */
export const VIEW_FROM = 220;
export const VIEW_TO = 300;

export type CourseKind = 'original' | 'widened';
export type JumpKind = 'old' | 'earlier';

const shipped = (coursesJson as RawCourse[]).find((course) => course.id === LEVEL)!;

/** Expands "none*252" and "jump" entries of a proof file into one action per tick. */
export function expandActions(compact: string[]): string[] {
  const out: string[] = [];
  for (const entry of compact) {
    const match = /^(.+)\*(\d+)$/.exec(entry);
    if (match) for (let i = 0; i < Number(match[2]); i++) out.push(match[1]!);
    else out.push(entry);
  }
  return out;
}

/** The winning inputs of the committed proof file of r01, one per tick. */
export const originalInputs = (): string[] => expandActions((proofJson as { replay: { actions: string[] } }).replay.actions);

/** The tick of the first jump of a list of inputs. */
export const firstJump = (inputs: string[]): number => inputs.indexOf('jump');

/** The course with the first gap one tile wider on the side of the player. Other rows are unchanged. */
export function widenedCourse(course: RawCourse = shipped): RawCourse {
  const gap = obstaclesOf(course.ground)[0]!;
  const column = gap.first - 1;
  if (column < 1 || course.ground.charAt(column) !== '_') throw new Error('The tile before the first gap is not plain ground.');
  return { ...course, ground: `${course.ground.slice(0, column)}.${course.ground.slice(column + 1)}` };
}

const defFor = (kind: CourseKind) => makeRunnerDef([kind === 'widened' ? widenedCourse() : shipped]);

export const courseOf = (kind: CourseKind): RawCourse => (kind === 'widened' ? widenedCourse() : shipped);

/** Moves the first jump to another tick. Every other input stays. */
export function withJumpAt(inputs: string[], tick: number): string[] {
  const out = inputs.slice();
  out[firstJump(inputs)] = 'none';
  out[tick] = 'jump';
  return out;
}

export interface Run {
  /** states[t] is the state after t inputs. It stops when the run ends. */
  states: RunnerState[];
  phase: RunnerState['phase'];
  /** The tick at which the run ended. */
  endTick: number;
}

/** Plays inputs on a course with the real step function. */
export function play(kind: CourseKind, inputs: string[]): Run {
  const def = defFor(kind);
  let state = def.init(LEVEL, 1);
  const states: RunnerState[] = [state];
  for (const text of inputs) {
    if (state.phase !== 'playing') break;
    const action = def.decodeAction(text);
    if (action === null) throw new Error(`Unknown input "${text}".`);
    state = def.step(state, action);
    states.push(state);
  }
  return { states, phase: state.phase, endTick: state.tick };
}

export interface Window {
  /** The number of different ticks from which a jump clears the first gap. */
  frames: number;
  seconds: number;
  goodTicks: number[];
}

/** The real obstacleWindows of the first obstacle, for inputs that win the course. */
export function jumpWindow(kind: CourseKind, winningInputs: string[]): Window {
  const first = obstacleWindows(defFor(kind) as never, LEVEL, winningInputs)[0]!;
  return { frames: first.window, seconds: first.window / TPS, goodTicks: first.goodTicks };
}

export interface Scenario {
  course: CourseKind;
  jump: JumpKind;
  inputs: string[];
  run: Run;
  jumpTick: number;
}

/** Everything one panel needs. The earlier jump is the first tick before the old one that still wins the whole course. */
export function scenario(course: CourseKind, jump: JumpKind): Scenario {
  const original = originalInputs();
  const inputs = jump === 'old' ? original : withJumpAt(original, earlierJumpTick());
  return { course, jump, inputs, run: play(course, inputs), jumpTick: firstJump(inputs) };
}

let cached: number | undefined;

/**
 * The corrected jump tick. It is the middle of the ticks of the window of the original course that win the widened course, taken from the real windows and then confirmed by playing the
 * whole course. It tries at most a few dozen starts, never the whole course.
 */
export function earlierJumpTick(): number {
  if (cached !== undefined) return cached;
  const original = originalInputs();
  const base = firstJump(original);
  const window = jumpWindow('original', original);
  // Candidates before the old jump. Each is played on the widened course, which costs about 20 short runs.
  const winning = window.goodTicks.filter((tick) => tick < base && play('widened', withJumpAt(original, tick)).phase === 'won');
  if (winning.length > 0) {
    // The middle of the winning ticks leaves the most room on both sides.
    cached = winning[Math.floor((winning.length - 1) / 2)]!;
    return cached;
  }
  throw new Error('No earlier jump wins the widened course.');
}

/** A plain sentence for a state, the textual equivalent of the picture. */
export function describe(state: RunnerState, jumpTick: number): string {
  const where = state.phase === 'lost' ? (state.reason === 'fell' ? 'fell into the gap, run lost' : 'hit an obstacle, run lost') : state.phase === 'won' ? 'reached the gate, run won' : state.onGround ? 'on the ground' : 'in the air';
  const jump = state.tick <= jumpTick ? `jump at tick ${jumpTick} not yet taken` : `jump taken at tick ${jumpTick}`;
  return `Tick ${state.tick}: ${where}; ${jump}.`;
}

export const sceneState = (run: Run, tick: number): RunnerState => run.states[Math.min(tick, run.states.length - 1)]!;

export type { Json };
