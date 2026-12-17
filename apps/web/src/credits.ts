/**
 * Credits and acknowledgements, shown in the footer and on the About page. One list, so the two never disagree.
 * Add a contributor by adding a row; a student is named here only with their (and their guardian's) consent.
 */
export interface Contributor {
  readonly name: string;
  readonly role: string;
  readonly roleHi: string;
  readonly detail: string; // class only, never a school name; may be empty
  readonly thanks: string;
  readonly thanksHi: string;
}
export const DEVELOPER = { name: 'Paras Pranav', brand: 'PP creations' } as const;
export const CONTRIBUTORS: readonly Contributor[] = [
  {
    name: 'Siddhi Keshri',
    role: 'Student associate',
    roleHi: 'छात्र सहयोगी',
    detail: '',
    thanks: 'Contributed as a student associate of the project.',
    thanksHi: 'परियोजना में छात्र सहयोगी के रूप में योगदान दिया।',
  },
  {
    name: 'Shristi Kumari',
    role: 'Student reviewer',
    roleHi: 'छात्र समीक्षक',
    detail: 'Class XI',
    thanks: 'Used the app as a learner and reviewed it from a student’s point of view.',
    thanksHi: 'एक विद्यार्थी के रूप में ऐप का उपयोग किया और विद्यार्थी की दृष्टि से इसकी समीक्षा की।',
  },
  {
    name: 'Chaitanya Anand',
    role: 'Student associate',
    roleHi: 'छात्र सहयोगी',
    detail: '',
    thanks: 'Contributed as a student associate of the project.',
    thanksHi: 'परियोजना में छात्र सहयोगी के रूप में योगदान दिया।',
  },
];
