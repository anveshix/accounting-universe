/**
 * Past Adjustments Simulator (पिछली अवधि के समायोजन) — clause XII.1.past-adjustments.
 *
 * After a year's accounts are closed it is found that interest on capital, interest on drawings, a partner's salary or
 * commission, or the profit-sharing ratio was wrong. The books are not reopened: ONE adjusting entry moves the
 * difference between the partners' capital accounts (current accounts when capitals are fixed).
 *
 * Method (the textbook and marking-scheme table): for every partner, what SHOULD have been credited minus what WAS
 * credited, row by row (interest on capital, salary, commission, interest on drawings, share of profit). The net of each
 * column is that partner's adjustment; the columns add up to zero because the firm's total profit does not change.
 *
 * Every figure comes from the engine: `appropriate` runs twice (as done, as it should have been) and `pastAdjustment`
 * gives the net, which is checked against the row-by-row total. A case is a function of its terms; a board question is a
 * function of its seed. Hindi wording is a DRAFT (see i18n/glossary-hi.ts).
 */
import { Fraction, Money, allocate, appropriate, pastAdjustment, type AppropriationResult } from '../../engine/src';
import { Rng } from './rng';

export interface PaPartner {
  readonly id: string;
  readonly name: string;
}

/** One way of dividing the profit: the terms that were applied, or the terms that should have been applied. */
export interface PaTerms {
  /** interest on capital, % a year (0 = none) */
  readonly iocRate: bigint;
  /** interest on drawings, % a year, for an average of 6 months (0 = none) */
  readonly iodRate: bigint;
  /** salary for the whole year, per partner id (missing = none) */
  readonly salary: Readonly<Record<string, Money>>;
  /** commission for the year, per partner id (missing = none) */
  readonly commission: Readonly<Record<string, Money>>;
  /** profit-sharing ratio, one whole number per partner in partner order, e.g. [3n, 2n, 1n] */
  readonly ratio: readonly bigint[];
}

export interface PaCase {
  readonly partners: readonly PaPartner[];
  readonly capitals: Readonly<Record<string, Money>>;
  readonly drawings: Readonly<Record<string, Money>>;
  /** true = fixed capitals, so the adjustment goes through current accounts */
  readonly fixed: boolean;
  /** net profit that was distributed (before any of the appropriations) */
  readonly profit: Money;
  readonly done: PaTerms;
  readonly should: PaTerms;
}

export type PaRowKind = 'IOC' | 'SALARY' | 'COMMISSION' | 'IOD' | 'PROFIT';
export const PA_ROW_ORDER: readonly PaRowKind[] = ['IOC', 'SALARY', 'COMMISSION', 'IOD', 'PROFIT'];
export const PA_ROW_LABEL: Readonly<Record<PaRowKind, readonly [string, string]>> = {
  IOC: ['Interest on capital', 'पूँजी पर ब्याज'],
  SALARY: ['Salary', 'वेतन'],
  COMMISSION: ['Commission', 'कमीशन'],
  IOD: ['Interest on drawings', 'आहरण पर ब्याज'],
  PROFIT: ['Share of profit (correct share − share already credited)', 'लाभ का हिस्सा (सही हिस्सा − पहले जमा हिस्सा)'],
};

export interface PaRow {
  readonly kind: PaRowKind;
  /** signed effect on each partner: positive = credit the partner, negative = debit */
  readonly amount: Readonly<Record<string, Money>>;
}

export interface PaEntryLine {
  readonly id: string;
  readonly amount: Money;
}

export interface PaSolution {
  readonly done: AppropriationResult;
  readonly should: AppropriationResult;
  /** the rows that matter for this case, in the order of the table */
  readonly rows: readonly PaRow[];
  /** net effect per partner, + credit / − debit (adds up to zero) */
  readonly net: Readonly<Record<string, Money>>;
  /** what each partner was credited, and what each should have been credited, for the year */
  readonly credited: Readonly<Record<string, Money>>;
  readonly due: Readonly<Record<string, Money>>;
  readonly debit: readonly PaEntryLine[];
  readonly credit: readonly PaEntryLine[];
  /** 'Current' when capitals are fixed, otherwise 'Capital' */
  readonly account: 'Capital' | 'Current';
  /** the profit was too small for the appropriations under one of the two sets of terms (engine scaled them down) */
  readonly scaledDown: boolean;
}

/** A refusal a Class XII student can act on (wrong ratio, a negative amount, a missing partner …). */
export class PaInputError extends Error {
  constructor(
    message: string,
    readonly hi: string,
  ) {
    super(message);
    this.name = 'PaInputError';
  }
}

const shares = (ids: readonly string[], ratio: readonly bigint[]): Record<string, Fraction> => {
  const total = ratio.reduce((a, b) => a + b, 0n);
  return Object.fromEntries(ids.map((id, k) => [id, Fraction.of(ratio[k]!, total)]));
};

