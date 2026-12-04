/**
 * Charts for the Simulator & Visualiser — pure SVG, no library, no <canvas>.
 *
 * Every chart is built from numbers the accounting engine has already computed, so the picture can never disagree with
 * the table beside it. Each figure carries `data-viz` (for tests), `role="img"` and an `aria-label` that spells out every
 * value, so a screen reader gets the same reading as a sighted student. Colours come from the theme tokens
 * (`--brand`, `--accent`, `--good`, `--bad`), so a chart follows the light/dark theme for free.
 *
 * The functions are pure: same input → same DOM. No timers, no animation state, no side effects.
 */
import { h, svg } from '../dom';

export type Tone = 'brand' | 'accent' | 'good' | 'bad' | 'muted';
const TONE_VAR: Record<Tone, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  good: 'var(--good)',
  bad: 'var(--bad)',
  muted: 'var(--muted)',
};

/** ₹1,00,000 — the Indian grouping students actually read. Whole rupees unless the caller asks otherwise. */
export function inr(n: number): string {
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(Math.round(n));
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

/** Compact money for tight axes: ₹1.2L, ₹85k, ₹4Cr. */
export function shortInr(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(a >= 1e8 ? 0 : 1)}Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(a >= 1e6 ? 0 : 1)}L`;
  if (a >= 1e3) return `${sign}₹${Math.round(a / 1e3)}k`;
  return `${sign}₹${Math.round(a)}`;
}

export interface Segment {
  readonly label: string;
  readonly value: number;
  readonly tone?: Tone;
}
export interface Step {
  readonly label: string;
  readonly value: number;
  /** `base` starts the ladder (a balance), `delta` adds or subtracts, `total` is a computed subtotal. */
  readonly kind?: 'base' | 'delta' | 'total';
}
export interface PairRow {
  readonly label: string;
  readonly prev: number;
  readonly cur: number;
}
export interface BenchRow {
  readonly label: string;
  readonly value: number;
  /** The CBSE rule-of-thumb the student is being asked to read the ratio against (e.g. current ratio 2). */
  readonly benchmark: number;
  readonly display?: string;
  /** Liquidity and coverage ratios are healthier higher; debt-equity is healthier lower. Default: higher is better. */
  readonly higherIsBetter?: boolean;
}

interface FigureOpts {
  readonly caption: string;
  readonly format?: (n: number) => string;
}

const fmt = (o: FigureOpts) => o.format ?? inr;

/** Rupees as a chart-ready number. `Money` exposes `paise: bigint`; charts only ever plot, never compute money. */
export const rupees = (m: { readonly paise: bigint }): number => Number(m.paise) / 100;

function figure(kind: string, caption: string, chart: SVGElement, legend?: HTMLElement): HTMLElement {
  return h('figure', { class: 'simviz', 'data-viz': kind }, chart, legend ?? null, h('figcaption', {}, caption));
}

function svgRoot(width: number, height: number, label: string): SVGElement {
  return svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'simviz-svg',
    role: 'img',
    'aria-label': label,
    preserveAspectRatio: 'xMidYMid meet',
  });
}

/** Donut: composition of a whole (capital structure, share-capital breakup, profit shares). */
export function donutChart(o: FigureOpts & { readonly segments: readonly Segment[]; readonly centerLabel?: string }): HTMLElement {
  const f = fmt(o);
  const parts = o.segments.filter(s => Number.isFinite(s.value) && s.value > 0);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const W = 320,
    H = 190,
    cx = 105,
    cy = 92,
    r = 62,
    width = 26;
  const read = parts.map(p => `${p.label} ${f(p.value)} (${total ? Math.round((p.value / total) * 100) : 0}%)`);
  const label = total ? `Donut chart — ${o.caption}: ${read.join('; ')}` : `Donut chart — ${o.caption}: no amounts to show yet`;
  const root = svgRoot(W, H, label);
  if (!total) {
    root.appendChild(svg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'simviz-empty' }, 'Adjust the controls to see the split'));
    return figure('donut', o.caption, root);
  }
  const C = 2 * Math.PI * r;
  let start = 0;
  parts.forEach(p => {
    const len = (p.value / total) * C;
    root.appendChild(
      svg('circle', {
        cx,
        cy,
        r,
        fill: 'none',
        stroke: TONE_VAR[p.tone ?? 'brand'],
        'stroke-width': width,
        'stroke-dasharray': `${len.toFixed(2)} ${(C - len).toFixed(2)}`,
        'stroke-dashoffset': (-start).toFixed(2),
        transform: `rotate(-90 ${cx} ${cy})`,
      }),
    );
    start += len;
  });
  root.appendChild(svg('text', { x: cx, y: cy - 3, 'text-anchor': 'middle', class: 'simviz-center-val' }, shortInr(total)));
  root.appendChild(svg('text', { x: cx, y: cy + 15, 'text-anchor': 'middle', class: 'simviz-center-sub' }, o.centerLabel ?? 'Total'));
  const legend = h(
    'ul',
    { class: 'simviz-legend' },
    ...parts.map(p =>
      h(
        'li',
        {},
        h('span', { class: 'simviz-dot', style: `background:${TONE_VAR[p.tone ?? 'brand']}` }),
        h('span', { class: 'simviz-legend-l' }, p.label),
        h('b', {}, f(p.value)),
        h('small', {}, total ? `${Math.round((p.value / total) * 100)}%` : ''),
      ),
    ),
  );
  return figure('donut', o.caption, root, legend);
}

/** Waterfall: how one figure becomes another (Gross profit → less expenses → Net profit; opening → adjustments → closing). */
export function waterfallChart(o: FigureOpts & { readonly steps: readonly Step[]; readonly format?: (n: number) => string }): HTMLElement {
  const f = fmt(o);
  const steps = o.steps.filter(s => Number.isFinite(s.value));
  const W = 360,
    H = 236,
    padT = 22,
    padB = 62,
    padL = 36,
    padR = 12;
  const plotH = H - padT - padB;
  const n = Math.max(1, steps.length);
  const slot = (W - padL - padR) / n;
  const barW = Math.min(46, slot * 0.62);

  // Running positions: base/total sit from zero, delta bars hang between the previous running total and the new one.
  const points: { label: string; from: number; to: number; kind: Step['kind']; value: number }[] = [];
  let running = 0;
  for (const s of steps) {
    const kind = s.kind ?? 'delta';
    if (kind === 'base') {
      running = s.value;
      points.push({ label: s.label, from: 0, to: running, kind, value: s.value });
    } else if (kind === 'total') {
      points.push({ label: s.label, from: 0, to: s.value, kind, value: s.value });
      running = s.value;
    } else {
      const from = running;
      running += s.value;
      points.push({ label: s.label, from, to: running, kind, value: s.value });
    }
  }
  const values = points.flatMap(p => [p.from, p.to]);
  const min = Math.min(0, ...values);
  const max = Math.max(1, ...values);
  const yOf = (v: number) => padT + plotH - ((v - min) / (max - min)) * plotH;
  const zeroY = yOf(0);

  const root = svgRoot(W, H, `Waterfall — ${o.caption}: ${points.map(p => `${p.label} ${f(p.value)}`).join('; ')} result ${f(running)}`);
  root.appendChild(svg('line', { x1: padL, y1: zeroY, x2: W - padR, y2: zeroY, class: 'simviz-axis' }));

  points.forEach((p, i) => {
    const x = padL + slot * i + (slot - barW) / 2;
    const y1 = yOf(p.from);
    const y2 = yOf(p.to);
    const top = Math.min(y1, y2);
    const height = Math.max(2, Math.abs(y2 - y1));
    const tone: Tone = p.kind === 'base' ? 'muted' : p.kind === 'total' ? 'brand' : p.value < 0 ? 'bad' : 'good';
    root.appendChild(svg('rect', { x: x.toFixed(1), y: top.toFixed(1), width: barW.toFixed(1), height: height.toFixed(1), rx: 4, fill: TONE_VAR[tone], class: 'simviz-bar' }));
    root.appendChild(svg('text', { x: (x + barW / 2).toFixed(1), y: (top - 6).toFixed(1), 'text-anchor': 'middle', class: 'simviz-val' }, f(p.value)));
    // Rotated labels: BRS items have long names, and two horizontal lines of them collide on a phone.
    const short = p.label.length > 22 ? p.label.slice(0, 21) + '…' : p.label;
    root.appendChild(
      svg('text', { x: (x + barW / 2).toFixed(1), y: H - padB + 14, 'text-anchor': 'end', class: 'simviz-lab', transform: `rotate(-32 ${(x + barW / 2).toFixed(1)} ${H - padB + 14})` }, short),
    );
    if (i < points.length - 1) {
      const nx = padL + slot * (i + 1) + (slot - barW) / 2;
      root.appendChild(svg('line', { x1: (x + barW).toFixed(1), y1: yOf(p.to).toFixed(1), x2: nx.toFixed(1), y2: yOf(p.to).toFixed(1), class: 'simviz-link' }));
    }
  });

  return figure('waterfall', `${o.caption} — ends at ${f(running)}`, root);
}

/** Paired bars: this year against last year, per line (comparative statement / common-size reading aid). */
export function pairedBars(o: FigureOpts & { readonly rows: readonly PairRow[]; readonly legends?: readonly [string, string] }): HTMLElement {
  const f = fmt(o);
  const rows = o.rows.filter(r => Number.isFinite(r.prev) && Number.isFinite(r.cur));
  const W = 340;
  const rowH = 34;
  const H = Math.max(90, rows.length * rowH + 34);
  const padL = 96,
    padR = 12;
  const max = Math.max(1, ...rows.flatMap(r => [Math.abs(r.prev), Math.abs(r.cur)]));
  const plotW = W - padL - padR;
  const label = rows.length ? `Paired bars — ${o.caption}: ${rows.map(r => `${r.label} previous ${f(r.prev)}, current ${f(r.cur)}`).join('; ')}` : `Paired bars — ${o.caption}: no rows`;
  const root = svgRoot(W, H, label);
  const [prevName, curName] = o.legends ?? ['Previous', 'Current'];
  rows.forEach((r, i) => {
    const y = 18 + i * rowH;
    root.appendChild(svg('text', { x: padL - 8, y: y + 9, 'text-anchor': 'end', class: 'simviz-lab' }, r.label.slice(0, 16)));
    root.appendChild(svg('rect', { x: padL, y: y, width: Math.max(1, (Math.abs(r.prev) / max) * plotW), height: 9, rx: 3, fill: TONE_VAR.muted }));
    root.appendChild(svg('rect', { x: padL, y: y + 12, width: Math.max(1, (Math.abs(r.cur) / max) * plotW), height: 9, rx: 3, fill: TONE_VAR.brand }));
    root.appendChild(svg('text', { x: W - padR, y: y + 9, 'text-anchor': 'end', class: 'simviz-val' }, f(r.prev)));
    root.appendChild(svg('text', { x: W - padR, y: y + 21, 'text-anchor': 'end', class: 'simviz-val' }, f(r.cur)));
  });
  root.appendChild(svg('rect', { x: padL, y: H - 12, width: 10, height: 8, rx: 2, fill: TONE_VAR.muted }));
  root.appendChild(svg('text', { x: padL + 14, y: H - 5, class: 'simviz-lab' }, prevName));
  root.appendChild(svg('rect', { x: padL + 74, y: H - 12, width: 10, height: 8, rx: 2, fill: TONE_VAR.brand }));
  root.appendChild(svg('text', { x: padL + 88, y: H - 5, class: 'simviz-lab' }, curName));
  return figure('paired', o.caption, root);
}

/** Ratio against the CBSE rule of thumb: the bar is the ratio, the tick is what the textbook expects. */
export function benchBars(o: FigureOpts & { readonly rows: readonly BenchRow[] }): HTMLElement {
  const rows = o.rows.filter(r => Number.isFinite(r.value) && Number.isFinite(r.benchmark));
  const W = 340;
  const rowH = 40;
  const H = Math.max(80, rows.length * rowH + 16);
  const padL = 108,
    padR = 54;
  const plotW = W - padL - padR;
  const max = Math.max(1, ...rows.flatMap(r => [r.value, r.benchmark])) * 1.15;
  const label = rows.length
    ? `Ratio bars — ${o.caption}: ${rows.map(r => `${r.label} ${r.display ?? r.value.toFixed(2)} against a benchmark of ${r.benchmark}`).join('; ')}`
    : `Ratio bars — ${o.caption}: no ratios`;
  const root = svgRoot(W, H, label);
  rows.forEach((r, i) => {
    const y = 10 + i * rowH;
    const ok = r.higherIsBetter === false ? r.value <= r.benchmark : r.value >= r.benchmark;
    root.appendChild(svg('text', { x: padL - 8, y: y + 13, 'text-anchor': 'end', class: 'simviz-lab' }, r.label.slice(0, 18)));
    root.appendChild(svg('rect', { x: padL, y: y + 3, width: plotW, height: 12, rx: 6, class: 'simviz-track' }));
    root.appendChild(svg('rect', { x: padL, y: y + 3, width: Math.max(2, (r.value / max) * plotW), height: 12, rx: 6, fill: ok ? TONE_VAR.good : TONE_VAR.bad }));
    const bx = padL + (r.benchmark / max) * plotW;
    root.appendChild(svg('line', { x1: bx, y1: y, x2: bx, y2: y + 18, class: 'simviz-bench-tick' }));
    root.appendChild(svg('text', { x: W - 2, y: y + 13, 'text-anchor': 'end', class: 'simviz-val' }, r.display ?? r.value.toFixed(2)));
  });
  return figure('bench', `${o.caption} — bar = your ratio, tick = CBSE rule of thumb`, root);
}
