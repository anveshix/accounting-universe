/**
 * Two "surprise" rewards that only pay for real work. Both are pure and derived from stored attempts: nothing extra is
 * stored, and each is recognised by a seed in a reserved range that ordinary practice never uses (practice, papers,
 * assignments and shared links all use seeds below 1 000 000 000).
 *
 *   Mystery voucher — one per local day. It unlocks only after a fully-right answer that day (any question but the voucher itself); inside is one bonus question
 *   and a prize (5/10/15/20 XP, fixed by the date, so the same for the whole class). Only the FIRST answer to it counts:
 *   fully right wins the prize, anything else wins nothing (no retry farming).
 *
 *   Chapter boss — three Board-mode questions from one syllabus unit, one per CBSE typology (RU, AP, AEC). Scoring at least
 *   70 % of the marks in one try stamps the unit (pays BOSS_XP once per unit). Every retry is a fresh set of questions.
 */
import { UNITS, type ClassLevel, type Unit } from './syllabus';
import { SKILLS } from './skills';
import type { Typology } from './questions';
import { Rng } from './rng';
import type { Attempt, Profile } from './progress';

export const VOUCHER_SEED_BASE = 3_000_000_000;
export const BOSS_SEED_BASE = 2_000_000_000;
const BOSS_UNIT_SPAN = 100_000,
  BOSS_TRY_SPAN = 10;
export const VOUCHER_PRIZES = [5, 10, 15, 20] as const;
export const BOSS_XP = 25;
/** Pass mark for a chapter boss, as a fraction PASS_NUM / PASS_DEN of the marks (integer maths only). */
export const BOSS_PASS_NUM = 7,
  BOSS_PASS_DEN = 10;
const BOSS_TYPOLOGIES: readonly Typology[] = ['RU', 'AP', 'AEC'];

const dayNum = (k: string) => Math.floor(Date.parse(k + 'T00:00:00Z') / 86400000);
const full = (a: Attempt) => a.outOf > 0 && a.marks === a.outOf;

/** Clauses a student of this class and route studies (Option II drops XII.3/XII.4; Option I drops XII.C). */
export function inClassRoute(cls: ClassLevel, route: Profile['route']) {
  return (clause: string): boolean => {
    if (!clause.startsWith(cls + '.')) return false;
    if (cls === 'XII' && route === 'OPTION_II_COMPUTERISED' && /^XII\.[34]\./.test(clause)) return false;
    if (cls === 'XII' && route === 'OPTION_I_ANALYSIS' && clause.startsWith('XII.C.')) return false;
    return true;
  };
}

// ─────────────────────────── mystery voucher ───────────────────────────
export const voucherSeed = (day: string) => VOUCHER_SEED_BASE + dayNum(day);
export const voucherPrize = (day: string): number => VOUCHER_PRIZES[new Rng(voucherSeed(day)).int(0, VOUCHER_PRIZES.length - 1)]!;

export interface Voucher {
  readonly day: string;
  readonly seed: number;
  readonly skill: string;
  readonly prize: number;
  /** When today's first fully-right (non-voucher) answer was given, or null while still locked. */
  readonly unlockedAt: number | null;
  /** The first answer to the voucher question today, if any. */
  readonly answer: Attempt | null;
  /** Prize won (0 when not answered yet or not fully right). */
  readonly won: number;
}

/** Today's voucher. `today` = this day's attempts (any order). The bonus question is an Applying question from the student's own class. */
export function voucherFor(i: { day: string; today: readonly Attempt[]; cls: ClassLevel; route: Profile['route'] }): Voucher {
  const seed = voucherSeed(i.day),
    ok = inClassRoute(i.cls, i.route);
  const pool = SKILLS.filter(s => ok(s.clause) && s.typology === 'AP' && !s.skill.startsWith('bl-'));
  const skill = pool[new Rng(seed + 1).int(0, pool.length - 1)]!.skill;
  const v = settleVoucher(i.day, i.today);
  return { day: i.day, seed, skill, prize: voucherPrize(i.day), ...v };
}

/** The class-independent part (used by rewards.ts): unlock time, first voucher answer, prize won. */
export function settleVoucher(day: string, today: readonly Attempt[]): { unlockedAt: number | null; answer: Attempt | null; won: number } {
  const seed = voucherSeed(day),
    sorted = [...today].sort((a, b) => a.t - b.t);
  const unlockedAt = sorted.find(a => a.seed !== seed && full(a))?.t ?? null;
  const answer = unlockedAt === null ? null : (sorted.find(a => a.seed === seed && a.t >= unlockedAt) ?? null);
  return { unlockedAt, answer, won: answer && full(answer) ? voucherPrize(day) : 0 };
}

// ─────────────────────────── chapter boss ───────────────────────────
/** Units that have a boss for this class and route (project units have none). */
export function bossUnits(cls: ClassLevel, route: Profile['route']): Unit[] {
  const ok = inClassRoute(cls, route);
  return UNITS.filter(u => u.cls === cls && !u.id.endsWith('.P') && ok(u.id + '.x'));
}
const unitIndex = (unitId: string) => UNITS.findIndex(u => u.id === unitId);