function runTerms(c: PaCase, t: PaTerms): AppropriationResult {
  const ids = c.partners.map(p => p.id);
  return appropriate({
    partners: c.partners.map(p => ({ id: p.id, name: p.name })),
    netProfit: c.profit,
    shares: shares(ids, t.ratio),
    interestOnCapital: t.iocRate > 0n ? { ratePercent: t.iocRate, capital: { ...c.capitals } } : undefined,
    interestOnDrawings: t.iodRate > 0n ? { ratePercent: t.iodRate, drawings: { ...c.drawings } } : undefined,
    salary: { ...t.salary },
    commission: { ...t.commission },
  });
}

const PROFIT_NEEDED_EN = 'Give the net profit that was distributed (more than zero). With a loss no interest or salary is credited at all.';
const PROFIT_NEEDED_HI = 'वितरित शुद्ध लाभ दीजिए (शून्य से अधिक)। हानि होने पर ब्याज या वेतन जमा ही नहीं होता।';
const SALARY_BACK_HI = 'संलेख न होने पर अधिनियम साझेदार को वेतन की अनुमति नहीं देता, इसलिए जमा वेतन वापस लिया जाता है (Dr)।';
const SALARY_OMITTED_HI = 'पूरे वर्ष का वेतन (मासिक वेतन × 12) छूट गया था, इसलिए वह केवल उसी साझेदार के खाते में जमा (Cr) होता है।';
const COMMISSION_OMITTED_EN = 'The commission was left out, so it is credited (Cr) to that partner only.';
const COMMISSION_OMITTED_HI = 'कमीशन छूट गया था, इसलिए वह केवल उसी साझेदार के खाते में जमा (Cr) होता है।';

function validate(c: PaCase): void {
  const n = c.partners.length;
  if (n < 2 || n > 3) throw new PaInputError('Give two or three partners.', 'दो या तीन साझेदार दीजिए।');
  const names = new Set(c.partners.map(p => p.name.trim().toLowerCase()));
  if (names.size !== n || names.has('')) throw new PaInputError('Every partner needs a different name.', 'हर साझेदार का नाम अलग होना चाहिए।');
  for (const [label, labelHi, t] of [
    ['ratio used', 'प्रयुक्त अनुपात', c.done],
    ['correct ratio', 'सही अनुपात', c.should],
  ] as const) {
    const eg = n === 3 ? '3:2:1' : '3:2';
    if (t.ratio.length !== n) throw new PaInputError(`The ${label} needs one number for each of the ${n} partners, e.g. ${eg}.`, `${labelHi} में ${n} साझेदारों के लिए ${n} संख्याएँ चाहिए, जैसे ${eg}।`);
    if (t.ratio.some(r => r <= 0n)) throw new PaInputError(`Every part of the ${label} must be more than zero.`, `${labelHi} का हर भाग शून्य से अधिक होना चाहिए।`);
    const badRate = [t.iocRate, t.iodRate].some(r => r < 0n || r > 50n);
    if (badRate) throw new PaInputError('Interest rates must be between 0% and 50% a year.', 'ब्याज दरें 0% से 50% प्रति वर्ष के बीच होनी चाहिए।');
    const pays = [...Object.values(t.salary), ...Object.values(t.commission)];
    if (pays.some(m => m.isNegative())) throw new PaInputError('A salary or commission cannot be negative.', 'वेतन या कमीशन ऋणात्मक नहीं हो सकता।');
  }
  for (const p of c.partners) {
    if (!(c.capitals[p.id] ?? Money.ZERO).isPositive() && (c.done.iocRate > 0n || c.should.iocRate > 0n))
      throw new PaInputError(`${p.name}: give the capital, because interest on capital depends on it.`, `${p.name}: पूँजी दीजिए, क्योंकि पूँजी पर ब्याज उसी पर निर्भर है।`);
    if ((c.drawings[p.id] ?? Money.ZERO).isNegative()) throw new PaInputError(`${p.name}: drawings cannot be negative.`, `${p.name}: आहरण ऋणात्मक नहीं हो सकता।`);
  }
  if (!c.profit.isPositive()) throw new PaInputError(PROFIT_NEEDED_EN, PROFIT_NEEDED_HI);
}

