/**
 * Teacher verification (शिक्षक सत्यापन) of each syllabus unit.
 *
 * The app can check numbers, but only a subject teacher can say the notes and questions of a unit are right.
 * When the PGT team has reviewed a unit, add one line here (see docs/academic-review/README.md, "Showing a unit as checked"); the study page then shows
 * "Checked by … on …" in place of the "not yet reviewed" warning. Until then the warning stays — never fill this in
 * on a teacher's behalf.
 */
export interface Verification {
  readonly by: string;
  readonly on: string;
  readonly hindi?: boolean;
}

/** unit id → who checked it and when (YYYY-MM-DD). `hindi: true` when the Hindi text of the unit was checked too. */
export const VERIFIED: Readonly<Record<string, Verification>> = {
  // 'XII.2': { by: 'PGT Accountancy team', on: '2027-01-15', hindi: false },
};

/** The verification of the unit a topic (e.g. "XII.2.admission") or unit (e.g. "XII.2") belongs to, if any. */
export function verificationOf(id: string): Verification | undefined {
  const unit = id.split('.').slice(0, 2).join('.');
  return VERIFIED[unit];
}