export interface BossItem {
  readonly skill: string;
  readonly seed: number;
  readonly typology: Typology;
}
export interface BossPlan {
  readonly unit: Unit;
  readonly tryNo: number;
  readonly items: readonly BossItem[];
}

/** The questions of one try at a unit's boss: one RU, one AP, one AEC skill (main bank first, Bloom bank as a fallback). */
export function bossPlan(unitId: string, tryNo: number): BossPlan {
  const ix = unitIndex(unitId),
    unit = UNITS[ix];
  if (!unit || unit.id.endsWith('.P')) throw new Error(`No chapter boss for unit "${unitId}".`);
  if (!Number.isInteger(tryNo) || tryNo < 0 || tryNo >= BOSS_UNIT_SPAN / BOSS_TRY_SPAN) throw new Error(`Boss try out of range: ${tryNo}.`);
  const base = BOSS_SEED_BASE + ix * BOSS_UNIT_SPAN + tryNo * BOSS_TRY_SPAN,
    r = new Rng(base);
  const inUnit = SKILLS.filter(s => s.clause.startsWith(unit.id + '.'));
  const items = BOSS_TYPOLOGIES.map((ty, k) => {
    const main = inUnit.filter(s => s.typology === ty && !s.skill.startsWith('bl-')),
      pool = main.length ? main : inUnit.filter(s => s.typology === ty);
    return { skill: r.pick(pool).skill, seed: base + k, typology: ty };
  });
  return { unit, tryNo, items };
}

/** Which unit / try / question a seed belongs to, or null for an ordinary seed. */
export function decodeBossSeed(seed: number): { unitId: string; tryNo: number; k: number } | null {
  if (seed < BOSS_SEED_BASE || seed >= VOUCHER_SEED_BASE) return null;
  const off = seed - BOSS_SEED_BASE,
    unit = UNITS[Math.floor(off / BOSS_UNIT_SPAN)];
  const k = off % BOSS_TRY_SPAN;
  if (!unit || k >= BOSS_TYPOLOGIES.length) return null;
  return { unitId: unit.id, tryNo: Math.floor((off % BOSS_UNIT_SPAN) / BOSS_TRY_SPAN), k };
}

export interface BossTry {
  readonly tryNo: number;
  readonly marks: number;
  readonly outOf: number;
  readonly answered: number;
  readonly complete: boolean;
  readonly passed: boolean;
  /** Time of the answer that completed the try (null while incomplete). */
  readonly at: number | null;
}
export interface BossRecord {
  readonly unitId: string;
  readonly tries: readonly BossTry[];
  readonly stampedAt: number | null;
  /** The try number to use for the next fight (an unfinished try is resumed). */
  readonly nextTry: number;
}

export const bossPassed = (marks: number, outOf: number) => outOf > 0 && marks * BOSS_PASS_DEN >= outOf * BOSS_PASS_NUM;

/** Every unit's boss history. Only the FIRST answer to each boss question counts. */
export function bossRecords(attempts: readonly Attempt[]): Map<string, BossRecord> {
  const firsts = new Map<number, Attempt>();
  for (const a of [...attempts].sort((x, y) => x.t - y.t)) if (decodeBossSeed(a.seed) && !firsts.has(a.seed)) firsts.set(a.seed, a);
  const byTry = new Map<string, Map<number, Attempt[]>>();
  for (const a of firsts.values()) {
    const d = decodeBossSeed(a.seed)!;
    const plan = bossPlan(d.unitId, d.tryNo);
    if (plan.items[d.k]!.skill !== a.skill) continue; // not the boss question this seed stands for
    const m = byTry.get(d.unitId) ?? new Map<number, Attempt[]>();
    m.set(d.tryNo, [...(m.get(d.tryNo) ?? []), a]);
    byTry.set(d.unitId, m);
  }
  const out = new Map<string, BossRecord>();
  for (const [unitId, m] of byTry) {
    const tries: BossTry[] = [...m.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([tryNo, list]) => {
        const marks = list.reduce((s, a) => s + a.marks, 0),
          outOf = list.reduce((s, a) => s + a.outOf, 0);
        const complete = list.length === BOSS_TYPOLOGIES.length;
        return { tryNo, marks, outOf, answered: list.length, complete, passed: complete && bossPassed(marks, outOf), at: complete ? Math.max(...list.map(a => a.t)) : null };
      });
    const stamp = tries.filter(t => t.passed).sort((a, b) => a.at! - b.at!)[0];
    const last = tries[tries.length - 1]!;
    out.set(unitId, { unitId, tries, stampedAt: stamp ? stamp.at : null, nextTry: last.complete ? last.tryNo + 1 : last.tryNo });
  }
  return out;
}

export function bossRecord(attempts: readonly Attempt[], unitId: string): BossRecord {
  return bossRecords(attempts).get(unitId) ?? { unitId, tries: [], stampedAt: null, nextTry: 0 };
}