/** Work out the whole adjustment: the table, the net effect and the single adjusting entry. */
export function solvePa(c: PaCase): PaSolution {
  validate(c);
  const ids = c.partners.map(p => p.id);
  const done = runTerms(c, c.done),
    should = runTerms(c, c.should);
  const diff = (f: (r: AppropriationResult) => Readonly<Record<string, Money>>, sign: 1 | -1) =>
    Object.fromEntries(ids.map(i => [i, sign === 1 ? f(should)[i]!.sub(f(done)[i]!) : f(done)[i]!.sub(f(should)[i]!)])) as Record<string, Money>;
  // When profit is too small the engine credits less than the full amounts; the rows then use what was really credited.
  const paidIoc = (r: AppropriationResult, t: PaTerms) => scaled(r, t, 'ioc');
  const all: Record<PaRowKind, Record<string, Money>> = {
    IOC: Object.fromEntries(ids.map(i => [i, paidIoc(should, c.should)[i]!.sub(paidIoc(done, c.done)[i]!)])) as Record<string, Money>,
    SALARY: Object.fromEntries(ids.map(i => [i, scaled(should, c.should, 'salary')[i]!.sub(scaled(done, c.done, 'salary')[i]!)])) as Record<string, Money>,
    COMMISSION: Object.fromEntries(ids.map(i => [i, scaled(should, c.should, 'commission')[i]!.sub(scaled(done, c.done, 'commission')[i]!)])) as Record<string, Money>,
    IOD: diff(r => r.interestOnDrawings, -1),
    PROFIT: diff(r => r.shareOfResidual, 1),
  };
  const net = pastAdjustment(should.totalPerPartner, done.totalPerPartner);
  // independent cross-check: the row-by-row total must equal the engine's net, and the net must add up to zero
  for (const i of ids) {
    const byRows = Money.sum(PA_ROW_ORDER.map(k => all[k][i]!));
    if (!byRows.equals(net[i]!)) throw new Error(`past adjustment: rows do not add up for ${i}`);
  }
  if (!Money.sum(ids.map(i => net[i]!)).isZero()) throw new Error('past adjustment: net effects do not add up to zero');
  const asked = (k: PaRowKind) => {
    if (k === 'PROFIT') return true;
    if (k === 'IOC') return c.done.iocRate > 0n || c.should.iocRate > 0n;
    if (k === 'IOD') return c.done.iodRate > 0n || c.should.iodRate > 0n;
    const pick = k === 'SALARY' ? 'salary' : 'commission';
    return [...Object.values(c.done[pick]), ...Object.values(c.should[pick])].some(m => m.isPositive());
  };
  const rows = PA_ROW_ORDER.filter(asked).map(kind => ({ kind, amount: all[kind] }));
  const debit = ids.filter(i => net[i]!.isNegative()).map(i => ({ id: i, amount: net[i]!.neg() }));
  const credit = ids.filter(i => net[i]!.isPositive()).map(i => ({ id: i, amount: net[i]! }));
  return {
    done,
    should,
    rows,
    net,
    credited: done.totalPerPartner,
    due: should.totalPerPartner,
    debit,
    credit,
    account: c.fixed ? 'Current' : 'Capital',
    scaledDown: done.scaledDown || should.scaledDown,
  };
}

/** What was actually credited for one appropriation. When profit is short the engine pays the fixed items together in
 * proportion to the amounts due; the partner's paid total is split back over the three items exactly (largest remainder). */
function scaled(r: AppropriationResult, _t: PaTerms, which: 'ioc' | 'salary' | 'commission'): Record<string, Money> {
  const full = which === 'ioc' ? r.interestOnCapital : which === 'salary' ? r.salary : r.commission;
  if (!r.scaledDown) return { ...full };
  const out: Record<string, Money> = {};
  for (const i of Object.keys(full)) {
    const items = [r.interestOnCapital[i]!, r.salary[i]!, r.commission[i]!];
    const dueFixed = Money.sum(items);
    const paid = r.totalPerPartner[i]!.sub(r.shareOfResidual[i]!).add(r.interestOnDrawings[i]!).add(r.guaranteeBorne[i]!);
    if (dueFixed.isZero()) {
      out[i] = Money.ZERO;
      continue;
    }
    const parts = allocate(
      paid,
      items.map(m => Fraction.of(m.paise, dueFixed.paise)),
    );
    out[i] = parts[which === 'ioc' ? 0 : which === 'salary' ? 1 : 2]!;
  }
  return out;
}

// ─────────────────────────── board question generator ───────────────────────────

export type PaTemplate = 'OMITTED' | 'RATIO' | 'RATE' | 'NO_DEED' | 'COMMISSION';
export const PA_TEMPLATES: readonly { readonly id: PaTemplate; readonly en: string; readonly hi: string }[] = [
  { id: 'OMITTED', en: 'Items left out', hi: 'छूटी मदें' },
  { id: 'RATIO', en: 'Wrong profit-sharing ratio', hi: 'ग़लत लाभ-विभाजन अनुपात' },
  { id: 'RATE', en: 'Wrong rate of interest', hi: 'ब्याज की ग़लत दर' },
  { id: 'NO_DEED', en: 'No partnership deed', hi: 'साझेदारी संलेख नहीं' },
  { id: 'COMMISSION', en: 'Commission and ratio', hi: 'कमीशन और अनुपात' },
];

const NAMES: readonly (readonly [string, string, string])[] = [
  ['Asha', 'Bina', 'Chetan'],
  ['Ravi', 'Sunita', 'Tarun'],
  ['Meena', 'Nikhil', 'Pooja'],
  ['Arjun', 'Kavya', 'Imran'],
  ['Divya', 'Rahul', 'Salma'],
  ['Gopal', 'Heena', 'Jatin'],
];
const RATIOS: readonly (readonly bigint[])[] = [
  [3n, 2n, 1n],
  [2n, 2n, 1n],
  [5n, 3n, 2n],
  [2n, 1n, 1n],
  [3n, 3n, 2n],
  [4n, 3n, 3n],
];

export interface PaQuestion {
  readonly seed: number;
  readonly template: PaTemplate;
  readonly case: PaCase;
  /** the question as printed, English and Hindi */
  readonly text: string;
  readonly textHi: string;
  /** the items listed in the question, for the hint ladder */
  readonly items: readonly { readonly en: string; readonly hi: string }[];
  readonly solution: PaSolution;
}

