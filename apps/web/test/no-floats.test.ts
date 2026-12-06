import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The engine has its own source-scanning guard; this extends the same discipline to the web
 * app's money-handling modules, so a future float in a money path fails CI here too. The
 * files listed parse or carry money. Display-only modules (chart geometry, counts) are
 * deliberately excluded — they use Number for geometry, never for accounting.
 */
const MONEY_FILES = ['inputs.ts', 'facts.ts'];

describe('guard: the web app never uses binary floats in money paths', () => {
  it('money-handling modules contain no parseFloat / toFixed / Math.round / floor / ceil', () => {
    for (const f of MONEY_FILES) {
      const text = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
      expect(text, f).not.toMatch(/parseFloat|toFixed|Math\.(round|floor|ceil)/);
    }
  });
});
