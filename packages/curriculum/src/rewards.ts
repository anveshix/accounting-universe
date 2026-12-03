/**
 * Rewards: XP, levels, streaks, daily goal, badges. Pure and DERIVED from the stored attempts + seen events (nothing extra
 * is stored, so it can never drift from real work). XP is earned for effort and correctness, never for time spent or clicks.
 */
import type { Attempt, Seen } from './progress';
import { QUEST_XP, questsFor, type Quest } from './quests';
import { RUN_LAB, RUN_XP } from './run';
import { BOSS_XP, bossRecords, settleVoucher } from './bonus';

export const DAILY_GOAL_XP = 30;
const MODE_HALVES = { BEGINNER: 2, PRACTICE: 3, BOARD: 4 } as const;   // x1, x1.5, x2 in halves: integer maths only
/** Opening a page earns nothing (it used to pay 5 XP and extend the streak: 54 study pages = 270 XP for scrolling). Only answers do. */
export const XP_FIRST_SEEN = 0, XP_PERFECT = 5, XP_COMEBACK = 10, HINT_COST = 2;
/** Each visual-simulator challenge solved (a `sim:<id>` seen event with tab 'example') earns this once. */
export const XP_SIM_SOLVED = 10;
/** Combo: consecutive fully-right answers, each within COMBO_GAP_MS of the previous one. Each answer after the first adds +1 XP per step, capped. A wrong or partial answer (or a long pause) resets it; it never takes XP away. */
export const COMBO_GAP_MS = 15 * 60_000, COMBO_CAP = 5;
/** Streak freeze: every 7 days in a row earns one (max FREEZE_MAX banked). A single missed day is then covered automatically. */
export const FREEZE_EVERY = 7, FREEZE_MAX = 2;
/** How many simulator challenges unlock the Visual Thinker badge. */
export const SIM_BADGE_AT = 5;

/** XP for one attempt, given the attempts before it. */
export function attemptXp(a: Attempt, before: readonly Attempt[]): { xp: number; comeback: boolean } {
  const frac = a.outOf === 0 ? 0 : Math.floor((20 * a.marks) / a.outOf);
  const mult = Math.floor((frac * MODE_HALVES[a.mode]) / 2);
  const hintCost = Math.min(mult, a.hintsUsed * HINT_COST);
  const full = a.marks === a.outOf && a.outOf > 0;
  const prev = [...before].reverse().find(b => b.skill === a.skill);
  const comeback = full && !!prev && prev.mistakes.length > 0;
  return { xp: mult - hintCost + (full && a.hintsUsed === 0 ? XP_PERFECT : 0) + (comeback ? XP_COMEBACK : 0), comeback };
}

export interface DayXp { readonly day: string; readonly xp: number }
/** Local calendar day key YYYY-MM-DD for a timestamp; `tzOffsetMin` is minutes EAST of UTC (IST = 330). */
export function dayKey(t: number, tzOffsetMin: number): string { return new Date(t + tzOffsetMin * 60000).toISOString().slice(0, 10); }
const dayNum = (k: string) => Math.floor(Date.parse(k + 'T00:00:00Z') / 86400000);

export interface LevelInfo { readonly level: number; readonly into: number; readonly span: number; readonly title: string }
export const xpForLevel = (l: number) => 25 * l * (l - 1);            // L1 0, L2 50, L3 150, L4 300 ...
const TITLES = ['Apprentice', 'Bookkeeper', 'Ledger Keeper', 'Accountant', 'Auditor', 'Chartered Mind'];
export function levelOf(xp: number): LevelInfo {
  let l = 1; while (xpForLevel(l + 1) <= xp) l++;
  return { level: l, into: xp - xpForLevel(l), span: xpForLevel(l + 1) - xpForLevel(l), title: TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 3))]! };
}

export interface BadgeDef { readonly id: string; readonly title: string; readonly how: string; readonly icon: string }
export const BADGES: readonly BadgeDef[] = [
  { id: 'first-entry', title: 'First Entry', how: 'Complete your first practice question', icon: '✍️' },
  { id: 'perfect-5', title: 'Perfect Five', how: 'Score full marks, no hints, 5 times', icon: '🎯' },
  { id: 'comeback', title: 'Comeback', how: 'Get a skill right after getting it wrong', icon: '🔁' },
  { id: 'streak-3', title: 'On a Roll', how: 'Learn 3 days in a row', icon: '🔥' },
  { id: 'streak-7', title: 'Week Warrior', how: 'Learn 7 days in a row', icon: '🏆' },
  { id: 'explorer', title: 'Explorer', how: 'Open 10 different labs or cards', icon: '🧭' },
  { id: 'hint-free-10', title: 'Own Brain', how: '10 attempts with no hints and at least half the marks', icon: '🧠' },
  { id: 'master', title: 'Board Ready', how: 'Reach level 5 on any topic', icon: '🎓' },
  { id: 'visual-thinker', title: 'Visual Thinker', how: `Solve ${SIM_BADGE_AT} visual-simulator challenges (chapter-wise “show me” pages)`, icon: '🔭' },
];

