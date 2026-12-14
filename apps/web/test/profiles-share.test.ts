// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeProfileId, addProfile, dbName, MAIN, profiles, removeProfile, renameProfile, scoped, switchProfile } from '../src/profiles';
import { progressFileName, shareOrSave } from '../src/share';
import { whoPanel } from '../src/who-ui';
import { teacherPage } from '../src/pages/teacher';
import { state } from '../src/state';

/** Gap fixes, batch 3: several students on one device, "Send to my teacher" and the teacher's bulk import. e2e/web-app-profiles.cjs covers the same flow in Chromium. */
const flush = () => new Promise(r => setTimeout(r, 30));
const progressFile = (name: string, t: number[]) =>
  JSON.stringify({
    app: 'accounting-universe',
    version: 1,
    exportedAt: Math.max(...t),
    profile: { cls: 'XII', route: 'OPTION_I_ANALYSIS', name },
    attempts: t.map(x => ({ t: x, skill: 'dep-wdv', clause: 'XI.2.depreciation', seed: 7, mode: 'PRACTICE', marks: 1, outOf: 2, hintsUsed: 0, mistakes: [], correctParts: 1, parts: 2 })),
    seen: [],
  });

describe('students on one device', () => {
  beforeEach(() => {
    localStorage.clear();
    state.lang = 'en';
  });

  it('the first student keeps the original database and keys, so old progress stays where it was', () => {
    expect(profiles()).toEqual([{ id: MAIN, name: '' }]);
    expect(activeProfileId()).toBe(MAIN);
    expect(dbName(MAIN)).toBe('accounting-universe');
    expect(scoped('au-crisis')).toBe('au-crisis');
  });

  it('adds a student, refuses an empty or repeated name, and scopes saved work to the active student', () => {
    expect(addProfile('   ')).toEqual({ ok: false, reason: 'empty' });
    const r = addProfile('  Asha   Kumari ', 1000);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.name).toBe('Asha Kumari');
    expect(addProfile('asha kumari')).toEqual({ ok: false, reason: 'taken' });
    expect(switchProfile(r.profile.id)).toBe(true);
    expect(activeProfileId()).toBe(r.profile.id);
    expect(dbName(r.profile.id)).toBe(`accounting-universe--${r.profile.id}`);
    expect(scoped('au-crisis')).toBe(`au-crisis@${r.profile.id}`);
    expect(switchProfile('nobody')).toBe(false);
  });

  it('removing a student deletes only their saved work; the first and the active student cannot be removed', async () => {
    const a = addProfile('Asha', 1);
    const b = addProfile('Bina', 2);
    if (!a.ok || !b.ok) throw new Error('setup');
    localStorage.setItem(`au-crisis@${a.profile.id}`, 'asha work');
    localStorage.setItem(`au-crisis@${b.profile.id}`, 'bina work');
    localStorage.setItem('au-crisis', 'first student work');
    switchProfile(b.profile.id);
    expect(await removeProfile(MAIN)).toBe(false);
    expect(await removeProfile(b.profile.id)).toBe(false);
    expect(await removeProfile(a.profile.id)).toBe(true);
    expect(localStorage.getItem(`au-crisis@${a.profile.id}`)).toBeNull();
    expect(localStorage.getItem(`au-crisis@${b.profile.id}`)).toBe('bina work');
    expect(localStorage.getItem('au-crisis')).toBe('first student work');
    expect(profiles().map(p => p.name)).toEqual(['', 'Bina']);
  });

  it('a removed or unknown active student falls back to the first student', () => {
    localStorage.setItem('au-profile', 'ghost');
    expect(activeProfileId()).toBe(MAIN);
  });

  it('saving a name on My Progress renames the student in the list', () => {
    renameProfile(MAIN, ' Chetan ');
    expect(profiles()[0]).toEqual({ id: MAIN, name: 'Chetan' });
  });

  it('the panel adds a student, switches with a reload, and removes after a confirm', async () => {
    const reload = vi.fn();
    const panel = whoPanel(reload);
    document.body.replaceChildren(panel);
    const input = panel.querySelector<HTMLInputElement>('#whoname')!;
    input.value = 'Deepak';
    panel.querySelector<HTMLButtonElement>('[data-add-profile]')!.click();
    expect(panel.textContent).toContain('Deepak added');
    const id = profiles()[1]!.id;
    panel.querySelector<HTMLButtonElement>(`[data-switch="${id}"]`)!.click();
    expect(reload).toHaveBeenCalledOnce();
    expect(activeProfileId()).toBe(id);
    switchProfile(MAIN);
    const again = whoPanel(reload);
    document.body.replaceChildren(again);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    again.querySelector<HTMLButtonElement>(`[data-remove="${id}"]`)!.click();
    await flush();
    expect(profiles()).toHaveLength(1);
    expect(again.textContent).toContain('Deepak removed');
  });
});

