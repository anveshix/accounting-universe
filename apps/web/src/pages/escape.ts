/**
 * Accounting Escape Room (#/escape, #/escape/<room>): five locks — journal, ledger, trial balance, suspense, final accounts.
 * Every code is an amount computed by the engine (packages/curriculum/src/escape.ts); the ESCAPE_ROOM machine decides
 * whether a lock opens. Each lock is recorded as ONE attempt when it opens: full marks only if the first code was right.
 * The same room number gives the same room, so a class can play one room together.
 */
import { ESCAPE_MAX_SEED, ESCAPE_ROOM, buildEscapeRoom, checkAnswer, escapeAttemptSeed, type EscapeRoom } from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { recordAttempt } from '../store';
import { announce } from '../ui';
import { icon } from '../icons';
import { tr } from '../i18n';
import { state } from '../state';

/** The lock's wording in the language chosen in the header (Hindi is a DRAFT). */
const W = (l: EscapeRoom['locks'][number]) => (state.lang === 'hi' ? l.hi : l);

/** Locks opened per room during this visit, so switching language (which redraws the page) does not lock the room again. */
const opened = new Map<number, { open: number; stats: { wrong: number; hint: boolean }[] }>();
const newRoom = () => 1 + Math.floor(Math.random() * 99_999);

export function escapePage(arg?: string): HTMLElement {
  const seed = arg && /^\d{1,8}$/.test(arg) && Number(arg) >= 1 && Number(arg) <= ESCAPE_MAX_SEED ? Number(arg) : newRoom();
  if (!arg) history.replaceState(null, '', `#/escape/${seed}`);
  const room = buildEscapeRoom(seed);
  const root = h('div', { class: 'escape' });
  const m = new Machine(ESCAPE_ROOM, { correct: false });
  const stage = h('section', { class: 'escape-stage panel', 'aria-labelledby': 'escape-lock-h' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const kept = opened.get(seed);
  const stats = kept?.stats ?? room.locks.map(() => ({ wrong: 0, hint: false }));
  m.ctx.correct = true;
  for (let k = 0; k < (kept?.open ?? 0); k++) m.send('UNLOCK');
  m.ctx.correct = false;
  const pads = h('ol', { class: 'escape-pads', 'aria-label': tr('escape.locks') });

  function drawPads(at: number) {
    mount(
      pads,
      ...room.locks.map((l, k) =>
        h(
          'li',
          { class: k < at ? 'open' : k === at ? 'now' : '', 'data-lock': l.id, 'data-lock-state': k < at ? 'open' : 'locked', ...(k === at ? { 'aria-current': 'step' } : {}) },
          icon(k < at ? 'check-circle' : 'lock', 22),
          h('span', {}, `${l.no}. ${W(l).title.replace(/^The | lock$| ताला$/g, '')}`),
        ),
      ),
    );
  }

  function draw() {
    const at = m.is('ESCAPED') ? room.locks.length : Number(m.state.slice(4)) - 1;
    drawPads(at);
    if (m.is('ESCAPED')) return mount(stage, ...summary(room, stats));
    const lock = room.locks[at]!,
      st = stats[at]!;
    const input = h('input', { id: 'escape-code', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: tr('escape.placeholder'), 'aria-describedby': 'escape-task' });
    const msg = h('div', { 'aria-live': 'polite' });
    const hintBox = h('p', { class: 'note info', hidden: !st.hint, 'data-escape-hint-text': '' }, W(lock).hint);
    const form = h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!input.value.trim()) {
            mount(msg, h('p', { class: 'note warn', role: 'alert' }, tr('escape.empty')));
            return;
          }
          m.ctx.correct = checkAnswer({ label: lock.title, kind: 'MONEY', answer: lock.code.toString(), marks: 1 }, input.value);
          const r = m.send('UNLOCK');
          if (!r.ok) {
            st.wrong++;
            stage.setAttribute('data-wrong', String(st.wrong));
            mount(
              msg,
              h('p', { class: 'note bad', role: 'alert', 'data-escape-refused': '' }, state.lang === 'hi' ? tr('escape.wrong') : (r.reason ?? ''), st.wrong >= 2 && !st.hint ? tr('escape.stuck') : ''),
            );
            input.select();
            return;
          }
          const first = st.wrong === 0;
          void recordAttempt({
            t: Date.now(),
            skill: `escape-${lock.id}`,
            clause: lock.clause,
            seed: escapeAttemptSeed(room.seed, lock.no),
            mode: 'PRACTICE',
            marks: first ? 1 : 0,
            outOf: 1,
            hintsUsed: st.hint ? 1 : 0,
            mistakes: first ? [] : [`Escape Room lock ${lock.no}: ${st.wrong} wrong code${st.wrong > 1 ? 's' : ''}`],
            correctParts: first ? 1 : 0,
            parts: 1,
          });
          opened.set(room.seed, { open: lock.no, stats });
          announce(tr('escape.opened', { n: lock.no }));
          draw();
        },
      },
      h('label', { for: 'escape-code' }, tr('escape.code')),
      input,
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'submit', class: 'primary', 'data-escape-try': '' }, tr('escape.try')),
        h('button', { type: 'button', 'data-escape-hint': '', onclick: () => ((st.hint = true), (hintBox.hidden = false)) }, tr('escape.hint')),
      ),
    );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, tr('escape.lockOf', { n: lock.no, total: room.locks.length })),
      h('h3', { id: 'escape-lock-h', class: 'flush-top' }, W(lock).title),
      h('p', { id: 'escape-task', class: 'lead' }, W(lock).task),
      form,
      hintBox,
      msg,
      at > 0
        ? h(
            'details',
            { class: 'escape-solved' },
            h('summary', {}, tr('escape.solved')),
            ...room.locks.slice(0, at).map(l => h('div', {}, h('b', {}, W(l).title), h('ul', {}, ...W(l).working.map(w => h('li', {}, w))))),
          )
        : null,
    );
    input.focus({ preventScroll: true });
  }

  mount(
    root,
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('escape.eyebrow', { room: room.seed })), h('h2', {}, tr('escape.title')), h('p', { class: 'lead' }, tr('escape.lead'))),
    pads,
    caseFile(room),
    stage,
  );
  draw();
  return root;
}

