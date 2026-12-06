/**
 * Class XII story arcs: six short stories of four or five steps, covering every Part A/B unit of the 2026-27 syllabus.
 *   admission — Partnership "Admission drama": goodwill (super profit), premium, revaluation, new partner's capital
 *   shares    — Company "Share issue rush": application money, pro-rata allotment, calls in arrears, forfeiture
 *   ratios    — Analysis "Ratio detective": current, quick, debt-equity and gross profit ratios
 *   exit      — Partnership "A partner leaves": retirement or death (by seed parity), goodwill, gaining ratio, revaluation, amount due
 *   debentures— Company "Debenture day": issue at a discount, redeemable at a premium (terms only), interest on face value
 *   cashflow  — "Where did the cash go?": cash flow statement, indirect method only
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
  cashFlowStatement,
  currentRatio,
  debentureInterest,
  debtEquityRatio,
  exitSettlement,
  forfeit,
  goodwillAverageProfit,
  goodwillSuperProfit,
  grossProfitRatio,
  issueDebentures,
  newSharesAfterExit,
  quickRatio,
  revaluation,
  type RatioResult,
} from '../../engine/src';
import { checkAnswer } from './questions';
import { Rng } from './rng';

export type ArcId = 'admission' | 'shares' | 'ratios' | 'exit' | 'debentures' | 'cashflow';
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
/** New arcs are appended so attempt seeds of the older ones never change. */
export const ARC_IDS: readonly ArcId[] = ['admission', 'shares', 'ratios', 'exit', 'debentures', 'cashflow'];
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
  exit: {
    title: 'A partner leaves',
    hi: 'एक साझेदार की विदाई',
    unit: 'XII.1',
    blurb: 'Chetan retires (or, in some stories, dies): goodwill, gaining ratio, revaluation and the amount due to him or his executor.',
    blurbHi: 'चेतन अवकाश लेता है (या कुछ कहानियों में उसकी मृत्यु हो जाती है): ख्याति, लाभ-प्राप्ति अनुपात, पुनर्मूल्यांकन और उसे या उसके निष्पादक को देय राशि।',
  },
  debentures: {
    title: 'Debenture day',
    hi: 'ऋणपत्र दिवस',
    unit: 'XII.2',
    blurb: 'Nirmal Cycles Ltd issues debentures at a discount, redeemable at a premium: cash, discount, loss on issue and interest.',
    blurbHi: 'निर्मल साइकिल्स लिमिटेड बट्टे पर ऋणपत्र जारी करती है, जिनका शोधन प्रीमियम पर होगा: नकद, बट्टा, निर्गमन पर हानि और ब्याज।',
  },
  cashflow: {
    title: 'Where did the cash go?',
    hi: 'रोकड़ कहाँ गई?',
    unit: 'XII.4',
    blurb: 'Sunrise Foods Ltd made a profit but wants to know its cash story: operating, investing and financing activities, indirect method.',
    blurbHi: 'सनराइज़ फ़ूड्स लिमिटेड ने लाभ कमाया, पर जानना चाहती है कि रोकड़ कहाँ से आई और कहाँ गई: परिचालन, निवेश और वित्तीय गतिविधियाँ, अप्रत्यक्ष विधि।',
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
  const build: Record<ArcId, (s: number) => Arc> = { admission: admissionArc, shares: sharesArc, ratios: ratiosArc, exit: exitArc, debentures: debenturesArc, cashflow: cashFlowArc };
  return build[id](seed);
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

// ───────────────────────── Partnership: retirement or death ─────────────────────────
function exitArc(seed: number): Arc {
  const r = new Rng(seed * 23 + 11);
  const [a, b, c] = r.pick([
    [3, 2, 1],
    [2, 2, 1],
    [5, 3, 2],
  ] as const);
  const T = a + b + c;
  const avg = r.multiple(60_000, 150_000, 30_000);
  const d1 = r.multiple(0, 20_000, 10_000),
    d2 = r.multiple(0, 20_000, 10_000);
  const profits = [avg - d1, avg + d2, avg + d1 - d2];
  const years = r.pick([2, 3]);
  const up = r.multiple(30_000, 90_000, 30_000),
    down = r.multiple(3_000, 15_000, 3_000);
  const reserve = r.multiple(30_000, 90_000, 30_000);
  const caps = [r.multiple(80_000, 200_000, 10_000), r.multiple(60_000, 160_000, 10_000), r.multiple(50_000, 150_000, 10_000)];
  const death = seed % 2 === 0;
  const months = r.pick([3, 6, 9]);
  const old = { Asha: Fraction.of(a, T), Bilal: Fraction.of(b, T), Chetan: Fraction.of(c, T) };
  const goodwill = goodwillAverageProfit(rs(avg), BigInt(years));
  const reval = revaluation(
    [
      { name: 'Building', kind: 'ASSET', before: rs(400_000), after: rs(400_000 + up) },
      { name: 'Stock', kind: 'ASSET', before: rs(100_000), after: rs(100_000 - down) },
    ],
    old,
  );
  const deathProfit = death ? rs(avg).mulRatio(BigInt(c * months), BigInt(T * 12), R) : Money.ZERO;
  const ex = exitSettlement({
    oldShares: old,
    newShares: newSharesAfterExit(old, 'Chetan'),
    exiting: 'Chetan',
    capitals: { Asha: rs(caps[0]!), Bilal: rs(caps[1]!), Chetan: rs(caps[2]!) },
    goodwillOfFirm: goodwill,
    revaluation: reval.profit,
    reserves: rs(reserve),
    exitingAdjustments: deathProfit,
  });
  const ashaPays = ex.goodwillCompensation['Asha']!.neg();
  const chetanGw = ex.goodwillCompensation['Chetan']!;
  const ratio = `${a} : ${b} : ${c}`;
  const clause = death ? 'XII.1.death' : 'XII.1.retirement';
  const facts = [
    { label: 'Partners', value: `Asha, Bilal and Chetan share profits in the ratio ${ratio}` },
    { label: 'Profits of the last three years', value: profits.map(p => f(rs(p))).join(', ') },
    { label: 'Goodwill', value: `valued at ${years} years’ purchase of the average profit of the last three years` },
    { label: 'Building', value: `revalued upwards by ${f(rs(up))}` },
    { label: 'Stock', value: `reduced by ${f(rs(down))}` },
    { label: 'General Reserve', value: f(rs(reserve)) },
    { label: 'Capitals', value: `Asha ${f(rs(caps[0]!))}, Bilal ${f(rs(caps[1]!))}, Chetan ${f(rs(caps[2]!))}` },
    {
      label: 'Event',
      value: death
        ? `Chetan dies ${months} months after the last balance sheet date. His share of profit to the date of death is based on the average profit. Asha and Bilal continue in their old ratio.`
        : 'Chetan retires on the balance sheet date. Asha and Bilal continue in their old ratio.',
    },
  ];
  const factsHi = [
    { label: 'साझेदार', value: `आशा, बिलाल और चेतन ${ratio} के अनुपात में लाभ बाँटते हैं` },
    { label: 'पिछले तीन वर्षों के लाभ', value: profits.map(p => f(rs(p))).join(', ') },
    { label: 'ख्याति', value: `पिछले तीन वर्षों के औसत लाभ के ${years} वर्षों के क्रय के बराबर` },
    { label: 'भवन', value: `मूल्य ${f(rs(up))} बढ़ाया गया` },
    { label: 'स्टॉक', value: `${f(rs(down))} घटाया गया` },
    { label: 'सामान्य संचय', value: f(rs(reserve)) },
    { label: 'पूँजी', value: `आशा ${f(rs(caps[0]!))}, बिलाल ${f(rs(caps[1]!))}, चेतन ${f(rs(caps[2]!))}` },
    {
      label: 'घटना',
      value: death
        ? `अंतिम तुलन पत्र की तिथि के ${months} महीने बाद चेतन की मृत्यु हो जाती है। मृत्यु की तिथि तक उसका लाभ का हिस्सा औसत लाभ के आधार पर है। आशा और बिलाल पुराने अनुपात में जारी रखते हैं।`
        : 'चेतन तुलन पत्र की तिथि पर अवकाश ग्रहण करता है। आशा और बिलाल पुराने अनुपात में जारी रखते हैं।',
    },
  ];
  const n = (x: number) => x.toLocaleString('en-IN');
  const dueWork = [
    `Capital ${f(rs(caps[2]!))}`,
    `+ share of goodwill ${f(chetanGw)}`,
    `+ share of revaluation profit ${f(reval.partnerShare['Chetan']!)}`,
    `+ share of General Reserve ${f(rs(reserve).mulRatio(BigInt(c), BigInt(T), R))}`,
    ...(death ? [`+ profit to the date of death: ${f(rs(avg))} × ${c}/${T} × ${months}/12 = ${f(deathProfit)}`] : []),
    `= ${f(ex.amountDue)}`,
  ];
  const dueWorkHi = [
    `पूँजी ${f(rs(caps[2]!))}`,
    `+ ख्याति का हिस्सा ${f(chetanGw)}`,
    `+ पुनर्मूल्यांकन लाभ का हिस्सा ${f(reval.partnerShare['Chetan']!)}`,
    `+ सामान्य संचय का हिस्सा ${f(rs(reserve).mulRatio(BigInt(c), BigInt(T), R))}`,
    ...(death ? [`+ मृत्यु की तिथि तक लाभ: ${f(rs(avg))} × ${c}/${T} × ${months}/12 = ${f(deathProfit)}`] : []),
    `= ${f(ex.amountDue)}`,
  ];
  const steps: ArcStep[] = [
    {
      no: 1,
      clause: 'XII.1.goodwill',
      kind: 'MONEY',
      answer: goodwill.toString(),
      title: 'Goodwill of the firm',
      task: 'What is the goodwill of the firm?',
      hint: `Average profit = total of the three years ÷ 3. Goodwill = average profit × ${years}.`,
      working: [`Average profit: (${profits.map(p => n(p)).join(' + ')}) ÷ 3 = ${f(rs(avg))}`, `Goodwill: ${f(rs(avg))} × ${years} = ${f(goodwill)}`],
      hi: {
        title: 'फ़र्म की ख्याति',
        task: 'फ़र्म की ख्याति कितनी है?',
        hint: `औसत लाभ = तीनों वर्षों का योग ÷ 3। ख्याति = औसत लाभ × ${years}।`,
        working: [`औसत लाभ: (${profits.map(p => n(p)).join(' + ')}) ÷ 3 = ${f(rs(avg))}`, `ख्याति: ${f(rs(avg))} × ${years} = ${f(goodwill)}`],
      },
    },
    {
      no: 2,
      clause,
      kind: 'MONEY',
      answer: ashaPays.toString(),
      title: 'Asha pays for goodwill',
      task: `Chetan’s share of goodwill is credited to his capital. By how much is Asha’s capital account debited?`,
      hint: 'The continuing partners pay in their GAINING ratio. When they carry on in their old ratio, the gaining ratio is their old ratio.',
      working: [`Chetan’s share: ${f(goodwill)} × ${c}/${T} = ${f(chetanGw)}`, `Gaining ratio Asha : Bilal = ${a} : ${b}`, `Asha: ${f(chetanGw)} × ${a}/${a + b} = ${f(ashaPays)}`],
      hi: {
        title: 'ख्याति के लिए आशा का भुगतान',
        task: 'चेतन का ख्याति का हिस्सा उसकी पूँजी में जमा होता है। आशा के पूँजी खाते को कितनी राशि से नाम किया जाता है?',
        hint: 'शेष साझेदार अपने लाभ-प्राप्ति अनुपात में भुगतान करते हैं। पुराने अनुपात में जारी रहने पर लाभ-प्राप्ति अनुपात उनका पुराना अनुपात ही होता है।',
        working: [`चेतन का हिस्सा: ${f(goodwill)} × ${c}/${T} = ${f(chetanGw)}`, `लाभ-प्राप्ति अनुपात आशा : बिलाल = ${a} : ${b}`, `आशा: ${f(chetanGw)} × ${a}/${a + b} = ${f(ashaPays)}`],
      },
    },
    {
      no: 3,
      clause,
      kind: 'MONEY',
      answer: reval.profit.toString(),
      title: 'Revaluation',
      task: 'What is the profit on revaluation?',
      hint: 'An increase in an asset is a gain; a decrease is a loss. Profit = gains − losses.',
      working: [`Building +${f(rs(up))}, Stock −${f(rs(down))}`, `Profit on revaluation: ${f(rs(up))} − ${f(rs(down))} = ${f(reval.profit)}`],
      hi: {
        title: 'पुनर्मूल्यांकन',
        task: 'पुनर्मूल्यांकन पर लाभ कितना है?',
        hint: 'संपत्ति में वृद्धि लाभ है; कमी हानि है। लाभ = लाभ की मदें − हानि की मदें।',
        working: [`भवन +${f(rs(up))}, स्टॉक −${f(rs(down))}`, `पुनर्मूल्यांकन लाभ: ${f(rs(up))} − ${f(rs(down))} = ${f(reval.profit)}`],
      },
    },
    {
      no: 4,
      clause,
      kind: 'MONEY',
      answer: ex.amountDue.toString(),
      title: death ? 'Amount due to the executor' : 'Amount due to Chetan',
      task: death ? 'What amount is transferred to Chetan’s Executor’s Account?' : 'What amount is due to Chetan? (It is transferred to his loan account.)',
      hint: death ? 'Capital + his share of goodwill, revaluation profit and reserve + his profit to the date of death.' : 'Capital + his share of goodwill, revaluation profit and reserve.',
      working: dueWork,
      hi: {
        title: death ? 'निष्पादक को देय राशि' : 'चेतन को देय राशि',
        task: death ? 'चेतन के निष्पादक के खाते में कितनी राशि हस्तांतरित की जाती है?' : 'चेतन को कितनी राशि देय है? (यह उसके ऋण खाते में हस्तांतरित होती है।)',
        hint: death ? 'पूँजी + ख्याति, पुनर्मूल्यांकन लाभ और संचय में उसका हिस्सा + मृत्यु की तिथि तक उसका लाभ।' : 'पूँजी + ख्याति, पुनर्मूल्यांकन लाभ और संचय में उसका हिस्सा।',
        working: dueWorkHi,
      },
    },
  ];
  return {
    id: 'exit',
    seed,
    title: ARC_INFO.exit.title,
    unit: 'XII.1',
    intro: death
      ? 'Asha, Bilal and Chetan have run their firm for years. Suddenly Chetan dies. His family must be paid what is due to him.'
      : 'Asha, Bilal and Chetan have run their firm for years. Chetan decides to retire. What does the firm owe him?',
    facts,
    steps,
    hi: {
      title: ARC_INFO.exit.hi,
      intro: death
        ? 'आशा, बिलाल और चेतन वर्षों से फ़र्म चला रहे हैं। अचानक चेतन की मृत्यु हो जाती है। उसके परिवार को उसकी देय राशि चुकानी है।'
        : 'आशा, बिलाल और चेतन वर्षों से फ़र्म चला रहे हैं। चेतन अवकाश लेने का निर्णय करता है। फ़र्म पर उसका कितना बकाया है?',
      facts: factsHi,
    },
  };
}

// ───────────────────────── Company: issue of debentures ─────────────────────────
function debenturesArc(seed: number): Arc {
  const r = new Rng(seed * 29 + 7);
  const count = r.multiple(1_000, 6_000, 500);
  const disc = r.pick([5, 10]),
    prem = r.pick([5, 10]),
    rate = r.pick([8, 9, 10, 12]);
  const half = r.int(0, 1) === 1;
  const months = half ? 6 : 12;
  const d = issueDebentures({ rate: `${rate}%`, count: BigInt(count), face: rs(100), issuePrice: rs(100 - disc), redemptionPrice: rs(100 + prem) });
  const faceTotal = rs(100).mulRatio(BigInt(count), 1n, R);
  const interest = debentureInterest(faceTotal, BigInt(rate), BigInt(months));
  const n = (x: number) => x.toLocaleString('en-IN');
  const facts = [
    { label: 'Debentures issued', value: `${n(count)} ${rate}% debentures of ₹100 each` },
    { label: 'Issue price', value: `at a discount of ${disc}% (₹${100 - disc} each), the whole amount payable on application` },
    { label: 'Redemption', value: `at a premium of ${prem}% after five years (terms only: no redemption entries this year)` },
    { label: 'Date of issue', value: half ? '1 October, six months before the year ends on 31 March' : '1 April, the first day of the accounting year' },
    { label: 'Interest', value: `${rate}% per annum on the face value (ignore TDS)` },
  ];
  const factsHi = [
    { label: 'जारी ऋणपत्र', value: `₹100 वाले ${n(count)}, ${rate}% ऋणपत्र` },
    { label: 'निर्गम मूल्य', value: `${disc}% बट्टे पर (प्रत्येक ₹${100 - disc}), पूरी राशि आवेदन पर देय` },
    { label: 'शोधन', value: `पाँच वर्ष बाद ${prem}% प्रीमियम पर (केवल शर्तें: इस वर्ष शोधन की प्रविष्टि नहीं)` },
    { label: 'निर्गमन की तिथि', value: half ? '1 अक्टूबर, 31 मार्च को वर्ष समाप्त होने से छह महीने पहले' : '1 अप्रैल, लेखा वर्ष का पहला दिन' },
    { label: 'ब्याज', value: `अंकित मूल्य पर ${rate}% वार्षिक (स्रोत पर कर कटौती छोड़ दें)` },
  ];
  const steps: ArcStep[] = [
    {
      no: 1,
      clause: 'XII.2.debentures',
      kind: 'MONEY',
      answer: d.received.toString(),
      title: 'Cash received',
      task: 'How much cash does the company receive on the issue?',
      hint: 'Cash = number of debentures × issue price (face value − discount).',
      working: [`${n(count)} × ₹${100 - disc} = ${f(d.received)}`],
      hi: {
        title: 'प्राप्त नकद',
        task: 'निर्गमन पर कंपनी को कितना नकद मिलता है?',
        hint: 'नकद = ऋणपत्रों की संख्या × निर्गम मूल्य (अंकित मूल्य − बट्टा)।',
        working: [`${n(count)} × ₹${100 - disc} = ${f(d.received)}`],
      },
    },
    {
      no: 2,
      clause: 'XII.2.debentures',
      kind: 'MONEY',
      answer: d.discountOnIssue.toString(),
      title: 'Discount on issue',
      task: 'How much is debited to Discount on Issue of Debentures Account?',
      hint: 'Discount = number of debentures × discount per debenture.',
      working: [`${n(count)} × ₹${disc} = ${f(d.discountOnIssue)}`],
      hi: {
        title: 'निर्गमन पर बट्टा',
        task: 'ऋणपत्रों के निर्गमन पर बट्टा खाते में कितनी राशि नाम की जाती है?',
        hint: 'बट्टा = ऋणपत्रों की संख्या × प्रति ऋणपत्र बट्टा।',
        working: [`${n(count)} × ₹${disc} = ${f(d.discountOnIssue)}`],
      },
    },
    {
      no: 3,
      clause: 'XII.2.debentures',
      kind: 'MONEY',
      answer: d.lossOnIssue.toString(),
      title: 'Loss on issue',
      task: 'The premium payable on redemption is a liability created now. How much is debited to Loss on Issue of Debentures Account?',
      hint: 'Loss on issue = the premium payable on redemption = number of debentures × premium per debenture.',
      working: [`${n(count)} × ₹${prem} = ${f(d.lossOnIssue)}`, `Credited to Premium on Redemption of Debentures Account: ${f(d.premiumOnRedemption)}`],
      hi: {
        title: 'निर्गमन पर हानि',
        task: 'शोधन पर देय प्रीमियम अभी से एक दायित्व है। ऋणपत्रों के निर्गमन पर हानि खाते में कितनी राशि नाम की जाती है?',
        hint: 'निर्गमन पर हानि = शोधन पर देय प्रीमियम = ऋणपत्रों की संख्या × प्रति ऋणपत्र प्रीमियम।',
        working: [`${n(count)} × ₹${prem} = ${f(d.lossOnIssue)}`, `ऋणपत्रों के शोधन पर प्रीमियम खाते में जमा: ${f(d.premiumOnRedemption)}`],
      },
    },
    {
      no: 4,
      clause: 'XII.2.debentures',
      kind: 'MONEY',
      answer: interest.toString(),
      title: 'Interest for the year',
      task: 'How much interest on debentures is charged for this accounting year?',
      hint: 'Interest is on the FACE value, not on the cash received, and only for the months the debentures were outstanding.',
      working: [`${f(faceTotal)} × ${rate}% × ${months}/12 = ${f(interest)}`],
      hi: {
        title: 'वर्ष का ब्याज',
        task: 'इस लेखा वर्ष के लिए ऋणपत्रों पर कितना ब्याज लगाया जाता है?',
        hint: 'ब्याज अंकित मूल्य पर लगता है, प्राप्त नकद पर नहीं, और केवल उतने महीनों का जितने समय ऋणपत्र बकाया रहे।',
        working: [`${f(faceTotal)} × ${rate}% × ${months}/12 = ${f(interest)}`],
      },
    },
  ];
  return {
    id: 'debentures',
    seed,
    title: ARC_INFO.debentures.title,
    unit: 'XII.2',
    intro: 'Nirmal Cycles Ltd needs money for a new factory and borrows it from the public by issuing debentures.',
    facts,
    steps,
    hi: { title: ARC_INFO.debentures.hi, intro: 'निर्मल साइकिल्स लिमिटेड को नए कारखाने के लिए धन चाहिए। वह ऋणपत्र जारी करके जनता से उधार लेती है।', facts: factsHi },
  };
}

// ───────────────────────── Cash flow statement (indirect method) ─────────────────────────
function cashFlowArc(seed: number): Arc {
  const r = new Rng(seed * 31 + 3);
  const npbt = r.multiple(200_000, 500_000, 10_000),
    dep = r.multiple(20_000, 80_000, 5_000),
    int = r.multiple(5_000, 30_000, 1_000),
    divIn = r.multiple(2_000, 15_000, 1_000);
  const recUp = r.multiple(10_000, 60_000, 5_000),
    invDown = r.multiple(5_000, 40_000, 5_000),
    payUp = r.multiple(5_000, 50_000, 5_000),
    tax = r.multiple(30_000, 120_000, 5_000);
  const mach = r.multiple(100_000, 400_000, 10_000),
    sold = r.multiple(10_000, 60_000, 5_000);
  const shares = r.multiple(250_000, 450_000, 50_000),
    loanRepaid = r.multiple(20_000, 100_000, 10_000),
    divPaid = r.multiple(20_000, 80_000, 10_000);
  const it = (label: string, x: number) => ({ label, amount: rs(x) });
  const base = {
    netProfitBeforeTaxAndExtraordinary: rs(npbt),
    adjustments: [it('Depreciation', dep), it('Interest on debentures', int), it('Dividend received', -divIn)],
    workingCapitalChanges: [it('Increase in trade receivables', -recUp), it('Decrease in inventories', invDown), it('Increase in trade payables', payUp)],
    taxPaid: rs(tax),
    investing: [it('Purchase of machinery', -mach), it('Sale of machinery', sold), it('Dividend received', divIn)],
    financing: [it('Issue of equity shares', shares), it('Repayment of long-term loan', -loanRepaid), it('Interest paid on debentures', -int), it('Dividend paid', -divPaid)],
  };
  const first = cashFlowStatement({ ...base, openingCashEquivalents: Money.ZERO });
  const minOpen = Math.max(30_000, Math.ceil((-Number(first.netChange.paise / 100n) + 20_000) / 10_000) * 10_000);
  const opening = Math.max(minOpen, r.multiple(30_000, 120_000, 10_000));
  const cf = cashFlowStatement({ ...base, openingCashEquivalents: rs(opening) });
  const used = cf.cashFromInvesting.neg();
  const facts = [
    { label: 'Net profit before tax', value: f(rs(npbt)) },
    { label: 'Depreciation charged', value: f(rs(dep)) },
    { label: 'Interest on debentures', value: `${f(rs(int))} (charged and paid)` },
    { label: 'Dividend received', value: `${f(rs(divIn))} on non-current investments` },
    { label: 'Trade receivables', value: `increased by ${f(rs(recUp))}` },
    { label: 'Inventories', value: `decreased by ${f(rs(invDown))}` },
    { label: 'Trade payables', value: `increased by ${f(rs(payUp))}` },
    { label: 'Income tax paid', value: f(rs(tax)) },
    { label: 'Machinery', value: `bought for ${f(rs(mach))}; old machinery sold at its book value of ${f(rs(sold))}` },
    { label: 'Equity shares issued', value: f(rs(shares)) },
    { label: 'Long-term loan repaid', value: f(rs(loanRepaid)) },
    { label: 'Dividend paid', value: f(rs(divPaid)) },
    { label: 'Cash and cash equivalents at the start', value: f(rs(opening)) },
  ];
  const factsHi = [
    { label: 'कर से पूर्व शुद्ध लाभ', value: f(rs(npbt)) },
    { label: 'लगाया गया मूल्यह्रास', value: f(rs(dep)) },
    { label: 'ऋणपत्रों पर ब्याज', value: `${f(rs(int))} (लगाया और चुकाया गया)` },
    { label: 'प्राप्त लाभांश', value: `गैर-चालू निवेशों पर ${f(rs(divIn))}` },
    { label: 'व्यापारिक प्राप्य', value: `${f(rs(recUp))} बढ़े` },
    { label: 'माल-सूची', value: `${f(rs(invDown))} घटी` },
    { label: 'व्यापारिक देय', value: `${f(rs(payUp))} बढ़े` },
    { label: 'चुकाया गया आयकर', value: f(rs(tax)) },
    { label: 'मशीनरी', value: `${f(rs(mach))} में खरीदी; पुरानी मशीनरी ${f(rs(sold))} के पुस्तक मूल्य पर बेची` },
    { label: 'जारी समता अंश', value: f(rs(shares)) },
    { label: 'चुकाया गया दीर्घकालीन ऋण', value: f(rs(loanRepaid)) },
    { label: 'दिया गया लाभांश', value: f(rs(divPaid)) },
    { label: 'आरंभ में रोकड़ एवं रोकड़ तुल्य', value: f(rs(opening)) },
  ];
  const clause = 'XII.4.preparation';
  const steps: ArcStep[] = [
    {
      no: 1,
      clause,
      kind: 'MONEY',
      answer: cf.operatingProfitBeforeWorkingCapital.toString(),
      title: 'Operating profit before working capital changes',
      task: 'Start from net profit before tax. What is the operating profit before working capital changes?',
      hint: 'Add back non-cash items and finance costs (depreciation, interest on debentures); deduct non-operating income (dividend received).',
      working: [`${f(rs(npbt))} + ${f(rs(dep))} + ${f(rs(int))} − ${f(rs(divIn))} = ${f(cf.operatingProfitBeforeWorkingCapital)}`],
      hi: {
        title: 'कार्यशील पूँजी परिवर्तन से पूर्व परिचालन लाभ',
        task: 'कर से पूर्व शुद्ध लाभ से शुरू कीजिए। कार्यशील पूँजी में परिवर्तन से पूर्व परिचालन लाभ कितना है?',
        hint: 'गैर-नकद मदें और वित्तीय लागतें (मूल्यह्रास, ऋणपत्रों पर ब्याज) जोड़िए; गैर-परिचालन आय (प्राप्त लाभांश) घटाइए।',
        working: [`${f(rs(npbt))} + ${f(rs(dep))} + ${f(rs(int))} − ${f(rs(divIn))} = ${f(cf.operatingProfitBeforeWorkingCapital)}`],
      },
    },
    {
      no: 2,
      clause,
      kind: 'MONEY',
      answer: cf.cashFromOperating.toString(),
      title: 'Cash from operating activities',
      task: 'What is the net cash from operating activities?',
      hint: 'An increase in a current asset uses cash (deduct); a decrease releases cash (add); an increase in a current liability adds cash. Then deduct the tax paid.',
      working: [
        `${f(cf.operatingProfitBeforeWorkingCapital)} − ${f(rs(recUp))} + ${f(rs(invDown))} + ${f(rs(payUp))} = ${f(cf.cashGeneratedFromOperations)} (cash generated from operations)`,
        `${f(cf.cashGeneratedFromOperations)} − tax ${f(rs(tax))} = ${f(cf.cashFromOperating)}`,
      ],
      hi: {
        title: 'परिचालन गतिविधियों से रोकड़',
        task: 'परिचालन गतिविधियों से शुद्ध रोकड़ कितनी है?',
        hint: 'चालू संपत्ति में वृद्धि रोकड़ घटाती है (घटाइए); कमी रोकड़ देती है (जोड़िए); चालू दायित्व में वृद्धि रोकड़ बढ़ाती है। फिर चुकाया गया कर घटाइए।',
        working: [
          `${f(cf.operatingProfitBeforeWorkingCapital)} − ${f(rs(recUp))} + ${f(rs(invDown))} + ${f(rs(payUp))} = ${f(cf.cashGeneratedFromOperations)} (परिचालन से उत्पन्न रोकड़)`,
          `${f(cf.cashGeneratedFromOperations)} − कर ${f(rs(tax))} = ${f(cf.cashFromOperating)}`,
        ],
      },
    },
    {
      no: 3,
      clause,
      kind: 'MONEY',
      answer: used.toString(),
      title: 'Cash used in investing activities',
      task: 'How much net cash is USED in investing activities? (Write the amount without a minus sign.)',
      hint: 'Buying machinery is an outflow; selling machinery and dividend received on investments are inflows.',
      working: [`${f(rs(mach))} − ${f(rs(sold))} − ${f(rs(divIn))} = ${f(used)} used`],
      hi: {
        title: 'निवेश गतिविधियों में प्रयुक्त रोकड़',
        task: 'निवेश गतिविधियों में कितनी शुद्ध रोकड़ प्रयुक्त हुई? (राशि बिना ऋण चिह्न के लिखिए।)',
        hint: 'मशीनरी खरीदना बहिर्वाह है; मशीनरी बेचना और निवेशों पर प्राप्त लाभांश अंतर्वाह हैं।',
        working: [`${f(rs(mach))} − ${f(rs(sold))} − ${f(rs(divIn))} = ${f(used)} प्रयुक्त`],
      },
    },
    {
      no: 4,
      clause,
      kind: 'MONEY',
      answer: cf.cashFromFinancing.toString(),
      title: 'Cash from financing activities',
      task: 'What is the net cash from financing activities?',
      hint: 'Shares issued bring cash in; repaying the loan, paying interest on debentures and paying dividend take cash out.',
      working: [`${f(rs(shares))} − ${f(rs(loanRepaid))} − ${f(rs(int))} − ${f(rs(divPaid))} = ${f(cf.cashFromFinancing)}`],
      hi: {
        title: 'वित्तीय गतिविधियों से रोकड़',
        task: 'वित्तीय गतिविधियों से शुद्ध रोकड़ कितनी है?',
        hint: 'जारी अंश रोकड़ लाते हैं; ऋण चुकाना, ऋणपत्रों पर ब्याज देना और लाभांश देना रोकड़ घटाते हैं।',
        working: [`${f(rs(shares))} − ${f(rs(loanRepaid))} − ${f(rs(int))} − ${f(rs(divPaid))} = ${f(cf.cashFromFinancing)}`],
      },
    },
    {
      no: 5,
      clause,
      kind: 'MONEY',
      answer: cf.closing.toString(),
      title: 'Closing cash and cash equivalents',
      task: 'What are the cash and cash equivalents at the end of the year?',
      hint: 'Closing = opening + operating − investing (used) + financing.',
      working: [`${f(rs(opening))} + ${f(cf.cashFromOperating)} − ${f(used)} + ${f(cf.cashFromFinancing)} = ${f(cf.closing)}`],
      hi: {
        title: 'अंत में रोकड़ एवं रोकड़ तुल्य',
        task: 'वर्ष के अंत में रोकड़ एवं रोकड़ तुल्य कितने हैं?',
        hint: 'अंतिम = आरंभिक + परिचालन − निवेश (प्रयुक्त) + वित्तीय।',
        working: [`${f(rs(opening))} + ${f(cf.cashFromOperating)} − ${f(used)} + ${f(cf.cashFromFinancing)} = ${f(cf.closing)}`],
      },
    },
  ];
  return {
    id: 'cashflow',
    seed,
    title: ARC_INFO.cashflow.title,
    unit: 'XII.4',
    intro: 'Sunrise Foods Ltd made a good profit, yet the owners ask: where did the cash actually come from, and where did it go? Prepare the cash flow statement by the indirect method.',
    facts,
    steps,
    hi: {
      title: ARC_INFO.cashflow.hi,
      intro: 'सनराइज़ फ़ूड्स लिमिटेड ने अच्छा लाभ कमाया, फिर भी मालिक पूछते हैं: रोकड़ वास्तव में कहाँ से आई और कहाँ गई? अप्रत्यक्ष विधि से रोकड़ प्रवाह विवरण बनाइए।',
      facts: factsHi,
    },
  };
}
