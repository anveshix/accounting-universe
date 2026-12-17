/**
 * Knowledge base of the offline Accounting Coach. Everything in it already ships with the app (study notes, rule cards,
 * the bilingual glossary) plus the traditional rules of debit and credit, so the coach never invents accounting: it
 * finds and re-shapes what is here, and links back to the lab or note it came from. No network, no model.
 */
import { CARDS, CLAUSES, STUDY, studyHiOf, titleHiOf } from '@accounting-universe/curriculum';
import { GLOSSARY } from './glossary';

export interface KbEntry {
  readonly id: string;
  readonly title: string;
  /** one or two plain sentences */
  readonly summary: string;
  /** the ideas to know, shortest first */
  readonly points: readonly string[];
  readonly formats: readonly string[];
  readonly steps: readonly string[];
  readonly mistakes: readonly string[];
  readonly example?: { readonly q: string; readonly a: string };
  readonly hi?: string;
  /** Hindi of the summary and of the points, when the app has them */
  readonly hiSummary?: string;
  readonly hiPoints?: readonly string[];
  /** extra words that should find this entry (Hinglish, synonyms) */
  readonly keywords: string;
  readonly href: string;
  /** syllabus clause, when the entry belongs to one */
  readonly clause?: string;
}

const empty = { formats: [], steps: [], mistakes: [] } as const;

/** The traditional (golden) rules and the modern equation view, written once, correctly. */
const RULES: KbEntry[] = [
  {
    id: 'rules.traditional',
    title: 'Traditional rules of debit and credit (Personal, Real, Nominal)',
    summary: 'Every account is Personal, Real or Nominal, and each type has one golden rule for which side to use.',
    points: [
      'Personal account (a person or firm: debtor, creditor, capital, bank loan): Debit the receiver, Credit the giver.',
      'Real account (an asset or thing: cash, stock, furniture, machinery, bank): Debit what comes in, Credit what goes out.',
      'Nominal account (expense, loss, income, gain: rent, salary, discount, commission): Debit all expenses and losses, Credit all incomes and gains.',
    ],
    formats: [],
    steps: ['Name the two accounts.', 'Decide the type of each: Personal, Real or Nominal.', 'Apply that type’s rule to pick Dr or Cr.', 'Check total Dr = total Cr.'],
    mistakes: [
      'Treating Bank as a Personal account: the bank balance is a Real account (an asset).',
      'Debiting the giver instead of the receiver in a Personal account.',
      'Forgetting that Drawings reduce capital: Debit Drawings.',
    ],
    example: { q: 'Bought furniture for ₹25,000 and paid by cheque.', a: 'Furniture A/c (Real, comes in) Dr ₹25,000; To Bank A/c (Real, goes out) ₹25,000.' },
    hi: 'Personal: Receiver ko Debit, Giver ko Credit. Real: Jo aaye use Debit, jo jaye use Credit. Nominal: Kharcha aur nuksan Debit, aay aur labh Credit.',
    hiSummary: 'हर खाता व्यक्तिगत (Personal), वास्तविक (Real) या नाममात्र (Nominal) होता है, और हर प्रकार का एक सुनहरा नियम है।',
    hiPoints: [
      'व्यक्तिगत खाता (व्यक्ति या फ़र्म: देनदार, लेनदार, पूँजी): पाने वाले को नाम (Debit), देने वाले को जमा (Credit)।',
      'वास्तविक खाता (संपत्ति या वस्तु: रोकड़, माल, फ़र्नीचर, मशीन, बैंक): जो आए उसे नाम, जो जाए उसे जमा।',
      'नाममात्र खाता (खर्च, हानि, आय, लाभ: किराया, वेतन, कमीशन): सभी खर्च और हानियाँ नाम, सभी आय और लाभ जमा।',
    ],
    keywords: 'golden rules personal real nominal debit credit traditional old approach receiver giver comes in goes out naam jama',
    href: '#/ledger',
  },
  {
    id: 'rules.modern',
    title: 'Modern (accounting equation) rules of debit and credit',
    summary: 'Assets = Liabilities + Capital. Debit increases assets and expenses; Credit increases liabilities, capital and income.',
    points: [
      'Assets and expenses: increase on the Debit side, decrease on the Credit side.',
      'Liabilities, capital and income: increase on the Credit side, decrease on the Debit side.',
      'Both ways of thinking (traditional and modern) always give the same Dr = Cr entry.',
    ],
    ...empty,
    mistakes: ['Thinking Debit always means “increase”: it depends on the type of account.'],
    hi: 'Asset aur expense badhe to Debit; liability, capital aur income badhe to Credit.',
    hiSummary: 'संपत्ति = दायित्व + पूँजी। संपत्ति और खर्च बढ़ें तो नाम (Debit); दायित्व, पूँजी और आय बढ़ें तो जमा (Credit)।',
    hiPoints: ['संपत्ति और खर्च: नाम पक्ष में बढ़ते हैं, जमा पक्ष में घटते हैं।', 'दायित्व, पूँजी और आय: जमा पक्ष में बढ़ते हैं, नाम पक्ष में घटते हैं।', 'पारंपरिक और आधुनिक दोनों तरीके हमेशा एक ही नाम = जमा प्रविष्टि देते हैं।'],
    keywords: 'accounting equation modern approach assets liabilities capital debit credit increase decrease',
    href: '#/lab/equation-lab',
  },
];

const FIRST = (t: string) => t.split(/(?<=[.!?])\s/)[0] ?? t;

/** Build the full list once; cheap (a few hundred entries). */
export function buildKb(): KbEntry[] {
  const out: KbEntry[] = [...RULES];
  for (const g of GLOSSARY) {
    out.push({ id: `gloss.${g.term}`, title: g.term, summary: g.en, points: [], ...empty, hi: g.hi, hiSummary: g.hi, keywords: g.term, href: '#/tutor' });
  }
  for (const c of CARDS) {
    out.push({
      id: `card.${c.id}`,
      title: c.title,
      summary: FIRST(c.en[0] ?? c.title),
      points: c.en.slice(1),
      ...empty,
      ...(c.hi[0] ? { hi: c.hi[0], hiSummary: c.hi[0], hiPoints: c.hi.slice(1) } : {}),
      keywords: c.title,
      href: '#/cards',
      clause: c.clause,
    });
  }
  const title = (id: string) => CLAUSES.find(c => c.id === id)?.title ?? id;
  for (const [clause, g] of Object.entries(STUDY)) {
    const hi = studyHiOf(clause);
    out.push({
      id: `study.${clause}`,
      title: title(clause),
      summary: g.summary,
      points: [...g.mustKnow, ...(g.extra ?? [])],
      formats: g.formats ?? [],
      steps: g.steps ?? [],
      mistakes: g.mistakes,
      ...(g.example ? { example: g.example } : {}),
      ...(hi ? { hiSummary: hi.summary, hiPoints: [...hi.mustKnow, ...(hi.extra ?? [])] } : {}),
      keywords: `${titleHiOf(clause) ?? ''} ${g.asked}`,
      href: `#/study/${clause}`,
      clause,
    });
  }
  return out;
}