const rs = (m: Money) => m.format().replace(/\.00$/, '');
const ratioText = (r: readonly bigint[]) => r.join(':');
const R = (n: number) => Money.rupees(n);

/** A clean board-style question: every figure in the answer is whole rupees. Deterministic in the seed. */
export function paQuestion(seed: number, template?: PaTemplate): PaQuestion {
  const rng = new Rng(seed);
  // always draw the template, so a seed gives the same question whether or not the template is named
  const drawn = rng.pick(PA_TEMPLATES).id;
  const tpl = template ?? drawn;
  for (let attempt = 0; attempt < 200; attempt++) {
    const q = draft(rng, seed, tpl);
    if (q) return q;
  }
  throw new Error('paQuestion: no clean case found');
}

function draft(rng: Rng, seed: number, tpl: PaTemplate): PaQuestion | null {
  const names = rng.pick(NAMES);
  const partners = names.map((name, k) => ({ id: 'ABC'[k]!, name }));
  const ids = partners.map(p => p.id);
  const capitals = Object.fromEntries(ids.map(i => [i, R(rng.multiple(100000, 400000, 50000))]));
  const drawings = Object.fromEntries(ids.map(i => [i, R(rng.multiple(10000, 60000, 10000))]));
  const fixed = rng.next() < 0.5;
  const ratio = rng.pick(RATIOS);
  const equal = ids.map(() => 1n);
  const none: PaTerms = { iocRate: 0n, iodRate: 0n, salary: {}, commission: {}, ratio };
  const sp = rng.pick(ids);
  const salaryMonth = rng.multiple(2000, 6000, 500);
  let done: PaTerms, should: PaTerms;
  const items: { en: string; hi: string }[] = [];
  const nameOf = (id: string) => partners.find(p => p.id === id)!.name;
  const draws = `${partners.map(p => `${p.name} ${rs(drawings[p.id]!)}`).join(', ')}`;
  switch (tpl) {
    case 'OMITTED': {
      const ioc = BigInt(rng.pick([5, 6, 8, 10]));
      const iod = BigInt(rng.pick([5, 6, 10, 12]));
      done = none;
      should = { ...none, iocRate: ioc, iodRate: iod, salary: { [sp]: R(salaryMonth * 12) } };
      items.push(
        { en: `interest on capital @ ${ioc}% p.a.`, hi: `पूँजी पर ब्याज @ ${ioc}% वार्षिक` },
        { en: `interest on drawings @ ${iod}% p.a. (drawings: ${draws})`, hi: `आहरण पर ब्याज @ ${iod}% वार्षिक (आहरण: ${draws})` },
        { en: `a salary of ${rs(R(salaryMonth))} per month to ${nameOf(sp)}`, hi: `${nameOf(sp)} को ${rs(R(salaryMonth))} प्रति माह वेतन` },
      );
      break;
    }
    case 'RATIO': {
      const ioc = BigInt(rng.pick([5, 6, 8, 10]));
      done = { ...none, ratio: equal };
      should = { ...none, iocRate: ioc };
      items.push({ en: `interest on capital @ ${ioc}% p.a.`, hi: `पूँजी पर ब्याज @ ${ioc}% वार्षिक` });
      break;
    }
    case 'RATE': {
      const right = BigInt(rng.pick([6, 8, 10]));
      const wrong = right + BigInt(rng.pick([2, 4]));
      done = { ...none, iocRate: wrong };
      should = { ...none, iocRate: right, salary: { [sp]: R(salaryMonth * 12) } };
      items.push(
        { en: `interest on capital was allowed @ ${wrong}% p.a. instead of ${right}% p.a.`, hi: `पूँजी पर ब्याज ${right}% के स्थान पर ${wrong}% वार्षिक दिया गया` },
        { en: `a salary of ${rs(R(salaryMonth))} per month to ${nameOf(sp)} was not credited`, hi: `${nameOf(sp)} का ${rs(R(salaryMonth))} प्रति माह वेतन जमा नहीं किया गया` },
      );
      break;
    }
    case 'NO_DEED': {
      const ioc = BigInt(rng.pick([6, 8, 10, 12]));
      done = { ...none, ratio: equal, iocRate: ioc, salary: { [sp]: R(salaryMonth * 12) } };
      should = { ...none, ratio: equal };
      items.push(
        { en: `interest on capital @ ${ioc}% p.a. was credited`, hi: `पूँजी पर ${ioc}% वार्षिक ब्याज जमा किया गया` },
        { en: `a salary of ${rs(R(salaryMonth))} per month was credited to ${nameOf(sp)}`, hi: `${nameOf(sp)} को ${rs(R(salaryMonth))} प्रति माह वेतन जमा किया गया` },
      );
      break;
    }
    case 'COMMISSION': {
      const iod = BigInt(rng.pick([5, 6, 10, 12]));
      const com = rng.multiple(6000, 24000, 2000);
      done = { ...none, ratio: equal };
      should = { ...none, iodRate: iod, commission: { [sp]: R(com) } };
      items.push(
        { en: `interest on drawings @ ${iod}% p.a. (drawings: ${draws})`, hi: `आहरण पर ब्याज @ ${iod}% वार्षिक (आहरण: ${draws})` },
        { en: `a commission of ${rs(R(com))} to ${nameOf(sp)}`, hi: `${nameOf(sp)} को ${rs(R(com))} कमीशन` },
      );
      break;
    }
  }
  const profit = R(rng.multiple(150000, 450000, 30000));
  const c: PaCase = { partners, capitals, drawings, fixed, profit, done, should };
  let s: PaSolution;
  try {
    s = solvePa(c);
  } catch {
    return null;
  }
  // clean figures only, the profit big enough for every appropriation, and a real adjustment for every partner
  const cells = [...s.rows.flatMap(r => ids.map(i => r.amount[i]!)), ...ids.map(i => s.net[i]!)];
  if (s.scaledDown || cells.some(m => m.paise % 100n !== 0n) || ids.some(i => s.net[i]!.isZero())) return null;
  const caps = partners.map(p => `${p.name} ${rs(capitals[p.id]!)}`).join(', ');
  const who = `${names[0]}, ${names[1]} and ${names[2]}`;
  const whoHi = `${names[0]}, ${names[1]} और ${names[2]}`;
  const list = items.map((x, k) => `(${'i ii iii'.split(' ')[k]}) ${x.en}`).join('; ');
  const listHi = items.map((x, k) => `(${'i ii iii'.split(' ')[k]}) ${x.hi}`).join('; ');
  const capWord = fixed ? 'Their capitals are fixed' : 'Their capitals are fluctuating';
  const capWordHi = fixed ? 'उनकी पूँजियाँ स्थायी हैं' : 'उनकी पूँजियाँ परिवर्तनशील हैं';
  let text: string, textHi: string;
  if (tpl === 'NO_DEED') {
    text = `${who} are partners without a partnership deed. ${capWord}: ${caps}. The net profit of ${rs(profit)} for the year ended 31st March 2026 was distributed after the following were done: ${list}; the balance was shared equally. Pass the necessary adjusting journal entry. Show your working clearly.`;
    textHi = `${whoHi} बिना साझेदारी संलेख के साझेदार हैं। ${capWordHi}: ${caps}। 31 मार्च 2026 को समाप्त वर्ष का ${rs(profit)} शुद्ध लाभ निम्न करने के बाद वितरित किया गया: ${listHi}; शेष बराबर बाँटा गया। आवश्यक समायोजन प्रविष्टि कीजिए। कार्यकारी टिप्पणी स्पष्ट दिखाइए।`;
  } else {
    const shared =
      ratioText(done.ratio) === ratioText(should.ratio) ? `in their profit-sharing ratio ${ratioText(should.ratio)}` : `equally, although their profit-sharing ratio is ${ratioText(should.ratio)}`;
    const sharedHi = ratioText(done.ratio) === ratioText(should.ratio) ? `उनके लाभ-विभाजन अनुपात ${ratioText(should.ratio)} में` : `बराबर, जबकि उनका लाभ-विभाजन अनुपात ${ratioText(should.ratio)} है`;
    const lead = tpl === 'RATE' ? 'The following errors were found later' : 'The following were not provided for';
    const leadHi = tpl === 'RATE' ? 'बाद में ये त्रुटियाँ पाई गईं' : 'इनका प्रावधान नहीं किया गया';
    text = `${who} are partners. ${capWord}: ${caps}. The net profit of ${rs(profit)} for the year ended 31st March 2026 has been distributed ${shared}. ${lead}: ${list}. Pass the necessary adjusting journal entry. Show your working clearly.`;
    textHi = `${whoHi} साझेदार हैं। ${capWordHi}: ${caps}। 31 मार्च 2026 को समाप्त वर्ष का ${rs(profit)} शुद्ध लाभ ${sharedHi} बाँटा जा चुका है। ${leadHi}: ${listHi}। आवश्यक समायोजन प्रविष्टि कीजिए। कार्यकारी टिप्पणी स्पष्ट दिखाइए।`;
  }
  return { seed, template: tpl, case: c, text, textHi, items, solution: s };
}

