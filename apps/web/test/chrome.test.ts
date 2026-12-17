import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EN } from '@accounting-universe/curriculum/i18n';

/**
 * Chrome guardrails (UX audit 2026-11, §4.3).
 *
 * The audit counted four generated-page tells: mono on 366 nodes, an ALL-CAPS eyebrow above every heading, `→` on 38
 * links, and ~91 middle-dot meta strings. These tests hold the three that are cheap to regress: the eyebrow, the mono
 * rule, and the arrow rule for links (arrows that mean "next" inside a flow stay).
 */
const css = readFileSync(fileURLToPath(new URL('../src/styles.css', import.meta.url)), 'utf8');

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  expect(start, `no rule for ${selector}`).toBeGreaterThan(-1);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

describe('one eyebrow style', () => {
  it('is sentence case in the page chrome, not an ALL-CAPS mono label', () => {
    const eyebrow = rule('.eyebrow');
    expect(eyebrow).not.toContain('text-transform');
    expect(eyebrow).not.toContain('var(--mono)');
    expect(eyebrow).not.toMatch(/letter-spacing:\s*0\.0[5-9]/);
  });

  it('leaves the folio artefact its own monospaced kicker', () => {
    const hero = rule('.hero .eyebrow');
    expect(hero).toContain('var(--mono)');
    expect(hero).toContain('uppercase');
  });
});

describe('mono means a figure, an amount or a number', () => {
  it('is not used for clause ids, which are spoken as words', () => {
    expect(rule('.cid')).not.toContain('var(--mono)');
  });

  it('is still used for the ledger figure columns', () => {
    expect(css).toMatch(/\.hero-ledger-table \.lf-col \{[^}]*var\(--mono\)/);
  });
});

describe('no arrow on navigation labels', () => {
  /** Arrows that mean "continue" inside a flow (practice, run, boss, rescue, TLM, a next topic) are kept. */
  const FLOW = /^(prac\.|run\.|boss\.|rescue\.|tlm\.|prog\.go$|home\.drill\.next$|.*\.next)/;
  const withArrow = Object.entries(EN).filter(([k, v]) => v.includes('→') && !FLOW.test(k));

  it('only flow keys carry one', () => {
    // Level ladders ("Understand → Observe → …") and "mastery before → after" describe a sequence, not a link.
    const ladders = withArrow.filter(([k]) => /levelsHint|whereLead|byTopic/.test(k)).map(([k]) => k);
    const links = withArrow.filter(([k]) => !ladders.includes(k)).map(([k, v]) => `${k} = ${v}`);
    expect(links).toEqual([]);
  });
});
