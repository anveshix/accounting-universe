/**
 * Class XII story arcs (#/arc, #/arc/<id>, #/arc/<id>/<story>): admission drama, share issue rush, ratio detective.
 * Every answer is computed by the engine (packages/curriculum/src/arcs.ts); the STORY_ARC machine decides whether a step
 * is passed. Each step is recorded as ONE practice attempt when it is passed: full marks only if the first answer was right.
 */
import { ARC_IDS, ARC_INFO, ARC_MAX_SEED, STORY_ARC, arcAttemptSeed, buildArc, checkArcAnswer, type Arc, type ArcId, type ArcStep } from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { recordAttempt } from '../store';
import { announce } from '../ui';
import { icon, type IconName } from '../icons';
import { tr } from '../i18n';
import { state } from '../state';

const isHi = () => state.lang === 'hi';
const newSeed = () => 1 + Math.floor(Math.random() * 99_999);
const ICON: Record<ArcId, IconName> = { admission: 'users', shares: 'building', ratios: 'search', exit: 'steps', debentures: 'clipboard', cashflow: 'wallet' };
/** Steps passed per story during this visit, so a language switch (which redraws the page) keeps the place. */
const passed = new Map<string, { done: number; stats: { wrong: number; hint: boolean }[] }>();

export function arcsPage(rest: readonly string[]): HTMLElement {
  const id = rest[0] as ArcId | undefined;
  if (!id || !ARC_IDS.includes(id)) return listPage();
  const arg = rest[1];
  const seed = arg && /^\d{1,7}$/.test(arg) && Number(arg) >= 1 && Number(arg) <= ARC_MAX_SEED ? Number(arg) : newSeed();
  if (!arg) history.replaceState(null, '', `#/arc/${id}/${seed}`);
  return storyPage(buildArc(id, seed));
}

function listPage(): HTMLElement {
  return h(
    'div',
    { class: 'arcs' },
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('arc.listEyebrow')), h('h2', {}, tr('arc.listTitle')), h('p', { class: 'lead' }, tr('arc.listLead'))),
    h(
      'div',
      { class: 'arc-list' },
      ...ARC_IDS.map(a =>
        h(
          'article',
          { class: 'panel arc-card', 'data-arc-card': a },
          icon(ICON[a], 28),
          h('p', { class: 'eyebrow' }, ARC_INFO[a].unit),
          h('h3', { class: 'flush-top' }, isHi() ? ARC_INFO[a].hi : ARC_INFO[a].title),
          h('p', {}, isHi() ? ARC_INFO[a].blurbHi : ARC_INFO[a].blurb),
          h('a', { class: 'button primary', href: `#/arc/${a}` }, tr('arc.play')),
        ),
      ),
    ),
  );
}

