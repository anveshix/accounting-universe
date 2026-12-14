// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HINDI_PAGES } from '../src/i18n';
import { teacherPage } from '../src/pages/teacher';
import { worksheetPage } from '../src/pages/worksheet';
import { state } from '../src/state';

/** Gap fixes, batch 5: the teacher dashboard and the worksheet page in Hindi. e2e/web-app-lang.cjs checks the same in Chromium. */
const DEV = /[ऀ-ॿ]/;
/** English words (3+ letters) outside anything marked lang="en": the same rule as the e2e "no English left" check. */
function leftovers(root: HTMLElement): string[] {
  const out: string[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('[lang="en"]')) continue;
    for (const m of (n.textContent ?? '').matchAll(/[A-Za-z]{3,}/g))
      if (!/^[A-Z]{3,6}$/.test(m[0]) && !['XI', 'XII', 'Ind'].includes(m[0])) out.push(`${m[0]} in “${n.textContent!.trim().slice(0, 50)}”`);
  }
  return out;
}
const attempt = (t: number, skill: string, clause: string, marks: number, mistakes: string[]) => ({
  t,
  skill,
  clause,
  seed: 7,
  mode: 'PRACTICE',
  marks,
  outOf: 2,
  hintsUsed: 0,
  mistakes,
  correctParts: marks,
  parts: 2,
});
const progressFile = (name: string) =>
  new File(
    [
      JSON.stringify({
        app: 'accounting-universe',
        version: 1,
        exportedAt: 3,
        profile: { cls: 'XII', route: 'OPTION_I_ANALYSIS', name },
        attempts: [
          attempt(1, 'goodwill-avg', 'XII.1.goodwill', 0, ['Used total profit, not average']),
          attempt(2, 'goodwill-avg', 'XII.1.goodwill', 0, ['Used total profit, not average']),
          attempt(3, 'dep-wdv', 'XI.2.depreciation', 2, []),
        ],
        seen: [],
      }),
    ],
    `${name}.json`,
    { type: 'application/json' },
  );

describe('teacher pages in Hindi', () => {
  afterEach(() => {
    state.lang = 'en';
    localStorage.clear();
  });

  it('the teacher pages are listed as translated', () => {
    expect(HINDI_PAGES.has('teacher')).toBe(true);
  });

  it('the dashboard has no English left outside lang="en", before and after files are loaded', async () => {
    state.lang = 'hi';
    const page = teacherPage();
    document.body.replaceChildren(page);
    expect(DEV.test(page.querySelector('h2')!.textContent!)).toBe(true);
    expect(leftovers(page)).toEqual([]);
    const input = page.querySelector<HTMLInputElement>('#tfiles')!;
    Object.defineProperty(input, 'files', { value: [progressFile('Asha'), progressFile('Ravi'), new File(['not json'], 'broken.json')], configurable: true });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(page.querySelector('[data-loaded]')).not.toBeNull());
    expect(page.querySelector('[data-loaded]')!.textContent).toBe('3 फ़ाइलें लोड हुईं, कुल 2 विद्यार्थी।');
    expect(leftovers(page)).toEqual([]);
  });

  it('the dashboard in English reads as before', async () => {
    const page = teacherPage();
    document.body.replaceChildren(page);
    expect(page.querySelector('h2')!.textContent).toBe('See where the class is stuck');
    expect(page.querySelector('[data-ws-link] h3')!.textContent).toBe('Worksheets with answer keys (उत्तर कुंजी सहित वर्कशीट)');
    expect(page.querySelector('span[lang="en"]:not(.cid)')).toBeNull();
  });

  it('the worksheet page and a worksheet on a topic with Hindi questions come out in Hindi', () => {
    state.lang = 'hi';
    const page = worksheetPage();
    document.body.replaceChildren(page);
    expect(leftovers(page)).toEqual([]);
    page.querySelector<HTMLInputElement>('[data-ws-topics] input[value="XI.2.ledger"]')!.checked = true;
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    const qs = [...page.querySelectorAll('[data-ws-q]')];
    expect(qs.length).toBe(2);
    for (const q of qs) {
      expect(q.hasAttribute('data-ws-hi')).toBe(true);
      expect(DEV.test(q.querySelector('.ws-stem')!.textContent!)).toBe(true);
    }
    expect(page.querySelector('[data-ws-hinote]')).toBeNull();
    expect(leftovers(page.querySelector('.ws-bar')!)).toEqual([]);
    expect(page.querySelector('.ws-key .sheet-head')!.textContent).toMatch(/उत्तर कुंजी/);
  });

  it('a question type with no Hindi yet prints in English, marked lang="en", and the page says so', () => {
    state.lang = 'hi';
    const page = worksheetPage();
    document.body.replaceChildren(page);
    page.querySelector<HTMLInputElement>('[data-ws-topics] input[value="XI.2.depreciation"]')!.checked = true;
    (page.querySelector('#wsper') as HTMLInputElement).value = '10';
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    expect(page.querySelector('[data-ws-hinote]')).not.toBeNull();
    const english = [...page.querySelectorAll('[data-ws-q]:not([data-ws-hi]) .ws-stem')];
    expect(english.length).toBeGreaterThan(0);
    for (const s of english) expect(s.querySelector('[lang="en"]')).not.toBeNull();
  });

  it('a worksheet error is shown in Hindi', () => {
    state.lang = 'hi';
    const page = worksheetPage();
    document.body.replaceChildren(page);
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    expect(page.querySelector('.formerr')!.textContent).toBe('कम से कम एक विषय चुनिए');
  });
});
