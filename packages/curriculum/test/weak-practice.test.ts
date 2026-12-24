import { describe, expect, it } from 'vitest';
import {
  BANDS,
  SKILLS,
  apportion,
  buildPracticeSet,
  checkAnswer,
  makeQuestion,
  quickCheckSet,
  summariseSet,
  topicStats,
  topicsFor,
  weakTopics,
  type Attempt,
  type PracticeItem,
  type TopicStat,
} from '../src';
import { hindiTermsIn } from '../src/i18n';

let clock = 0;
/** One answer: right (full marks) or wrong (zero). */
const at = (skill: string, right: boolean, over: Partial<Attempt> = {}): Attempt => {
  const s = SKILLS.find(x => x.skill === skill)!;
  return { t: ++clock, skill, clause: s.clause, seed: 1, mode: 'PRACTICE', marks: right ? 1 : 0, outOf: 1, hintsUsed: 0, mistakes: [], correctParts: right ? 1 : 0, parts: 1, ...over };
};
const row = (stats: readonly TopicStat[], clause: string) => stats.find(s => s.clause === clause)!;
const DEP = 'XI.2.depreciation',
  BRS = 'XI.2.brs';

describe('weak-topic detection', () => {
  it('no answers → every topic untested, nothing weak', () => {
    const s = topicStats([], 'XI');
    expect(s.length).toBe(topicsFor('XI').length);
    expect(s.every(x => x.status === 'untested' && x.mastery === null)).toBe(true);
    expect(weakTopics(s)).toEqual([]);
  });

  it('mastery = recency-weighted marks pulled towards 50 % by 1.5 pseudo-answers (hand-worked)', () => {
    // one wrong answer: (0 + 1.5 × 0.5) / (1 + 1.5) = 0.30 → weak
    expect(row(topicStats([at('dep-slm', false)], 'XI'), DEP).mastery).toBeCloseTo(0.3, 10);
    expect(row(topicStats([at('dep-slm', false)], 'XI'), DEP).status).toBe('weak');
    // right, right, then wrong (newest): weights 1, 0.8, 0.64 → (0 + 0.8 + 0.64 + 0.75) / (2.44 + 1.5) = 0.5558…
    const s = row(topicStats([at('dep-slm', true), at('dep-slm', true), at('dep-slm', false)], 'XI'), DEP);
    expect(s.mastery).toBeCloseTo(2.19 / 3.94, 10);
    expect(s.status).toBe('shaky');
    expect(s.raw).toBeCloseTo(2 / 3, 10);
    // the same answers in the other order: the newest is right, so the topic is stronger
    clock = 0;
    const later = row(topicStats([at('dep-slm', false), at('dep-slm', true), at('dep-slm', true)], 'XI'), DEP);
    expect(later.mastery!).toBeGreaterThan(s.mastery!);
  });

  it('a topic with no lost mark is never flagged; a hint-assisted full mark counts as 75 %', () => {
    expect(row(topicStats([at('dep-slm', true)], 'XI'), DEP).status).toBe('strong');
    const hinted = row(topicStats([at('dep-slm', true, { hintsUsed: 1 })], 'XI'), DEP);
    expect(hinted.mastery).toBeCloseTo((0.75 + 0.75) / 2.5, 10); // 0.6
    expect(hinted.status).toBe('shaky');
  });

  it('finds the weakest band and the commonest mistakes of a topic', () => {
    const a = [
      at('bl-xi-2-depreciation-ru', true),
      at('bl-xi-2-depreciation-ru', true),
      at('dep-wdv', false, { mistakes: ['used cost every year'] }),
      at('dep-slm', false, { mistakes: ['used cost every year', 'forgot scrap'] }),
    ];
    const s = row(topicStats(a, 'XI'), DEP);
    expect(s.bands.RU).toEqual({ attempts: 2, accuracy: 1 });
    expect(s.bands.AP.attempts).toBe(2);
    expect(s.bands.AP.accuracy).toBe(0);
    expect(s.bands.AEC.accuracy).toBeNull();
    expect(s.weakestBand).toBe('AP');
    expect(s.mistakes).toEqual(['used cost every year', 'forgot scrap']);
    expect(s.objective).toBe(2);
  });

  it('weakest topic first; only weak and shaky topics are listed', () => {
    const a = [at('dep-slm', false), at('dep-slm', false), at('brs', true), at('brs', false), at('bl-xi-2-journal-ru', true)];
    const w = weakTopics(topicStats(a, 'XI'));
    expect(w.map(x => x.clause)).toEqual([DEP, BRS]);
  });

  it('Class XII Option II leaves out the Option I units (XII.3 and XII.4)', () => {
    expect(topicsFor('XII', 'OPTION_I_ANALYSIS').some(c => c.startsWith('XII.3.'))).toBe(true);
    expect(topicsFor('XII', 'OPTION_II_COMPUTERISED').some(c => /^XII\.[34]\./.test(c))).toBe(false);
  });
});