function caseFile(room: EscapeRoom): HTMLElement {
  return h(
    'details',
    { class: 'panel escape-case', open: true, 'data-escape-case': '' },
    h('summary', {}, h('b', {}, tr('escape.case'))),
    h('p', { class: 'hint' }, tr('escape.caseHint')),
    h(
      'table',
      { class: 'sheet-table' },
      h('thead', {}, h('tr', {}, h('th', {}, tr('escape.no')), h('th', {}, tr('escape.date')), h('th', {}, tr('escape.txn')))),
      h('tbody', {}, ...room.kit.txns.map(t => h('tr', {}, h('td', {}, String(t.no)), h('td', {}, t.date), h('td', {}, state.lang === 'hi' ? t.hi : t.text)))),
    ),
  );
}

function summary(room: EscapeRoom, stats: { wrong: number; hint: boolean }[]): (HTMLElement | null)[] {
  const firstTry = stats.filter(s => s.wrong === 0).length,
    hints = stats.filter(s => s.hint).length;
  const link = `${location.href.split('#')[0]}#/escape/${room.seed}`;
  return [
    h('div', { class: 'escape-out', 'data-escaped': String(firstTry), role: 'status' }, icon('check-circle', 28), h('h3', { class: 'flush-top' }, tr('escape.out'))),
    h('p', {}, tr('escape.summary', { first: firstTry, total: room.locks.length, hints })),
    h(
      'details',
      {},
      h('summary', {}, tr('escape.full')),
      ...room.locks.map(l => h('div', {}, h('b', {}, `${l.no}. ${W(l).title}: ${l.code.format()}`), h('ul', {}, ...W(l).working.map(w => h('li', {}, w))))),
    ),
    h('p', { class: 'hint' }, tr('escape.share')),
    h('input', { class: 'tlm-link', type: 'text', readonly: true, value: link, 'aria-label': tr('escape.link'), 'data-escape-link': '' }),
    h(
      'div',
      { class: 'actions' },
      h('a', { class: 'button primary', href: `#/escape/${1 + Math.floor(Math.random() * 99_999)}`, 'data-escape-new': '' }, tr('escape.new')),
      h('a', { class: 'button', href: '#/' }, tr('escape.home')),
    ),
  ];
}
