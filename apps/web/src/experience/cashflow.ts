/**
 * The cash-flow picture under the accounting cycle on Home: the three activities of the cash-flow statement
 * (CBSE 055, Class XII — Operating, Investing, Financing) drawn as three illustrated panels wired into one bank.
 *
 * It is a *picture of the relation*, not three separate chips:
 *   operating ──▶ investing        (the cash an ordinary trading day earns pays for long-term assets)
 *            └──▶ financing        (…and for what the owners and lenders are owed)
 *   all three ──▶ one bank account (the balance the statement explains is a bank balance)
 *
 * So under the panels a pipe leaves Operating, branches into Investing and Financing, and then the same cash
 * settles down into a drawn bank that holds the coins. Dots run along every pipe in the direction the money moves.
 * No rupee figure is invented — the numbers belong to the labs and the ledger.
 *
 * Everything is inline markup (drawn icons + CSS pipes and animation): no image, no canvas, no library, no listener,
 * so it mounts in one node, never catches a tap, and still reads as a picture when motion is off.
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

/** One pipe of the web, with one or more ₹ dots travelling along it. */
function wire(cls: string, dots = 1): HTMLElement {
  return h('span', { class: `cashflow-wire ${cls}` }, ...Array.from({ length: dots }, (_, i) => h('i', { class: i === 0 ? 'cashflow-dot' : `cashflow-dot d${i + 1}` })));
}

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

  // the pipes: operating drops, the lane feeds investing and financing, then everything settles into the bank
  const web = h(
    'div',
    { class: 'cashflow-web', 'aria-hidden': 'true' },
    wire('drop'),
    wire('lane', 2),
    wire('riser inv'),
    wire('riser fin'),
    h('span', { class: 'cashflow-route' }, tr('cash.route')),
    wire('settle'),
  );

  const bank = h(
    'div',
    { class: 'cashflow-bank' },
    h('span', { class: 'cashflow-bank-art', 'aria-hidden': 'true' }, icon('bank', 24)),
    h('span', { class: 'cashflow-bank-text' }, h('span', { class: 'cashflow-bank-name' }, tr('cash.bank')), h('span', { class: 'cashflow-bank-what' }, tr('cash.bank.d'))),
    h('span', { class: 'cashflow-stack', 'aria-hidden': 'true' }, ...Array.from({ length: 3 }, (_, i) => h('i', { class: 'cashflow-coin', style: `--i:${i}` }, h('span', {}, '₹')))),
  );

  return h('div', { class: 'cashflow', role: 'group', 'aria-label': tr('cash.aria'), 'data-cashflow': '' }, h('ol', { class: 'cashflow-stops' }, ...stops), web, bank);
}