// ─────────────────────────── marking ───────────────────────────

export type PaSide = 'DR' | 'CR';
export interface PaAnswer {
  /** per row: one side for the whole row (interest, salary, commission) or a side per partner (profit) and the amounts as typed */
  readonly rows: Readonly<Partial<Record<PaRowKind, { readonly side?: PaSide | ''; readonly sides?: Readonly<Record<string, PaSide | ''>>; readonly amounts: Readonly<Record<string, string>> }>>>;
  readonly net: Readonly<Record<string, { readonly side: PaSide | ''; readonly amount: string }>>;
  readonly account: 'CAPITAL' | 'CURRENT' | '';
}

export interface PaPart {
  readonly id: string;
  readonly en: string;
  readonly hi: string;
  readonly ok: boolean;
  /** why it is wrong, with this case's figures (empty when right) */
  readonly why: string;
  readonly whyHi: string;
}
export interface PaMark {
  readonly parts: readonly PaPart[];
  readonly marks: number;
  readonly outOf: number;
  /** the student's net effects do not add up to zero */
  readonly netNotZero: boolean;
  readonly mistakes: readonly string[];
}

/** Parse "12,500", "₹12500", "" (blank = zero). Null when it is not an amount. */
export function parsePaAmount(text: string | undefined): Money | null {
  const t = (text ?? '').replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
  if (t === '') return Money.ZERO;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Money.parse(t);
}

