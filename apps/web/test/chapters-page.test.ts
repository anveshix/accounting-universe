// @vitest-environment jsdom
import { CHAPTERS, chaptersFor, contentOf, leafKeys } from '@accounting-universe/curriculum';
import { beforeEach, describe, expect, it } from 'vitest';
import { chaptersPage } from '../src/pages/chapters';
import { runDisposers } from '../src/machine-dom';
import { state } from '../src/state';
import { resetAll } from '../src/store';

/** Drives the chapter studio in a DOM. The browser suite e2e/web-app-chapters.cjs covers the same flows in Chromium at phone and laptop sizes. */
const open = (...rest: string[]) => {
  runDisposers();
  document.body.innerHTML = '';
  const root = chaptersPage(rest);
  document.body.append(root);
  return root;
};
const saved = () =>
  JSON.parse(localStorage.getItem('au-chapters-v1') ?? '{}') as Record<string, { quizBest?: number; cbmBest?: number; recallBest?: number; ticket?: unknown; run?: { answers: unknown[] } }>;

/** Answer the current question: pick the right option (or a wrong one) and press a confidence button. */
function answer(root: HTMLElement, right: boolean, conf: 1 | 2 | 3) {
  const id = root.getAttribute('data-chapter')!;
  const n = Number(root.querySelector('[data-quiz-count]')!.getAttribute('data-quiz-count')) - 1;
  const q = contentOf(id)!.questions[n]!;
  const inputs = [...root.querySelectorAll<HTMLInputElement>('.q-option input')];
  const pick = inputs.find(i => (right ? i.value === q.a : i.value !== q.a))!;
  pick.checked = true;
  pick.dispatchEvent(new Event('change', { bubbles: true }));
  root.querySelector<HTMLButtonElement>(`[data-conf="${conf}"]`)!.click();
}

