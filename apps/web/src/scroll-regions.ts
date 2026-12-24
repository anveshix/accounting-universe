/**
 * Scroll regions a keyboard can reach (UX audit 2026-11, F8).
 *
 * A table wide enough to scroll is a keyboard dead end unless the scroll container itself can take focus: axe reported
 * `scrollable-region-focusable` on `#/desk`, `#/adjust` and `#/countdown`. Rather than tagging every call site, the
 * shell gives every element that actually scrolls sideways a focus stop, a region role and a name — including ones
 * added later by a page's own re-draw.
 */
const CANDIDATES = '.tablewrap, table, pre, .scroller, [data-scroll]';

const label = (el: HTMLElement): string => {
  const caption = el.querySelector('caption')?.textContent?.trim();
  if (caption) return caption;
  const head = el.querySelector('thead')?.textContent?.replace(/\s+/g, ' ').trim();
  return head ? head.slice(0, 60) : 'Scrollable table';
};

export function ensureScrollRegions(root: ParentNode): number {
  let touched = 0;
  for (const el of root.querySelectorAll<HTMLElement>(CANDIDATES)) {
    if (el.hasAttribute('tabindex')) continue;
    const overflow = getComputedStyle(el).overflowX;
    if (overflow !== 'auto' && overflow !== 'scroll') continue;
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    el.tabIndex = 0;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', label(el));
    el.setAttribute('data-scroll-region', '');
    touched++;
  }
  return touched;
}
