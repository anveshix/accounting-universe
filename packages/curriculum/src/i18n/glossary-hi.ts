/**
 * Hindi (Devanagari) accounting terms, following the terminology of the NCERT Hindi-medium Accountancy (लेखाशास्त्र) textbooks.
 * STATUS: DRAFT — written by the developer, NOT yet reviewed by a qualified Hindi-medium Accountancy teacher (handoff D10).
 * The UI must label every Hindi screen as a draft until `HINDI_REVIEWED` becomes true through that review.
 */
export const HINDI_REVIEWED = false as const;

export const TERM_HI = {
  debit: 'नाम (Dr.)', credit: 'जमा (Cr.)', debitWord: 'नाम', creditWord: 'जमा',
  assets: 'परिसंपत्तियाँ', liabilities: 'देयताएँ', capital: 'पूँजी', drawings: 'आहरण', expense: 'व्यय', revenue: 'आय',
  equation: 'लेखांकन समीकरण', journal: 'रोज़नामचा (जर्नल)', ledger: 'खाता बही', trialBalance: 'तलपट', suspense: 'उचंत खाता', balanceCd: 'शेष आगे ले गए (c/d)',
  increase: 'वृद्धि', decrease: 'कमी', account: 'खाता',
} as const;
/** Account type → Hindi name (as used in rule explanations). */
export const TYPE_HI: Record<string, string> = { ASSET: 'परिसंपत्ति', LIABILITY: 'देयता', CAPITAL: 'पूँजी', REVENUE: 'आय', EXPENSE: 'व्यय', DRAWINGS: 'आहरण' };

const A: Record<string, string> = {
  Cash: 'रोकड़', Bank: 'बैंक', Capital: 'पूँजी', Drawings: 'आहरण', Sales: 'विक्रय', Purchases: 'क्रय', Debtors: 'देनदार', Creditors: 'लेनदार',
  Rent: 'किराया', 'Rent Paid': 'किराया (भुगतान)', 'Rent Received': 'किराया (प्राप्त)', Salary: 'वेतन', Salaries: 'वेतन', Wages: 'मज़दूरी',
  Furniture: 'फ़र्नीचर', Machinery: 'मशीनरी', Building: 'भवन', Buildings: 'भवन', Vehicle: 'वाहन', Computer: 'कम्प्यूटर', Stock: 'स्टॉक', 'Opening Stock': 'प्रारंभिक स्टॉक',
  'Bank Loan': 'बैंक ऋण', 'Bank Overdraft': 'बैंक अधिविकर्ष', 'Bills Payable': 'देय विपत्र', 'Bills Receivable': 'प्राप्य विपत्र',
  'Commission Received': 'प्राप्त कमीशन', 'Commission Recd': 'प्राप्त कमीशन', 'Commission Rec.': 'प्राप्त कमीशन', 'Interest Received': 'प्राप्त ब्याज', 'Dividend Received': 'प्राप्त लाभांश',
  'Discount Allowed': 'दिया गया बट्टा', 'Discount Received': 'प्राप्त बट्टा', 'Bad Debts': 'डूबत ऋण', 'Bad Debts Recovered': 'डूबत ऋण की वसूली', Depreciation: 'मूल्यह्रास',
  Insurance: 'बीमा', 'Insurance Premium': 'बीमा प्रीमियम', Electricity: 'बिजली', Advertisement: 'विज्ञापन', 'Advertisement Exp.': 'विज्ञापन व्यय',
  'Carriage Inwards': 'आवक गाड़ी-भाड़ा', 'Carriage Outwards': 'जावक गाड़ी-भाड़ा', 'Sales Return': 'विक्रय वापसी', 'Sales Returns': 'विक्रय वापसी', 'Purchase Return': 'क्रय वापसी', 'Purchase Returns': 'क्रय वापसी',
  'Outstanding Salary': 'अदत्त वेतन', 'Outstanding Salaries': 'अदत्त वेतन', 'Prepaid Rent': 'पूर्वदत्त किराया', 'Prepaid Insurance': 'पूर्वदत्त बीमा', 'Prepaid Salary': 'पूर्वदत्त वेतन', 'Prepaid Expenses': 'पूर्वदत्त व्यय',
  'Accrued Income': 'उपार्जित आय', 'Accrued Interest': 'उपार्जित ब्याज', 'Accrued Commission': 'उपार्जित कमीशन', 'Unearned Income': 'अनुपार्जित आय', 'Unearned Commission': 'अनुपार्जित कमीशन', 'Unearned Rent': 'अनुपार्जित किराया',
  'Advance from Customer': 'ग्राहक से अग्रिम', 'Advance Income': 'अग्रिम प्राप्त आय', Investments: 'निवेश', Goodwill: 'ख्याति', Patents: 'पेटेंट', Repairs: 'मरम्मत', Stationery: 'लेखन सामग्री',
  Charity: 'दान', 'Loss by Fire': 'आग से हानि', 'Loss by Theft': 'चोरी से हानि', 'Interest on Capital': 'पूँजी पर ब्याज', 'Interest on Drawings': 'आहरण पर ब्याज',
  'Provision for Bad Debts': 'संदिग्ध ऋणों के लिए प्रावधान', 'Provision for Dep': 'मूल्यह्रास के लिए प्रावधान', 'Miscellaneous Income': 'विविध आय', 'Staff Welfare Exp': 'कर्मचारी कल्याण व्यय',
  'Bank Charges': 'बैंक प्रभार', 'Mohan (Debtor)': 'मोहन (देनदार)', 'P&L Profit': 'लाभ (पूँजी में)',
  'Input CGST': 'इनपुट CGST', 'Input SGST': 'इनपुट SGST', 'Input IGST': 'इनपुट IGST', 'Output CGST': 'आउटपुट CGST', 'Output SGST': 'आउटपुट SGST', 'Output IGST': 'आउटपुट IGST',
};
/** Hindi name of an account, falling back to the English name (never invents a translation). */
export const accountHi = (name: string): string => A[name.replace(/\s+A\/c$/i, '').trim()] ?? name;
export const hasAccountHi = (name: string): boolean => name.replace(/\s+A\/c$/i, '').trim() in A;