describe('Chapter studio', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    state.profile = { ...state.profile, cls: 'XII', route: 'OPTION_I_ANALYSIS' };
  });

  it('lists every chapter of the class as a card, and switches class', () => {
    let root = open();
    expect(root.querySelectorAll('[data-chapter-card]').length).toBe(chaptersFor('XII', 'OPTION_I_ANALYSIS').length);
    root = open('XI');
    expect(root.querySelectorAll('[data-chapter-card]').length).toBe(10);
    expect(root.querySelector('[data-chapter-switch]')!.getAttribute('href')).toBe('#/chapter/XII');
    expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);
  });

  it('draws a colourful mind map with every branch and leaf, and the same as cards for phones', () => {
    for (const c of CHAPTERS) {
      const root = open(c.id);
      const k = contentOf(c.id)!;
      const map = root.querySelector('[data-mindmap]')!;
      expect(map.querySelectorAll('.mm-branch').length).toBe(k.branches.length);
      expect(map.querySelectorAll('.mm-leaf').length).toBe(leafKeys(k).length);
      expect(map.getAttribute('viewBox')).toMatch(/^0 0 1240 \d+/);
      expect(root.querySelectorAll('.mm-phone-only .mm-card').length).toBe(k.branches.length);
      expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it('blank-map recall hides every point, then scores and saves the best', () => {
    const root = open('xi05');
    const k = contentOf('xi05')!;
    root.querySelector<HTMLButtonElement>('[data-recall-start]')!.click();
    const total = leafKeys(k).length;
    expect(root.querySelectorAll('[data-reveal]').length).toBe(total);
    let n = 0;
    while (root.querySelector('[data-reveal]')) {
      root.querySelector<HTMLButtonElement>('[data-reveal]')!.click();
      root.querySelector<HTMLButtonElement>(n === 0 ? '[data-missed]' : '[data-recalled]')!.click();
      n++;
    }
    const res = root.querySelector('[data-recall-result]')!;
    expect(Number(res.getAttribute('data-recall-result'))).toBe(Math.round(((total - 1) / total) * 100));
    expect(res.textContent).toContain(k.branches[0]!.en);
    expect(saved().xi05!.recallBest).toBe(Math.round(((total - 1) / total) * 100));
  });

  it('runs the 25-question quiz through its state machine, with confidence marks and calibration', () => {
    const root = open('xii04', 'quiz');
    const stage = root.querySelector('.quiz-stage')!;
    expect(stage.getAttribute('data-machine')).toBe('chapter-quiz');
    expect(stage.getAttribute('data-state')).toBe('ANSWERING');
    // checking without an option is refused with a reason, not silently ignored
    const sure = root.querySelector<HTMLButtonElement>('[data-conf="3"]')!;
    expect(sure.classList.contains('unavailable')).toBe(true);
    sure.click();
    expect(root.querySelector('[data-quiz-refusal]')!.textContent).toMatch(/Pick an option first/);
    expect(stage.getAttribute('data-state')).toBe('ANSWERING');
    // 20 right and sure, 3 wrong and sure, 2 wrong and guessing → 20, CBM 20×3 − 3×6 + 0 = 42
    for (let i = 0; i < 25; i++) {
      const right = i < 20;
      answer(root, right, i < 23 ? 3 : 1);
      expect(stage.getAttribute('data-state')).toBe('CHECKED');
      expect(root.querySelector('[data-result]')!.getAttribute('data-result')).toBe(right ? 'right' : 'wrong');
      const next = root.querySelector<HTMLButtonElement>(i === 24 ? '[data-quiz-finish]' : '[data-quiz-next]')!;
      next.click();
    }
    expect(stage.getAttribute('data-state')).toBe('RESULTS');
    expect(root.querySelector('[data-score]')!.getAttribute('data-score')).toBe('20');
    expect(root.querySelector('[data-cbm]')!.getAttribute('data-cbm')).toBe('42');
    expect(root.querySelector('[data-confident-wrong]')!.getAttribute('data-confident-wrong')).toBe('3');
    expect(root.querySelector('[data-verdict]')!.getAttribute('data-verdict')).toBe('well-calibrated');
    expect(root.querySelectorAll('.quiz-gaps li').length).toBe(3);
    expect(saved().xii04).toMatchObject({ quizBest: 20, cbmBest: 42 });
    expect(saved().xii04!.run).toBeUndefined();
    root.querySelector<HTMLButtonElement>('[data-quiz-again]')!.click();
    expect(stage.getAttribute('data-state')).toBe('ANSWERING');
    expect(root.querySelector('[data-quiz-count]')!.getAttribute('data-quiz-count')).toBe('1');
    expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);
  });

  it('keeps a quiz in progress when the student leaves and comes back', () => {
    let root = open('xi03', 'quiz');
    answer(root, true, 2);
    root.querySelector<HTMLButtonElement>('[data-quiz-next]')!.click();
    answer(root, false, 3);
    expect(saved().xi03!.run!.answers.length).toBe(2);
    root = open('xi03', 'quiz');
    expect(root.querySelector('[data-quiz-count]')!.getAttribute('data-quiz-count')).toBe('3');
    expect(root.querySelector('.quiz-running')!.textContent).toContain('1 right');
  });

  it('the exit ticket refuses an empty line with a reason, then saves on this device', () => {
    const root = open('xii11', 'ticket');
    const set = (k: string, v: string) => ((root.querySelector(`[data-ticket="${k}"]`) as HTMLTextAreaElement).value = v);
    set('l0', 'Current ratio is current assets over current liabilities');
    root.querySelector<HTMLButtonElement>('[data-ticket-save]')!.click();
    expect(root.querySelector('[data-ticket-refusal]')!.textContent).toMatch(/2 more things you learnt/);
    expect(saved().xii11?.ticket).toBeUndefined();
    set('l1', 'Quick ratio leaves out inventory and prepaid expenses');
    set('l2', 'Debt-equity ratio shows long-term solvency');
    set('q0', 'Why is interest coverage before tax?');
    set('q1', 'Links to cash flow from operations');
    set('m', 'Inventory turnover with average inventory');
    root.querySelector<HTMLButtonElement>('[data-ticket-save]')!.click();
    expect(root.querySelector('[data-ticket-saved]')).not.toBeNull();
    expect(saved().xii11!.ticket).toMatchObject({ muddiest: 'Inventory turnover with average inventory' });
    const again = open('xii11', 'ticket');
    expect((again.querySelector('[data-ticket="m"]') as HTMLTextAreaElement).value).toBe('Inventory turnover with average inventory');
    expect(again.querySelector('[data-ticket-last]')).not.toBeNull();
    // the chapter list shows the chip as done
    expect(open().querySelector('[data-chapter-card="xii11"] [data-chip-ticket]')!.classList.contains('done')).toBe(true);
  });

  it('shows Hindi first with English in brackets on a Hindi page, and a friendly page for an unknown chapter', () => {
    state.lang = 'hi';
    const root = open('xii01');
    expect(root.querySelector('h2')!.textContent).toMatch(/^साझेदारी.*\(Partnership/);
    state.lang = 'en';
    expect(open('xi99').textContent).toContain('Chapter not found');
  });
});