/** What still has to be filled before the answer can be marked (empty = ready). English and Hindi. */
export function paIncomplete(q: { solution: PaSolution; case: PaCase }, a: PaAnswer): { en: string; hi: string }[] {
  const out: { en: string; hi: string }[] = [];
  const ids = q.case.partners.map(p => p.id);
  for (const r of q.solution.rows) {
    const got = a.rows[r.kind];
    const [en, hi] = PA_ROW_LABEL[r.kind];
    if (!got) {
      out.push({ en: `${en}: fill the row.`, hi: `${hi}: पंक्ति भरिए।` });
      continue;
    }
    if (ids.some(i => parsePaAmount(got.amounts[i]) === null)) out.push({ en: `${en}: one amount is not a number.`, hi: `${hi}: एक राशि संख्या नहीं है।` });
    if (r.kind === 'PROFIT') {
      const unsided = ids.some(i => !parsePaAmount(got.amounts[i])?.isZero() && !got.sides?.[i]);
      if (unsided) out.push({ en: `${en}: choose Dr or Cr for every amount.`, hi: `${hi}: हर राशि के लिए नाम (Dr) या जमा (Cr) चुनिए।` });
    } else if (!got.side) out.push({ en: `${en}: choose Dr or Cr for the row.`, hi: `${hi}: पंक्ति के लिए नाम (Dr) या जमा (Cr) चुनिए।` });
  }
  if (ids.every(i => (a.net[i]?.amount ?? '').trim() === '')) out.push({ en: 'Net effect: fill the last row.', hi: 'शुद्ध प्रभाव: अंतिम पंक्ति भरिए।' });
  else {
    if (ids.some(i => parsePaAmount(a.net[i]?.amount) === null)) out.push({ en: 'Net effect: one amount is not a number.', hi: 'शुद्ध प्रभाव: एक राशि संख्या नहीं है।' });
    const unsided = ids.some(i => !parsePaAmount(a.net[i]?.amount)?.isZero() && !a.net[i]?.side);
    if (unsided) out.push({ en: 'Net effect: choose Dr or Cr for every amount.', hi: 'शुद्ध प्रभाव: हर राशि के लिए Dr या Cr चुनिए।' });
  }
  if (!a.account) out.push({ en: 'Entry: choose Capital or Current accounts.', hi: 'प्रविष्टि: पूँजी या चालू खाता चुनिए।' });
  return out;
}

const signed = (amount: string | undefined, side: PaSide | '' | undefined): Money => {
  const m = parsePaAmount(amount) ?? Money.ZERO;
  return side === 'DR' ? m.neg() : m;
};

/** The student's entry, built from their net row: debited partners, then credited. */
export function paEntryFrom(c: PaCase, a: PaAnswer): { debit: PaEntryLine[]; credit: PaEntryLine[] } {
  const ids = c.partners.map(p => p.id);
  const v = Object.fromEntries(ids.map(i => [i, signed(a.net[i]?.amount, a.net[i]?.side)]));
  return { debit: ids.filter(i => v[i]!.isNegative()).map(i => ({ id: i, amount: v[i]!.neg() })), credit: ids.filter(i => v[i]!.isPositive()).map(i => ({ id: i, amount: v[i]! })) };
}

