// @vitest-environment jsdom
/**
 * The Simulator & Visualiser charts and the theme switch are the two pieces a student touches with their eyes and
 * thumbs; both are pure functions, so both are testable without a browser. These tests pin the reading a sighted
 * student gets (values, percentages, colours by tone) and the reading a screen reader gets (the aria-label), because
 * a chart that disagrees with its own table is worse than no chart.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { benchBars, donutChart, inr, pairedBars, rupees, shortInr, waterfallChart } from '../../../apps/web/src/sim-labs/viz';
import { applyTheme, nextTheme, storedTheme, THEME_KEY } from '../../../apps/web/src/theme';

const money = (n: number) => ({ paise: BigInt(Math.round(n * 100)) });
const label = (el: HTMLElement) => el.querySelector('svg')!.getAttribute('aria-label') ?? '';

describe('money formatting used inside charts', () => {
  it('groups rupees the Indian way and keeps the minus sign out of the way', () => {
    expect(inr(100000)).toBe('₹1,00,000');
    expect(inr(203000)).toBe('₹2,03,000');
    expect(inr(-45000)).toBe('−₹45,000');
    expect(inr(0)).toBe('₹0');
  });

  it('shortens lakh and crore amounts for tight axes', () => {
    expect(shortInr(45000)).toBe('₹45k');
    expect(shortInr(200000)).toBe('₹2.0L');
    expect(shortInr(12000000)).toBe('₹1.2Cr');
    expect(shortInr(-300000)).toBe('−₹3.0L');
  });

  it('reads Money as rupees without doing arithmetic on it', () => {
    expect(rupees(money(145000.5))).toBe(145000.5);
  });
});

describe('donut chart', () => {
  it('draws one arc per segment, with a legend that adds up to 100 %', () => {
    const el = donutChart({
      caption: 'Capital structure',
      centerLabel: 'Total assets',
      segments: [
        { label: 'Shareholders’ funds', value: 600000, tone: 'brand' },
        { label: 'Long-term debt', value: 300000, tone: 'accent' },
        { label: 'Current liabilities', value: 100000, tone: 'muted' },
      ],
    });
    expect(el.dataset.viz).toBe('donut');
    expect(el.querySelectorAll('circle').length).toBe(3);
    expect(el.querySelectorAll('.simviz-legend li').length).toBe(3);
    expect(el.querySelector('.simviz-legend small')?.textContent).toBe('60%');
    expect(label(el)).toContain('Shareholders’ funds ₹6,00,000 (60%)');
    expect(label(el)).toContain('Current liabilities ₹1,00,000 (10%)');
    expect(label(el)).not.toContain('NaN');
  });

  it('drops zero and negative slices (a negative liability is not a slice of anything)', () => {
    const el = donutChart({
      caption: 'Split',
      segments: [
        { label: 'Zero', value: 0 },
        { label: 'Negative', value: -5 },
        { label: 'Real', value: 100 },
      ],
    });
    expect(el.querySelectorAll('circle').length).toBe(1);
    expect(el.querySelectorAll('.simviz-legend li').length).toBe(1);
  });

  it('says so plainly when there is nothing to draw', () => {
    const el = donutChart({ caption: 'Split', segments: [] });
    expect(el.querySelectorAll('circle').length).toBe(0);
    expect(el.textContent).toContain('Adjust the controls');
  });
});

describe('waterfall chart', () => {
  it('walks gross profit down to net profit and states where it ends', () => {
    const el = waterfallChart({
      caption: 'GP to NP',
      steps: [
        { label: 'Gross profit', value: 250000, kind: 'base' },
        { label: 'Indirect charges', value: -90000, kind: 'delta' },
        { label: 'Net profit', value: 160000, kind: 'total' },
      ],
    });
    expect(el.querySelectorAll('rect').length).toBeGreaterThanOrEqual(3);
    expect(el.textContent).toContain('ends at ₹1,60,000');
    expect(label(el)).toContain('Indirect charges −₹90,000');
  });

  it('marks a loss-making fall in the bad tone and a gain in the good tone', () => {
    const el = waterfallChart({
      caption: 'BRS',
      steps: [
        { label: 'Balance', value: 100000, kind: 'base' },
        { label: 'Cheque not cleared', value: -20000, kind: 'delta' },
        { label: 'Interest credited', value: 5000, kind: 'delta' },
        { label: 'Reconciled', value: 85000, kind: 'total' },
      ],
    });
    const bars = [...el.querySelectorAll('rect')].map(r => r.getAttribute('fill'));
    expect(bars).toContain('var(--bad)');
    expect(bars).toContain('var(--good)');
    expect(el.textContent).toContain('₹85,000');
  });

  it('survives an empty ladder without printing NaN', () => {
    const el = waterfallChart({ caption: 'Nothing yet', steps: [] });
    expect(label(el)).not.toContain('NaN');
    expect(el.textContent).toBeTruthy();
  });
});

describe('comparative bars and benchmark bars', () => {
  it('labels both years for every row', () => {
    const el = pairedBars({
      caption: 'Comparative statement',
      rows: [
        { label: 'Revenue from Operations', prev: 800000, cur: 1000000 },
        { label: 'Operating Profit', prev: 180000, cur: 250000 },
      ],
      legends: ['Previous year', 'Current year'],
    });
    expect(label(el)).toContain('previous ₹8,00,000, current ₹10,00,000');
    expect(el.textContent).toContain('Previous year');
    expect(el.textContent).toContain('Current year');
  });

  it('colours a ratio that misses its benchmark as bad, and one that beats it as good', () => {
    const el = benchBars({
      caption: 'Liquidity',
      rows: [
        { label: 'Current ratio', value: 2.4, benchmark: 2, display: '2.40 : 1' },
        { label: 'Quick ratio', value: 0.7, benchmark: 1, display: '0.70 : 1' },
        // Debt-equity is healthier LOW: 0.5 against a 2 : 1 benchmark is a safe firm, not a failing one.
        { label: 'Debt-equity', value: 0.5, benchmark: 2, display: '0.50 : 1', higherIsBetter: false },
      ],
    });
    const fills = [...el.querySelectorAll('rect')].map(r => r.getAttribute('fill'));
    expect(fills.filter(f => f === 'var(--good)').length).toBe(2);
    expect(fills.filter(f => f === 'var(--bad)').length).toBe(1);
    // one tick per benchmark, so a student can see what the bar is being measured against
    expect(el.querySelectorAll('.simviz-bench-tick').length).toBe(3);
    expect(label(el)).toContain('against a benchmark of 2');
  });
});

describe('theme switch', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    try {
      localStorage.clear();
    } catch {
      /* jsdom always has storage, but the app must not depend on it */
    }
  });

  it('cycles Auto → Light → Dark → Auto', () => {
    expect(nextTheme('auto')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('auto');
  });

  it('forces dark and light through data-theme, and hands control back to the OS on auto', () => {
    expect(applyTheme('dark')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(storedTheme()).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    applyTheme('auto');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(storedTheme()).toBe('auto');
  });

  it('ignores rubbish in storage instead of trusting it', () => {
    localStorage.setItem(THEME_KEY, 'purple');
    expect(storedTheme()).toBe('auto');
  });
});
