// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeWorksheet } from '@accounting-universe/curriculum';
import { worksheetPage } from '../src/pages/worksheet';
import { loadOwn, OWN_KEY } from '../src/own-store';
import { state } from '../src/state';

/** Gap fixes, batch 4: the worksheet page and the teacher's own questions. e2e/web-app-worksheet.cjs covers printing and phone sizes in Chromium. */
const csv = [
  'topic,question,answer,marks,type,options,explanation,author',
  'XII.2.issue,Our own: money received on application for 100 shares at ₹3?,300,1,money,,100 × 3,Dept',
  'XII.2.issue,Our own: shares issued above face value are issued at a,Premium,1,choice,Premium|Discount|Par,,',
  'XII.9.wrong,Bad topic,1,1,,,,',
  '',
].join('\n');

const tick = (page: HTMLElement, clause: string) => {
  const b = page.querySelector<HTMLInputElement>(`[data-ws-topics] input[value="${clause}"]`)!;
  b.checked = true;
};
const importCsv = async (page: HTMLElement, text: string) => {
  const input = page.querySelector<HTMLInputElement>('#owncsv')!;
  page.querySelector('[data-own-report]')!.replaceChildren();
  Object.defineProperty(input, 'files', { value: [new File([text], 'ours.csv', { type: 'text/csv' })], configurable: true });
  input.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(page.querySelector('[data-own-added]')).not.toBeNull());
};

describe('worksheet page', () => {
  beforeEach(() => {
    localStorage.clear();
    state.lang = 'en';
  });

  it('makes a worksheet and its key for the chosen topics, the same as the curriculum builder', () => {
    const page = worksheetPage();
    document.body.replaceChildren(page);
    tick(page, 'XII.2.issue');
    tick(page, 'XII.1.goodwill');
    (page.querySelector('#wsper') as HTMLInputElement).value = '3';
    (page.querySelector('#wsseed') as HTMLInputElement).value = '777';
    (page.querySelector('#wstitle') as HTMLInputElement).value = 'Unit 2 revision';
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    const ws = makeWorksheet({ title: 'Unit 2 revision', clauses: ['XII.2.issue', 'XII.1.goodwill'], perTopic: 3, seed: 777 });
    expect(page.querySelectorAll('[data-sheet="ws-sheet"] [data-ws-q]')).toHaveLength(6);
    expect(page.querySelectorAll('[data-sheet="ws-key"] [data-ws-key]')).toHaveLength(6);
    expect(page.querySelector('[data-ws-code]')!.textContent).toBe(ws.code);
    expect(page.querySelector('[data-ws-summary]')!.textContent).toContain(`6 questions, ${ws.marks} marks`);
    const key = page.querySelector('[data-sheet="ws-key"]')!.textContent!;
    for (const it of ws.items) for (const p of it.parts) expect(key).toContain(p.answer);
    // the student's sheet never shows an answer that only the key should have
    const sheet = page.querySelector('[data-sheet="ws-sheet"]')!.textContent!;
    for (const it of ws.items) for (const p of it.parts) if (p.kind === 'MONEY') expect(sheet).not.toContain(p.answer);
    expect(page.querySelector('[data-sheet="ws-sheet"]')!.textContent).toContain('Unit 2 revision');
  });

  it('reopens the same set from its code', () => {
    const ws = makeWorksheet({ clauses: ['XI.2.depreciation'], perTopic: 2, seed: 31 });
    const page = worksheetPage([ws.code]);
    expect(page.querySelector('[data-ws-code]')!.textContent).toBe(ws.code);
    expect([...page.querySelectorAll('[data-ws-q] .ws-stem')].map(e => e.firstChild!.textContent)).toEqual(ws.items.map(i => i.stem));
    expect(page.querySelector<HTMLInputElement>('[data-ws-topics] input[value="XI.2.depreciation"]')!.checked).toBe(true);
  });

  it('says so for a bad set code and for no topics', () => {
    const page = worksheetPage(['W-nonsense']);
    expect(page.querySelector('[role="alert"]')!.textContent).toMatch(/not valid/);
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    expect(page.querySelector('[role="alert"]')!.textContent).toMatch(/at least one topic/);
    expect(page.querySelector('[data-sheet]')).toBeNull();
  });

  it('own questions come in as drafts, bad lines are listed, and only checked ones go on the sheet', async () => {
    const page = worksheetPage();
    document.body.replaceChildren(page);
    await importCsv(page, csv);
    expect(page.querySelector('[data-own-added]')!.textContent).toMatch(/^2 new questions added as drafts/);
    expect(page.querySelector('[data-own-problems]')!.textContent).toContain('Line 4: Unknown topic "XII.9.wrong"');
    expect([...page.querySelectorAll('[data-own-status]')].map(e => e.getAttribute('data-own-status'))).toEqual(['draft', 'draft']);
    expect(loadOwn().map(q => q.checked)).toEqual([false, false]);

    tick(page, 'XII.2.issue');
    (page.querySelector('#wsseed') as HTMLInputElement).value = '5';
    (page.querySelector('#wsper') as HTMLInputElement).value = '1';
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    expect(page.querySelector('[data-sheet="ws-sheet"]')!.textContent).not.toContain('Our own');

    page.querySelector<HTMLButtonElement>('[data-own-check]')!.click();
    expect(loadOwn().map(q => q.checked)).toEqual([true, false]);
    expect(page.querySelector('[data-ws-owncount]')!.textContent).toBe(' (1 checked)');
    page.querySelector<HTMLButtonElement>('[data-ws-make]')!.click();
    const sheet = page.querySelector('[data-sheet="ws-sheet"]')!.textContent!;
    expect(sheet).toContain('Our own: money received');
    expect(sheet).not.toContain('Our own: shares issued');
    expect(sheet).not.toContain('Dept');
    expect(page.querySelector('[data-sheet="ws-key"]')!.textContent).toContain('₹300.00');
    expect(page.querySelector('[data-ws-summary]')!.textContent).toContain('(1 of your own)');

    // importing the same file again adds nothing
    await importCsv(page, csv);
    expect(page.querySelector('[data-own-added]')!.textContent).toMatch(/^0 new questions.*2 already in your list/);
    expect(loadOwn()).toHaveLength(2);
  });

  it('removes a question after the teacher confirms, and ignores a damaged saved list', async () => {
    const page = worksheetPage();
    document.body.replaceChildren(page);
    await importCsv(page, csv);
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    page.querySelector<HTMLButtonElement>('[data-own-remove]')!.click();
    expect(loadOwn()).toHaveLength(2);
    page.querySelector<HTMLButtonElement>('[data-own-remove]')!.click();
    expect(loadOwn()).toHaveLength(1);
    localStorage.setItem(OWN_KEY, '{not json');
    expect(loadOwn()).toEqual([]);
    expect(worksheetPage().querySelector('[data-own-list]')!.textContent).toContain('No questions of your own yet.');
  });
});