describe('send to my teacher', () => {
  it('names the file after the student, the class and the date', () => {
    expect(progressFileName('Asha Kumari', 'XII', new Date(2026, 11, 14))).toBe('accounting-universe-Asha_Kumari-XII-2026-12-14.json');
    expect(progressFileName('आशा', 'XI', new Date(2026, 0, 5))).toBe('accounting-universe-आशा-XI-2026-01-05.json');
    expect(progressFileName('', 'XI', new Date(2026, 0, 5))).toBe('accounting-universe-student-XI-2026-01-05.json');
  });

  it('opens the share sheet with the file where the phone can share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const r = await shareOrSave('a.json', '{}', 'application/json', { title: 't', text: 'x' }, { canShare: () => true, share });
    expect(r).toBe('shared');
    expect((share.mock.calls[0]![0] as { files: File[] }).files[0]!.name).toBe('a.json');
  });

  it('a closed share sheet is not an error; a failed one falls back to a download', async () => {
    const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
    expect(await shareOrSave('a.json', '{}', 'application/json', { title: 't', text: 'x' }, { canShare: () => true, share: vi.fn().mockRejectedValue(abort) })).toBe('cancelled');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    expect(await shareOrSave('a.json', '{}', 'application/json', { title: 't', text: 'x' }, { canShare: () => true, share: vi.fn().mockRejectedValue(new Error('boom')) })).toBe('saved');
    expect(await shareOrSave('a.json', '{}', 'application/json', { title: 't', text: 'x' }, {})).toBe('saved');
  });
});

describe('teacher bulk import', () => {
  it('loads several files at once, combines one student’s files and ignores a file loaded twice', async () => {
    const page = teacherPage();
    document.body.replaceChildren(page);
    const input = page.querySelector<HTMLInputElement>('#tfiles')!;
    const week1 = new File([progressFile('Asha', [1, 2])], 'asha-1.json', { type: 'application/json', lastModified: 1 });
    const week2 = new File([progressFile('Asha', [2, 3])], 'asha-2.json', { type: 'application/json', lastModified: 2 });
    const bina = new File([progressFile('Bina', [4])], 'bina.json', { type: 'application/json', lastModified: 3 });
    const pickFiles = async (list: File[]) => {
      Object.defineProperty(input, 'files', { value: list, configurable: true });
      input.dispatchEvent(new Event('change'));
    };
    // reading files is asynchronous: wait for the page to finish, not for a fixed time
    await pickFiles([week1, week2, bina]);
    await vi.waitFor(() => expect(page.querySelector('[data-loaded]')?.textContent).toBe('3 files loaded, 2 students.'));
    expect(page.querySelector('[data-combined]')!.textContent).toContain('Asha: asha-1.json, asha-2.json');
    const rows = [...page.querySelectorAll('table.data tbody tr')].slice(0, 2).map(r => r.textContent);
    expect(rows[0]).toContain('Asha');
    expect(rows[0]).toContain('3');
    await pickFiles([bina]);
    await vi.waitFor(() => expect(page.querySelector('[data-dupes]')?.textContent).toContain('bina.json'));
    expect(page.querySelector('[data-loaded]')!.textContent).toBe('3 files loaded, 2 students.');
    expect(page.querySelector('#tfolder')!.hasAttribute('webkitdirectory')).toBe(true);
  });
});
