/**
 * The cash-flow picture that sits under the accounting cycle on Home: the three activities of the cash-flow statement
 * (CBSE 055, Class XII — Operating, Investing, Financing) with cash visibly running down through them.
 *
 * It is a *visual*, not a calculator: each station names the heading and says what goes in and what goes out, and the
 * coins travelling down the rail are the same cash passing from one activity to the next. No rupee figure is invented
 * here — the numbers belong to the labs and the ledger. Everything is inline markup plus CSS animation (no images, no
 * canvas, no library), so it mounts in one node, never catches a tap, and stops dead under `prefers-reduced-motion`.
 */
import { h } from '../dom';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

/**
 * The three stations, in statement order, each with the colour the accounting cycle already uses for that family and
 * the moment a coin reaches it (so the bulb lights as the coin passes). `--d` drives the bulb, the delays below drive
 * the coins on the same 5.2 s cycle.
 */
const STOPS = [
  { key: 'op', color: '#38bdf8', delay: '0s' },
  { key: 'inv', color: '#a78bfa', delay: '1.7s' },
  { key: 'fin', color: '#fbbf24', delay: '3.4s' },
] as const;
const COIN_DELAYS = ['0s', '1.75s', '3.5s'];

export function cashFlowBand(): HTMLElement {
  const coin = (delay: string) => h('span', { class: 'cashflow-coin', style: `animation-delay:${delay}` }, '₹');
  const stops = STOPS.map(s =>
    h(
      'li',
      { class: 'cashflow-stop', style: `--c:${s.color};--d:${s.delay}`, 'data-cashflow-stop': s.key },
      h('span', { class: 'cashflow-bulb', 'aria-hidden': 'true' }),
      h('span', { class: 'cashflow-name' }, tr(`cash.${s.key}` as Key)),
      h('span', { class: 'cashflow-tags' }, h('span', { class: 'cashflow-tag in' }, tr('cash.in')), h('span', { class: 'cashflow-tag out' }, tr('cash.out'))),
      h('span', { class: 'cashflow-what' }, tr(`cash.${s.key}.d` as Key)),
    ),
  );

  return h(
    'div',
    { class: 'cashflow', role: 'group', 'aria-label': tr('cash.aria'), 'data-cashflow': '' },
    h('span', { class: 'cashflow-rail', 'aria-hidden': 'true' }),
    h('span', { class: 'cashflow-coins', 'aria-hidden': 'true' }, ...COIN_DELAYS.map(coin)),
    h('ol', { class: 'cashflow-stops' }, ...stops),
  );
}
