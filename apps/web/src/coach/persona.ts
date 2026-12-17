/**
 * The guide's identity. Named in honour of Luca Pacioli (c. 1447 to 1517), the Italian mathematician and Franciscan friar whose
 * 1494 book "Summa de arithmetica, geometria, proportioni et proportionalità" contained the first widely printed description of
 * double-entry bookkeeping (the section "Particularis de computis et scripturis"). He is often called the Father of Accounting.
 * The guide is a study helper named after him, not the historical person, and says so.
 */
export const GUIDE_NAME = 'Luca Pacioli';
export const GUIDE_ROLE = { en: 'Father of Accounting · your study guide', hi: 'लेखाशास्त्र के जनक · आपका अध्ययन गाइड' } as const;

export const WHO = {
  en: [
    'I am Luca Pacioli, your accounting guide. I am named after the Italian mathematician and friar (about 1447 to 1517) who is called the Father of Accounting.',
    'In 1494 he printed the Summa de arithmetica, which described double-entry bookkeeping as Venetian merchants used it: every transaction has a debit and an equal credit. That idea is still the heart of every ledger.',
    'To be clear: I am a study helper named in his honour, not the historical person, and I am not an AI language model. I answer from this app’s own notes, in English and Hindi.',
  ],
  hi: [
    'मैं लूका पैसियोली हूँ, आपका लेखांकन गाइड। मेरा नाम उस इतालवी गणितज्ञ और भिक्षु (लगभग 1447 से 1517) के नाम पर है जिन्हें लेखाशास्त्र का जनक कहा जाता है।',
    'सन 1494 में उन्होंने Summa de arithmetica छापी, जिसमें वेनिस के व्यापारियों की दोहरी प्रविष्टि प्रणाली समझाई गई: हर लेन-देन में एक नाम (Debit) और उतनी ही जमा (Credit)। आज भी हर खाता-बही की यही जड़ है।',
    'साफ़ बात: मैं उनके सम्मान में बना एक अध्ययन-सहायक हूँ, असली ऐतिहासिक व्यक्ति नहीं, और कोई AI भाषा-मॉडल भी नहीं। मैं इस ऐप के अपने नोट्स से अंग्रेज़ी और हिंदी में उत्तर देता हूँ।',
  ],
} as const;
