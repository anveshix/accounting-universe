/**
 * The cash-flow picture under the accounting cycle on Home (CBSE 055, Class XII).
 *
 * The logic the drawing has to carry, and that the earlier versions got wrong:
 *
 *   • There is ONE body of cash — the bank account. It is the pipe.
 *   • Cash IN comes from outside THROUGH an activity and runs down into that pipe
 *     (customer pays → operating → bank).  Amber hoses, arrows pointing down.
 *   • Cash OUT leaves that pipe, runs up THROUGH an activity and out of the business
 *     (bank → pays supplier / buys a machine / repays a loan).  Cyan hoses, arrows up.
 *   • Every activity has both a down hose and an up hose, side by side under its own
 *     "cash in" / "cash out" pills, so the two directions are aligned, never crossed.
 *   • The pipe itself runs one way only — left to right, ending at the bank — so there
 *     is never a current going two ways inside one tube.
 *
 * Everything is inline SVG + CSS animation: no image, no canvas, no library, no listener,
 * so it mounts in one node, never catches a tap, and still reads as a picture with motion off.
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

/** Panel centres in the 620-unit drawing. */
const CENTRES = [99, 310, 520];
/** The one direction the pipe runs: left → right, then down into the bank. */
const RAIL = 'M 24 46 C 140 40, 220 52, 320 46 C 420 40, 488 50, 532 46 C 554 45, 562 58, 562 88';

let seq = 0;

/** A hose from a panel down into the pipe, with the cash running inside it and its arrowhead. */
function hose(x: number, dir: 'in' | 'out', tipY: number): SVGElement[] {
  const left = dir === 'in' ? x - 17 : x + 7;
  const cx = left + 5;
  const tip =
    dir === 'in'
      ? `M ${cx} ${tipY} l -6.5 -10 h 13 z` // points down, into the pipe
      : `M ${cx} ${tipY} l -6.5 10 h 13 z`; // points up, out through the activity
  return [
    svg('rect', { x: left, y: 0, width: 10, height: 52, rx: 5, class: `cashflow-hose ${dir}` }),
    svg('path', { d: `M ${cx} 6 L ${cx} 46`, class: `cashflow-hose-flow ${dir}`, 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: tip, class: `cashflow-tip ${dir}` }),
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
    { class: 'cashflow-plumbing', viewBox: '0 0 620 88', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    svg(
      'defs',
      {},
      svg(
        'linearGradient',
        { id: `${uid}-tube`, x1: '0', y1: '0', x2: '1', y2: '0' },
        ...STOPS.map((s, i) => svg('stop', { offset: String(i / (STOPS.length - 1)), 'stop-color': s.color, 'stop-opacity': '0.62' })),
      ),
    ),
    // the two hoses of every activity first, so their ends disappear into the pipe:
    // left-hand hose carries cash IN, down into the pipe; right-hand hose carries cash OUT, up and out
    ...CENTRES.flatMap(x => [...hose(x, 'in', 29), ...hose(x, 'out', 9)]),
    // the pipe: one body of cash, one direction, ending in the bank
    svg('path', { d: RAIL, class: 'cashflow-tube', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: RAIL, class: 'cashflow-liquid', stroke: `url(#${uid}-tube)`, 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: RAIL, class: 'cashflow-jet rail notes', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: RAIL, class: 'cashflow-jet rail coins', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: RAIL, class: 'cashflow-inner', 'vector-effect': 'non-scaling-stroke' }),
    svg('path', { d: RAIL, class: 'cashflow-gloss', 'vector-effect': 'non-scaling-stroke', transform: 'translate(0 -9)' }),
    // a band of light travelling down the glass, so the tube reads as tube and not as a line
    svg('path', { d: RAIL, class: 'cashflow-sheen', 'vector-effect': 'non-scaling-stroke', transform: 'translate(0 -5)' }),
    // the socket where the pipe plugs into the bank
    svg('rect', { x: 549, y: 76, width: 26, height: 12, rx: 4, class: 'cashflow-socket' }),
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
    h(
      'div',
      { class: 'cashflow-pipes', 'aria-hidden': 'true' },
      pipes,
      // narrow screens: the same two directions, drawn as two short hoses with an arrow at the end
      h('span', { class: 'cashflow-hose-phone in' }),
      h('span', { class: 'cashflow-hose-phone out' }),
    ),
    // the riser: the pipe carries on down from its socket to the bank, so the band fills the column under the cycle
    h('span', { class: 'cashflow-drop', 'aria-hidden': 'true' }),
    bank,
  );
}
