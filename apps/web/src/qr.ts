/**
 * QR codes as inline SVG (crisp on screen and in A4 print, works offline). Encoding: Project Nayuki's QR Code generator
 * (MIT, vendored verbatim in ./vendor/qrcodegen.ts; see THIRD_PARTY_NOTICES.md). Error correction at least medium (raised when it fits in the same size), 4-module quiet zone.
 */
import { qrcodegen } from './vendor/qrcodegen';
import { svg } from './dom';

/** The module grid for `text` (true = dark), without the quiet zone. Exposed for tests. */
export function qrMatrix(text: string): boolean[][] {
  const q = qrcodegen.QrCode.encodeText(text, qrcodegen.QrCode.Ecc.MEDIUM);
  return Array.from({ length: q.size }, (_, y) => Array.from({ length: q.size }, (_, x) => q.getModule(x, y)));
}

export function qrSvg(text: string, label: string): SVGElement {
  const m = qrMatrix(text),
    n = m.length,
    pad = 4,
    size = n + 2 * pad;
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => (d += on ? `M${x + pad},${y + pad}h1v1h-1z` : '')));
  return svg(
    'svg',
    { class: 'qr', viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': label, 'data-qr': text, 'shape-rendering': 'crispEdges' },
    svg('rect', { width: size, height: size, fill: '#fff' }),
    svg('path', { d, fill: '#000' }),
  );
}
