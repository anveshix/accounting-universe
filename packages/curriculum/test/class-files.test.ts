import { describe, expect, it } from 'vitest';
import { classReport, combineClassFiles, heatmap, type Attempt, type Export, type Profile } from '../src';

/** Teacher bulk import (gap fixes, batch 3): one student's several files become one row, and no attempt counts twice. Hand-worked. */
const at = (t: number, extra: Partial<Attempt> = {}): Attempt => ({
  t,
  skill: 'dep-wdv',
  clause: 'XI.2.depreciation',
  seed: 7,
  mode: 'PRACTICE',
  marks: 1,
  outOf: 2,
  hintsUsed: 0,
  mistakes: [],
  correctParts: 1,
  parts: 2,
  ...extra,
});
const prof = (name: string, cls: Profile['cls'] = 'XII'): Profile => ({ cls, route: 'OPTION_I_ANALYSIS', name });
const exp = (name: string | null, exportedAt: number, attempts: Attempt[], cls: Profile['cls'] = 'XII'): Export => ({
  app: 'accounting-universe',
  version: 1,
  exportedAt,
  profile: name === null ? null : prof(name, cls),
  attempts,
  seen: [],
});

describe('combining a class of progress files', () => {
  it('Asha sent last week (attempts 1, 2) and this week (attempts 2, 3) → one Asha with attempts 1, 2, 3', () => {
    const r = combineClassFiles([
      { file: 'asha-week1.json', data: exp('Asha', 100, [at(1), at(2)]) },
      { file: 'asha-week2.json', data: exp('Asha', 200, [at(2), at(3)]) },
    ]);
    expect(r.files).toHaveLength(1);
    expect((r.files[0]!.data as Export).attempts.map(a => a.t)).toEqual([1, 2, 3]);
    expect(r.combined).toEqual([{ name: 'Asha', files: ['asha-week1.json', 'asha-week2.json'] }]);
  });

  it('names match whatever the spacing and capitals: "asha  kumari" and "Asha Kumari" are one student', () => {
    const r = combineClassFiles([
      { file: 'a.json', data: exp('asha  kumari', 100, [at(1)]) },
      { file: 'b.json', data: exp('Asha Kumari', 50, [at(2)]) },
    ]);
    expect(r.files).toHaveLength(1);
    expect(r.combined[0]!.files).toEqual(['a.json', 'b.json']);
  });

  it('keeps the profile from the newest file (she moved from Class XI to XII)', () => {
    const r = combineClassFiles([
      { file: 'new.json', data: exp('Bina', 300, [at(4)], 'XII') },
      { file: 'old.json', data: exp('Bina', 100, [at(1)], 'XI') },
    ]);
    const e = r.files[0]!.data as Export;
    expect(e.profile?.cls).toBe('XII');
    expect(e.exportedAt).toBe(300);
  });

  it('the same file loaded twice counts each attempt once', () => {
    const f = exp('Chetan', 100, [at(1), at(2), at(3)]);
    const r = combineClassFiles([
      { file: 'c.json', data: f },
      { file: 'c (1).json', data: f },
    ]);
    const rep = classReport(r.files, () => []);
    expect(rep.students).toHaveLength(1);
    expect(rep.students[0]!.attempts).toBe(3);
  });

  it('files with no name and files that are not progress files pass through in order, untouched', () => {
    const bad = { hello: 1 };
    const unnamed = exp(null, 100, [at(1)]);
    const r = combineClassFiles([
      { file: 'x.json', data: unnamed },
      { file: 'Esha.json', data: exp('Esha', 100, [at(1)]) },
      { file: 'bad.json', data: bad },
      { file: 'y.json', data: unnamed },
    ]);
    expect(r.files.map(f => f.file)).toEqual(['x.json', 'Esha.json', 'bad.json', 'y.json']);
    expect(r.files[0]!.data).toBe(unnamed);
    expect(r.files[2]!.data).toBe(bad);
    expect(r.combined).toEqual([]);
    expect(classReport(r.files, () => []).skipped).toHaveLength(1);
  });

  it('different students stay apart, in the order they first appear, and the heat-map has one row each', () => {
    const r = combineClassFiles([
      { file: 'd1.json', data: exp('Deepak', 100, [at(1)]) },
      { file: 'a.json', data: exp('Asha', 100, [at(2)]) },
      { file: 'd2.json', data: exp('Deepak', 200, [at(3)]) },
    ]);
    expect(r.files.map(f => (f.data as Export).profile?.name)).toEqual(['Deepak', 'Asha']);
    expect(heatmap(r.files).students).toEqual(['Deepak', 'Asha']);
  });
});
