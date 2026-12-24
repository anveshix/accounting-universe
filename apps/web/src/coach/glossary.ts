// Short bilingual rule cards: hand-written reminders, NOT a translation of the course. Shared by the Help page and the Coach.
export interface Gloss {
  term: string;
  en: string;
  hi: string;
}
export const GLOSSARY: Gloss[] = [
  {
    term: 'Debit / Credit',
    en: 'Debit is the left side, Credit the right. Assets and expenses increase on the debit side; liabilities, capital and income increase on the credit side.',
    hi: 'Debit left side hai, Credit right side. Asset aur expense badhe to Debit; liability, capital aur income badhe to Credit.',
  },
  {
    term: 'Accounting equation',
    en: 'Assets = Liabilities + Capital. Every transaction keeps both sides equal.',
    hi: 'Assets = Liabilities + Capital. Har transaction ke baad dono taraf barabar rehta hai.',
  },
  {
    term: 'Drawings',
    en: 'Money or goods the owner takes for personal use. It reduces capital; it is not an expense.',
    hi: 'Owner apne personal use ke liye jo paisa ya maal le, wo drawings hai. Ye capital kam karta hai, expense nahi hai.',
  },
  {
    term: 'Depreciation',
    en: 'The fall in value of a fixed asset from use or time. SLM charges the same amount each year; WDV charges a rate on the opening book value.',
    hi: 'Fixed asset ki value use ya time se kam hoti hai. SLM mein har saal same amount; WDV mein opening book value par rate lagta hai.',
  },
  {
    term: 'Sacrificing ratio',
    en: 'Old share − new share. The partner who gives up profit share is compensated by the others.',
    hi: 'Sacrificing ratio = Old share − New share. Jo partner share chhodta hai, use baaki partners compensate karte hain.',
  },
  {
    term: 'Goodwill',
    en: 'The extra value of a firm because of its reputation and customers. Valued only by average profit, super profit or capitalisation (in this syllabus).',
    hi: 'Firm ki reputation aur customers ki wajah se extra value. Is syllabus mein sirf average profit, super profit ya capitalisation se nikalte hain.',
  },
  {
    term: 'Securities premium',
    en: 'The amount received above face value of shares. It is credited to Securities Premium, never to share capital.',
    hi: 'Share ki face value se upar jo paisa mile wo Securities Premium mein jata hai, share capital mein nahi.',
  },
  {
    term: 'Forfeiture',
    en: 'Cancelling shares when a call is unpaid. Share capital is debited with what was CALLED; the money already received stays as Share Forfeited.',
    hi: 'Call ka paisa na dene par shares cancel hote hain. Share capital mein jitna CALL hua wo debit; jo paisa mil chuka wo Share Forfeited mein.',
  },
  {
    term: 'Current ratio',
    en: 'Current assets ÷ current liabilities: can the firm pay its short-term dues?',
    hi: 'Current assets ÷ current liabilities: kya firm apne short-term dues chuka sakti hai?',
  },
  {
    term: 'Cash flow activities',
    en: 'Operating = running the business; Investing = buying/selling long-term assets; Financing = raising or repaying capital and borrowings.',
    hi: 'Operating = business chalana; Investing = long-term asset kharidna/bechna; Financing = capital ya loan lena/chukana.',
  },
];
