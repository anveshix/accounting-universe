/**
 * Where things are in the app, in English and Hindi, so the guide can answer "where is …?" / "… kahan hai?" with a link.
 * Pure data + one search function (no DOM). Every href is a real route in `routes.ts` (a unit test checks them).
 */
export interface Place {
  readonly title: string;
  readonly hi: string;
  readonly href: string;
  /** what it is for, one short line */
  readonly about: string;
  readonly aboutHi: string;
  /** words students use (English, Hinglish and Hindi) */
  readonly words: string;
}

export const PLACES: readonly Place[] = [
  {
    title: 'Home',
    hi: 'होम',
    href: '#/',
    about: 'Start here: the live voucher workbench, the accounting cycle and the four groups.',
    aboutHi: 'यहीं से शुरू करें: लाइव वाउचर, लेखांकन चक्र और चारों समूह।',
    words: 'home start main page ghar shuru होम',
  },
  {
    title: 'Class syllabus map',
    hi: 'पाठ्यक्रम नक्शा',
    href: '#/class/XI',
    about: 'Every unit and topic of Class XI (change the class at the top).',
    aboutHi: 'कक्षा XI की हर इकाई और टॉपिक।',
    words: 'syllabus map units topics chapters class 11 pathyakram पाठ्यक्रम इकाई',
  },
  {
    title: 'Journal → Ledger → Trial Balance',
    hi: 'जर्नल → खाता-बही → तलपट',
    href: '#/ledger',
    about: 'Post entries and watch the journal, ledger and trial balance move together.',
    aboutHi: 'प्रविष्टि करें और जर्नल, खाता-बही व तलपट को साथ बदलते देखें।',
    words: 'journal ledger trial balance posting entry tb talpat khata bahi जर्नल खाता बही तलपट',
  },
  {
    title: 'Journal Builder',
    hi: 'जर्नल बिल्डर',
    href: '#/build',
    about: 'Pick accounts, choose Dr or Cr, type amounts and see if the entry balances.',
    aboutHi: 'खाते चुनें, नाम/जमा तय करें, राशि लिखें और देखें कि प्रविष्टि बराबर है या नहीं।',
    words: 'journal builder entry compound debit credit practise banao',
  },
  {
    title: 'Debit & Credit Trainer',
    hi: 'नाम-जमा ट्रेनर',
    href: '#/trainer',
    about: 'Practise the rule of each account type on everyday transactions (traditional and modern).',
    aboutHi: 'रोज़मर्रा के लेन-देन पर हर खाते का नियम अभ्यास करें।',
    words: 'trainer debit credit rules personal real nominal golden naam jama नियम',
  },
  {
    title: 'Trial Balance Crisis',
    hi: 'तलपट संकट',
    href: '#/crisis',
    about: 'A trial balance that does not agree: find the error and fix it through Suspense.',
    aboutHi: 'तलपट मेल नहीं खाता: भूल ढूँढें और सस्पेंस खाते से ठीक करें।',
    words: 'trial balance crisis error suspense rectification galti',
  },
  {
    title: 'All labs',
    hi: 'सभी लैब',
    href: '#/labs',
    about: 'Every interactive lab, by class and topic.',
    aboutHi: 'कक्षा और टॉपिक के अनुसार सभी इंटरैक्टिव लैब।',
    words: 'labs lab simulate explore experiment practical लैब',
  },
  {
    title: 'Workbenches and simulators',
    hi: 'वर्कबेंच और सिमुलेटर',
    href: '#/sims',
    about: 'The flagship workbenches: partnership, company, cash flow, ratios and more.',
    aboutHi: 'मुख्य वर्कबेंच: साझेदारी, कंपनी, रोकड़ प्रवाह, अनुपात आदि।',
    words: 'workbench simulator partnership company shares debentures cash flow ratio saajhedari कंपनी साझेदारी',
  },
  {
    title: 'Accounts office (software)',
    hi: 'अकाउंट्स ऑफ़िस',
    href: '#/erp',
    about: 'Ledgers, vouchers and reports like real accounting software.',
    aboutHi: 'असली अकाउंटिंग सॉफ़्टवेयर जैसे वाउचर, खाते और रिपोर्ट।',
    words: 'erp accounts office software tally voucher reports',
  },
  {
    title: "Accountant's Desk",
    hi: 'एकाउंटेंट की मेज़',
    href: '#/desk',
    about: 'Real bills, receipts, cheques and bank statements: record them as you would at work.',
    aboutHi: 'असली बिल, रसीद, चेक और बैंक स्टेटमेंट: काम की तरह दर्ज करें।',
    words: 'desk bills receipts cheque bank statement bank reconciliation brs source documents',
  },
  {
    title: 'Computerised Accounting Simulator',
    hi: 'कंप्यूटरीकृत लेखांकन',
    href: '#/cas',
    about: 'Class XII Option II: codify accounts, enter vouchers, post, adjust and close the year.',
    aboutHi: 'कक्षा XII विकल्प II: खाते कोडित करें, वाउचर भरें, पोस्ट करें और वर्ष बंद करें।',
    words: 'computerised cas accounting software class 12 option II',
  },
  {
    title: 'Past Adjustments Simulator',
    hi: 'पिछले समायोजन',
    href: '#/adjust',
    about: 'Partnership: a past error in interest, salary or ratio, and the one adjusting entry.',
    aboutHi: 'साझेदारी: ब्याज, वेतन या अनुपात की पुरानी भूल और एक समायोजन प्रविष्टि।',
    words: 'past adjustments partnership interest salary ratio error',
  },
  {
    title: 'Practice questions',
    hi: 'अभ्यास प्रश्न',
    href: '#/practice',
    about: 'Question practice by skill with hints and marking.',
    aboutHi: 'कौशल के अनुसार प्रश्न, संकेत और अंकन के साथ।',
    words: 'practice practise questions mcq drill abhyas sawal अभ्यास प्रश्न',
  },
  {
    title: 'Weak-topic practice',
    hi: 'कमज़ोर टॉपिक अभ्यास',
    href: '#/weak',
    about: 'Finds your weak topics from your answers and builds a 30 or 50 question set.',
    aboutHi: 'आपके उत्तरों से कमज़ोर टॉपिक ढूँढकर 30 या 50 प्रश्नों का सेट बनाता है।',
    words: 'weak topics practice kamzor set diagnosis कमज़ोर',
  },
  {
    title: 'Practice paper',
    hi: 'अभ्यास पत्र',
    href: '#/paper',
    about: 'A full board-style question paper with a timer and marking.',
    aboutHi: 'टाइमर और अंकन के साथ पूरा बोर्ड-शैली प्रश्नपत्र।',
    words: 'paper board exam sample question paper timer test pariksha प्रश्नपत्र',
  },
  {
    title: 'Study guide',
    hi: 'अध्ययन मार्गदर्शिका',
    href: '#/study',
    about: 'Revision notes for every topic: must-know points, formats, steps and common mistakes.',
    aboutHi: 'हर टॉपिक के नोट्स: ज़रूरी बिंदु, प्रारूप, चरण और आम गलतियाँ।',
    words: 'study guide notes revision padhai summary नोट्स',
  },
  {
    title: 'Concept cards',
    hi: 'कॉन्सेप्ट कार्ड',
    href: '#/cards',
    about: 'Short cards with a check question, in English and Hindi.',
    aboutHi: 'अंग्रेज़ी और हिंदी में छोटे कार्ड और जाँच प्रश्न।',
    words: 'cards concepts flashcards revision कार्ड',
  },
  {
    title: 'Chapter studio',
    hi: 'चैप्टर स्टूडियो',
    href: '#/chapter/XII',
    about: 'A mind map and 25 questions for every chapter.',
    aboutHi: 'हर अध्याय के लिए माइंड मैप और 25 प्रश्न।',
    words: 'chapter studio mind map questions adhyay अध्याय',
  },
  {
    title: 'Homework checker',
    hi: 'होमवर्क जाँच',
    href: '#/check',
    about: 'Type your own question and answer to have it checked.',
    aboutHi: 'अपना प्रश्न और उत्तर लिखें और जाँच करवाएँ।',
    words: 'homework checker apna sawal own question check होमवर्क',
  },
  {
    title: 'Detective, escape room and games',
    hi: 'डिटेक्टिव और गेम',
    href: '#/detective',
    about: 'Challenges that still mark every answer.',
    aboutHi: 'चुनौतियाँ जो हर उत्तर जाँचती हैं।',
    words: 'detective escape game challenge fun league countdown खेल',
  },
  {
    title: 'My progress',
    hi: 'मेरी प्रगति',
    href: '#/progress',
    about: 'Your answers, mastery, streaks, and a file you can export to a new phone.',
    aboutHi: 'आपके उत्तर, महारत, स्ट्रीक और नए फ़ोन के लिए एक्सपोर्ट फ़ाइल।',
    words: 'progress score report export backup mastery streak pragati प्रगति',
  },
  {
    title: 'Classroom TLM (teachers)',
    hi: 'कक्षा TLM (शिक्षक)',
    href: '#/tlm',
    about: 'Smartboard demo, worksheets, answer keys and cards for the classroom.',
    aboutHi: 'स्मार्टबोर्ड डेमो, वर्कशीट, उत्तर-कुंजी और कार्ड।',
    words: 'tlm teacher classroom worksheet answer key smartboard print shikshak शिक्षक',
  },
  {
    title: 'Teacher dashboard',
    hi: 'शिक्षक डैशबोर्ड',
    href: '#/teacher',
    about: 'Read students’ exported progress files and see class-wide weak topics.',
    aboutHi: 'विद्यार्थियों की प्रगति फ़ाइलें पढ़ें और पूरी कक्षा के कमज़ोर टॉपिक देखें।',
    words: 'teacher dashboard class report students shikshak',
  },
  {
    title: 'Chapter materials and notes',
    hi: 'अध्याय सामग्री',
    href: '#/materials',
    about: 'Notes and files filed by chapter.',
    aboutHi: 'अध्याय के अनुसार नोट्स और फ़ाइलें।',
    words: 'materials notes files pdf download',
  },
  {
    title: 'Help and about',
    hi: 'सहायता और जानकारी',
    href: '#/about',
    about: 'What the app is, what it covers and what it does not claim.',
    aboutHi: 'यह ऐप क्या है, क्या सिखाता है और क्या नहीं कहता।',
    words: 'about help honesty syllabus source credits madad',
  },
];

