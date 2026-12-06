/**
 * Class XII story arcs: three short stories, four steps each, one per Part A/B unit of the 2026-27 syllabus.
 *   admission — Partnership "Admission drama": goodwill (super profit), premium, revaluation, new partner's capital
 *   shares    — Company "Share issue rush": application money, pro-rata allotment, calls in arrears, forfeiture
 *   ratios    — Analysis "Ratio detective": current, quick, debt-equity and gross profit ratios
 * Every answer is computed by the engine (goodwillSuperProfit, admission, revaluation, allotmentPayable, forfeit, the
 * ratio functions) from numbers drawn from the seed, so the same (arc, seed) is the same story for a whole class.
 * Syllabus limits respected: goodwill by one of the three prescribed methods (AS 26 premium), calls in arrears WITHOUT
 * interest, ratios exactly as the syllabus lists them. Hindi is a DRAFT (see i18n/glossary-hi.ts).
 */
import {
  Fraction,
  Money,
  admission,
  allotmentPayable,
  currentRatio,
  debtEquityRatio,
  forfeit,
  goodwillSuperProfit,
  grossProfitRatio,
  quickRatio,
  revaluation,
  type RatioResult,
} from '../../engine/src';
import { checkAnswer } from './questions';
import { Rng } from './rng';

export type ArcId = 'admission' | 'shares' | 'ratios';
export type ArcAnswerKind = 'MONEY' | 'RATIO';
interface Words {
  readonly title: string;
  readonly task: string;
  readonly hint: string;
  readonly working: readonly string[];
}
export interface ArcStep extends Words {
  readonly no: number;
  readonly clause: string;
  readonly kind: ArcAnswerKind;
  /** MONEY: Money#toString(); RATIO: the value as a decimal (e.g. "2.25"), for "2.25 : 1", "2.25 times" or "25.00%". */
  readonly answer: string;
  readonly hi: Words;
}
export interface Arc {
  readonly id: ArcId;
  readonly seed: number;
  readonly title: string;
  readonly unit: string;
  /** The case: what the student reads first (one paragraph + a table of facts). */
  readonly intro: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  readonly steps: readonly ArcStep[];
  readonly hi: { readonly title: string; readonly intro: string; readonly facts: readonly { readonly label: string; readonly value: string }[] };
}
export const ARC_IDS: readonly ArcId[] = ['admission', 'shares', 'ratios'];
export const ARC_INFO: Record<ArcId, { title: string; hi: string; unit: string; blurb: string; blurbHi: string }> = {
  admission: {
    title: 'Admission drama',
    hi: 'प्रवेश का नाटक',
    unit: 'XII.1',
    blurb: 'A new partner joins Asha and Bilal: value the goodwill, revalue the assets, fix the capital.',
    blurbHi: 'आशा और बिलाल की फ़र्म में नया साझेदार आता है: ख्याति आँकिए, संपत्तियों का पुनर्मूल्यांकन कीजिए, पूँजी तय कीजिए।',
  },
  shares: {
    title: 'Share issue rush',
    hi: 'अंशों के निर्गमन की होड़',
    unit: 'XII.2',
    blurb: 'Vidya Stationers Ltd is over-subscribed: application money, pro-rata allotment, arrears and forfeiture.',
    blurbHi: 'विद्या स्टेशनर्स लिमिटेड के अंशों के लिए अधिक आवेदन आए: आवेदन राशि, आनुपातिक आबंटन, बकाया याचना और ज़ब्ती।',
  },
  ratios: {
    title: 'Ratio detective',
    hi: 'अनुपात जासूस',
    unit: 'XII.3',
    blurb: 'Read Kiran Traders Ltd’s statements and find out how liquid, solvent and profitable it is.',
    blurbHi: 'किरण ट्रेडर्स लिमिटेड के विवरण पढ़िए और जानिए कि वह कितनी तरल, शोधक्षम और लाभदायक है।',
  },
};
/** Seeds 1..9 999 999; attempt seeds live above every other reserved range. */
export const ARC_MAX_SEED = 9_999_999;
export const ARC_SEED_BASE = 5_000_000_000;
export const arcAttemptSeed = (id: ArcId, seed: number, step: number) => ARC_SEED_BASE + ARC_IDS.indexOf(id) * 100_000_000 + seed * 10 + step;

