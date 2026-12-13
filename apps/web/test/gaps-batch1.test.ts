// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paperPage } from '../src/pages/paper';
import { practicePage } from '../src/pages/practice';
import { studyPage } from '../src/pages/study';
import { reportPanel } from '../src/report-ui';
import { state } from '../src/state';
import { resetAll } from '../src/store';

/** Gap fixes, batch 1, driven in a DOM. The browser suite e2e/web-app-gaps-batch1.cjs covers the same flows in Chromium at phone and laptop sizes. */
const open = (d: HTMLDetailsElement) => {
  d.open = true;
  d.dispatchEvent(new Event('toggle'));
};

describe('gap fixes, batch 1', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    state.profile = { cls: 'XII', route: 'OPTION_I_ANALYSIS', name: '' };
    document.body.innerHTML = '';
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('practice: topics are grouped by chapter, no option is a bare Bloom label, the eyebrow names the topic', () => {
    const root = practicePage();
    document.body.append(root);
    const groups = [...root.querySelectorAll('#skillsel optgroup')];
    expect(groups.length).toBeGreaterThan(5);
    const opts = [...root.querySelectorAll('#skillsel option')].map(o => o.textContent ?? '');
    expect(opts.some(t => /^Bloom ·/.test(t))).toBe(false);
    const eyebrow = root.querySelector('[data-topic]');
    expect(eyebrow?.textContent).toBeTruthy();
    expect(eyebrow?.textContent).not.toMatch(/^XII\.\d/);
    expect(root.textContent).not.toMatch(/\b1 marks\b/);
  });

  it('practice: the error report names the exact question and is never sent by the app', () => {
    const root = practicePage();
    document.body.append(root);
    const panel = root.querySelector<HTMLDetailsElement>('details.report-error')!;
    open(panel);
    const text = panel.querySelector('[data-report-text]')!.textContent!;
    expect(text).toMatch(/^Accounting Universe — error report/);
    expect(text).toMatch(/Page \(पेज\): #\/practice/);
    expect(text).toMatch(/Question \(प्रश्न\): .+ — code [\w-]+, seed \d+/);
    const note = panel.querySelector('textarea')!;
    note.value = 'The answer key looks wrong';
    note.dispatchEvent(new Event('input'));
    expect(panel.querySelector('[data-report-text]')!.textContent).toContain('Details (विवरण): The answer key looks wrong');
  });

  it('paper clock: plan, start, pause, resume, reset, and it remembers the clock on this device', () => {
    vi.useFakeTimers({ now: new Date('2026-12-13T10:00:00Z') });
    const root = paperPage(['XII', 'I', '4242']);
    document.body.append(root);
    const face = () => root.querySelector('[data-clock]')!.textContent!;
    expect(face()).toMatch(/^3:00:00/);
    expect(root.querySelector('.paper-clock')!.textContent).toMatch(/127.*43.*10/);
    const btn = (s: string) => root.querySelector<HTMLButtonElement>(s)!;
    btn('[data-clock-start]').click();
    vi.advanceTimersByTime(65_000);
    expect(face()).toMatch(/^2:58:55/);
    btn('[data-clock-pause]').click();
    vi.advanceTimersByTime(30_000);
    expect(face()).toMatch(/^2:58:55/);
    expect(btn('[data-clock-start]').textContent).toBe('Resume');
    // a fresh page for the same paper picks up the paused clock
    const again = paperPage(['XII', 'I', '4242']);
    expect(again.querySelector('[data-clock]')!.textContent).toMatch(/^2:58:55/);
    btn('[data-clock-reset]').click();
    expect(face()).toMatch(/^3:00:00/);
    expect(btn('[data-clock-start]').textContent).toBe('Start the clock');
  });

  it('paper clock: a clock that ran out shows time up', () => {
    const now = Date.now();
    localStorage.setItem('au.paperClock.XII-I-4242', JSON.stringify({ startedAt: now - 181 * 60_000, pausedMs: 0, pausedAt: null }));
    const root = paperPage(['XII', 'I', '4242']);
    expect(root.querySelector('[data-clock]')!.textContent).toMatch(/^0:00:00/);
    expect(root.querySelector('.clock-line')!.textContent).toMatch(/Time is up/i);
  });

  it('study: the status note says not yet teacher-verified, and the page has its own report', () => {
    const root = studyPage('XII.2.issue');
    document.body.append(root);
    expect(root.querySelector('[data-verified="no"]')).not.toBeNull();
    const panel = root.querySelector<HTMLDetailsElement>('details.report-error')!;
    open(panel);
    expect(panel.querySelector('[data-report-text]')!.textContent).toContain('#/study/XII.2.issue');
  });

  it('report panel in Hindi: labels switch and the text stays bilingual', () => {
    state.lang = 'hi';
    const panel = reportPanel(() => ({ page: '/labs' }));
    document.body.append(panel);
    open(panel);
    const kinds = [...panel.querySelectorAll('option')].map(o => o.textContent);
    expect(kinds.every(k => /[ऀ-ॿ]/.test(k ?? ''))).toBe(true);
    expect(panel.querySelector('[data-report-text]')!.textContent).toContain('Page (पेज): #/labs');
  });
});
