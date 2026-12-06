/**
 * The Accounting Universe logo: a student at a desk doing accounting on a computer, inside a small universe.
 * The story it animates (6 s loop, CSS in styles.css under `.au-logo`): the ledger on the screen fills in, Dr lines on
 * the left and Cr lines on the right; when both sides are written a green tick shows the entry balances; a ₹ coin then
 * rises out of the screen and becomes a new star. Every balanced entry adds a star to the universe.
 * Hands type, the head nods, stars twinkle and the orbit drifts. With "reduce motion" everything stands still and the
 * finished picture (full ledger, tick, star) is shown.
 * The markup is a fixed constant: nothing user-supplied is ever put into it.
 */
const SKIN = '#e9b38a',
  HAIR = '#2b1d14',
  SHIRT = '#14b8a6',
  SLEEVE = '#0d9488',
  NAVY = '#1e3a8a',
  AMBER = '#b45309',
  GOLD = '#f2c14e';

const lines = [24, 27.5, 31]
  .flatMap((y, i) => [
    `<rect class="au-line au-w${2 * i + 1}" x="39" y="${y}" width="7" height="1.5" rx=".6" fill="${NAVY}"/>`,
    `<rect class="au-line au-w${2 * i + 2}" x="49" y="${y}" width="7" height="1.5" rx=".6" fill="${AMBER}"/>`,
  ])
  .join('');

export const LOGO_SVG_BODY =
  `<defs><clipPath id="au-logo-clip"><circle cx="32" cy="32" r="31"/></clipPath></defs>` +
  `<circle cx="32" cy="32" r="31" fill="#0f1e4a"/>` +
  `<g clip-path="url(#au-logo-clip)">` +
  // the universe: orbit and stars
  `<ellipse class="au-orbit" cx="32" cy="30" rx="30" ry="9" transform="rotate(-18 32 30)" fill="none" stroke="#fde68a" stroke-width=".8" stroke-dasharray="2 3" opacity=".45"/>` +
  `<circle class="au-star au-s1" cx="11" cy="14" r="1.1" fill="#fde68a"/>` +
  `<circle class="au-star au-s2" cx="51" cy="9" r=".9" fill="#fde68a"/>` +
  `<circle class="au-star au-s3" cx="6.5" cy="33" r=".7" fill="#fde68a"/>` +
  `<path class="au-newstar" d="M28 5.4l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z" fill="${GOLD}"/>` +
  `<ellipse cx="32" cy="60" rx="27" ry="7" fill="${NAVY}" opacity=".7"/>` +
  // chair
  `<path d="M10 28v19h12M16 47v10" stroke="#64748b" stroke-width="2.2" stroke-linecap="round" fill="none"/>` +
  // the student: legs, body, head, typing arm
  `<g class="au-person">` +
  `<path d="M15 47.5h13v9.5" stroke="#1e293b" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
  `<path d="M12.5 47.5l.8-11.5q.8-6 6-6t6 5l1.2 12.5z" fill="${SHIRT}"/>` +
  `<g class="au-head"><circle cx="19.8" cy="23.2" r="5.2" fill="${SKIN}"/>` +
  `<path d="M14.6 22.6a5.2 5.2 0 0 1 10.3-1.4q-2.2-.4-4.3 1.1-2.6-1.6-6 .3z" fill="${HAIR}"/>` +
  `<circle cx="23" cy="23.6" r=".65" fill="${HAIR}"/></g>` +
  `<g class="au-arm"><path d="M20.5 33.5l3.4 6.6 8.4.4" stroke="${SLEEVE}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
  `<circle cx="33" cy="40.5" r="1.5" fill="${SKIN}"/></g>` +
  `</g>` +
  // desk, keyboard and computer
  `<rect x="27" y="42.5" width="34" height="2.6" rx="1" fill="#cbd5e1"/>` +
  `<rect x="52.5" y="45" width="2.4" height="14" fill="#94a3b8"/>` +
  `<rect x="30" y="41" width="9" height="1.5" rx=".5" fill="#e2e8f0"/>` +
  `<rect x="46.3" y="35.5" width="2.4" height="6.5" fill="#94a3b8"/><rect x="43" y="41.4" width="9" height="1.2" rx=".5" fill="#94a3b8"/>` +
  `<rect x="36" y="17" width="23" height="19" rx="2" fill="#e2e8f0"/>` +
  `<rect x="37.5" y="18.5" width="20" height="16" rx="1" fill="#ffffff"/>` +
  `<rect x="37.5" y="18.5" width="20" height="3" rx="1" fill="${NAVY}"/>` +
  `<path d="M47.5 22.5v11" stroke="#cbd5e1" stroke-width=".6"/>` +
  lines +
  `<g class="au-check"><circle cx="55" cy="20" r="3.2" fill="#16a34a"/><path d="M53.5 20.1l1.1 1.1 2-2.2" stroke="#fff" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>` +
  `<g class="au-coin"><circle cx="48" cy="21" r="3.6" fill="${GOLD}" stroke="${AMBER}" stroke-width=".6"/>` +
  `<text x="48" y="22.9" font-size="5" font-weight="700" text-anchor="middle" fill="#7c2d12" font-family="sans-serif">₹</text></g>` +
  `</g>` +
  `<circle cx="32" cy="32" r="30.4" fill="none" stroke="${GOLD}" stroke-width="1.4"/>`;

/** The animated logo as an inline SVG element (decorative: the brand name next to it carries the meaning). */
export function logoElement(size: number): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="au-logo" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">${LOGO_SVG_BODY}</svg>`;
  return tpl.content.firstElementChild as SVGSVGElement;
}