export interface Rewards {
  readonly xp: number; readonly level: LevelInfo; readonly streak: number; readonly bestStreak: number;
  readonly today: number; readonly goalMet: boolean; readonly days: readonly DayXp[]; readonly badges: readonly string[];
  /** Distinct visual-simulator challenges solved (drives the gallery and the Visual Thinker badge). */
  readonly simsSolved: number;
  /** Current combo (consecutive fully-right answers, see COMBO_GAP_MS) and the best ever. */
  readonly combo: number; readonly bestCombo: number;
  /** Streak freezes banked now, used so far, and whether today a freeze is what keeps the streak alive. */
  readonly freezes: number; readonly freezesUsed: number; readonly freezeProtecting: boolean;
  /** Today's three quests, and how many quests were ever completed. */
  readonly quests: readonly Quest[]; readonly questsDone: number;
  /** Whether today's Daily Ledger Run is complete, and on how many days a run was completed. */
  readonly runToday: boolean; readonly runsDone: number;
  /** Today's mystery voucher (see bonus.ts) and how many vouchers were ever won. */
  readonly voucherToday: { readonly unlocked: boolean; readonly answered: boolean; readonly won: number }; readonly vouchersWon: number;
  /** Units whose chapter boss has been beaten (stamped), in the order they were stamped. */
  readonly stamps: readonly string[];
}
export interface RewardInput { readonly attempts: readonly Attempt[]; readonly seen: readonly Seen[]; readonly now: number; readonly tzOffsetMin: number; readonly masteredClauses?: number }

export function computeRewards(i: RewardInput): Rewards {
  const events: { t: number; xp: number }[] = [];
  const sorted = [...i.attempts].sort((a, b) => a.t - b.t);
  let comebacks = 0, perfect = 0, hintFree = 0, combo = 0, bestCombo = 0;
  sorted.forEach((a, k) => {
    const r = attemptXp(a, sorted.slice(0, k)), prev = sorted[k - 1];
    const full = a.outOf > 0 && a.marks === a.outOf;
    combo = full ? (prev && combo > 0 && a.t - prev.t <= COMBO_GAP_MS ? combo + 1 : 1) : 0;
    bestCombo = Math.max(bestCombo, combo);
    events.push({ t: a.t, xp: r.xp + Math.min(Math.max(combo - 1, 0), COMBO_CAP) });
    if (r.comeback) comebacks++;
    if (a.marks === a.outOf && a.outOf > 0 && a.hintsUsed === 0) perfect++;
    if (a.hintsUsed === 0 && 2 * a.marks >= a.outOf && a.outOf > 0) hintFree++;   // hint-free AND at least half right: wrong guesses are not "own brain"
  });
  // A solved simulator challenge pays once per simulator. It is a real answer to a real question, so it earns XP —
  // but it is NOT an Attempt: it has no seed or marks, and must not pollute practice accuracy or the review queue.
  const simSolved = new Map<string, number>();
  for (const ev of [...i.seen].sort((a, b) => a.t - b.t)) {
    if (ev.tab === 'example' && (ev.lab.startsWith('sim:') || ev.lab.startsWith('sim-core:')) && !simSolved.has(ev.lab)) simSolved.set(ev.lab, ev.t);
  }
  for (const t of simSolved.values()) events.push({ t, xp: XP_SIM_SOLVED });
  // Daily Ledger Run: the FIRST completed run of each local day pays RUN_XP (a second run is welcome but pays only its answers)
  const runDays = new Map<string, number>();
  for (const ev of [...i.seen].sort((a, b) => a.t - b.t)) if (ev.lab === RUN_LAB && ev.tab === 'example') { const d = dayKey(ev.t, i.tzOffsetMin); if (!runDays.has(d)) runDays.set(d, ev.t); }
  for (const t of runDays.values()) events.push({ t, xp: RUN_XP });
  // daily quests: each day's quests are fixed by the attempts before it; each one completed pays once, at the answer that completed it
  const byDay = new Map<string, Attempt[]>();
  for (const a of sorted) { const d = dayKey(a.t, i.tzOffsetMin); byDay.set(d, [...(byDay.get(d) ?? []), a]); }
  let questsDone = 0;
  for (const [d, list] of byDay) for (const q of questsFor(sorted.filter(a => dayKey(a.t, i.tzOffsetMin) < d), list)) if (q.doneAt !== null) { events.push({ t: q.doneAt, xp: QUEST_XP }); questsDone++; }
  // mystery voucher: at most one per day, paid at the (first) voucher answer when it was fully right
  let vouchersWon = 0;
  for (const [d, list] of byDay) { const v = settleVoucher(d, list); if (v.won && v.answer) { events.push({ t: v.answer.t, xp: v.won }); vouchersWon++; } }
  // chapter boss: the first passed try of each unit stamps it and pays BOSS_XP once
  const stampList = [...bossRecords(sorted).values()].filter(b => b.stampedAt !== null).sort((a, b) => a.stampedAt! - b.stampedAt!);
  for (const b of stampList) events.push({ t: b.stampedAt!, xp: BOSS_XP });
  const todayKey = dayKey(i.now, i.tzOffsetMin);
  const vt = settleVoucher(todayKey, byDay.get(todayKey) ?? []);
  const quests = questsFor(sorted.filter(a => dayKey(a.t, i.tzOffsetMin) < todayKey), byDay.get(todayKey) ?? []);
  const perDay = new Map<string, number>();
  for (const e of events) { const d = dayKey(e.t, i.tzOffsetMin); perDay.set(d, (perDay.get(d) ?? 0) + e.xp); }
  const xp = events.reduce((s, e) => s + e.xp, 0);

  const active = [...new Set(events.map(e => dayKey(e.t, i.tzOffsetMin)))].map(dayNum).sort((a, b) => a - b);
  // walk the active days: a gap of exactly one missed day is bridged by a banked freeze; every FREEZE_EVERY-day run earns one
  let best = 0, run = 0, freezes = 0, freezesUsed = 0;
  active.forEach((d, k) => {
    const gap = k === 0 ? 0 : d - active[k - 1]!;
    if (gap === 1) run++;
    else if (gap === 2 && freezes > 0) { freezes--; freezesUsed++; run++; }
    else run = 1;
    if (run % FREEZE_EVERY === 0) freezes = Math.min(FREEZE_MAX, freezes + 1);
    best = Math.max(best, run);
  });
  const todayN = dayNum(dayKey(i.now, i.tzOffsetMin)), last = active[active.length - 1];
  // a streak survives until the end of the day AFTER the last active day; with a freeze banked it survives one day more
  const since = last === undefined ? Infinity : todayN - last;
  const streak = since <= 1 || (since === 2 && freezes > 0) ? run : 0;
  const freezeProtecting = since === 2 && freezes > 0;

  const today = perDay.get(dayKey(i.now, i.tzOffsetMin)) ?? 0;
  const days: DayXp[] = []; for (let k = 13; k >= 0; k--) { const key = new Date((todayN - k) * 86400000).toISOString().slice(0, 10); days.push({ day: key, xp: perDay.get(key) ?? 0 }); }
  const labs = new Set(i.seen.map(s => s.lab));
  const earned = [
    sorted.length >= 1 && 'first-entry', perfect >= 5 && 'perfect-5', comebacks >= 1 && 'comeback', best >= 3 && 'streak-3', best >= 7 && 'streak-7',
    labs.size >= 10 && 'explorer', hintFree >= 10 && 'hint-free-10', (i.masteredClauses ?? 0) >= 1 && 'master',
    simSolved.size >= SIM_BADGE_AT && 'visual-thinker',
  ].filter((x): x is string => !!x);
  return { xp, level: levelOf(xp), streak, bestStreak: best, today, goalMet: today >= DAILY_GOAL_XP, days, badges: earned, simsSolved: simSolved.size,
    runToday: runDays.has(dayKey(i.now, i.tzOffsetMin)), runsDone: runDays.size,
    voucherToday: { unlocked: vt.unlockedAt !== null, answered: vt.answer !== null, won: vt.won }, vouchersWon, stamps: stampList.map(b => b.unitId), combo, bestCombo, freezes: streak > 0 ? freezes : 0, freezesUsed, freezeProtecting, quests, questsDone };
}

