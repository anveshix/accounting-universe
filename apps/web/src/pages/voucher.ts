/**
 * Mystery voucher (#/voucher): one per day. It opens only after a fully-right answer today; inside are a prize (5–20 XP,
 * fixed by the date) and one Board-mode bonus question. Only the first answer counts. Logic: packages/curriculum/src/bonus.ts;
 * steps: the MYSTERY_VOUCHER machine. The prize itself is paid by rewards.ts from the stored attempt, never by this page.
 */
import { MYSTERY_VOUCHER, dayKey, makeQuestion, voucherFor, type Attempt, type Voucher } from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, setAvailability, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts } from '../store';
import { state } from '../state';
import { questionCard } from './run';
import { icon } from '../icons';

const tz = () => -new Date().getTimezoneOffset();

export function voucherPage(): HTMLElement {
  const root = h('div', { class: 'voucher' });
  loadInto(
    root,
    async () => attempts(),
    a => drawVoucher(root, a),
    'today’s mystery voucher',
  );
  return root;
}

function drawVoucher(root: HTMLElement, all: readonly Attempt[]) {
  const day = dayKey(Date.now(), tz());
  const v: Voucher = voucherFor({ day, today: all.filter(a => dayKey(a.t, tz()) === day), cls: state.profile.cls, route: state.profile.route });
  const m = new Machine(MYSTERY_VOUCHER, { unlocked: v.unlockedAt !== null });
  if (v.answer) {
    m.send('OPEN');
    m.send('ANSWER');
  }
  const stage = h('section', { class: 'voucher-stage' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const msg = h('p', { class: 'note warn', role: 'alert', hidden: true });

  const result = (won: boolean) =>
    won
      ? h(
          'p',
          { class: 'note good voucher-result', role: 'status', 'data-voucher-won': String(v.prize) },
          h('b', {}, `You won +${v.prize} XP.`),
          ' Fully right on the first try. A new voucher appears tomorrow.',
        )
      : h(
          'p',
          { class: 'note info voucher-result', role: 'status', 'data-voucher-won': '0' },
          `Not this time: the prize was ${v.prize} XP. The working shows where it went wrong. A new voucher appears tomorrow.`,
        );

  function draw() {
    if (m.is('SEALED')) {
      const open = h(
        'button',
        {
          type: 'button',
          class: 'primary',
          'data-voucher-open': '',
          onclick: () => {
            const r = m.send('OPEN');
            if (!r.ok) {
              msg.hidden = false;
              msg.textContent = r.reason ?? '';
              return;
            }
            draw();
          },
        },
        'Open the voucher',
      );
      setAvailability(open, m.can('OPEN') ? null : m.why('OPEN'));
      mount(
        stage,
        h('div', { class: 'voucher-envelope' + (m.can('OPEN') ? ' ready' : ''), 'aria-hidden': 'true' }, icon('gift', 72)),
        h(
          'p',
          { class: 'lead' },
          m.can('OPEN') ? 'Your voucher is unlocked. Inside: a surprise prize (5 to 20 XP) and one bonus question.' : 'Locked. Get one answer fully right today (any topic) and the voucher opens.',
        ),
        h('div', { class: 'actions' }, open, m.can('OPEN') ? null : h('a', { class: 'button', href: '#/run' }, 'Start today’s run')),
        msg,
      );
    } else if (m.is('OPENED')) {
      const q = makeQuestion(v.skill, v.seed);
      mount(
        stage,
        h('p', { class: 'voucher-prize', 'data-voucher-prize': String(v.prize) }, 'Inside: ', h('b', {}, `${v.prize} XP`)),
        h('p', { class: 'hint' }, 'One try only, Board mode (no hints). Fully right wins the prize; the answer still counts as practice either way.'),
        questionCard(q, 'BOARD', (marks, outOf) => {
          m.send('ANSWER');
          stage.appendChild(result(marks === outOf));
        }),
      );
    } else {
      const a = v.answer;
      mount(stage, a ? result(a.marks === a.outOf && a.outOf > 0) : null, h('div', { class: 'actions' }, h('a', { class: 'button primary', href: '#/' }, 'Back to Home')));
    }
  }

  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, `Class ${state.profile.cls} · ${day}`),
      h('h2', {}, 'Mystery voucher'),
      h('p', { class: 'lead' }, 'One a day. It opens only after real work, and the same prize is in every student’s voucher today.'),
    ),
    stage,
  );
  draw();
}
