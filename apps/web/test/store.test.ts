import { beforeEach, describe, expect, it } from 'vitest';
import { attempts, exportAll, getProfile, importProgress, recordAttempt, resetAll, setProfile } from '../src/store';
import type { Attempt, Profile } from '../src/store';

/** The store falls back to memory when IndexedDB is unavailable (node has none), so its contract is testable here. */
const attempt = (skill: string, marks = 1): Attempt => ({
  t: 1,
  skill,
  clause: 'XI.2.depreciation',
  seed: 1,
  mode: 'BEGINNER',
  marks,
  outOf: 1,
  hintsUsed: 0,
  mistakes: [],
  correctParts: marks,
  parts: 1,
});
const profile = (): Profile => ({ cls: 'XI', route: 'OPTION_I_ANALYSIS', name: 'Tester' });

describe('persistence (memory fallback)', () => {
  beforeEach(async () => {
    await resetAll();
  });

  it('records and reads back attempts', async () => {
    await recordAttempt(attempt('dep'));
    await recordAttempt(attempt('ledger'));
    const a = await attempts();
    expect(a.map(x => x.skill).sort()).toEqual(['dep', 'ledger']);
  });

  it('saves the profile, last write wins', async () => {
    await setProfile(profile());
    await setProfile({ ...profile(), name: 'Second' });
    expect((await getProfile())?.name).toBe('Second');
  });

  it('export → import round-trips, and importing the same export again adds nothing', async () => {
    await setProfile(profile());
    await recordAttempt(attempt('dep'));
    const exported = await exportAll();
    expect(exported.app).toBe('accounting-universe');
    expect(exported.attempts).toHaveLength(1);

    // simulate a fresh device: wipe, then restore from the export
    await resetAll();
    await importProgress(exported);
    expect((await attempts()).length).toBe(1);
    expect((await getProfile())?.name).toBe('Tester');

    // importing the same file again must be a no-op (merge, never duplicate)
    await importProgress(exported);
    expect((await attempts()).length).toBe(1);
  });
});
