/**
 * League: the student races THEMSELF (this week's XP against last week's), and, only if they choose, a class board.
 * The class board is built from short "league cards" (a code or a QR) that students hand to a teacher, who pastes them
 * in on their own device. Nothing is uploaded. Cards carry a nickname the student picks, never their name, and the board
 * ranks by IMPROVEMENT over each student's own last week, so a beginner who doubles their effort can top it.
 * Cards are self-reported: the check letters catch typing slips, not cheating. Pure.
 */
import type { DayXp } from './rewards';
import { weekIndex, weekStart } from './countdown';

const DAY = 86_400_000;
const dayNum = (k: string) => Math.floor(Date.parse(k + 'T00:00:00Z') / DAY);

export interface LeagueWeek {
  readonly start: string;
  readonly xp: number;
  /** days with any XP */
  readonly active: number;
}
export interface SelfLeague {
  readonly week: number;
  readonly thisWeek: LeagueWeek;
  readonly lastWeek: LeagueWeek;
  /** last week's XP over the same number of days (Monday … today's weekday): a fair pace check */
  readonly lastWeekSoFar: number;
  /** XP still needed to beat the whole of last week (0 when already ahead) */
  readonly need: number;
  readonly status: 'AHEAD' | 'LEVEL' | 'BEHIND' | 'FIRST';
}
/** `days` is the 14-day XP history from computeRewards; `today` the local day key. */
export function selfLeague(days: readonly DayXp[], today: string): SelfLeague {
  const startThis = weekStart(today),
    startLast = new Date((dayNum(startThis) - 7) * DAY).toISOString().slice(0, 10);
  const inRange = (d: string, from: string, len: number) => dayNum(d) >= dayNum(from) && dayNum(d) < dayNum(from) + len;
  const sum = (from: string, len: number) => days.filter(d => inRange(d.day, from, len));
  const tw = sum(startThis, 7),
    lw = sum(startLast, 7);
  const so = dayNum(today) - dayNum(startThis) + 1;
  const thisWeek = { start: startThis, xp: tw.reduce((s, d) => s + d.xp, 0), active: tw.filter(d => d.xp > 0).length };
  const lastWeek = { start: startLast, xp: lw.reduce((s, d) => s + d.xp, 0), active: lw.filter(d => d.xp > 0).length };
  const lastWeekSoFar = sum(startLast, so).reduce((s, d) => s + d.xp, 0);
  const status = lastWeek.xp === 0 ? 'FIRST' : thisWeek.xp > lastWeek.xp ? 'AHEAD' : thisWeek.xp === lastWeek.xp ? 'LEVEL' : 'BEHIND';
  return { week: weekIndex(today), thisWeek, lastWeek, lastWeekSoFar, need: Math.max(0, lastWeek.xp - thisWeek.xp + 1), status };
}

// ─────────────────────────── league cards ───────────────────────────
export interface LeagueCard {
  readonly week: number;
  readonly nick: string;
  readonly xp: number;
  readonly last: number;
}
const NICK = /^[A-Z0-9]{2,12}$/;
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/** Two check letters over the body (position-weighted, mod 36²): a mistyped or swapped character changes them. */
export function cardCheck(body: string): string {
  let s = 0;
  for (let k = 0; k < body.length; k++) s = (s + (k + 1) * body.charCodeAt(k)) % 1296;
  return B36[Math.floor(s / 36)]! + B36[s % 36]!;
}
export const cleanNick = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
/** null when the nickname can go on a card; otherwise the sentence to show. */
export function nickProblem(nick: string, lang: 'en' | 'hi' = 'en'): string | null {
  if (NICK.test(nick)) return null;
  return lang === 'hi' ? 'उपनाम में 2 से 12 अंग्रेज़ी अक्षर या अंक होने चाहिए। अपना असली नाम न लिखें।' : 'A nickname needs 2 to 12 letters or digits. Do not use your real name.';
}
export function makeCard(c: LeagueCard): string {
  const body = `L1-${c.week}-${c.nick}-${c.xp}-${c.last}`;
  return `${body}-${cardCheck(body)}`;
}
export type CardResult = { readonly ok: true; readonly card: LeagueCard } | { readonly ok: false; readonly problem: string };
const MSG = {
  en: {
    shape: (c: string) => `“${c}” is not a league card. A card looks like L1-2970-OWL42-120-95-TX.`,
    check: (c: string) => `“${c}” has a typing mistake (its check letters do not match). Ask for the card again.`,
    week: (c: string) => `“${c}” is from another week. Only this week’s cards go on this week’s board.`,
  },
  hi: {
    shape: (c: string) => `“${c}” लीग कार्ड नहीं है। कार्ड ऐसा दिखता है: L1-2970-OWL42-120-95-TX`,
    check: (c: string) => `“${c}” में टाइपिंग की गलती है (जाँच अक्षर मेल नहीं खाते)। कार्ड दोबारा माँगिए।`,
    week: (c: string) => `“${c}” किसी और हफ़्ते का है। इस हफ़्ते के बोर्ड पर केवल इस हफ़्ते के कार्ड लगते हैं।`,
  },
};
export function parseCard(code: string, week: number, lang: 'en' | 'hi' = 'en'): CardResult {
  const c = code.trim().toUpperCase(),
    m = MSG[lang];
  const p = /^L1-(\d{1,6})-([A-Z0-9]{2,12})-(\d{1,6})-(\d{1,6})-([0-9A-Z]{2})$/.exec(c);
  if (!p) return { ok: false, problem: m.shape(c) };
  if (cardCheck(c.slice(0, -3)) !== p[5]) return { ok: false, problem: m.check(c) };
  if (Number(p[1]) !== week) return { ok: false, problem: m.week(c) };
  return { ok: true, card: { week, nick: p[2]!, xp: Number(p[3]), last: Number(p[4]) } };
}

export interface BoardRow extends LeagueCard {
  readonly rank: number;
  readonly gain: number;
}
/** One row per nickname (the latest card wins), ranked by gain over the student's own last week, then by XP. Ties share a rank. */
export function rankBoard(cards: readonly LeagueCard[]): BoardRow[] {
  const byNick = new Map<string, LeagueCard>();
  for (const c of cards) byNick.set(c.nick, c);
  const rows = [...byNick.values()].map(c => ({ ...c, gain: c.xp - c.last })).sort((a, b) => b.gain - a.gain || b.xp - a.xp || a.nick.localeCompare(b.nick));
  let rank = 0;
  return rows.map((r, k) => {
    if (k === 0 || r.gain !== rows[k - 1]!.gain || r.xp !== rows[k - 1]!.xp) rank = k + 1;
    return { ...r, rank };
  });
}
