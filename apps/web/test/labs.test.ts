import { describe, expect, it } from 'vitest';
import { ALL_LABS, PAGES, guarded, labsOfClause } from '../src/labs';
import { InputError, type Block, type Lab } from '../src/spec';

/** `guarded` is the single choke-point that validates every lab's select input before compute(). */
function makeLab(overrides: Partial<Lab> = {}): Lab {
  return {
    id: 'sample',
    cls: 'XI',
    title: 'Sample lab',
    clauses: ['XI.2.depreciation'],
    summary: 'A sample.',
    concept: ['Concept.'],
    realWorld: 'Real world.',
    fields: [
      {
        id: 'method',
        label: 'Method',
        type: 'select',
        options: [
          { value: 'slm', label: 'SLM' },
          { value: 'wdv', label: 'WDV' },
        ],
      },
    ],
    example: { method: 'slm' },
    walkthrough: ['Because.'],
    compute: () => [{ kind: 'heading', text: 'ok' }],
    skills: ['depreciation'],
    ...overrides,
  };
}

describe('guarded', () => {
  it('passes a valid select value through to compute', () => {
    const lab = guarded(makeLab());
    const blocks: Block[] = lab.compute({ method: 'slm' });
    expect(blocks).toEqual([{ kind: 'heading', text: 'ok' }]);
  });

  it('rejects a select value that is not one of the declared options', () => {
    const lab = guarded(makeLab());
    expect(() => lab.compute({ method: 'bogus' })).toThrow(InputError);
    expect(() => lab.compute({ method: 'bogus' })).toThrow(/choose one of the listed options/);
    expect(() => lab.compute({})).toThrow(InputError); // missing select value
  });

  it('still runs compute for labs with no select fields', () => {
    const lab = guarded(makeLab({ fields: [{ id: 'n', label: 'N', type: 'int' }] }));
    expect(lab.compute({ n: '5' })).toEqual([{ kind: 'heading', text: 'ok' }]);
  });
});

describe('ALL_LABS registry', () => {
  it('is non-empty and every lab carries the fields the UI needs', () => {
    expect(ALL_LABS.length).toBeGreaterThan(0);
    for (const lab of ALL_LABS) {
      expect(lab.id).toBeTruthy();
      expect(['XI', 'XII']).toContain(lab.cls);
      expect(Array.isArray(lab.fields)).toBe(true);
      expect(lab.fields.length).toBeGreaterThan(0);
      expect(typeof lab.compute).toBe('function');
      expect(Array.isArray(lab.skills)).toBe(true);
      expect(lab.example).toBeTypeOf('object');
    }
  });

  it('every lab id is unique', () => {
    const ids = ALL_LABS.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Past Adjustments page', () => {
  it('is listed for its syllabus clause, so coverage and the labs index count it', () => {
    expect(PAGES.find(p => p.id === 'xii-past-adjust')?.href).toBe('#/adjust');
    expect(labsOfClause('XII.1.past-adjustments')).toContain('xii-past-adjust');
  });
});
