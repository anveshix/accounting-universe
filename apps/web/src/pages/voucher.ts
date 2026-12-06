/**
 * Mystery voucher (#/voucher): one per day. It opens only after a fully-right answer today; inside are a prize (5–20 XP,
 * fixed by the date) and one Board-mode bonus question. Only the first answer counts. Logic: packages/curriculum/src/bonus.ts;
 * steps: the MYSTERY_VOUCHER machine. The prize itself is paid by rewards.ts from the stored attempt, never by this page.
 */
import { MYSTERY_VOUCHER, dayKey, makeQuestion, voucherFor, type Attempt, type Voucher } from '@accounting-universe/curriculum';
import { Machine } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { onDispose, setAvailability, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts } from '../store';
import { state } from '../state';
import { questionCard } from './run';
import { icon } from '../icons';
import { tr } from '../i18n';

const hiOn = () => state.lang === 'hi';

const tz = () => -new Date().getTimezoneOffset();

export function voucherPage(): HTMLElement {
  const root = h('div', { class: 'voucher' });
  loadInto(
    root,
    async () => attempts(),
    a => drawVoucher(root, a),
    tr('mv.loading'),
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
      ? h('p', { class: 'note good voucher-result', role: 'status', 'data-voucher-won': String(v.prize) }, h('b', {}, tr('mv.won', { n: v.prize })), tr('mv.wonWhy'))
      : h('p', { class: 'note info voucher-result', role: 'status', 'data-voucher-won': '0' }, tr('mv.lost', { n: v.prize }));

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
              msg.textContent = hiOn() ? tr('mv.locked') : (r.reason ?? '');
              return;
            }
            draw();
          },
        },
        tr('mv.open'),
      );
      setAvailability(open, m.can('OPEN') ? null : hiOn() ? tr('mv.locked') : m.why('OPEN'));
      mount(
        stage,
        h('div', { class: 'voucher-envelope' + (m.can('OPEN') ? ' ready' : ''), 'aria-hidden': 'true' }, icon('gift', 72)),
        h('p', { class: 'lead' }, tr(m.can('OPEN') ? 'mv.ready' : 'mv.lockedLead')),
        h('div', { class: 'actions' }, open, m.can('OPEN') ? null : h('a', { class: 'button', href: '#/run' }, tr('mv.startRun'))),
        msg,
      );
    } else if (m.is('OPENED')) {
      const q = makeQuestion(v.skill, v.seed);
      mount(
        stage,
        h('p', { class: 'voucher-prize', 'data-voucher-prize': String(v.prize) }, tr('mv.inside'), h('b', {}, `${v.prize} XP`)),
        h('p', { class: 'hint' }, tr('mv.rules')),
        questionCard(q, 'BOARD', (marks, outOf) => {
          m.send('ANSWER');
          stage.appendChild(result(marks === outOf));
        }),
      );
    } else {
      const a = v.answer;
      mount(stage, a ? result(a.marks === a.outOf && a.outOf > 0) : null, h('div', { class: 'actions' }, h('a', { class: 'button primary', href: '#/' }, tr('mv.home'))));
    }
  }

  mount(
    root,
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('mv.eyebrow', { cls: state.profile.cls, day })), h('h2', {}, tr('mv.title')), h('p', { class: 'lead' }, tr('mv.lead'))),
    stage,
  );
  draw();
}