describe('apportion (largest remainder)', () => {
  it('hand-worked splits', () => {
    expect(apportion(30, [0.4, 0.3, 0.3])).toEqual([12, 9, 9]);
    expect(apportion(50, [0.4, 0.3, 0.3])).toEqual([20, 15, 15]);
    expect(apportion(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(apportion(0, [1, 2])).toEqual([0, 0]);
  });
});

/** A student who answered one objective question per topic, getting depreciation, BRS and adjustments wrong. */
function diagnosed(): Attempt[] {
  clock = 0;
  return quickCheckSet('XI', 'OPTION_I_ANALYSIS', 3).map(it => {
    const q = makeQuestion(it.skill, it.seed);
    const right = ![DEP, BRS, 'XI.3.adjustments'].includes(it.clause);
    return {
      t: ++clock,
      skill: it.skill,
      clause: it.clause,
      seed: it.seed,
      mode: 'PRACTICE',
      marks: right ? q.marks : 0,
      outOf: q.marks,
      hintsUsed: 0,
      mistakes: [],
      correctParts: right ? 1 : 0,
      parts: 1,
    } as Attempt;
  });
}
const bandIndex = (i: PracticeItem) => BANDS.indexOf(i.band);

describe('quick check (cold start)', () => {
  it('one objective, bilingual question per Class XI topic', () => {
    const qc = quickCheckSet('XI');
    expect(qc.map(i => i.clause)).toEqual(topicsFor('XI'));
    expect(qc.every(i => i.objective && i.hindi)).toBe(true);
    for (const i of qc) expect(makeQuestion(i.skill, i.seed).parts.every(p => p.kind === 'CHOICE')).toBe(true);
  });
});

describe('practice sets of 30 and 50', () => {
  it('refuses kindly when there is nothing to go on (English and Hindi)', () => {
    const r = buildPracticeSet({ attempts: [], cls: 'XI', size: 30, seed: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toMatch(/objective questions/);
      expect(r.reasonHi).toMatch(/वस्तुनिष्ठ/);
    }
  });

  for (const [size, mix] of [
    [30, { RU: 12, AP: 9, AEC: 9 }],
    [50, { RU: 20, AP: 15, AEC: 15 }],
  ] as const) {
    it(`${size} questions: exact CBSE mix, weak topics first, no repeats, a ladder from fundamentals up`, () => {
      const r = buildPracticeSet({ attempts: diagnosed(), cls: 'XI', size, seed: 11 });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const { set } = r;
      expect(set.items.length).toBe(size);
      expect(set.mix).toEqual(mix);
      const topics = set.topics.map(t => t.clause);
      for (const weak of [DEP, BRS, 'XI.3.adjustments']) expect(topics).toContain(weak);
      expect(set.items.every(i => topics.includes(i.clause) && i.clause.startsWith('XI.'))).toBe(true);
      const qs = set.items.map(i => makeQuestion(i.skill, i.seed));
      expect(new Set(qs.map(q => q.stem)).size).toBe(size);
      qs.forEach((q, k) => {
        expect(q.clause).toBe(set.items[k]!.clause);
        expect(q.typology).toBe(set.items[k]!.band);
      });
      for (let k = 1; k < size; k++) expect(bandIndex(set.items[k]!)).toBeGreaterThanOrEqual(bandIndex(set.items[k - 1]!));
      // every weak topic gets at least 3 questions and at least as many as any strong filler topic
      const count = (c: string) => set.items.filter(i => i.clause === c).length;
      const weakMin = Math.min(...[DEP, BRS, 'XI.3.adjustments'].map(count));
      expect(weakMin).toBeGreaterThanOrEqual(3);
      for (const t of set.topics.filter(t => t.status === 'strong')) expect(count(t.clause)).toBeLessThanOrEqual(weakMin);
      // the missed objective questions come back as retries
      expect(set.items.some(i => i.why === 'retry')).toBe(true);
      // bilingual: at least 4 in 5 questions have a full Hindi version
      expect(set.items.filter(i => i.hindi).length / size).toBeGreaterThanOrEqual(0.8);
    });
  }

  it('is deterministic for a seed and changes with the seed', () => {
    const a = diagnosed();
    const x = buildPracticeSet({ attempts: a, cls: 'XI', size: 30, seed: 5 }),
      y = buildPracticeSet({ attempts: a, cls: 'XI', size: 30, seed: 5 }),
      z = buildPracticeSet({ attempts: a, cls: 'XI', size: 30, seed: 6 });
    expect(x).toEqual(y);
    expect(x).not.toEqual(z);
  });

  it('a missed numerical skill comes back as “similar” questions with NEW numbers, and the answers are right (independent oracle)', () => {
    clock = 0;
    const missed = makeQuestion('dep-slm', 3);
    const a = [at('dep-slm', false, { seed: 3, mistakes: ['forgot scrap'] }), at('dep-slm', false, { seed: 4 }), at('brs', false), at('bl-xi-1-intro-ru', false)];
    const r = buildPracticeSet({ attempts: a, cls: 'XI', size: 30, seed: 2 });
    if (!r.ok) throw new Error(r.reason);
    const similar = r.set.items.filter(i => i.skill === 'dep-slm');
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.every(i => i.why === 'similar' && i.seed !== 3 && i.seed !== 4)).toBe(true);
    for (const i of similar) {
      const q = makeQuestion(i.skill, i.seed);
      expect(q.stem).not.toBe(missed.stem);
      // oracle: (cost − scrap) ÷ life, in paise, half-up — worked from the stem's own numbers, not from the engine
      const m = /costs ₹([\d,]+)\.00, has an estimated life of (\d+) years and a scrap value of ₹([\d,]+)\.00/.exec(q.stem)!;
      const paise = (BigInt(m[1]!.replace(/,/g, '')) - BigInt(m[3]!.replace(/,/g, ''))) * 100n;
      const life = BigInt(m[2]!);
      const v = (paise * 2n + life) / (2n * life);
      expect(checkAnswer(q.parts[0]!, `${v / 100n}.${String(v % 100n).padStart(2, '0')}`)).toBe(true);
    }
  });

  it('a chosen focus topic gets the whole set', () => {
    const r = buildPracticeSet({ attempts: diagnosed(), cls: 'XI', size: 30, seed: 9, focus: [DEP] });
    if (!r.ok) throw new Error(r.reason);
    expect(r.set.topics.map(t => t.clause)).toEqual([DEP]);
    expect(r.set.items.length).toBe(30);
    // the topic has fewer distinct Remember/Understand questions than the 12 the mix asks for: it uses every one of them
    // and the other bands take up the rest
    const ruSkills = SKILLS.filter(s => s.clause === DEP && s.typology === 'RU').map(s => s.skill);
    const ruStems = new Set(ruSkills.flatMap(k => Array.from({ length: 600 }, (_, i) => makeQuestion(k, i + 1).stem)));
    expect(r.set.mix.RU).toBe(Math.min(12, ruStems.size));
    expect(r.set.mix.AP + r.set.mix.AEC).toBe(30 - r.set.mix.RU);
  });

  it('works for Class XII (Option II) without leaving its topics', () => {
    clock = 0;
    const xii = SKILLS.filter(s => s.clause.startsWith('XII.1.') && s.skill.startsWith('bl-'))
      .slice(0, 6)
      .map((s, k) => at(s.skill, k % 2 === 0));
    const r = buildPracticeSet({ attempts: xii, cls: 'XII', route: 'OPTION_II_COMPUTERISED', size: 50, seed: 4 });
    if (!r.ok) throw new Error(r.reason);
    expect(r.set.items.length).toBe(50);
    expect(r.set.items.every(i => i.clause.startsWith('XII.') && !/^XII\.[34]\./.test(i.clause))).toBe(true);
  });
});

describe('set summary', () => {
  it('adds marks by topic and band and lists topics under 60 % for another round', () => {
    const items: PracticeItem[] = [
      { skill: 'a', seed: 1, clause: DEP, band: 'RU', why: 'fresh', objective: true, hindi: true },
      { skill: 'b', seed: 1, clause: DEP, band: 'AP', why: 'similar', objective: false, hindi: false },
      { skill: 'c', seed: 1, clause: BRS, band: 'AEC', why: 'retry', objective: true, hindi: true },
    ];
    const s = summariseSet(items, [{ marks: 1, outOf: 1 }, { marks: 0, outOf: 2 }, undefined]);
    expect(s).toEqual({
      answered: 2,
      marks: 1,
      outOf: 3,
      byTopic: [
        { clause: DEP, marks: 1, outOf: 3 },
        { clause: BRS, marks: 0, outOf: 0 },
      ],
      byBand: { RU: { marks: 1, outOf: 1 }, AP: { marks: 0, outOf: 2 }, AEC: { marks: 0, outOf: 0 } },
      again: [DEP],
    });
  });
});

describe('Hindi key terms beside English (for numericals without a full Hindi version)', () => {
  it('finds terms in order, longest match first, no duplicates', () => {
    expect(hindiTermsIn('Machinery bought for ₹60,000 was depreciated on the Written Down Value method; find the book value and the profit or loss.')).toEqual([
      ['Machinery', 'मशीनरी'],
      ['Written Down Value', 'अपलिखित मूल्य'],
      ['book value', 'पुस्तक मूल्य'],
      ['profit', 'लाभ'],
      ['loss', 'हानि'],
    ]);
    expect(hindiTermsIn('Nothing to see here.')).toEqual([]);
  });
});

describe('weak-practice machine', () => {
  it('needs answers before a set, an answer before moving on, and ends at the results', async () => {
    const { Machine } = await import('../../engine/src');
    const { WEAK_PRACTICE } = await import('../src');
    const m = new Machine(WEAK_PRACTICE, { ready: false, answered: false, last: false });
    expect(m.send('START').reason).toMatch(/quick check/);
    m.ctx.ready = true;
    expect(m.send('START').ok).toBe(true);
    expect(m.send('NEXT').reason).toMatch(/Answer this question first/);
    m.ctx.answered = true;
    expect(m.send('FINISH').reason).toMatch(/more questions/);
    expect(m.send('NEXT').ok).toBe(true);
    m.ctx.last = true;
    expect(m.send('NEXT').reason).toMatch(/last question/);
    expect(m.send('FINISH').ok).toBe(true);
    expect(m.state).toBe('RESULTS');
    expect(m.send('AGAIN').ok).toBe(true);
    expect(m.state).toBe('CHOOSE');
    m.send('START');
    expect(m.send('STOP').ok).toBe(true); // ending early still shows the results so far
    expect(m.state).toBe('RESULTS');
  });
});