const R = 'HALF_UP' as const;
const rs = (n: number) => Money.rupees(n);
const f = (m: Money) => m.format();
const ratioValue = (r: RatioResult) => r.display.replace(/ : 1$| times$|%$/, '');

export function buildArc(id: ArcId, seed: number): Arc {
  if (!ARC_IDS.includes(id)) throw new Error(`No story arc called "${id}".`);
  if (!Number.isInteger(seed) || seed < 1 || seed > ARC_MAX_SEED) throw new Error(`Story number must be 1 to ${ARC_MAX_SEED}.`);
  return id === 'admission' ? admissionArc(seed) : id === 'shares' ? sharesArc(seed) : ratiosArc(seed);
}

/** Accepts "2.25", "2.25 : 1", "2.25:1", "2.25 times", "25%" for RATIO; any rupee format for MONEY. */
export function checkArcAnswer(step: Pick<ArcStep, 'kind' | 'answer'>, input: string): boolean {
  if (step.kind === 'MONEY') return checkAnswer({ label: 'answer', kind: 'MONEY', answer: step.answer, marks: 1 }, input);
  const t = input
    .trim()
    .replace(/\s*(:\s*1|times|%)\s*$/i, '')
    .trim()
    .replace(/^\./, '0.');
  return checkAnswer({ label: 'answer', kind: 'TEXT', answer: step.answer, marks: 1 }, t);
}