export interface Delta { readonly xp: number; readonly comeback: boolean; readonly combo: number; readonly questsJustDone: readonly Quest[]; readonly freezeEarned: boolean; readonly levelUp: LevelInfo | null; readonly newBadges: readonly BadgeDef[]; readonly goalJustMet: boolean;
  /** Mystery voucher: just unlocked by this answer / prize just won by this answer (0 if none). Unit just stamped by beating its boss, if any. */
  readonly voucherUnlocked: boolean; readonly voucherWon: number; readonly stamped: string | null }
/** What just changed when `a` was recorded. Drives the celebration; null-safe when nothing was gained. */
export function rewardDelta(before: RewardInput, a: Attempt): Delta {
  const r0 = computeRewards(before), r1 = computeRewards({ ...before, attempts: [...before.attempts, a] });
  return { xp: r1.xp - r0.xp, comeback: attemptXp(a, before.attempts).comeback, combo: r1.combo,
    questsJustDone: r1.quests.filter(q => q.done && !r0.quests.find(o => o.id === q.id)?.done), freezeEarned: r1.freezes > r0.freezes, levelUp: r1.level.level > r0.level.level ? r1.level : null,
    newBadges: BADGES.filter(b => r1.badges.includes(b.id) && !r0.badges.includes(b.id)), goalJustMet: r1.goalMet && !r0.goalMet,
    voucherUnlocked: r1.voucherToday.unlocked && !r0.voucherToday.unlocked, voucherWon: r0.voucherToday.answered ? 0 : r1.voucherToday.won, stamped: r1.stamps.find(u => !r0.stamps.includes(u)) ?? null };
}