/** Hindi (Devanagari) and Hinglish words mapped to the English terms the notes and the site map use. */
export const SYNONYMS: Readonly<Record<string, string>> = {
  // Hinglish
  naam: 'debit',
  jama: 'credit',
  kharcha: 'expense',
  kharch: 'expense',
  aay: 'income',
  nafa: 'profit',
  labh: 'profit',
  nuksan: 'loss',
  saajhedari: 'partnership',
  sajhedari: 'partnership',
  hisaab: 'account',
  khata: 'account',
  bahi: 'journal',
  rokad: 'cash',
  udhaar: 'credit',
  maal: 'goods',
  kharid: 'purchase',
  bikri: 'sales',
  pooji: 'capital',
  punji: 'capital',
  hras: 'depreciation',
  saakh: 'goodwill',
  kahan: 'where',
  kahaan: 'where',
  kidhar: 'where',
  dikhao: 'where',
  batao: 'where',
  khojo: 'find',
  dhundo: 'find',
  kholo: 'open',
  sawal: 'question',
  sawaal: 'question',
  abhyas: 'practice',
  padhai: 'study',
  pragati: 'progress',
  shikshak: 'teacher',
  // Devanagari
  डेबिट: 'debit',
  नाम: 'debit',
  क्रेडिट: 'credit',
  जमा: 'credit',
  खर्च: 'expense',
  खर्चा: 'expense',
  आय: 'income',
  आमदनी: 'income',
  लाभ: 'profit',
  मुनाफा: 'profit',
  नफा: 'profit',
  हानि: 'loss',
  नुकसान: 'loss',
  साझेदारी: 'partnership',
  खाता: 'account',
  खाते: 'account',
  बही: 'journal',
  जर्नल: 'journal',
  रोकड़: 'cash',
  नकद: 'cash',
  उधार: 'credit',
  माल: 'goods',
  खरीद: 'purchase',
  बिक्री: 'sales',
  पूंजी: 'capital',
  पूँजी: 'capital',
  ह्रास: 'depreciation',
  मूल्यह्रास: 'depreciation',
  साख: 'goodwill',
  तलपट: 'trial balance',
  कहाँ: 'where',
  कहां: 'where',
  'कहाँ है': 'where',
  ढूंढो: 'find',
  खोजो: 'find',
  खोलो: 'open',
  दिखाओ: 'where',
  बताओ: 'where',
  प्रश्न: 'question',
  सवाल: 'question',
  अभ्यास: 'practice',
  पढ़ाई: 'study',
  प्रगति: 'progress',
  शिक्षक: 'teacher',
  अध्यापक: 'teacher',
  कंपनी: 'company',
  शेयर: 'shares',
  अंश: 'shares',
  ऋणपत्र: 'debentures',
  अनुपात: 'ratio',
  रोकड़प्रवाह: 'cash flow',
  लेखांकन: 'accounting',
  व्यक्तिगत: 'personal',
  वास्तविक: 'real',
  नाममात्र: 'nominal',
  पारंपरिक: 'traditional',
  आधुनिक: 'modern',
  नियम: 'rules',
  पाठ्यक्रम: 'syllabus',
};
export const normalise = (q: string): string =>
  q
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map(w => SYNONYMS[w] ?? w)
    .join(' ');

const STOP = new Set([
  'where',
  'find',
  'open',
  'is',
  'the',
  'a',
  'an',
  'of',
  'to',
  'me',
  'show',
  'take',
  'go',
  'page',
  'in',
  'app',
  'what',
  'how',
  'do',
  'i',
  'can',
  'for',
  'hai',
  'ka',
  'ki',
  'ke',
  'mein',
  'se',
]);

/** Rank places for a query: word overlap, title words count most. Returns at most `limit`, best first. */
export function findPlaces(q: string, limit = 3, places: readonly Place[] = PLACES): Place[] {
  const words = normalise(q)
    .split(' ')
    .filter(w => w && !STOP.has(w));
  if (!words.length) return [];
  const scored = places.map(p => {
    const title = normalise(`${p.title} ${p.hi}`);
    const rest = normalise(`${p.words} ${p.about}`);
    let s = 0;
    for (const w of words) {
      if (w.length < 3) continue;
      if (title.split(' ').some(t => t.startsWith(w) || (w.length > 4 && w.startsWith(t) && t.length > 3))) s += 3;
      else if (rest.split(' ').some(t => t === w || (w.length > 3 && t.startsWith(w)))) s += 1;
    }
    return { p, s };
  });
  return scored
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map(x => x.p);
}