// ───────────────────────── Partnership: admission ─────────────────────────
function admissionArc(seed: number): Arc {
  const r = new Rng(seed * 13 + 1);
  const share = r.pick([Fraction.of(1, 4), Fraction.of(1, 5)]);
  const shareTxt = `${share.num}/${share.den}`;
  const avg = r.multiple(80_000, 120_000, 1000),
    d = r.multiple(5000, 20_000, 1000);
  const profits = [avg - d, avg, avg + d];
  const ce = r.multiple(300_000, Math.min(600_000, (avg - 10_000) * 10), 10_000);
  const gw = goodwillSuperProfit(rs(avg), rs(ce), 10n, 2n);
  const capA = r.multiple(100_000, 200_000, 10_000),
    capB = r.multiple(100_000, 200_000, 10_000);
  const bUp = r.multiple(20_000, 40_000, 5000),
    sDown = r.multiple(2000, 10_000, 1000),
    pdd = r.multiple(1000, 4000, 500);
  const old = { A: Fraction.of(3, 5), B: Fraction.of(2, 5) };
  const rv = revaluation(
    [
      { name: 'Building', kind: 'ASSET', before: rs(200_000), after: rs(200_000 + bUp) },
      { name: 'Stock', kind: 'ASSET', before: rs(60_000), after: rs(60_000 - sDown) },
      { name: 'Provision for Doubtful Debts', kind: 'LIABILITY', before: rs(0), after: rs(pdd) },
    ],
    old,
  );
  // general reserve: nudged (by ₹1,000 steps) so that the new partner's capital is a whole number of rupees
  let reserve = r.multiple(10_000, 30_000, 5000);
  const run = () =>
    admission({
      partners: [
        { id: 'A', name: 'Asha' },
        { id: 'B', name: 'Bilal' },
      ],
      oldShares: old,
      capitals: { A: rs(capA), B: rs(capB) },
      newPartner: { id: 'C', name: 'Chetan', share },
      goodwillOfFirm: gw.goodwill,
      revaluation: rv.profit,
      reserves: rs(reserve),
    });
  let ad = run();
  while (ad.newPartnerCapital.paise % 100n !== 0n) {
    reserve += 1000;
    ad = run();
  }
  const sum = (m: Record<string, Money>) => Money.sum(Object.values(m));
  const facts = [
    { label: 'Profit-sharing ratio of Asha and Bilal', value: '3 : 2' },
    { label: 'Chetan’s share of future profits', value: shareTxt },
    { label: 'Profits of the last three years', value: profits.map(p => f(rs(p))).join(', ') },
    { label: 'Capital employed', value: f(rs(ce)) },
    { label: 'Normal rate of return', value: '10%' },
    { label: 'Goodwill', value: '2 years’ purchase of super profit' },
    { label: 'Building', value: `to be increased by ${f(rs(bUp))}` },
    { label: 'Stock', value: `to be reduced by ${f(rs(sDown))}` },
    { label: 'Provision for doubtful debts', value: `${f(rs(pdd))} to be created` },
    { label: 'Capitals', value: `Asha ${f(rs(capA))}, Bilal ${f(rs(capB))}` },
    { label: 'General Reserve', value: f(rs(reserve)) },
  ];
  const factsHi = [
    { label: 'आशा और बिलाल का लाभ-विभाजन अनुपात', value: '3 : 2' },
    { label: 'भविष्य के लाभ में चेतन का भाग', value: shareTxt },
    { label: 'पिछले तीन वर्षों के लाभ', value: profits.map(p => f(rs(p))).join(', ') },
    { label: 'नियोजित पूँजी', value: f(rs(ce)) },
    { label: 'सामान्य प्रत्याय दर', value: '10%' },
    { label: 'ख्याति', value: 'अधिलाभ के 2 वर्षों के क्रय के बराबर' },
    { label: 'भवन', value: `${f(rs(bUp))} से बढ़ाया जाए` },
    { label: 'स्टॉक', value: `${f(rs(sDown))} से घटाया जाए` },
    { label: 'संदिग्ध ऋणों के लिए प्रावधान', value: `${f(rs(pdd))} बनाया जाए` },
    { label: 'पूँजी', value: `आशा ${f(rs(capA))}, बिलाल ${f(rs(capB))}` },
    { label: 'सामान्य संचय', value: f(rs(reserve)) },
  ];
  const steps: ArcStep[] = [
    {
      no: 1,
      clause: 'XII.1.goodwill',
      kind: 'MONEY',
      answer: gw.goodwill.toString(),
      title: 'Value the goodwill',
      task: 'Chetan will pay for his share of the firm’s goodwill. Value the goodwill of the firm by the super profit method.',
      hint: 'Average profit − normal profit (capital employed × 10%) = super profit. Goodwill = super profit × 2.',
      working: [
        `Average profit = ${f(rs(avg))}`,
        `Normal profit = ${f(rs(ce))} × 10% = ${f(gw.normalProfit)}`,
        `Super profit = ${f(gw.superProfit)}`,
        `Goodwill = ${f(gw.superProfit)} × 2 = ${f(gw.goodwill)}`,
      ],
      hi: {
        title: 'ख्याति का मूल्यांकन',
        task: 'चेतन फ़र्म की ख्याति में अपने भाग का भुगतान करेगा। अधिलाभ विधि से फ़र्म की ख्याति आँकिए।',
        hint: 'औसत लाभ − सामान्य लाभ (नियोजित पूँजी × 10%) = अधिलाभ। ख्याति = अधिलाभ × 2।',
        working: [`औसत लाभ = ${f(rs(avg))}`, `सामान्य लाभ = ${f(rs(ce))} × 10% = ${f(gw.normalProfit)}`, `अधिलाभ = ${f(gw.superProfit)}`, `ख्याति = ${f(gw.superProfit)} × 2 = ${f(gw.goodwill)}`],
      },
    },
    {
      no: 2,
      clause: 'XII.1.admission',
      kind: 'MONEY',
      answer: ad.premium.toString(),
      title: 'Premium for goodwill',
      task: `Chetan brings his share of goodwill in cash (AS 26: no goodwill account is raised). How much premium does he bring for his ${shareTxt} share?`,
      hint: 'Premium = goodwill of the firm × the new partner’s share. The old partners share it in their sacrificing ratio.',
      working: [`Premium = ${f(gw.goodwill)} × ${shareTxt} = ${f(ad.premium)}`, `Asha gets ${f(ad.premiumShare.A!)}, Bilal gets ${f(ad.premiumShare.B!)} (sacrificing ratio 3 : 2)`],
      hi: {
        title: 'ख्याति के लिए प्रीमियम',
        task: `चेतन ख्याति में अपना भाग नकद लाता है (लेखांकन मानक 26: ख्याति खाता नहीं खोला जाता)। अपने ${shareTxt} भाग के लिए वह कितना प्रीमियम लाता है?`,
        hint: 'प्रीमियम = फ़र्म की ख्याति × नए साझेदार का भाग। पुराने साझेदार इसे त्याग अनुपात में बाँटते हैं।',
        working: [`प्रीमियम = ${f(gw.goodwill)} × ${shareTxt} = ${f(ad.premium)}`, `आशा को ${f(ad.premiumShare.A!)}, बिलाल को ${f(ad.premiumShare.B!)} (त्याग अनुपात 3 : 2)`],
      },
    },
    {
      no: 3,
      clause: 'XII.1.admission',
      kind: 'MONEY',
      answer: rv.profit.toString(),
      title: 'Revalue the assets',
      task: 'Prepare the Revaluation Account. The answer is the profit on revaluation.',
      hint: 'An increase in an asset is a gain; a decrease in an asset or a new provision is a loss. Profit = gains − losses.',
      working: [
        `Gain: building ${f(rs(bUp))}`,
        `Losses: stock ${f(rs(sDown))}, provision ${f(rs(pdd))}`,
        `Profit on revaluation = ${f(rv.profit)}: Asha ${f(rv.partnerShare.A!)}, Bilal ${f(rv.partnerShare.B!)}`,
      ],
      hi: {
        title: 'संपत्तियों का पुनर्मूल्यांकन',
        task: 'पुनर्मूल्यांकन खाता बनाइए। उत्तर: पुनर्मूल्यांकन पर लाभ।',
        hint: 'किसी संपत्ति में वृद्धि लाभ है; संपत्ति में कमी या नया प्रावधान हानि है। लाभ = लाभ की मदें − हानि की मदें।',
        working: [`लाभ: भवन ${f(rs(bUp))}`, `हानि: स्टॉक ${f(rs(sDown))}, प्रावधान ${f(rs(pdd))}`, `पुनर्मूल्यांकन पर लाभ = ${f(rv.profit)}: आशा ${f(rv.partnerShare.A!)}, बिलाल ${f(rv.partnerShare.B!)}`],
      },
    },
    {
      no: 4,
      clause: 'XII.1.admission',
      kind: 'MONEY',
      answer: ad.newPartnerCapital.toString(),
      title: 'Chetan’s capital',
      task: `Chetan brings capital in proportion to his ${shareTxt} share, based on the adjusted capitals of Asha and Bilal (after premium, revaluation profit and General Reserve). How much capital does he bring?`,
      hint: `Add premium, revaluation profit and reserve to the old capitals (in the old ratio). Chetan’s capital = combined adjusted capital × ${shareTxt} ÷ (1 − ${shareTxt}).`,
      working: [
        `Adjusted capitals: Asha ${f(ad.adjustedCapital.A!)}, Bilal ${f(ad.adjustedCapital.B!)} (total ${f(sum(ad.adjustedCapital))})`,
        `Chetan’s capital = ${f(sum(ad.adjustedCapital))} × ${share.num}/${share.den - share.num} = ${f(ad.newPartnerCapital)}`,
      ],
      hi: {
        title: 'चेतन की पूँजी',
        task: `चेतन अपने ${shareTxt} भाग के अनुपात में पूँजी लाता है, जो आशा और बिलाल की समायोजित पूँजी (प्रीमियम, पुनर्मूल्यांकन लाभ और सामान्य संचय के बाद) पर आधारित है। वह कितनी पूँजी लाता है?`,
        hint: `पुरानी पूँजी में प्रीमियम, पुनर्मूल्यांकन लाभ और संचय (पुराने अनुपात में) जोड़िए। चेतन की पूँजी = कुल समायोजित पूँजी × ${shareTxt} ÷ (1 − ${shareTxt})।`,
        working: [
          `समायोजित पूँजी: आशा ${f(ad.adjustedCapital.A!)}, बिलाल ${f(ad.adjustedCapital.B!)} (कुल ${f(sum(ad.adjustedCapital))})`,
          `चेतन की पूँजी = ${f(sum(ad.adjustedCapital))} × ${share.num}/${share.den - share.num} = ${f(ad.newPartnerCapital)}`,
        ],
      },
    },
  ];
  return {
    id: 'admission',
    seed,
    title: ARC_INFO.admission.title,
    unit: 'XII.1',
    intro: `Asha and Bilal run a stationery firm and share profits 3 : 2. On 1 April they admit Chetan for a ${shareTxt} share of future profits.`,
    facts,
    steps,
    hi: { title: ARC_INFO.admission.hi, intro: `आशा और बिलाल एक स्टेशनरी फ़र्म चलाते हैं और लाभ 3 : 2 में बाँटते हैं। 1 अप्रैल को वे चेतन को भविष्य के लाभ में ${shareTxt} भाग के लिए प्रवेश देते हैं।`, facts: factsHi },
  };
}