function storyPage(arc: Arc): HTMLElement {
  const W = (s: ArcStep) => (isHi() ? s.hi : s);
  const key = `${arc.id}/${arc.seed}`;
  const root = h('div', { class: 'arc-story', 'data-arc': arc.id });
  const m = new Machine(STORY_ARC, { correct: false, last: false });
  const stage = h('section', { class: 'escape-stage panel', 'aria-labelledby': 'arc-step-h' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const kept = passed.get(key);
  const stats = kept?.stats ?? arc.steps.map(() => ({ wrong: 0, hint: false }));
  let done = kept?.done ?? 0;
  if (done >= arc.steps.length) {
    m.ctx = { correct: true, last: true };
    m.send('FINISH');
  }
  const pads = h('ol', { class: 'escape-pads', 'aria-label': tr('arc.steps') });

  function drawPads() {
    mount(
      pads,
      ...arc.steps.map((s, k) =>
        h(
          'li',
          { class: k < done ? 'open' : k === done ? 'now' : '', 'data-step': String(s.no), 'data-step-state': k < done ? 'done' : 'todo', ...(k === done ? { 'aria-current': 'step' } : {}) },
          icon(k < done ? 'check-circle' : 'target', 22),
          h('span', {}, `${s.no}. ${(isHi() ? s.hi : s).title}`),
        ),
      ),
    );
  }

  function draw() {
    drawPads();
    if (m.is('SOLVED')) return mount(stage, ...summary());
    const step = arc.steps[done]!,
      w = isHi() ? step.hi : step,
      st = stats[done]!;
    const input = h('input', {
      id: 'arc-answer',
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      placeholder: tr(step.kind === 'MONEY' ? 'arc.placeholderMoney' : 'arc.placeholderRatio'),
      'aria-describedby': 'arc-task',
    });
    const msg = h('div', { 'aria-live': 'polite' });
    const hintBox = h('p', { class: 'note info', hidden: !st.hint, 'data-arc-hint-text': '' }, w.hint);
    const form = h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!input.value.trim()) return mount(msg, h('p', { class: 'note warn', role: 'alert' }, tr('arc.empty')));
          m.ctx = { correct: checkArcAnswer(step, input.value), last: done === arc.steps.length - 1 };
          const r = m.send(m.ctx.last ? 'FINISH' : 'ANSWER');
          if (!r.ok) {
            st.wrong++;
            mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-arc-refused': '' }, isHi() ? tr('arc.wrong') : (r.reason ?? '')));
            input.select();
            return;
          }
          const first = st.wrong === 0;
          void recordAttempt({
            t: Date.now(),
            skill: `arc-${arc.id}-${step.no}`,
            clause: step.clause,
            seed: arcAttemptSeed(arc.id, arc.seed, step.no),
            mode: 'PRACTICE',
            marks: first ? 1 : 0,
            outOf: 1,
            hintsUsed: st.hint ? 1 : 0,
            mistakes: first ? [] : [`${arc.title}, step ${step.no}: ${st.wrong} wrong answer${st.wrong > 1 ? 's' : ''}`],
            correctParts: first ? 1 : 0,
            parts: 1,
          });
          done++;
          passed.set(key, { done, stats });
          announce(tr('arc.right', { n: step.no }));
          draw();
        },
      },
      h('label', { for: 'arc-answer' }, tr('arc.answer')),
      input,
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'submit', class: 'primary', 'data-arc-try': '' }, tr('arc.try')),
        h('button', { type: 'button', 'data-arc-hint': '', onclick: () => ((st.hint = true), (hintBox.hidden = false)) }, tr('arc.hint')),
      ),
    );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, tr('arc.stepOf', { n: step.no, total: arc.steps.length })),
      h('h3', { id: 'arc-step-h', class: 'flush-top' }, w.title),
      h('p', { id: 'arc-task', class: 'lead', 'data-arc-task': '' }, w.task),
      form,
      hintBox,
      msg,
      done > 0
        ? h(
            'details',
            { class: 'escape-solved' },
            h('summary', {}, tr('arc.solvedSoFar')),
            ...arc.steps.slice(0, done).map(s => h('div', {}, h('b', {}, W(s).title), h('ul', {}, ...W(s).working.map(x => h('li', {}, x))))),
          )
        : null,
    );
    input.focus({ preventScroll: true });
  }

  function summary(): (HTMLElement | null)[] {
    const first = stats.filter(s => s.wrong === 0).length,
      hints = stats.filter(s => s.hint).length;
    const link = `${location.href.split('#')[0]}#/arc/${arc.id}/${arc.seed}`;
    return [
      h('div', { class: 'escape-out', role: 'status', 'data-arc-done': String(first) }, icon('check-circle', 28), h('h3', { id: 'arc-step-h', class: 'flush-top' }, tr('arc.done'))),
      h('p', {}, tr('arc.summary', { first, total: arc.steps.length, hints })),
      h('details', {}, h('summary', {}, tr('arc.full')), ...arc.steps.map(s => h('div', {}, h('b', {}, `${s.no}. ${W(s).title}`), h('ul', {}, ...W(s).working.map(x => h('li', {}, x)))))),
      h('p', { class: 'hint' }, tr('arc.share')),
      h('input', { class: 'tlm-link', type: 'text', readonly: true, value: link, 'aria-label': tr('arc.link'), 'data-arc-link': '' }),
      h(
        'div',
        { class: 'actions' },
        h('a', { class: 'button primary', href: `#/arc/${arc.id}/${newSeed()}`, 'data-arc-new': '' }, tr('arc.new')),
        h('a', { class: 'button', href: '#/arc' }, tr('arc.all')),
      ),
    ];
  }

  const words = isHi() ? arc.hi : arc;
  mount(
    root,
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('arc.eyebrow', { seed: arc.seed })), h('h2', {}, words.title), h('p', { class: 'lead' }, words.intro)),
    pads,
    h(
      'details',
      { class: 'panel escape-case', open: true, 'data-arc-facts': '' },
      h('summary', {}, h('b', {}, tr('arc.facts'))),
      h('table', { class: 'sheet-table' }, h('tbody', {}, ...words.facts.map(x => h('tr', {}, h('th', { scope: 'row' }, x.label), h('td', {}, x.value))))),
    ),
    stage,
  );
  draw();
  return root;
}