/** Mark an answer the way the marking scheme does: one step per row of the table, one for the net effect, one for the entry. */
export function checkPa(q: { solution: PaSolution; case: PaCase }, a: PaAnswer): PaMark {
  const c = q.case,
    s = q.solution;
  const ids = c.partners.map(p => p.id);
  const name = (i: string) => c.partners.find(p => p.id === i)!.name;
  const parts: PaPart[] = [];
  for (const r of s.rows) {
    const got = a.rows[r.kind];
    const [en, hi] = PA_ROW_LABEL[r.kind];
    const mine = Object.fromEntries(ids.map(i => [i, r.kind === 'PROFIT' ? signed(got?.amounts[i], got?.sides?.[i]) : signed(got?.amounts[i], got?.side)]));
    const ok = ids.every(i => mine[i]!.equals(r.amount[i]!));
    const [why, whyHi] = ok ? ['', ''] : explainRow(c, s, r, mine, name);
    parts.push({ id: r.kind, en, hi, ok, why, whyHi });
  }
  const netMine = Object.fromEntries(ids.map(i => [i, signed(a.net[i]?.amount, a.net[i]?.side)]));
  const netOk = ids.every(i => netMine[i]!.equals(s.net[i]!));
  const netNotZero = !Money.sum(ids.map(i => netMine[i]!)).isZero();
  const right = ids.map(i => `${name(i)} ${side(s.net[i]!)} ${rs(s.net[i]!.abs())}`).join(', ');
  parts.push({
    id: 'NET',
    en: 'Net effect',
    hi: 'शुद्ध प्रभाव',
    ok: netOk,
    why: netOk
      ? ''
      : `${netNotZero ? 'Your net effects do not add up to zero, but a past adjustment only moves money between partners: the total profit does not change. ' : ''}Add each column: ${right}.`,
    whyHi: netOk ? '' : `${netNotZero ? 'आपके शुद्ध प्रभावों का योग शून्य नहीं है, जबकि पिछला समायोजन केवल साझेदारों के बीच राशि खिसकाता है: कुल लाभ नहीं बदलता। ' : ''}हर स्तंभ जोड़िए: ${right}।`,
  });
  const want = s.account === 'Current' ? 'CURRENT' : 'CAPITAL';
  const accOk = a.account === want;
  const mineEntry = paEntryFrom(c, a);
  const entryOk = accOk && netOk;
  parts.push({
    id: 'ENTRY',
    en: 'Adjusting entry',
    hi: 'समायोजन प्रविष्टि',
    ok: entryOk,
    why: entryOk
      ? ''
      : !accOk
        ? c.fixed
          ? 'Capitals are fixed, so the capital accounts are never touched for adjustments: pass the entry through the partners’ Current Accounts.'
          : 'Capitals are fluctuating, so there are no current accounts: pass the entry through the partners’ Capital Accounts.'
        : `Debit the partners whose net effect is Dr and credit those whose net effect is Cr: ${s.debit.map(l => `${name(l.id)} ${rs(l.amount)}`).join(', ')} Dr; to ${s.credit.map(l => `${name(l.id)} ${rs(l.amount)}`).join(', ')}.${mineEntry.debit.length === 0 || mineEntry.credit.length === 0 ? ' An entry needs at least one debit and one credit.' : ''}`,
    whyHi: entryOk
      ? ''
      : !accOk
        ? c.fixed
          ? 'पूँजियाँ स्थायी हैं, इसलिए समायोजन के लिए पूँजी खाते नहीं छुए जाते: प्रविष्टि साझेदारों के चालू खातों से कीजिए।'
          : 'पूँजियाँ परिवर्तनशील हैं, इसलिए चालू खाते नहीं होते: प्रविष्टि साझेदारों के पूँजी खातों से कीजिए।'
        : `जिनका शुद्ध प्रभाव Dr है उन्हें नाम और जिनका Cr है उन्हें जमा कीजिए: ${s.debit.map(l => `${name(l.id)} ${rs(l.amount)}`).join(', ')} नाम; ${s.credit.map(l => `${name(l.id)} ${rs(l.amount)}`).join(', ')} जमा।`,
  });
  const marks = parts.filter(p => p.ok).length;
  return { parts, marks, outOf: parts.length, netNotZero, mistakes: parts.filter(p => !p.ok).map(p => `past-adjust:${p.id}`) };
}

const side = (m: Money) => (m.isNegative() ? 'Dr' : 'Cr');