// ───────────────────────── Company: issue and forfeiture of shares ─────────────────────────
function sharesArc(seed: number): Arc {
  const r = new Rng(seed * 17 + 5);
  const offered = r.multiple(50_000, 100_000, 10_000);
  const ratio = r.pick([Fraction.of(4, 5), Fraction.of(2, 3), Fraction.of(1, 2)]);
  const applied = (offered * Number(ratio.den)) / Number(ratio.num);
  const raviApplied = Number(ratio.den) * 100 * r.int(1, 5);
  const app = rs(3),
    allot = rs(5),
    call = rs(4);
  const received = app.mulRatio(BigInt(applied), 1n, R);
  const ravi = allotmentPayable(BigInt(raviApplied), ratio, app, allot);
  const shares = ravi.allotted;
  const arrears = call.mulRatio(shares, 1n, R);
  const fo = forfeit({
    shares,
    called: [
      { name: 'Application', face: rs(3), premium: rs(0) },
      { name: 'Allotment', face: rs(3), premium: rs(2) },
      { name: 'First and final call', face: rs(4), premium: rs(0) },
    ],
    receivedByInstalment: [app.mulRatio(shares, 1n, R), allot.mulRatio(shares, 1n, R), Money.ZERO],
  });
  const n = (x: number | bigint) => Number(x).toLocaleString('en-IN');
  const ratioTxt = `${ratio.num} : ${ratio.den}`;
  const facts = [
    { label: 'Shares offered to the public', value: `${n(offered)} equity shares of ₹10 each at a premium of ₹2` },
    { label: 'Payable', value: '₹3 on application, ₹5 on allotment (including the premium), ₹4 on first and final call' },
    { label: 'Applications received', value: `${n(applied)} shares` },
    { label: 'Allotment', value: `pro-rata to all applicants (${n(offered)} for ${n(applied)}); excess application money adjusted towards allotment` },
    { label: 'Ravi', value: `applied for ${n(raviApplied)} shares; paid allotment, did not pay the call; his shares were forfeited` },
  ];
  const factsHi = [
    { label: 'जनता को प्रस्तावित अंश', value: `₹10 वाले ${n(offered)} समता अंश, ₹2 प्रीमियम पर` },
    { label: 'देय राशि', value: 'आवेदन पर ₹3, आबंटन पर ₹5 (प्रीमियम सहित), प्रथम एवं अंतिम याचना पर ₹4' },
    { label: 'प्राप्त आवेदन', value: `${n(applied)} अंश` },
    { label: 'आबंटन', value: `सभी आवेदकों को आनुपातिक (${n(applied)} के लिए ${n(offered)}); अतिरिक्त आवेदन राशि आबंटन में समायोजित` },
    { label: 'रवि', value: `${n(raviApplied)} अंशों के लिए आवेदन किया; आबंटन राशि दी, याचना राशि नहीं दी; उसके अंश ज़ब्त किए गए` },
  ];
  const steps: ArcStep[] = [
    {
      no: 1,
      clause: 'XII.2.issue',
      kind: 'MONEY',
      answer: received.toString(),
      title: 'Application money',
      task: 'How much application money does the company receive in all?',
      hint: 'Application money is received on every share APPLIED for, not only on the shares allotted.',
      working: [`${n(applied)} shares × ₹3 = ${f(received)}`],
      hi: {
        title: 'आवेदन राशि',
        task: 'कंपनी को कुल कितनी आवेदन राशि मिलती है?',
        hint: 'आवेदन राशि हर उस अंश पर मिलती है जिसके लिए आवेदन किया गया, केवल आबंटित अंशों पर नहीं।',
        working: [`${n(applied)} अंश × ₹3 = ${f(received)}`],
      },
    },
    {
      no: 2,
      clause: 'XII.2.issue',
      kind: 'MONEY',
      answer: ravi.payable.toString(),
      title: 'Ravi’s allotment',
      task: 'How much does Ravi still have to pay on allotment after his excess application money is adjusted?',
      hint: `Shares allotted = shares applied × ${ratioTxt}. Excess application = (applied − allotted) × ₹3. Payable = allotted × ₹5 − excess.`,
      working: [
        `Allotted: ${n(raviApplied)} × ${ratio.num}/${ratio.den} = ${n(ravi.allotted)} shares`,
        `Excess application money: ${n(BigInt(raviApplied) - ravi.allotted)} × ₹3 = ${f(ravi.excessApplication)}`,
        `Payable on allotment: ${n(ravi.allotted)} × ₹5 − ${f(ravi.excessApplication)} = ${f(ravi.payable)}`,
      ],
      hi: {
        title: 'रवि का आबंटन',
        task: 'अतिरिक्त आवेदन राशि के समायोजन के बाद रवि को आबंटन पर अभी कितना देना है?',
        hint: `आबंटित अंश = आवेदित अंश × ${ratioTxt}। अतिरिक्त आवेदन राशि = (आवेदित − आबंटित) × ₹3। देय = आबंटित × ₹5 − अतिरिक्त राशि।`,
        working: [
          `आबंटित: ${n(raviApplied)} × ${ratio.num}/${ratio.den} = ${n(ravi.allotted)} अंश`,
          `अतिरिक्त आवेदन राशि: ${n(BigInt(raviApplied) - ravi.allotted)} × ₹3 = ${f(ravi.excessApplication)}`,
          `आबंटन पर देय: ${n(ravi.allotted)} × ₹5 − ${f(ravi.excessApplication)} = ${f(ravi.payable)}`,
        ],
      },
    },
    {
      no: 3,
      clause: 'XII.2.issue',
      kind: 'MONEY',
      answer: arrears.toString(),
      title: 'Calls in arrears',
      task: 'Ravi does not pay the first and final call. What is the amount of calls in arrears? (No interest is charged.)',
      hint: 'Calls in arrears = shares allotted to the defaulter × call money per share.',
      working: [`${n(shares)} shares × ₹4 = ${f(arrears)}`],
      hi: {
        title: 'बकाया याचना',
        task: 'रवि प्रथम एवं अंतिम याचना की राशि नहीं देता। बकाया याचना की राशि कितनी है? (कोई ब्याज नहीं लिया जाता।)',
        hint: 'बकाया याचना = चूककर्ता को आबंटित अंश × प्रति अंश याचना राशि।',
        working: [`${n(shares)} अंश × ₹4 = ${f(arrears)}`],
      },
    },
    {
      no: 4,
      clause: 'XII.2.forfeiture',
      kind: 'MONEY',
      answer: fo.forfeitedCredit.toString(),
      title: 'Forfeiture',
      task: 'Ravi’s shares are forfeited. How much is credited to the Share Forfeited Account?',
      hint: 'Credit the share capital money actually RECEIVED on the forfeited shares (face value part only; the premium he paid stays in Securities Premium).',
      working: [
        `Share Capital debited: ${n(shares)} × ₹10 = ${f(fo.shareCapitalDebit)}`,
        `Calls in arrears credited: ${f(fo.unpaidCredit)}`,
        `Share Forfeited credited: ${n(shares)} × ₹6 (₹3 application + ₹3 allotment) = ${f(fo.forfeitedCredit)}`,
      ],
      hi: {
        title: 'अंशों की ज़ब्ती',
        task: 'रवि के अंश ज़ब्त कर लिए गए। अंश ज़ब्ती खाते में कितनी राशि जमा की जाती है?',
        hint: 'ज़ब्त अंशों पर वास्तव में प्राप्त अंश पूँजी की राशि जमा कीजिए (केवल अंकित मूल्य का भाग; उसका दिया प्रीमियम प्रतिभूति प्रीमियम में ही रहता है)।',
        working: [
          `अंश पूँजी नाम: ${n(shares)} × ₹10 = ${f(fo.shareCapitalDebit)}`,
          `बकाया याचना जमा: ${f(fo.unpaidCredit)}`,
          `अंश ज़ब्ती जमा: ${n(shares)} × ₹6 (₹3 आवेदन + ₹3 आबंटन) = ${f(fo.forfeitedCredit)}`,
        ],
      },
    },
  ];
  return {
    id: 'shares',
    seed,
    title: ARC_INFO.shares.title,
    unit: 'XII.2',
    intro: 'Vidya Stationers Ltd invites the public to buy its shares. The issue is a hit: far more people apply than there are shares.',
    facts,
    steps,
    hi: { title: ARC_INFO.shares.hi, intro: 'विद्या स्टेशनर्स लिमिटेड जनता को अपने अंश खरीदने के लिए आमंत्रित करती है। निर्गमन सफल रहा: अंशों से कहीं अधिक लोगों ने आवेदन किया।', facts: factsHi },
  };
}

