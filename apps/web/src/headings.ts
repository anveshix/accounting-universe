/**
 * Heading structure (UX audit 2026-11, F4).
 *
 * Two rules, applied to the mounted page before the browser paints it:
 *  1. every page has exactly one `h1` — the page's own title. Pages are written with an `h2` title, and `h1` and `h2`
 *     share one type treatment in the stylesheet, so promoting the first `h2` is invisible and screen readers finally
 *     get a page heading;
 *  2. heading levels never skip. ``h2 → h4 → h5`` becomes ``h1 → h2 → h3``, because a reader who jumps by heading
 *     hears a level that does not exist otherwise.
 *
 * Both are pure DOM operations, so they are unit-tested without a browser.
 */
const LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;

function rename(el: HTMLElement, tag: (typeof LEVELS)[number]): HTMLElement {
  if (el.tagName.toLowerCase() === tag) return el;
  const next = document.createElement(tag);
  for (const a of [...el.attributes]) next.setAttribute(a.name, a.value);
  next.append(...el.childNodes);
  el.replaceWith(next);
  return next;
}

const headingsIn = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(el => !el.closest('[aria-hidden="true"]')) as HTMLElement[];

/** The page title element: the first `h1` if there is one, else the first `h2`, promoted. */
export function promotePageHeading(root: HTMLElement): HTMLElement | null {
  const existing = headingsIn(root).find(el => el.tagName === 'H1');
  if (existing) return existing;
  const first = headingsIn(root).find(el => el.tagName === 'H2');
  return first ? rename(first, 'h1') : null;
}

/** True when no heading jumps more than one level below the one before it. */
export function headingLevelsAreContiguous(root: HTMLElement): boolean {
  let prev = 0;
  for (const el of headingsIn(root)) {
    const level = Number(el.tagName[1]);
    if (prev && level > prev + 1) return false;
    prev = level;
  }
  return true;
}

/** Promote any heading that skips a level, so the outline is contiguous from the `h1` down. */
export function normaliseHeadings(root: HTMLElement): void {
  let prev = 0;
  for (const el of headingsIn(root)) {
    const level = Number(el.tagName[1]);
    const want = prev && level > prev + 1 ? prev + 1 : level;
    const fixed = want === level ? el : rename(el, LEVELS[want - 1]!);
    prev = Number(fixed.tagName[1]);
  }
}

/** Invisible page heading for a page that has no heading of its own: a reader still hears where they are. */
export function hiddenHeading(text: string): HTMLElement {
  const el = document.createElement('h1');
  el.className = 'sr-only';
  el.textContent = text;
  return el;
}
