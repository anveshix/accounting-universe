/** The teacher's own questions, kept on this device only (never uploaded, never in a student's progress file). */
import { sanitizeOwn, type OwnQuestion } from '@accounting-universe/curriculum';

export const OWN_KEY = 'au-own-questions';

export function loadOwn(): OwnQuestion[] {
  try {
    return sanitizeOwn(JSON.parse(localStorage.getItem(OWN_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** False when the device refused to save (storage full or blocked). */
export function saveOwn(list: readonly OwnQuestion[]): boolean {
  try {
    localStorage.setItem(OWN_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
