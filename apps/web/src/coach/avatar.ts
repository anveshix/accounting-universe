/** The guide's avatar: a friendly Renaissance-beret face with glowing "AI" eyes and a sparkle. Inline SVG, no image file, themes with the app. */
const NS = 'http://www.w3.org/2000/svg';
let seq = 0;
export function avatar(size = 56): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'luca-avatar');
  const u = `luca${++seq}`;
  svg.innerHTML = `
    <defs>
      <linearGradient id="${u}Bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="0.55" stop-color="#0ea5a4"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
      <radialGradient id="${u}Face" cx="0.5" cy="0.4" r="0.7"><stop offset="0" stop-color="#ffe9d2"/><stop offset="1" stop-color="#f4c9a1"/></radialGradient>
      <linearGradient id="${u}Hat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e11d48"/><stop offset="1" stop-color="#9f1239"/></linearGradient>
    </defs>
    <circle cx="32" cy="32" r="31" fill="url(#${u}Bg)"/>
    <circle cx="32" cy="32" r="30" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>
    <ellipse cx="32" cy="40" rx="15" ry="14.5" fill="url(#${u}Face)"/>
    <path d="M14 29c0-10 8-17 19-17s17 6 16 15c-3-3-9-5-17-5-8 0-14 3-18 7z" fill="url(#${u}Hat)"/>
    <path d="M44 14c3-4 8-4 10-1-3 0-6 1-8 4z" fill="#be123c"/>
    <rect x="21" y="35" width="22" height="9" rx="4.5" fill="#0f172a"/>
    <circle cx="27.5" cy="39.5" r="2.4" fill="#67e8f9"/><circle cx="36.5" cy="39.5" r="2.4" fill="#67e8f9"/>
    <circle cx="28.2" cy="38.8" r=".8" fill="#fff"/><circle cx="37.2" cy="38.8" r=".8" fill="#fff"/>
    <path d="M27 48.5c2.6 2.2 7.4 2.2 10 0" fill="none" stroke="#9a3412" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M50 8l1.6 3.6L55 13l-3.4 1.4L50 18l-1.6-3.6L45 13l3.4-1.4z" class="luca-spark" fill="#fde68a"/>
    <path d="M12 46l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z" class="luca-spark luca-spark2" fill="#fff" fill-opacity=".9"/>`;
  return svg;
}
