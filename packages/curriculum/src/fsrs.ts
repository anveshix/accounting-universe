/**
 * FSRS-6 memory model (Free Spaced Repetition Scheduler), long-term mode — WHEN a skill should come back for revision.
 *
 * Written from the published algorithm (open-spaced-repetition, "The Algorithm", FSRS-6) with its default 21 weights.
 * Settings: desired retention 0.9, no short-term (same-day) steps, no fuzz — so the schedule is deterministic and can be
 * derived from the stored attempts alone. `test/fsrs.test.ts` checks every number against reference schedules produced by
 * the reference implementation `ts-fsrs` 6.0.1 (MIT) with the same settings; that package is NOT a dependency.
 *
 * Grades: 1 Again · 2 Hard · 3 Good · 4 Easy. This app never awards Easy (students do not self-rate; see `fsrsGrade`).
 * No money is involved: these are days and probabilities only.
 */
export type FsrsGrade = 1 | 2 | 3 | 4;
export interface MemoryState {
  /** Days until recall probability falls to 90 %. */
  readonly stability: number;
  /** 1 (easy) … 10 (hard). */
  readonly difficulty: number;
}

export const FSRS6_WEIGHTS: readonly number[] = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
export const DESIRED_RETENTION = 0.9;
export const MAX_INTERVAL_DAYS = 36500;
const S_MIN = 0.001,
  S_MAX = 36500;

const w = FSRS6_WEIGHTS;
const DECAY = -w[20]!;
const FACTOR = round8(Math.pow(0.9, 1 / DECAY) - 1);
function round8(x: number): number {
  return Math.round(x * 1e8) / 1e8;
}
const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

/** Probability of recalling after `days` with stability `s`. */
export function retrievability(days: number, s: number): number {
  return round8(Math.pow(1 + (FACTOR * days) / s, DECAY));
}

const initDifficulty = (g: FsrsGrade) => round8(w[4]! - Math.exp((g - 1) * w[5]!) + 1);

/** The memory state after one review `days` after the previous one (`prev` null for the first review). */
export function fsrsStep(prev: MemoryState | null, days: number, g: FsrsGrade): MemoryState {
  if (!prev) return { difficulty: clamp(initDifficulty(g), 1, 10), stability: clamp(w[g - 1]!, S_MIN, S_MAX) };
  const { difficulty: d, stability: s } = prev;
  const r = retrievability(days, s);
  let stability: number;
  if (g === 1) {
    const forget = round8(clamp(w[11]! * Math.pow(d, -w[12]!) * (Math.pow(s + 1, w[13]!) - 1) * Math.exp((1 - r) * w[14]!), S_MIN, S_MAX));
    stability = clamp(s, S_MIN, forget); // a lapse never raises stability
  } else {
    const hard = g === 2 ? w[15]! : 1,
      easy = g === 4 ? w[16]! : 1;
    stability = round8(clamp(s * (1 + Math.exp(w[8]!) * (11 - d) * Math.pow(s, -w[9]!) * (Math.exp((1 - r) * w[10]!) - 1) * hard * easy), S_MIN, S_MAX));
  }
  const damped = d + round8((-w[6]! * (g - 3) * (10 - d)) / 9);
  const difficulty = clamp(round8(w[7]! * initDifficulty(4) + (1 - w[7]!) * damped), 1, 10);
  return { difficulty, stability };
}

/** Whole days until the next review for this stability (at 90 % retention this is the stability, rounded, at least 1). */
export function fsrsInterval(s: number): number {
  return Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round((s / FACTOR) * (Math.pow(DESIRED_RETENTION, 1 / DECAY) - 1))));
}
