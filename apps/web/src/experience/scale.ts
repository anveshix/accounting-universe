/**
 * Lazy entry to the 3-D balance scale. three.js is about a sixth of the whole app, and only three screens draw the scale,
 * so it is fetched when a scale is first shown instead of on every first visit. The service worker still precaches the
 * chunk, so the scale works offline after one visit.
 *
 * The handle is returned at once: values sent before the scale is ready are kept and drawn when it loads. If WebGL is
 * unavailable (or the chunk cannot load) the container is hidden, as the eager version's `null` did.
 */
import type { BalanceHandle, BalanceState } from './balanceScale';

export type { BalanceHandle, BalanceState };

export function mountBalanceScale(container: HTMLElement, initial: BalanceState): BalanceHandle | null {
  if (typeof window === 'undefined') return null;
  let latest = initial,
    real: BalanceHandle | null = null,
    gone = false;
  const none = () => {
    container.setAttribute('data-scale', 'none');
    container.style.display = 'none';
  };
  container.setAttribute('data-scale', 'loading');
  void import('./balanceScale').then(m => {
    if (gone) return;
    real = m.mountBalanceScale(container, latest);
    if (real) container.setAttribute('data-scale', 'ready');
    else none();
  }, none);
  return {
    set: s => {
      latest = s;
      real?.set(s);
    },
    dispose: () => {
      gone = true;
      real?.dispose();
      real = null;
    },
  };
}