/** Concept words that appear in question stems (not account names). Same DRAFT status as the rest of this file. */
const CONCEPT_HI: Record<string, string> = {
  'Written Down Value': 'अपलिखित मूल्य', 'Straight Line': 'सीधी रेखा पद्धति', 'book value': 'पुस्तक मूल्य', 'scrap value': 'अवशिष्ट मूल्य',
  'trade discount': 'व्यापारिक बट्टा', 'cash discount': 'नकद बट्टा', 'taxable value': 'कर-योग्य मूल्य', invoice: 'बीजक', freight: 'भाड़ा', GST: 'वस्तु एवं सेवा कर',
  'pass book': 'पास बुक', 'cash book': 'रोकड़ बही', cheque: 'चेक', 'trial balance': 'तलपट', 'suspense account': 'उचंत खाता', 'bank reconciliation': 'बैंक समाधान',
  provision: 'प्रावधान', 'doubtful debts': 'संदिग्ध ऋण', 'Statement of Affairs': 'स्थिति विवरण', 'opening entry': 'प्रारंभिक प्रविष्टि', 'contra entry': 'विपरीत प्रविष्टि',
  'gross profit': 'सकल लाभ', 'net profit': 'शुद्ध लाभ', 'closing stock': 'अंतिम स्टॉक', 'outstanding expenses': 'अदत्त व्यय', profit: 'लाभ', loss: 'हानि',
  assets: 'परिसंपत्तियाँ', liabilities: 'देयताएँ', 'accounting equation': 'लेखांकन समीकरण', journal: 'रोज़नामचा', ledger: 'खाता बही', debit: 'नाम', credit: 'जमा',
};
const TERMS: readonly (readonly [string, string])[] = [...Object.entries(A), ...Object.entries(CONCEPT_HI)]
  .filter(([en]) => /^[A-Za-z][A-Za-z .]*[A-Za-z]$/.test(en))
  .sort((x, y) => y[0].length - x[0].length);
/**
 * Accounting terms found in an English text, each with its Hindi word, in order of first appearance — for showing
 * "Depreciation (मूल्यह्रास)" beside a question that has no full Hindi version yet. Longest match wins; no overlaps.
 */
export function hindiTermsIn(text: string, max = 6): [en: string, hi: string][] {
  const taken: [number, number][] = [];
  const found: { at: number; en: string; hi: string }[] = [];
  for (const [en, hi] of TERMS) {
    const m = new RegExp(`\\b${en.replace(/[.]/g, '\\.')}\\b`, 'i').exec(text);
    if (!m || taken.some(([a, b]) => m.index < b && m.index + m[0].length > a)) continue;
    if (found.some(f => f.hi === hi)) continue;
    taken.push([m.index, m.index + m[0].length]);
    found.push({ at: m.index, en: m[0], hi });
  }
  return found.sort((a, b) => a.at - b.at).slice(0, max).map(f => [f.en, f.hi]);
}
