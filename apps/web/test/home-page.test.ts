// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { recentActivities, type Attempt } from '@accounting-universe/curriculum';
import { recordAttempt, recordSeen, resetAll } from '../src/store';
import { state } from '../src/state';
import { continueBar, homePage, SIMULATE_FEATURES } from '../src/pages/home';

/**
 * Home after the Dec 2026 regrouping: every place the old Home linked to is still one click away, each inside one of
 * four named groups, and a returning learner gets a "continue where you left off" bar. The browser suite
 * e2e/web-app-home.cjs checks the same page for layout on a phone and a laptop.
 */
const tick = () => new Promise(r => setTimeout(r, 0));
async function until<T>(f: () => T | null | undefined, n = 200): Promise<T> {
  for (let i = 0; i < n; i++) {
    const v = f();
    if (v) return v;
    await tick();
  }
  throw new Error('timed out');
}
const att = (skill: string, t: number): Attempt => ({ t, skill, clause: 'XI.2.journal', seed: 1, mode: 'PRACTICE', marks: 1, outOf: 1, hintsUsed: 0, mistakes: [], correctParts: 1, parts: 1 });

/** Every destination the Home page linked to before the regrouping (adddcc6). None may disappear. */
const OLD_HOME_LINKS = [
  '#/practice',
  '#/class/XI',
  '#/labs',
  '#/sims',
  '#/trainer',
  '#/erp',
  '#/detective',
  '#/escape',
  '#/business',
  '#/arc',
  '#/countdown',
  '#/league',
  '#/desk',
  '#/teacher',
  '#/tlm',
  '#/check',
  '#/cards',
  '#/rescue',
  '#/weak',
];

function render(): HTMLElement {
  const root = homePage(() => {});
  document.body.replaceChildren(root);
  return root;
}

