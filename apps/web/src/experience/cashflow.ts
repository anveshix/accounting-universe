/**
 * The cash-flow picture under the accounting cycle on Home (CBSE 055, Class XII).
 *
 * The rule the picture has to obey is the rule of the statement itself: cash flows are movements of
 * cash and cash equivalents, so every arrow must start or end in the one bank account, and nowhere else.
 *
 *   • The bank account sits at the bottom, spanning the band: it is the only body of cash.
 *   • Each activity has TWO pipes of its own, and each pipe runs the whole way between that activity
 *     and the bank — there is no pipe that stops in mid-air.
 *       – the amber pipe brings cash IN: money received by the activity runs down into the bank,
 *         with its arrowhead at the bank, pointing down (into the account);
 *       – the cyan pipe takes cash OUT: money the activity pays runs up out of the bank into the
 *         activity, with its arrowhead at the bank, pointing up (out of the account).
 *   • Because the pipes are drawn under the "cash in" and "cash out" pills of their own panel, the two
 *     directions are aligned with the labels, side by side, and never cross each other.
 *   • Both ends of every pipe touch something real: the panel above, the bank below.
 *
 * Everything is CSS + inline SVG icons: no image, no canvas, no library, no listener, so it mounts in
 * one node, never catches a tap, and still reads as a picture with motion off.
 */
import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

/** The three stations, in statement order, each with its own colour, scene and the moment its plate glows. */
const STOPS: readonly { key: string; icon: IconName; color: string; delay: string }[] = [
  { key: 'op', icon: 'factory', color: '#38bdf8', delay: '0s' },
  { key: 'inv', icon: 'assets', color: '#a78bfa', delay: '1.9s' },
  { key: 'fin', icon: 'vault', color: '#fbbf24', delay: '3.8s' },
];

export function cashFlowBand(): HTMLElement {
  const stops = STOPS.map(s =>
    h(
      'li',
      { class: 'cashflow-stop', style: `--c:${s.color};--d:${s.delay}`, 'data-cashflow-stop': s.key },
      h('span', { class: 'cashflow-art', 'aria-hidden': 'true' }, icon(s.icon, 24)),
      h('span', { class: 'cashflow-name' }, tr(`cash.${s.key}` as Key)),
      h('span', { class: 'cashflow-tags' }, h('span', { class: 'cashflow-tag in' }, tr('cash.in')), h('span', { class: 'cashflow-tag out' }, tr('cash.out'))),
      h('span', { class: 'cashflow-what' }, tr(`cash.${s.key}.d` as Key)),
    ),
  );

  // Six pipes, left to right: cash-in then cash-out for Operating, then for Investing, then for Financing.
  // Each pair hangs under its own panel's pills and every one of them plugs into the bank at the bottom.
  // The x values are percentages of the band: one third per panel, cash-in at 18% of its panel, cash-out at 54%.
  const drops = [5.8, 17.4, 39.7, 51.3, 73.6, 85.2];
  const pipes = h(
    'div',
    { class: 'cashflow-pipes', 'aria-hidden': 'true' },
    ...drops.map((x, i) => h('span', { class: `cashflow-pipe ${i % 2 === 0 ? 'in' : 'out'}`, style: `--x:${x}%` })),
    // narrow screens: the same two directions, drawn as two short hoses with an arrow at the end
    h('span', { class: 'cashflow-hose-phone in' }),
    h('span', { class: 'cashflow-hose-phone out' }),
  );

  const bank = h(
    'div',
    { class: 'cashflow-bank' },
    h('span', { class: 'cashflow-bank-art', 'aria-hidden': 'true' }, icon('bank', 24)),
    h('span', { class: 'cashflow-bank-text' }, h('span', { class: 'cashflow-bank-name' }, tr('cash.bank')), h('span', { class: 'cashflow-bank-what' }, tr('cash.bank.d'))),
    h('span', { class: 'cashflow-stack', 'aria-hidden': 'true' }, ...Array.from({ length: 3 }, (_, i) => h('i', { class: 'cashflow-coin', style: `--i:${i}` }, h('span', {}, '₹')))),
  );

  return h('div', { class: 'cashflow', role: 'group', 'aria-label': tr('cash.aria'), 'data-cashflow': '' }, h('ol', { class: 'cashflow-stops' }, ...stops), pipes, bank);
}
