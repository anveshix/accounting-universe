/**
 * Per-topic mind map (a tree) and 15 flash cards in Bloom order. Nothing new is written here: every card and every leaf comes from
 * the study notes and the Bloom bank that already ship, so there is one place to correct a fact.
 */
import { BLOOM_BANK, bloomHindi, bloomLevelOf, type BloomLevel } from './bloom';
import { studyOf } from './study';
import { studyHiOf, titleHiOf } from './study-hi';
import { clauseById } from './syllabus';

export type FlashLang = 'en' | 'hi';
export interface FlashCard {
  readonly id: string;
  readonly level: BloomLevel;
  readonly front: string;
  /** the four choices, for cards that come from the question bank: many stems ("Which of these …") cannot be answered without them */
  readonly options?: readonly string[];
  /** the answer, one line each */
  readonly back: readonly string[];
}
export const CARDS_PER_TOPIC = 15;
/** 3 Remember, 3 Understand, 3 Apply, 3 Analyse, 2 Evaluate, 1 Create. */
export const FLASH_MIX: Readonly<Record<BloomLevel, number>> = { REMEMBER: 3, UNDERSTAND: 3, APPLY: 3, ANALYSE: 3, EVALUATE: 2, CREATE: 1 };
const ORDER = Object.keys(FLASH_MIX) as BloomLevel[];
/** Levels that get one card from the study notes; the rest of the mix comes from the Bloom bank. */
const FROM_NOTES: readonly BloomLevel[] = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYSE'];

function noteCard(clause: string, level: BloomLevel, title: string, lang: FlashLang): Omit<FlashCard, 'id'> {
  const en = studyOf(clause)!;
  const n = (lang === 'hi' ? studyHiOf(clause) : undefined) ?? en;
  const ex = n.example ?? en.example!;
  const hi = lang === 'hi';
  if (level === 'REMEMBER') return { level, front: hi ? `“${title}” की ${n.mustKnow.length} ज़रूरी बातें बताइए।` : `Say the ${n.mustKnow.length} must-know points of “${title}”.`, back: n.mustKnow };
  if (level === 'UNDERSTAND') return { level, front: hi ? `“${title}” को अपने शब्दों में समझाइए।` : `Explain “${title}” in your own words.`, back: [n.summary] };
  if (level === 'APPLY') return { level, front: ex.q, back: [ex.a] };
  return { level, front: hi ? `“${title}” में अंक कटवाने वाली आम गलतियाँ कौन-सी हैं?` : `Which common mistakes lose marks in “${title}”?`, back: n.mistakes };
}

/** The 15 cards of one topic, Remember first. Empty for an unknown topic. */
export function flashCards(clause: string, lang: FlashLang = 'en'): FlashCard[] {
  const c = clauseById(clause);
  if (!c || !studyOf(clause)) return [];
  // the bracketed list in a syllabus title makes a card hard to read
  const title = ((lang === 'hi' ? titleHiOf(clause) : undefined) ?? c.title).replace(/\s*\([^)]*\)/g, '');
  const bank = BLOOM_BANK[clause] ?? [];
  const out: Omit<FlashCard, 'id'>[] = [];
  for (const level of ORDER) {
    const notes = FROM_NOTES.includes(level) ? 1 : 0;
    if (notes) out.push(noteCard(clause, level, title, lang));
    bank
      .map((item, i) => ({ item, i }))
      .filter(x => bloomLevelOf(x.item[0]) === level)
      .slice(0, FLASH_MIX[level] - notes)
      .forEach(({ item, i }) => {
        const h = lang === 'hi' ? bloomHindi(clause, i) : undefined;
        const options = [h?.[1] ?? item[2], ...(h?.[2] ?? item[3])];
        const turn = i % options.length; // a fixed rotation, so the answer is not always first
        out.push({ level, front: h?.[0] ?? item[1], options: [...options.slice(turn), ...options.slice(0, turn)], back: [h?.[1] ?? item[2], h?.[3] ?? item[4]] });
      });
  }
  return out.map((card, i) => ({ id: `${clause}:${i + 1}`, ...card }));
}

export interface MindBranch {
  readonly key: 'know' | 'extra' | 'formats' | 'steps' | 'mistakes' | 'example';
  readonly label: string;
  readonly leaves: readonly string[];
}
export interface MindTree {
  readonly root: string;
  readonly branches: readonly MindBranch[];
}
const LABELS: Record<MindBranch['key'], readonly [string, string]> = {
  know: ['Must know', 'ज़रूरी बातें'],
  extra: ['Also in the syllabus', 'पाठ्यक्रम में यह भी'],
  formats: ['Formats and formulas', 'प्रारूप और सूत्र'],
  steps: ['Steps', 'चरण'],
  mistakes: ['Common mistakes', 'आम गलतियाँ'],
  example: ['Example', 'उदाहरण'],
};

export function mindTree(clause: string, lang: FlashLang = 'en'): MindTree | undefined {
  const c = clauseById(clause),
    en = studyOf(clause);
  if (!c || !en) return undefined;
  const hi = lang === 'hi' ? studyHiOf(clause) : undefined;
  const n = hi ?? en;
  const ex = n.example ?? en.example;
  const parts: Record<MindBranch['key'], readonly string[]> = {
    know: n.mustKnow,
    extra: hi?.extra ?? en.extra ?? [],
    formats: n.formats ?? en.formats ?? [],
    steps: n.steps ?? en.steps ?? [],
    mistakes: n.mistakes,
    example: ex ? [ex.q, ex.a] : [],
  };
  return {
    root: (lang === 'hi' ? titleHiOf(clause) : undefined) ?? c.title,
    branches: (Object.keys(LABELS) as MindBranch['key'][]).filter(k => parts[k].length).map(key => ({ key, label: LABELS[key][lang === 'hi' ? 1 : 0], leaves: parts[key] })),
  };
}
