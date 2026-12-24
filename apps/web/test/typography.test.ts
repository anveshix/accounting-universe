import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Typography guardrails (UX audit 2026-11, B1 and F9).
 *
 * B1: Hindi must not depend on the device having a Devanagari font. The app ships the face itself, with a
 * unicode-range so English-only visitors never download it.
 * F9: the type scale must stay a scale — no new fractional sizes below 12 px.
 */
const css = readFileSync(fileURLToPath(new URL('../src/styles.css', import.meta.url)), 'utf8');
const dir = fileURLToPath(new URL('../src/fonts/', import.meta.url));

describe('Devanagari ships with the app', () => {
  it('declares a Noto Sans Devanagari face with a Devanagari unicode-range', () => {
    const face = css.slice(css.indexOf("font-family: 'Noto Sans Devanagari'") - 200);
    expect(face).toContain("src: url('./fonts/NotoSansDevanagari-Variable.woff2')");
    expect(face).toMatch(/unicode-range:[^;]*U\+0900-097F/);
  });

  it('puts the Devanagari face in both stacks, before the generic fallbacks', () => {
    const font = /--font:([^;]+);/.exec(css)![1];
    const display = /--font-display:([^;]+);/.exec(css)![1];
    expect(font).toContain("'Noto Sans Devanagari'");
    expect(display).toContain("'Noto Sans Devanagari'");
    expect(font.indexOf("'Noto Sans Devanagari'")).toBeLessThan(font.indexOf('system-ui'));
  });

  it('has the file on disk (precache lists everything in dist, so it ships offline)', () => {
    expect(existsSync(dir + 'NotoSansDevanagari-Variable.woff2')).toBe(true);
  });

  it('ships the OFL licence beside the other font licences', () => {
    expect(existsSync(fileURLToPath(new URL('../public/licenses/NotoSansDevanagari-OFL.txt', import.meta.url)))).toBe(true);
  });
});

describe('the type scale stays a scale', () => {
  const sizes = [...css.matchAll(/font-size:\s*([\d.]+)rem/g)].map(m => Number(m[1]) * 16);
  const tiny = [...new Set(sizes.filter(s => s < 12))];

  it('has no font size below 12 px', () => {
    expect(tiny).toEqual([]);
  });

  it('keeps the number of distinct sizes in single digits', () => {
    expect(new Set(sizes.map(s => Math.round(s))).size).toBeLessThanOrEqual(12);
  });
});