describe('Home page', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    state.profile = { cls: 'XI', route: 'OPTION_I_ANALYSIS', name: '' };
    if (typeof window.matchMedia !== 'function')
      window.matchMedia = ((q: string) => ({
        matches: false,
        media: q,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
      })) as unknown as typeof window.matchMedia;
  });

  it('keeps every old destination and puts it in one of four named groups', () => {
    const root = render();
    const hrefs = new Set([...root.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
    for (const href of OLD_HOME_LINKS) expect(hrefs.has(href), href).toBe(true);
    // the start button and the practice button are buttons, not links; the start button names the first step
    expect(root.querySelector('[data-start]')!.textContent).toContain('Start here: Journal → Ledger → Trial Balance');
    const groups = [...root.querySelectorAll('.home-group')].map(g => g.id);
    expect(groups).toEqual(['home-simulate', 'home-practise', 'home-learn', 'home-teach']);
    const jumps = [...root.querySelectorAll('[data-home-jump]')].map(a => a.getAttribute('data-home-jump'));
    expect(jumps).toEqual(groups);
    // the jump bar is not a second <nav>: the header nav stays the only one the app's tests and screen readers list
    expect(root.querySelector('nav')).toBeNull();
  });

  it('places each activity in the group a student would look for it in', () => {
    const root = render();
    const inGroup = (group: string, hook: string) => !!root.querySelector(`#${group} [${hook}]`);
    for (const hook of ['data-home-erp', 'data-home-desk', 'data-home-business', 'data-home-sims', 'data-home-labs', 'data-home-workbench']) expect(inGroup('home-simulate', hook), hook).toBe(true);
    for (const hook of [
      'data-home-practice',
      'data-home-check',
      'data-home-weak',
      'data-home-rescue',
      'data-home-detective',
      'data-home-escape',
      'data-home-arcs',
      'data-home-countdown',
      'data-home-league',
    ])
      expect(inGroup('home-practise', hook), hook).toBe(true);
    for (const hook of ['data-home-map', 'data-home-cards']) expect(inGroup('home-learn', hook), hook).toBe(true);
    expect(inGroup('home-teach', 'data-home-tlm')).toBe(true);
    expect(root.querySelector('#home-teach a.button')!.getAttribute('href')).toBe('#/teacher');
    expect(root.querySelector('#home-practise .home-drill-panel')).not.toBeNull();
    // each place appears once on Home, not as a tile and again as a link
    for (const hook of ['data-home-desk', 'data-home-check', 'data-home-erp']) expect(root.querySelectorAll(`[${hook}]`).length, hook).toBe(1);
  });

  it('shows the first screen with two actions, not a row of five', () => {
    const root = render();
    expect(root.querySelectorAll('.hero-actions > button, .hero-actions > a').length).toBe(2);
    // the voucher table scrolls sideways on phones, so keyboard users must be able to reach and scroll it (axe scrollable-region-focusable)
    const scroller = root.querySelector('.hero-table-scroll')!;
    expect(scroller.getAttribute('tabindex')).toBe('0');
    expect(scroller.getAttribute('role')).toBe('region');
    expect(scroller.getAttribute('aria-label')).toBeTruthy();
  });

  it('fills the simulation tile grid without an empty slot, whatever the number of tiles', () => {
    const root = render();
    const tiles = [...root.querySelectorAll('#home-simulate .tile-grid > .tile')];
    expect(tiles.length).toBe(SIMULATE_FEATURES.length);
    expect(tiles[0]!.getAttribute('href')).toBe('#/erp');
    const cells = tiles.reduce((n, t) => n + (t.classList.contains('wide') ? 2 : 1), 0);
    expect(cells % 4).toBe(0);
    expect(tiles.every(t => t.querySelector('svg'))).toBe(true);
  });

  it('a new learner sees no continue bar; a returning one gets the newest activity and what is due', async () => {
    let root = render();
    await until(() => root.querySelector('.today-hub > *'));
    expect(root.querySelector('[data-home-continue]')).toBeNull();

    await recordAttempt(att('gst', 1_000));
    await recordSeen({ lab: 'xi-ledger', tab: 'try', t: 2_000 });
    root = render();
    const bar = await until(() => root.querySelector<HTMLElement>('[data-home-continue]'));
    expect(bar.querySelector('[data-home-continue-go]')!.getAttribute('href')).toBe('#/ledger');
    expect(bar.textContent).toContain('Journal → Ledger → Trial Balance');
    expect([...bar.querySelectorAll('.home-continue-more a')].some(a => a.getAttribute('href') === '#/practice/gst')).toBe(true);
  });

  it('skips remembered activities this version of the app no longer has', () => {
    const bar = continueBar(
      recentActivities(
        [att('gst', 5)],
        [
          { lab: 'removed-lab', tab: 'try', t: 9 },
          { lab: 'sim-core:not-a-workbench', tab: 'try', t: 8 },
        ],
      ),
      2,
    )!;
    expect(bar.querySelector('[data-home-continue-go]')!.getAttribute('href')).toBe('#/practice/gst');
    expect(bar.querySelector('[data-home-due]')!.getAttribute('data-home-due')).toBe('2');
    expect(continueBar(recentActivities([], [{ lab: 'removed-lab', tab: 'try', t: 9 }]), 0)).toBeNull();
  });

  it('keeps the hero outside four folding doors, all folded for a newcomer', () => {
    const root = render();
    const btns = [...root.querySelectorAll<HTMLButtonElement>('.home-acc-btn')];
    expect(btns.map(b => b.dataset.homeAcc)).toEqual(['home-simulate', 'home-practise', 'home-learn', 'home-teach']);
    expect(btns.map(b => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'false']);
    expect(btns.map(b => b.getAttribute('aria-controls'))).toEqual(['home-simulate-body', 'home-practise-body', 'home-learn-body', 'home-teach-body']);
    // the hero workbench and the cycle picture are the one part of Home that never folds
    const hero = root.querySelector('.hero')!;
    expect(hero).not.toBeNull();
    expect(hero.closest('.home-acc')).toBeNull();
    // the four doors sit under the ledger workbench, inside the hero's right column
    expect(root.querySelector('.hero-right .hero-preview + .home-side')).not.toBeNull();
    expect(root.querySelectorAll('.hero-right .home-acc').length).toBe(4);
    // folded means hidden, not gone: the drill, the links and the coverage panel stay mounted
    for (const id of ['home-simulate', 'home-practise', 'home-learn', 'home-teach']) expect(root.querySelector<HTMLElement>(`#${id}-body`)!.hidden).toBe(true);
    expect(root.querySelector('#home-practise-body [data-drill-opt="0"]')).not.toBeNull();
    expect(root.querySelector('#home-practise-body [data-home-check]')).not.toBeNull();
    expect(root.querySelector('#home-learn-body .home-cover-line')).not.toBeNull();
    expect(root.querySelector('#home-teach-body [data-home-tlm]')).not.toBeNull();
  });

  it('opens and folds a group, remembers the choice, and keeps its content mounted', () => {
    const root = render();
    const btn = root.querySelector<HTMLButtonElement>('[data-home-acc="home-practise"]')!;
    const body = root.querySelector<HTMLElement>('#home-practise-body')!;
    btn.click();
    expect(body.hidden).toBe(false);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(JSON.parse(localStorage.getItem('au-home-open') ?? '[]')).toContain('home-practise');
    btn.click();
    expect(body.hidden).toBe(true);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#home-practise-body [data-drill-opt="0"]')).not.toBeNull(); // folding is not unmounting
    // a reload reads the remembered choice, and Simulate's own state is untouched by folding another group
    btn.click();
    const again = render();
    expect(again.querySelector<HTMLElement>('#home-practise-body')!.hidden).toBe(false);
    expect(again.querySelector<HTMLElement>('#home-simulate-body')!.hidden).toBe(true);
  });

  it('jump-bar links unfold their group before scrolling to it', () => {
    const root = render();
    const link = root.querySelector<HTMLAnchorElement>('[data-home-jump="home-learn"]')!;
    link.click();
    expect(root.querySelector<HTMLElement>('#home-learn-body')!.hidden).toBe(false);
    expect(root.querySelector('[data-home-acc="home-learn"]')!.getAttribute('aria-expanded')).toBe('true');
    // a folded target is opened, so a jump never lands on a closed header
    expect(location.hash).toBe('');
  });

  it('shows cash flowing through the three activities, right under the accounting cycle', () => {
    const root = render();
    const band = root.querySelector<HTMLElement>('[data-cashflow]')!;
    expect(band).not.toBeNull();
    // it belongs to the hero copy, directly under the cycle, and never folds with the four doors
    const copy = root.querySelector('.hero-copy')!;
    expect(copy.contains(band)).toBe(true);
    expect(band.previousElementSibling?.classList.contains('hero-cycle')).toBe(true);
    expect(band.closest('.home-acc')).toBeNull();
    // the three activities in statement order, each with a description and both directions of cash
    expect([...band.querySelectorAll('[data-cashflow-stop]')].map(s => s.getAttribute('data-cashflow-stop'))).toEqual(['op', 'inv', 'fin']);
    expect(band.querySelectorAll('.cashflow-stop .cashflow-what').length).toBe(3);
    expect(band.querySelectorAll('.cashflow-stop .cashflow-tag').length).toBe(6);
    // each activity is illustrated: one drawn scene per stop, no bitmap, no canvas
    expect(band.querySelectorAll('.cashflow-stop .cashflow-art svg').length).toBe(3);
    expect(band.querySelectorAll('img, canvas')).toHaveLength(0);
    // one pipe only — the business's cash — and it runs one way, into the bank
    const pipes = band.querySelector('.cashflow-pipes')!;
    expect(pipes.getAttribute('aria-hidden')).toBe('true');
    expect(pipes.querySelector('svg.cashflow-plumbing')).not.toBeNull();
    expect(pipes.querySelectorAll('.cashflow-tube').length).toBe(1);
    expect(pipes.querySelectorAll('.cashflow-liquid').length).toBe(1);
    // cash in runs down into the pipe, cash out runs up out of it: two hoses per activity, never crossed
    expect(pipes.querySelectorAll('.cashflow-hose').length).toBe(6);
    expect(pipes.querySelectorAll('.cashflow-hose.in').length).toBe(3);
    expect(pipes.querySelectorAll('.cashflow-hose.out').length).toBe(3);
    expect(pipes.querySelectorAll('.cashflow-hose-flow.in').length).toBe(3);
    expect(pipes.querySelectorAll('.cashflow-hose-flow.out').length).toBe(3);
    // one arrow per hose, pointing the way that hose carries the money
    expect(pipes.querySelectorAll('.cashflow-tip').length).toBe(6);
    // the cash inside the pipe moves one way only: a single run, coins under notes
    expect(pipes.querySelectorAll('.cashflow-jet.rail').length).toBe(2);
    // the pipe carries on down from its socket to the bank, so the band fills the column under the cycle
    const riser = band.querySelector('.cashflow-drop')!;
    expect(riser).not.toBeNull();
    expect(riser.getAttribute('aria-hidden')).toBe('true');
    expect([...band.children].indexOf(riser)).toBe([...band.children].indexOf(band.querySelector('.cashflow-bank')!) - 1);
    expect([...band.children].indexOf(riser)).toBeGreaterThan([...band.children].indexOf(pipes));
    // …and everything settles in one bank account, with the coins that land there
    const bank = band.querySelector('.cashflow-bank')!;
    expect(bank.querySelector('.cashflow-bank-art svg')).not.toBeNull();
    expect(bank.querySelector('.cashflow-bank-name')!.textContent).toBeTruthy();
    expect(bank.querySelector('.cashflow-bank-what')!.textContent).toBeTruthy();
    expect(bank.querySelectorAll('.cashflow-coin').length).toBe(3);
    // the two directions are told apart by colour, not by guesswork
    const tags = [...band.querySelectorAll('.cashflow-tag')];
    expect(tags.length).toBe(6);
    expect(band.querySelectorAll('.cashflow-tag.in').length).toBe(3);
    expect(band.querySelectorAll('.cashflow-tag.out').length).toBe(3);
    // the group is named for assistive tech
    expect(band.getAttribute('role')).toBe('group');
    expect(band.getAttribute('aria-label')).toBeTruthy();
    // a picture, not a calculator: no rupee figure invented for the lesson
    expect(band.textContent).not.toMatch(/₹\s?[\d,]/);
  });

  it('speaks Hindi on the group headings and the jump bar', () => {
    state.lang = 'hi';
    const root = render();
    // every folding group's heading, in order: the ids are the accordion's own (the old #teacher-band-title is gone)
    const heads = [...root.querySelectorAll('#home-simulate-h, #home-practise-h, #home-learn-h, #home-teach-h')].map(h => h.textContent ?? '');
    expect(heads.length).toBe(4);
    for (const t of heads) expect(t).toMatch(/[ऀ-ॿ]/);
    for (const j of root.querySelectorAll('[data-home-jump]')) expect(j.textContent).toMatch(/[ऀ-ॿ]/);
    expect(root.querySelector('[data-cashflow]')!.textContent).toMatch(/[ऀ-ॿ]/); // the cash-flow stations too
  });

  it('leaves no unmarked English in the new Hindi parts of Home (group heads, lists, jump bar, continue bar)', async () => {
    state.lang = 'hi';
    await recordAttempt(att('gst', 1_000));
    await recordSeen({ lab: 'xi-ledger', tab: 'try', t: 2_000 });
    const root = render();
    await until(() => root.querySelector('[data-home-continue]'));
    const left: string[] = [];
    const parts = root.querySelectorAll('.home-jump, .home-continue, .home-group-head, .launch-list, .tile-grid, #home-learn, #home-teach');
    expect(parts.length).toBeGreaterThan(6);
    for (const part of parts) {
      const w = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest('[lang="en"]')) continue;
        for (const m of (n.textContent ?? '').matchAll(/[A-Za-z]{3,}/g)) if (!/^(CBSE|XI|XII|[A-Z]{3,6})$/.test(m[0])) left.push(`${m[0]} in "${(n.textContent ?? '').trim().slice(0, 40)}"`);
      }
    }
    expect(left).toEqual([]);
  });
});