function explainRow(c: PaCase, s: PaSolution, r: PaRow, mine: Record<string, Money>, name: (i: string) => string): [string, string] {
  const ids = c.partners.map(p => p.id);
  const expect = ids.map(i => `${name(i)} ${side(r.amount[i]!)} ${rs(r.amount[i]!.abs())}`).join(', ');
  const sameSize = ids.every(i => mine[i]!.abs().equals(r.amount[i]!.abs()));
  const flipped = sameSize && ids.some(i => !r.amount[i]!.isZero()) && ids.every(i => mine[i]!.equals(r.amount[i]!.neg()));
  const flipEn = flipped ? 'The amounts are right but the side is reversed. ' : '';
  const flipHi = flipped ? 'राशियाँ सही हैं पर पक्ष उल्टा है। ' : '';
  switch (r.kind) {
    case 'IOC': {
      const d = c.done.iocRate,
        w = c.should.iocRate;
      const how =
        w === 0n
          ? `With no deed the Indian Partnership Act 1932 allows no interest on capital, so the ${d}% already credited is taken back (Dr).`
          : d === 0n
            ? `Interest on capital = capital × ${w}%; it was left out, so it is credited now (Cr).`
            : `Only the difference is adjusted: ${w}% − ${d}% = ${w - d}% of each capital (${w > d ? 'Cr, it was short' : 'Dr, it was too much'}).`;
      const howHi =
        w === 0n
          ? `संलेख न होने पर भारतीय साझेदारी अधिनियम 1932 के अनुसार पूँजी पर ब्याज नहीं मिलता, इसलिए जमा किया गया ${d}% वापस लिया जाता है (Dr)।`
          : d === 0n
            ? `पूँजी पर ब्याज = पूँजी × ${w}%; यह छूट गया था, इसलिए अब जमा किया जाता है (Cr)।`
            : `केवल अंतर समायोजित होता है: ${w}% − ${d}% = हर पूँजी का ${w - d}% (${w > d ? 'Cr, कम दिया गया था' : 'Dr, अधिक दिया गया था'})।`;
      return [`${flipEn}${how} ${expect}.`, `${flipHi}${howHi} ${expect}।`];
    }
    case 'IOD': {
      const rate = c.should.iodRate - c.done.iodRate;
      const year = ids.every(i => mine[i]!.abs().equals(r.amount[i]!.abs().mulRatio(2n, 1n, 'HALF_UP')));
      const how = `When dates are not given, interest on drawings is for an average of 6 months: drawings × ${rate}% × 6/12. It is charged to the partner (Dr).`;
      const howHi = `तिथियाँ न दी हों तो आहरण पर ब्याज औसतन 6 माह का होता है: आहरण × ${rate}% × 6/12। यह साझेदार से वसूला जाता है (Dr)।`;
      return [`${flipEn}${year ? 'You took a full year. ' : ''}${how} ${expect}.`, `${flipHi}${year ? 'आपने पूरा वर्ष लिया। ' : ''}${howHi} ${expect}।`];
    }
    case 'SALARY': {
      const month = ids.some(i => !r.amount[i]!.isZero() && mine[i]!.abs().mulRatio(12n, 1n, 'HALF_UP').equals(r.amount[i]!.abs()));
      const reverse = Object.values(c.done.salary).some(m => m.isPositive()) && !Object.values(c.should.salary).some(m => m.isPositive());
      const how = reverse
        ? 'With no deed the Act allows no salary to a partner, so the salary credited is taken back (Dr).'
        : 'The salary for the whole year (monthly salary × 12) was left out, so it is credited (Cr) to that partner only.';
      const howHi = reverse ? SALARY_BACK_HI : SALARY_OMITTED_HI;
      return [`${flipEn}${month ? 'You took one month only. ' : ''}${how} ${expect}.`, `${flipHi}${month ? 'आपने केवल एक माह लिया। ' : ''}${howHi} ${expect}।`];
    }
    case 'COMMISSION':
      return [`${flipEn}${COMMISSION_OMITTED_EN} ${expect}.`, `${flipHi}${COMMISSION_OMITTED_HI} ${expect}।`];
    case 'PROFIT': {
      const right = s.should.residual,
        was = s.done.residual;
      const how = `The profit left to share changes too: it should be ${rs(right)} in ${ratioText(c.should.ratio)}, but ${rs(was)} was shared in ${ratioText(c.done.ratio)}. For each partner: correct share − share already credited (minus = Dr, plus = Cr).`;
      const howHi = `बाँटने योग्य लाभ भी बदलता है: ${ratioText(c.should.ratio)} में ${rs(right)} बँटना चाहिए था, पर ${ratioText(c.done.ratio)} में ${rs(was)} बाँटा गया। हर साझेदार: सही हिस्सा − पहले जमा हिस्सा (ऋण = Dr, धन = Cr)।`;
      return [`${flipEn}${how} ${expect}.`, `${flipHi}${howHi} ${expect}।`];
    }
  }
}

/** The hint ladder for a question: what to do, then the first figures, then the check. */
export function paHints(q: PaQuestion): { en: string; hi: string }[] {
  const c = q.case,
    s = q.solution;
  const first = c.partners[0]!;
  const r0 = s.rows[0]!;
  return [
    {
      en: 'Do not reopen the accounts. Make a table with one column per partner: for every item, what the partner SHOULD have got minus what they DID get.',
      hi: 'खाते दोबारा न खोलें। हर साझेदार के लिए एक स्तंभ वाली तालिका बनाइए: हर मद में साझेदार को जो मिलना चाहिए था, उसमें से जो मिला वह घटाइए।',
    },
    {
      en: `Start with the first row (${PA_ROW_LABEL[r0.kind][0]}): for ${first.name} it is ${side(r0.amount[first.id]!)} ${rs(r0.amount[first.id]!.abs())}. Then the profit row: the profit left to share should be ${rs(s.should.residual)} in ${ratioText(c.should.ratio)}.`,
      hi: `पहली पंक्ति (${PA_ROW_LABEL[r0.kind][1]}) से शुरू कीजिए: ${first.name} के लिए ${side(r0.amount[first.id]!)} ${rs(r0.amount[first.id]!.abs())}। फिर लाभ की पंक्ति: बाँटने योग्य लाभ ${ratioText(c.should.ratio)} में ${rs(s.should.residual)} होना चाहिए।`,
    },
    {
      en: `Check: the net effects must add up to zero. The entry goes through the partners’ ${s.account} Accounts${c.fixed ? ' because capitals are fixed' : ''}.`,
      hi: `जाँच: शुद्ध प्रभावों का योग शून्य होना चाहिए। प्रविष्टि साझेदारों के ${s.account === 'Current' ? 'चालू' : 'पूँजी'} खातों से होती है${c.fixed ? ', क्योंकि पूँजियाँ स्थायी हैं' : ''}।`,
    },
  ];
}

/** Parse "3:2:1" into whole numbers. Null when it is not a ratio of whole numbers. */
export function parsePaRatio(text: string): bigint[] | null {
  const parts = text.split(/[:：/]/).map(x => x.trim());
  if (parts.length < 2 || parts.some(p => !/^\d{1,4}$/.test(p))) return null;
  return parts.map(p => BigInt(p));
}

/** Format a signed adjustment the way the table prints it: "Cr ₹12,000", "Dr ₹4,000", "—" for nil. */
export function paCell(m: Money): string {
  return m.isZero() ? '—' : `${side(m)} ${rs(m.abs())}`;
}
export const paRs = rs;
