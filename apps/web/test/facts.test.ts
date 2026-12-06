import { describe, expect, it } from 'vitest';
import { Money } from '@accounting-universe/engine';
import { blocksToFacts } from '../src/facts';
import type { Block } from '../src/spec';

/** blocksToFacts is the ONLY channel between the engine and the AI tutor. These tests lock its shape. */
describe('blocksToFacts', () => {
  it('flattens headings, notes and steps to single trimmed lines', () => {
    const blocks: Block[] = [
      { kind: 'heading', text: 'Depreciation schedule' },
      { kind: 'note', text: '  SLM charges the same  every  year ' },
      { kind: 'steps', title: 'Working', steps: ['Step one', 'Step two'] },
    ];
    expect(blocksToFacts(blocks)).toEqual(['Depreciation schedule', 'SLM charges the same every year', 'Working', 'Step one', 'Step two']);
  });

  it('labels table cells with their column head and joins the footer', () => {
    const blocks: Block[] = [
      {
        kind: 'table',
        caption: 'Ledger',
        head: ['Item', 'Amount'],
        rows: [
          ['Rent', '5000.00'],
          ['Light', '800.50'],
        ],
        foot: ['Total', '5800.50'],
      },
    ];
    const facts = blocksToFacts(blocks);
    expect(facts[0]).toBe('Ledger');
    expect(facts).toContain('Rent | Amount: 5000.00');
    expect(facts).toContain('Total | 5800.50');
  });

  it('renders journal entries as Dr/Cr lines from the engine amounts', () => {
    const blocks: Block[] = [
      {
        kind: 'journal',
        entries: [
          {
            narration: 'Rent paid',
            lines: [
              { account: 'Rent A/c', side: 'DR', amount: Money.rupees(5000) },
              { account: 'Cash A/c', side: 'CR', amount: Money.rupees(5000) },
            ],
          },
        ],
      },
    ];
    const facts = blocksToFacts(blocks);
    expect(facts).toEqual(['Rent paid: Dr Rent A/c ₹5,000.00; Cr Cash A/c ₹5,000.00']);
  });

  it('respects maxLines and maxLen', () => {
    const blocks: Block[] = [0, 1, 2, 3].map(i => ({ kind: 'note' as const, text: `line ${i}` }));
    expect(blocksToFacts(blocks, 2)).toEqual(['line 0', 'line 1']);
    const long = blocksToFacts([{ kind: 'note', text: 'x'.repeat(500) }], 60, 30);
    expect(long[0]!.length).toBe(30);
  });

  it('renders equation, streams and lifecycle blocks', () => {
    const blocks: Block[] = [
      { kind: 'equation', assets: [{ label: 'Cash', value: 1, text: '₹1,000' }], rhs: [{ label: 'Capital', value: 1, text: '₹1,000' }], balanced: true },
      { kind: 'streams', items: [{ label: 'Operating', value: 1, text: '₹5,000' }], net: '₹5,000' },
      { kind: 'lifecycle', stages: [{ name: 'Post', detail: 'done', state: 'done' }] },
    ];
    const facts = blocksToFacts(blocks);
    expect(facts[0]).toContain('Assets: Cash ₹1,000');
    expect(facts[0]).toContain('Balanced.');
    expect(facts[1]).toBe('Operating ₹5,000. ₹5,000');
    expect(facts[2]).toBe('Post: done');
  });
});
