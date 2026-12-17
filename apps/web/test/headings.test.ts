// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { headingLevelsAreContiguous, hiddenHeading, normaliseHeadings, promotePageHeading } from '../src/headings';

/**
 * Heading structure (UX audit 2026-11, F4): one `h1` per page, no skipped levels.
 * The shell promotes the first `h2` and closes gaps; these tests pin the two helpers it uses.
 */
const mount = (html: string) => {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  return root;
};

describe('promotePageHeading', () => {
  it('turns the first h2 into the page h1, keeping its text, class and attributes', () => {
    const root = mount('<h2 class="labhead" id="x">Practice</h2><p>body</p>');
    const h1 = promotePageHeading(root)!;
    expect(h1.tagName).toBe('H1');
    expect(h1.textContent).toBe('Practice');
    expect(h1.className).toBe('labhead');
    expect(h1.id).toBe('x');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelectorAll('h2')).toHaveLength(0);
  });

  it('leaves an existing h1 alone', () => {
    const root = mount('<h1>Visual simulators</h1><h2>Second</h2>');
    const h1 = promotePageHeading(root)!;
    expect(h1.textContent).toBe('Visual simulators');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
  });

  it('returns null when the page has no heading at all', () => {
    expect(promotePageHeading(mount('<p>nothing</p>'))).toBeNull();
  });
});

describe('normaliseHeadings', () => {
  it('closes the gaps the audit found on Home (h1 → h2 → h4 → h5)', () => {
    const root = mount('<h1>Learn</h1><h2>Cycle</h2><h4>Identify</h4><h5>Step 1</h5>');
    normaliseHeadings(root);
    expect([...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => h.tagName)).toEqual(['H1', 'H2', 'H3', 'H4']);
    expect(headingLevelsAreContiguous(root)).toBe(true);
  });

  it('never demotes a heading, and keeps the text and classes', () => {
    const root = mount('<h2 class="a">A</h2><h5 class="b">B</h5><h6 class="c">C</h6>');
    normaliseHeadings(root);
    const heads = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')];
    expect(heads.map(h => h.tagName)).toEqual(['H2', 'H3', 'H4']);
    expect(heads.map(h => h.className)).toEqual(['a', 'b', 'c']);
    expect(heads.map(h => h.textContent)).toEqual(['A', 'B', 'C']);
  });

  it('leaves an already contiguous outline untouched', () => {
    const root = mount('<h1>A</h1><h2>B</h2><h3>C</h3><h2>D</h2>');
    const before = [...root.querySelectorAll('h1,h2,h3')];
    normaliseHeadings(root);
    expect([...root.querySelectorAll('h1,h2,h3')]).toEqual(before);
  });

  it('ignores headings hidden from assistive technology', () => {
    const root = mount('<div aria-hidden="true"><h4>decor</h4></div><h2>Real</h2><p>x</p>');
    expect(headingLevelsAreContiguous(root)).toBe(true);
    normaliseHeadings(root);
    expect(root.querySelector('h2')!.tagName).toBe('H2');
  });
});

describe('hiddenHeading', () => {
  it('is an h1 that is invisible but readable', () => {
    const el = hiddenHeading('My progress');
    expect(el.tagName).toBe('H1');
    expect(el.className).toBe('sr-only');
    expect(el.textContent).toBe('My progress');
  });
});