// ───────────────────────── Analysis: ratios ─────────────────────────
function ratiosArc(seed: number): Arc {
  const r = new Rng(seed * 19 + 7);
  const cl = 100_000 * r.pick([1, 2, 4]);
  const cr = r.pick([150, 175, 200, 225, 250]); // ×100
  const ca = (cl * cr) / 100;
  const qr = r.pick([75, 80, 90, 100, 110, 120].filter(q => q <= cr - 30));
  const quick = (cl * qr) / 100;
  const prepaid = r.multiple(5000, 15_000, 1000);
  const inventory = ca - quick - prepaid;
  const receivables = Math.floor((quick * 6) / 10_000) * 1000; // about 60% of the quick assets, in whole thousands
  const cash = quick - receivables;
  const sf = 100_000 * r.pick([3, 4, 5, 6]);
  const de = r.pick([25, 40, 50, 60, 75]);
  const ltd = (sf * de) / 100;
  const reserves = r.multiple(50_000, sf / 2, 10_000);
  const rfo = 100_000 * r.pick([10, 12, 15, 20]);
  const gpp = r.pick([20, 25, 30, 40]);
  const gp = (rfo * gpp) / 100;
  const c1 = currentRatio(rs(ca), rs(cl)),
    c2 = quickRatio(rs(ca), rs(inventory), rs(prepaid), rs(cl)),
    c3 = debtEquityRatio(rs(ltd), rs(sf)),
    c4 = grossProfitRatio(rs(gp), rs(rfo));
  const facts = [
    { label: 'Inventories', value: f(rs(inventory)) },
    { label: 'Trade receivables', value: f(rs(receivables)) },
    { label: 'Cash and cash equivalents', value: f(rs(cash)) },
    { label: 'Prepaid expenses', value: f(rs(prepaid)) },
    { label: 'Current liabilities', value: f(rs(cl)) },
    { label: 'Equity share capital', value: f(rs(sf - reserves)) },
    { label: 'Reserves and surplus', value: f(rs(reserves)) },
    { label: 'Long-term borrowings', value: f(rs(ltd)) },
    { label: 'Revenue from operations', value: f(rs(rfo)) },
    { label: 'Gross profit', value: f(rs(gp)) },
  ];
  const factsHi = [
    { label: 'माल-सूची', value: f(rs(inventory)) },
    { label: 'व्यापारिक प्राप्य', value: f(rs(receivables)) },
    { label: 'रोकड़ एवं रोकड़ तुल्य', value: f(rs(cash)) },
    { label: 'पूर्वदत्त व्यय', value: f(rs(prepaid)) },
    { label: 'चालू देयताएँ', value: f(rs(cl)) },
    { label: 'समता अंश पूँजी', value: f(rs(sf - reserves)) },
    { label: 'संचय एवं आधिक्य', value: f(rs(reserves)) },
    { label: 'दीर्घकालीन ऋण', value: f(rs(ltd)) },
    { label: 'प्रचालन से आगम', value: f(rs(rfo)) },
    { label: 'सकल लाभ', value: f(rs(gp)) },
  ];
  const step = (no: number, clause: string, res: RatioResult, w: Words, hi: Words): ArcStep => ({ no, clause, kind: 'RATIO', answer: ratioValue(res), ...w, hi });
  const steps: ArcStep[] = [
    step(
      1,
      'XII.3.liquidity',
      c1,
      {
        title: 'Current ratio',
        task: 'Clue 1: can the company pay its short-term debts? Find the current ratio (write it as a number, e.g. 2.5 for 2.5 : 1).',
        hint: 'Current assets = inventories + trade receivables + cash + prepaid expenses. Current ratio = current assets ÷ current liabilities.',
        working: [c1.working, c1.reading],
      },
      {
        title: 'चालू अनुपात',
        task: 'सुराग 1: क्या कंपनी अपने अल्पकालीन ऋण चुका सकती है? चालू अनुपात ज्ञात कीजिए (संख्या के रूप में लिखिए, जैसे 2.5 : 1 के लिए 2.5)।',
        hint: 'चालू संपत्तियाँ = माल-सूची + व्यापारिक प्राप्य + रोकड़ + पूर्वदत्त व्यय। चालू अनुपात = चालू संपत्तियाँ ÷ चालू देयताएँ।',
        working: [`चालू संपत्तियाँ ${f(rs(ca))} ÷ चालू देयताएँ ${f(rs(cl))} = ${ratioValue(c1)} : 1`],
      },
    ),
    step(
      2,
      'XII.3.liquidity',
      c2,
      {
        title: 'Quick ratio',
        task: 'Clue 2: what if the inventory could not be sold quickly? Find the quick (liquid) ratio.',
        hint: 'Quick assets = current assets − inventories − prepaid expenses. Quick ratio = quick assets ÷ current liabilities.',
        working: [c2.working, c2.reading],
      },
      {
        title: 'तरल अनुपात',
        task: 'सुराग 2: यदि माल-सूची जल्दी न बिके तो? तरल (शीघ्र) अनुपात ज्ञात कीजिए।',
        hint: 'तरल संपत्तियाँ = चालू संपत्तियाँ − माल-सूची − पूर्वदत्त व्यय। तरल अनुपात = तरल संपत्तियाँ ÷ चालू देयताएँ।',
        working: [`तरल संपत्तियाँ ${f(rs(quick))} ÷ चालू देयताएँ ${f(rs(cl))} = ${ratioValue(c2)} : 1`],
      },
    ),
    step(
      3,
      'XII.3.solvency',
      c3,
      {
        title: 'Debt-equity ratio',
        task: 'Clue 3: how much of the business is financed by borrowing? Find the debt-equity ratio.',
        hint: 'Debt = long-term borrowings. Equity (shareholders’ funds) = share capital + reserves and surplus. Ratio = debt ÷ equity.',
        working: [c3.working, c3.reading],
      },
      {
        title: 'ऋण-समता अनुपात',
        task: 'सुराग 3: व्यापार का कितना भाग उधार से चलता है? ऋण-समता अनुपात ज्ञात कीजिए।',
        hint: 'ऋण = दीर्घकालीन ऋण। समता (अंशधारकों की निधि) = अंश पूँजी + संचय एवं आधिक्य। अनुपात = ऋण ÷ समता।',
        working: [`दीर्घकालीन ऋण ${f(rs(ltd))} ÷ अंशधारकों की निधि ${f(rs(sf))} = ${ratioValue(c3)} : 1`],
      },
    ),
    step(
      4,
      'XII.3.profitability',
      c4,
      {
        title: 'Gross profit ratio',
        task: 'Clue 4: how much does the company earn on its trading? Find the gross profit ratio (as a percentage, e.g. 25 for 25%).',
        hint: 'Gross profit ratio = gross profit ÷ revenue from operations × 100.',
        working: [c4.working, c4.reading],
      },
      {
        title: 'सकल लाभ अनुपात',
        task: 'सुराग 4: कंपनी अपने व्यापार पर कितना कमाती है? सकल लाभ अनुपात ज्ञात कीजिए (प्रतिशत में, जैसे 25% के लिए 25)।',
        hint: 'सकल लाभ अनुपात = सकल लाभ ÷ प्रचालन से आगम × 100।',
        working: [`सकल लाभ ${f(rs(gp))} ÷ प्रचालन से आगम ${f(rs(rfo))} × 100 = ${ratioValue(c4)}%`],
      },
    ),
  ];
  return {
    id: 'ratios',
    seed,
    title: ARC_INFO.ratios.title,
    unit: 'XII.3',
    intro: 'A bank is deciding whether to lend to Kiran Traders Ltd and asks you to investigate its statements for the year. Four clues, four ratios.',
    facts,
    steps,
    hi: {
      title: ARC_INFO.ratios.hi,
      intro: 'एक बैंक तय कर रहा है कि किरण ट्रेडर्स लिमिटेड को ऋण दे या नहीं, और आपसे वर्ष के विवरणों की जाँच करने को कहता है। चार सुराग, चार अनुपात।',
      facts: factsHi,
    },
  };
}
