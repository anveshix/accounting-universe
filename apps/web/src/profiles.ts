/**
 * Several students on one device (a shared school computer, a sibling's phone). Each student gets their own IndexedDB
 * database and their own copy of every saved-work key, so one student's attempts never mix with another's. The list of
 * students and who is active live in localStorage on this device only; nothing is uploaded. Switching student reloads
 * the page so every module starts again from the right student's data.
 *
 * The first student keeps the original database name, so progress saved before profiles existed stays exactly where it was.
 */
export interface DeviceProfile {
  readonly id: string;
  readonly name: string;
}

export const MAIN = 'main';
export const MAX_PROFILES = 40;
export const MAX_NAME = 40;
const REG = 'au-profiles';
const ACTIVE = 'au-profile';

let memoryReg: DeviceProfile[] | null = null; // storage blocked: the list lasts for this visit only
let memoryActive = MAIN;

function readReg(): DeviceProfile[] {
  try {
    const raw = JSON.parse(localStorage.getItem(REG) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter((p): p is DeviceProfile => !!p && typeof (p as DeviceProfile).id === 'string' && typeof (p as DeviceProfile).name === 'string');
  } catch {
    return memoryReg ?? [];
  }
}
function writeReg(list: DeviceProfile[]): boolean {
  try {
    localStorage.setItem(REG, JSON.stringify(list));
    return true;
  } catch {
    memoryReg = list;
    return false;
  }
}

/** Every student on this device, the first (original) one always first. */
export function profiles(): DeviceProfile[] {
  const reg = readReg();
  const main = reg.find(p => p.id === MAIN) ?? { id: MAIN, name: '' };
  return [main, ...reg.filter(p => p.id !== MAIN)];
}

export function activeProfileId(): string {
  let id = memoryActive;
  try {
    id = localStorage.getItem(ACTIVE) ?? MAIN;
  } catch {
    /* storage blocked */
  }
  return profiles().some(p => p.id === id) ? id : MAIN;
}

export const activeProfile = (): DeviceProfile => profiles().find(p => p.id === activeProfileId()) ?? { id: MAIN, name: '' };

/** IndexedDB database for a student. The original student keeps the original name. */
export const dbName = (id: string) => (id === MAIN ? 'accounting-universe' : `accounting-universe--${id}`);

/** A saved-work localStorage key for the active student. Device settings (theme, projector) are not scoped. */
export function scoped(key: string): string {
  const id = activeProfileId();
  return id === MAIN ? key : `${key}@${id}`;
}

export const cleanName = (raw: string) => raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
const same = (a: string, b: string) => cleanName(a).toLocaleLowerCase() === cleanName(b).toLocaleLowerCase();

export type AddResult = { ok: true; profile: DeviceProfile } | { ok: false; reason: 'empty' | 'taken' | 'full' };

export function addProfile(raw: string, now = Date.now()): AddResult {
  const name = cleanName(raw);
  if (!name) return { ok: false, reason: 'empty' };
  const list = profiles();
  if (list.some(p => same(p.name, name))) return { ok: false, reason: 'taken' };
  if (list.length >= MAX_PROFILES) return { ok: false, reason: 'full' };
  let id = `s${now.toString(36)}`;
  while (list.some(p => p.id === id)) id += 'x';
  const profile = { id, name };
  writeReg([...list, profile]);
  return { ok: true, profile };
}

/** Keeps the list in step with the name a student saves on My Progress. */
export function renameProfile(id: string, raw: string): void {
  const name = cleanName(raw);
  const list = profiles();
  if (!list.some(p => p.id === id)) return;
  writeReg(list.map(p => (p.id === id ? { id, name } : p)));
}

export function switchProfile(id: string): boolean {
  if (!profiles().some(p => p.id === id)) return false;
  memoryActive = id;
  try {
    localStorage.setItem(ACTIVE, id);
  } catch {
    /* storage blocked: lasts for this visit only */
  }
  return true;
}

/** Deletes a student and all of their saved work on this device. The first student and the active student cannot be removed. */
export async function removeProfile(id: string): Promise<boolean> {
  if (id === MAIN || id === activeProfileId()) return false;
  const list = profiles();
  if (!list.some(p => p.id === id)) return false;
  writeReg(list.filter(p => p.id !== id));
  try {
    const suffix = `@${id}`;
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.endsWith(suffix)) doomed.push(k);
    }
    for (const k of doomed) localStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
  if (typeof indexedDB !== 'undefined' && indexedDB) {
    await new Promise<void>(res => {
      try {
        const req = indexedDB.deleteDatabase(dbName(id));
        req.onsuccess = req.onerror = req.onblocked = () => res();
      } catch {
        res();
      }
    });
  }
  return true;
}
