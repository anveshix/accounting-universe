import { describe, expect, it } from 'vitest';
import { CLIP_POINTS, FULL_MARKS_BONUS, aiBlock, approved, clipFile, parseClipFile, parseReviewFile, peerRewards, reviewFile, screenClip, type Review, type Scores } from '../src/peer';

const GOOD =
  'A trade discount is deducted from the list price on the invoice, so it is not recorded in the books. Cash discount is given for prompt payment and it is recorded as an expense for the seller and income for the buyer.';
const clip = (script: string, over = {}) => ({ clause: 'XI.1.terms', script, seconds: 45, bytes: 2_000_000, ...over });
const codes = (script: string, over = {}) => screenClip(clip(script, over)).map(b => b.code);
const S = (accuracy: 0 | 1 | 2, clarity: 0 | 1 | 2, example: 0 | 1 | 2, focus: 0 | 1 | 2): Scores => ({ accuracy, clarity, example, focus });
const review = (scores: Scores, flagged = false): Review => ({ reviewer: 'Asha', scores, flagged, at: 1 });

describe('automatic filter', () => {
  it('lets a correct, on-topic explanation through', () => {
    expect(codes(GOOD)).toEqual([]);
  });
  it('lets a Hindi explanation through', () => {
    expect(codes('व्यापारिक बट्टा सूची मूल्य में से बीजक पर ही घटा दिया जाता है, इसलिए इसे पुस्तकों में दर्ज नहीं करते। नकद बट्टा शीघ्र भुगतान पर मिलता है और इसे पुस्तकों में दर्ज किया जाता है, विक्रेता के लिए यह व्यय है।')).toEqual(
      [],
    );
  });
  it('blocks chat that is not about the topic', () => {
    expect(codes('Hello friends yesterday the cricket match was amazing and our team won easily, we all went out for pizza afterwards and watched a new movie together at night')).toContain(
      'OFF_TOPIC',
    );
  });
  it('blocks contact details and requests to connect', () => {
    for (const extra of ['Call me on 98765 43210.', 'Mail asha@example.com.', 'See www.example.com.', 'Follow me on instagram.', 'मेरा नंबर लिख लो।'])
      expect(codes(`${GOOD} ${extra}`), extra).toContain('CONTACT');
  });
  it('does not mistake a money amount for a phone number', () => {
    expect(codes(`${GOOD} The list price is ₹98,76,54,321 and also ₹9876543210.`)).not.toContain('CONTACT');
  });
  it('blocks rude words', () => {
    expect(codes(`${GOOD} You idiot.`)).toContain('ABUSE');
  });
  it('blocks listed misconceptions but not their correct denial', () => {
    expect(codes(`${GOOD} Trade discount is recorded in the books.`)).toContain('WRONG');
    expect(codes(`${GOOD} Drawings are an expense.`)).toContain('WRONG');
    expect(codes(`${GOOD} Assets = liabilities - capital.`)).toContain('WRONG');
    expect(codes(`${GOOD} Drawings are not an expense.`)).not.toContain('WRONG');
    expect(codes(`${GOOD} Assets = liabilities + capital.`)).not.toContain('WRONG');
  });
  it('enforces length limits', () => {
    expect(codes(GOOD, { seconds: 2 })).toContain('LENGTH');
    expect(codes(GOOD, { seconds: 90 })).toContain('LENGTH');
    expect(codes(GOOD, { bytes: 20_000_000 })).toContain('LENGTH');
    expect(codes('Trade discount is deducted.')).toContain('SHORT');
    expect(codes(`${GOOD} `.repeat(6))).toContain('LONG');
  });
  it('the AI verdict can only block', () => {
    expect(['OK', 'UNSURE', 'NOT_CHECKED'].map(v => aiBlock(v as 'OK'))).toEqual([null, null, null]);
    expect(['OFF_TOPIC', 'WRONG', 'UNSAFE'].every(v => aiBlock(v as 'WRONG'))).toBe(true);
  });
});

describe('rubric, points and badges', () => {
  it('needs full accuracy and focus, 6 of 8, and no flag', () => {
    expect(approved(review(S(2, 1, 1, 2)))).toBe(true);
    expect(approved(review(S(1, 2, 2, 2)))).toBe(false);
    expect(approved(review(S(2, 2, 2, 1)))).toBe(false);
    expect(approved(review(S(2, 0, 1, 2)))).toBe(false);
    expect(approved(review(S(2, 2, 2, 2), true))).toBe(false);
  });
  it('pays once per topic, only for the learner’s own approved clips', () => {
    const c = (clause: string, scores: Scores, mine = true) => ({ clause, mine, review: review(scores) });
    const r = peerRewards([c('a', S(2, 1, 1, 2)), c('a', S(2, 2, 2, 2)), c('b', S(1, 2, 2, 2)), c('c', S(2, 2, 2, 2), false), { clause: 'd', mine: true }]);
    expect(r).toEqual({ points: CLIP_POINTS + FULL_MARKS_BONUS, topics: 1, badges: ['explainer'] });
    expect(peerRewards(['a', 'b', 'c', 'd', 'e'].map(x => c(x, S(2, 2, 2, 2)))).badges).toEqual(['explainer', 'full-marks', 'guide']);
  });
});

describe('files between classmates', () => {
  const meta = { id: 'abcd-1234-efgh', clause: 'XI.1.terms', author: 'Ravi', script: GOOD, seconds: 40, createdAt: 5, mime: 'video/webm;codecs=vp8,opus' };
  it('round-trips a clip and a review', () => {
    expect(parseClipFile(clipFile(meta, 'QUJD'))).toEqual({ ok: true, value: { meta, media: 'QUJD' } });
    const r = review(S(2, 2, 1, 2));
    expect(parseReviewFile(reviewFile(meta.id, r))).toEqual({ ok: true, value: { clipId: meta.id, review: r } });
  });
  it('refuses damaged or dangerous files', () => {
    for (const bad of ['nonsense', '{}', clipFile({ ...meta, mime: 'text/html' }, 'QUJD'), clipFile({ ...meta, clause: 'XX' }, 'QUJD'), clipFile(meta, '<script>')])
      expect(parseClipFile(bad).ok).toBe(false);
    expect(parseReviewFile(reviewFile(meta.id, { ...review(S(2, 2, 2, 2)), scores: { accuracy: 9 } as unknown as Scores })).ok).toBe(false);
  });
});
