/**
 * The cash-flow picture under the accounting cycle on Home: the three activities of the cash-flow statement
 * (CBSE 055, Class XII — Operating, Investing, Financing) drawn as three illustrated panels over one money belt.
 *
 * It is a *visual*, not a calculator: each panel is a scene (the shop floor, a building site, the vault), the heading,
 * what goes in and out, and one line of what belongs in it. Under them a belt carries the same cash from operating,
 * through investing, to financing. No rupee figure is invented — the numbers belong to the labs and the ledger.
 *
 * Everything is inline SVG plus CSS animation: no image, no canvas, no library, no listener, so it mounts in one node,
 * never catches a tap, and still reads as a picture when motion is off (the coins rest on the belt instead of moving).
 */
import { h, svg } from '../dom';
import { icon, type IconName } from '../icons';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

/** The three stations, in statement order, each with its own colour, scene and the moment its coin passes. */
const STOPS: readonly { key: string; icon: IconName; color: string; delay: string }[] = [
  { key: 'op', icon: 'factory', color: '#38bdf8', delay: '0s' },
  { key: 'inv', icon: 'assets', color: '#a78bfa', delay: '1.9s' },
  { key: 'fin', icon: 'vault', color: '#fbbf24', delay: '3.8s' },
];

/** The belt: one wavy line that the coins ride, drawn thin and stretched to any width. */
const TRACK = 'M 0 6 C 12 2.5 20 9.5 32 6 S 56 2.5 68 6 S 88 9.5 100 6 S 112 2.5 120 6';
/** Where the coins rest when motion is off: spread across the belt so the still picture still shows cash moving. */
const REST = ['12%', '38%', '63%', '86%'];
const COIN_DELAYS = ['0s', '1.7s', '3.4s', '5.1s'];

let seq = 0;

export function cashFlowBand(): HTMLElement {
  const uid = `au-cash-${++seq}`;
  const track = svg(
    'svg',
    { class: 'cashflow-track', viewBox: '0 0 120 12', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    svg(
      'defs',
      {},
      svg('linearGradient', { id: `${uid}-belt`, x1: '0', y1: '0', x2: '1', y2: '0' }, ...STOPS.map((s, i) => svg('stop', { offset: String(i / (STOPS.length - 1)), 'stop-color': s.color }))),
    ),
    svg('path', { d: TRACK, class: 'cashflow-belt-line', 'vector-effect': 'non-scaling-stroke', pathLength: 1000, stroke: `url(#${uid}-belt)` }),
    svg('path', { d: TRACK, class: 'cashflow-belt-flow', 'vector-effect': 'non-scaling-stroke', pathLength: 1000 }),
  );

  const coins = REST.map((left, i) => h('i', { class: 'cashflow-coin', style: `left:${left};animation-delay:${COIN_DELAYS[i] ?? '0s'}`, 'data-cashflow-coin': String(i) }, h('span', {}, '₹')));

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

  return h(
    'div',
    { class: 'cashflow', role: 'group', 'aria-label': tr('cash.aria'), 'data-cashflow': '' },
    h('ol', { class: 'cashflow-stops' }, ...stops),
    h('div', { class: 'cashflow-flow', 'aria-hidden': 'true' }, track, ...coins),
  );
}
