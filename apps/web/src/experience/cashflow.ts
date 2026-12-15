/**
 * The cash-flow picture under the accounting cycle on Home: the three activities of the cash-flow statement
 * (CBSE 055, Class XII — Operating, Investing, Financing) drawn as three illustrated panels plumbed into one bank.
 *
 * The plumbing is the point. Two pipes run the full width under the panels, joined to all three of them:
 *   the upper pipe carries cash IN,  moving left → right (operating earns, investing sells, financing raises)
 *   the lower pipe carries cash OUT, moving right → left (paid to suppliers, assets bought, loans repaid)
 * so the same pipe work serves every activity and the direction of every rupee is visible at a glance.
 * Both pipes end in one outlet that drops into a drawn bank account: whatever the net of the three activities is,
 * it is a bank balance, and that is the balance the statement explains.
 *
 * Everything is inline SVG + CSS animation: no image, no canvas, no library, no listener, so it mounts in one node,
 * never catches a tap, and still reads as a picture when motion is off (the coins rest inside the pipes).
 */
import { h, svg } from '../dom';
import { icon, type IconName } from '../icons';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

/** The three stations, in statement order, each with its own colour, scene and the moment its plate glows. */
const STOPS: readonly { key: string; icon: IconName; color: string; delay: string }[] = [
  { key: 'op', icon: 'factory', color: '#38bdf8', delay: '0s' },
  { key: 'inv', icon: 'assets', color: '#a78bfa', delay: '1.9s' },
  { key: 'fin', icon: 'vault', color: '#fbbf24', delay: '3.8s' },
];

/** Where the panels meet the pipes, in the 620-unit drawing: the centres of the three columns. */
const JUNCTIONS = [99, 310, 520];
/** The two pipes. The same wave in both keeps the junction bars honest as the width stretches. */
/** One piece of plumbing: out along the top run, round the return bend, back along the bottom run. */
const PIPE = 'M 32 30 C 140 24, 200 38, 310 30 C 420 22, 500 36, 572 30 A 18 18 0 0 1 572 66 C 500 72, 420 58, 310 66 C 200 74, 140 60, 32 66';
/** The rupees ride inside the runs (a little short of the bend); the liquid follows the whole pipe. */
const LANE_IN = 'M 32 30 C 140 24, 200 38, 310 30 C 420 22, 500 36, 566 30';
const LANE_OUT = 'M 566 66 C 500 72, 420 58, 310 66 C 200 74, 140 60, 32 66';

let seq = 0;

/** One pipe: a dark casing, the coloured liquid inside it, the rupees running through it, and its gloss. */
/** One run of rupees inside the pipe, at the given colour and direction. */
function lane(d: string, ink: string, dir: 'in' | 'out'): SVGElement[] {
  return [
    svg('path', { d, class: `cashflow-jet ${dir} coins`, stroke: ink, 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d, class: `cashflow-jet ${dir} notes`, stroke: ink, 'vector-effect': 'non-scaling-stroke' }),
  ];
}

export function cashFlowBand(): HTMLElement {
  const uid = `au-cash-${++seq}`;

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

  const pipes = svg(
    'svg',
    { class: 'cashflow-plumbing', viewBox: '0 0 620 110', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    svg(
      'defs',
      {},
      svg(
        'linearGradient',
        { id: `${uid}-tube`, x1: '0', y1: '0', x2: '1', y2: '0' },
        ...STOPS.map((s, i) => svg('stop', { offset: String(i / (STOPS.length - 1)), 'stop-color': s.color, 'stop-opacity': '0.55' })),
      ),
    ),
    // the pipe itself: casing, the coloured cash inside it, the rupees running both ways, and its gloss
    svg('path', { d: PIPE, class: 'cashflow-tube', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: PIPE, class: 'cashflow-liquid', stroke: `url(#${uid}-tube)`, 'vector-effect': 'non-scaling-stroke' }),
    ...lane(LANE_IN, '#fbbf24', 'in'),
    ...lane(LANE_OUT, '#38bdf8', 'out'),
    svg('path', { d: PIPE, class: 'cashflow-inner', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: PIPE, class: 'cashflow-gloss', 'vector-effect': 'non-scaling-stroke', transform: 'translate(0 -8)' }),
    // a coupler from each panel into the pipework, and a junction that ties both pipes together
    ...JUNCTIONS.flatMap(x => [
      svg('rect', { x: x - 5, y: 20, width: 10, height: 52, rx: 5, class: 'cashflow-junction' }),
      svg('rect', { x: x - 3, y: 1, width: 6, height: 25, rx: 3, class: 'cashflow-coupler' }),
      svg('rect', { x: x - 1.2, y: 3, width: 2.4, height: 20, rx: 1.2, class: 'cashflow-coupler-shine' }),
    ]),
    // the outlet: both pipes end here, and the net drops into the bank
    svg('rect', { x: 301, y: 60, width: 18, height: 50, rx: 9, class: 'cashflow-outlet' }),
    svg('path', { d: 'M 310 64 L 310 108', class: 'cashflow-jet down coins', stroke: '#34d399', 'vector-effect': 'non-scaling-stroke' }),
    // the two mouths on the left flange into the pipe, and say which way each run carries the cash
    svg('rect', { x: 26, y: 17, width: 7, height: 26, rx: 3.5, class: 'cashflow-flange' }),
    svg('rect', { x: 26, y: 53, width: 7, height: 26, rx: 3.5, class: 'cashflow-flange' }),
    svg('path', { d: 'M 40 30 l 9 -6 v 12 z', class: 'cashflow-tip in' }),
    svg('path', { d: 'M 41 66 l -9 -6 v 12 z', class: 'cashflow-tip out' }),
  );

  const bank = h(
    'div',
    { class: 'cashflow-bank' },
    h('span', { class: 'cashflow-bank-art', 'aria-hidden': 'true' }, icon('bank', 24)),
    h('span', { class: 'cashflow-bank-text' }, h('span', { class: 'cashflow-bank-name' }, tr('cash.bank')), h('span', { class: 'cashflow-bank-what' }, tr('cash.bank.d'))),
    h('span', { class: 'cashflow-stack', 'aria-hidden': 'true' }, ...Array.from({ length: 3 }, (_, i) => h('i', { class: 'cashflow-coin', style: `--i:${i}` }, h('span', {}, '₹')))),
  );

  return h(
    'div',
    { class: 'cashflow', role: 'group', 'aria-label': tr('cash.aria'), 'data-cashflow': '' },
    h('ol', { class: 'cashflow-stops' }, ...stops),
    h('div', { class: 'cashflow-pipes', 'aria-hidden': 'true' }, pipes),
    bank,
  );
}
