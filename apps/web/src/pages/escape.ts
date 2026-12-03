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
  const stats = room.locks.map(() => ({ wrong: 0, hint: false }));
  const pads = h('ol', { class: 'escape-pads', 'aria-label': 'Locks' });

  function drawPads(at: number) {
    mount(
      pads,
      ...room.locks.map((l, k) =>
        h(
          'li',
          { class: k < at ? 'open' : k === at ? 'now' : '', 'data-lock': l.id, 'data-lock-state': k < at ? 'open' : 'locked', ...(k === at ? { 'aria-current': 'step' } : {}) },
          icon(k < at ? 'check-circle' : 'lock', 22),
          h('span', {}, `${l.no}. ${l.title.replace(/^The | lock$/g, '')}`),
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
    const input = h('input', { id: 'escape-code', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'amount in ₹', 'aria-describedby': 'escape-task' });
    const msg = h('div', { 'aria-live': 'polite' });
    const hintBox = h('p', { class: 'note info', hidden: !st.hint, 'data-escape-hint-text': '' }, lock.hint);
    const form = h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!input.value.trim()) {
            mount(msg, h('p', { class: 'note warn', role: 'alert' }, 'Type the code (an amount in rupees) first.'));
            return;
          }
          m.ctx.correct = checkAnswer({ label: lock.title, kind: 'MONEY', answer: lock.code.toString(), marks: 1 }, input.value);
          const r = m.send('UNLOCK');
          if (!r.ok) {
            st.wrong++;
            stage.setAttribute('data-wrong', String(st.wrong));
            mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-escape-refused': '' }, r.reason ?? '', st.wrong >= 2 && !st.hint ? ' Stuck? Open the hint.' : ''));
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
          announce(`Lock ${lock.no} open`);
          draw();
        },
      },
      h('label', { for: 'escape-code' }, 'Code'),
      input,
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'submit', class: 'primary', 'data-escape-try': '' }, 'Try the code'),
        h('button', { type: 'button', 'data-escape-hint': '', onclick: () => ((st.hint = true), (hintBox.hidden = false)) }, 'Show a hint'),
      ),
    );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, `Lock ${lock.no} of ${room.locks.length}`),
      h('h3', { id: 'escape-lock-h', class: 'flush-top' }, lock.title),
      h('p', { id: 'escape-task', class: 'lead' }, lock.task),
      form,
      hintBox,
      msg,
      at > 0
        ? h(
            'details',
            { class: 'escape-solved' },
            h('summary', {}, 'Working for the locks you opened'),
            ...room.locks.slice(0, at).map(l => h('div', {}, h('b', {}, l.title), h('ul', {}, ...l.working.map(w => h('li', {}, w))))),
          )
        : null,
    );
    input.focus({ preventScroll: true });
  }

  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, `Room ${room.seed} · Class XI`),
      h('h2', {}, 'Accounting Escape Room'),
      h(
        'p',
        { class: 'lead' },
        'You are locked in the accounts office of a small shop. Five locks stand between you and the door, one for each stage of the accounting cycle. Each code is an amount you work out from the case file.',
      ),
    ),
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
    h('summary', {}, h('b', {}, 'Case file: the first month of trading (April)')),
    h('p', { class: 'hint' }, 'Work in your notebook. Every amount you need is here; the same room number always gives the same case.'),
    h(
      'table',
      { class: 'sheet-table' },
      h('thead', {}, h('tr', {}, h('th', {}, 'No.'), h('th', {}, 'Date'), h('th', {}, 'Transaction'))),
      h('tbody', {}, ...room.kit.txns.map(t => h('tr', {}, h('td', {}, String(t.no)), h('td', {}, t.date), h('td', {}, t.text)))),
    ),
  );
}

function summary(room: EscapeRoom, stats: { wrong: number; hint: boolean }[]): (HTMLElement | null)[] {
  const firstTry = stats.filter(s => s.wrong === 0).length,
    hints = stats.filter(s => s.hint).length;
  const link = `${location.href.split('#')[0]}#/escape/${room.seed}`;
  return [
    h('div', { class: 'escape-out', 'data-escaped': String(firstTry), role: 'status' }, icon('check-circle', 28), h('h3', { class: 'flush-top' }, 'You escaped!')),
    h('p', {}, `Opened on the first try: ${firstTry} of ${room.locks.length} locks · hints used: ${hints}. Locks you missed come back in your revision queue.`),
    h(
      'details',
      {},
      h('summary', {}, 'Full working for all five locks'),
      ...room.locks.map(l => h('div', {}, h('b', {}, `${l.no}. ${l.title}: ${l.code.format()}`), h('ul', {}, ...l.working.map(w => h('li', {}, w))))),
    ),
    h('p', { class: 'hint' }, 'Play the same room with friends or your class: share this link.'),
    h('input', { class: 'tlm-link', type: 'text', readonly: true, value: link, 'aria-label': 'Link to this room', 'data-escape-link': '' }),
    h(
      'div',
      { class: 'actions' },
      h('a', { class: 'button primary', href: `#/escape/${1 + Math.floor(Math.random() * 99_999)}`, 'data-escape-new': '' }, 'New room'),
      h('a', { class: 'button', href: '#/' }, 'Home'),
    ),
  ];
}
