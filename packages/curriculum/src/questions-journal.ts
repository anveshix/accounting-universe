/**
 * Journal and ledger questions (जर्नल और खाता प्रश्न), Class XII first. Each part is answered line by line (account, Dr/Cr, amount)
 * and earns step marks (see journal-answer.ts). Every amount comes from the engine or from whole-rupee Money arithmetic,
 * never a float. Oracles: test/questions-journal.test.ts. Not reviewed by a subject teacher (D11).
 */
import { Fraction, Money, allocate, forfeit, gainingRatioOnExit, interestPA, issueDebentures, issueShares } from '../../engine/src';
import type { Gen, Part } from './questions';
import { entryPart, type JLine } from './journal-answer';

const M = (n: number | bigint) => Money.rupees(n),
  R = (m: Money) => m.format().replace(/\.00$/, '');

/** Hindi names for the accounts these questions use (draft, D10). */
const HI: Record<string, string> = {
  'Bank A/c': 'बैंक खाता',
  'Cash A/c': 'रोकड़ खाता',
  'Share Application A/c': 'अंश आवेदन खाता',
  'Share Capital A/c': 'अंश पूँजी खाता',
  'Share Allotment A/c': 'अंश आबंटन खाता',
  'Share First and Final Call A/c': 'अंश प्रथम एवं अंतिम याचना खाता',
  'Securities Premium A/c': 'प्रतिभूति प्रीमियम खाता',
  'Share Forfeited A/c': 'अंश जब्ती खाता',
  'Calls in Arrears A/c': 'बकाया याचना खाता',
  'Debenture Application & Allotment A/c': 'ऋणपत्र आवेदन एवं आबंटन खाता',
  'Discount on Issue of Debentures A/c': 'ऋणपत्र निर्गमन पर बट्टा खाता',
  'Loss on Issue of Debentures A/c': 'ऋणपत्र निर्गमन पर हानि खाता',
  'Premium on Redemption of Debentures A/c': 'ऋणपत्र शोधन पर प्रीमियम खाता',
  'Premium for Goodwill A/c': 'ख्याति हेतु प्रीमियम खाता',
  'Interest on Capital A/c': 'पूँजी पर ब्याज खाता',
  'Profit and Loss Appropriation A/c': 'लाभ-हानि विनियोजन खाता',
  'Revaluation A/c': 'पुनर्मूल्यांकन खाता',
  'Stock A/c': 'स्टॉक खाता',
  'Machinery A/c': 'मशीनरी खाता',
  'Building A/c': 'भवन खाता',
  'Provision for Doubtful Debts A/c': 'संदिग्ध ऋण प्रावधान खाता',
};
/** Other names the board accepts for the same account. */
const ALSO: Record<string, readonly string[]> = {
  'Bank A/c': ['Cash A/c'],
  'Cash A/c': ['Bank A/c'],
  'Share Forfeited A/c': ['Share Forfeiture A/c', 'Forfeited Shares A/c'],
  'Premium for Goodwill A/c': ['Goodwill Premium A/c', 'Premium A/c'],
  'Share First and Final Call A/c': ['First and Final Call A/c', 'Share First & Final Call A/c'],
  'Debenture Application & Allotment A/c': ['Debenture Application and Allotment A/c'],
  'Profit and Loss Appropriation A/c': ['P&L Appropriation A/c', 'Profit & Loss Appropriation A/c'],
  'Provision for Doubtful Debts A/c': ['Provision for Bad Debts A/c'],
  'Interest on Capital A/c': ['Interest on Capitals A/c'],
};
const PEOPLE: readonly (readonly [string, string])[] = [
  ['Asha', 'आशा'],
  ['Bina', 'बीना'],
  ['Chetan', 'चेतन'],
  ['Deepak', 'दीपक'],
  ['Esha', 'ईशा'],
];
const capital = (p: readonly [string, string]) => `${p[0]}'s Capital A/c`;
const current = (p: readonly [string, string]) => `${p[0]}'s Current A/c`;
const HI_PERSON: Record<string, string> = Object.fromEntries(
  PEOPLE.flatMap(([en, hi]) => [
    [`${en}'s Capital A/c`, `${hi} का पूँजी खाता`],
    [`${en}'s Current A/c`, `${hi} का चालू खाता`],
  ]),
);
const hiOf = (account: string) => HI[account] ?? HI_PERSON[account] ?? (/^\d+% Debentures A\/c$/.test(account) ? `${account.split(' ')[0]} ऋणपत्र खाता` : undefined);

/** One expected line, with its Hindi name and accepted other names filled in. */
function line(account: string, side: 'DR' | 'CR', amount: Money): JLine {
  const hi = hiOf(account),
    also = ALSO[account];
  return { account, side, amount: amount.toString(), ...(hi ? { hi } : {}), ...(also ? { also } : {}) };
}
const dr = (a: string, m: Money) => line(a, 'DR', m);
const cr = (a: string, m: Money) => line(a, 'CR', m);
const HINT_JOURNAL = [
  'Ask of each account: is it a person, a thing, or a gain or loss? Then apply the rule for debit and credit.',
  'Debit total must equal credit total. Narration is not marked here.',
];
const HINT_JOURNAL_HI = [
  'हर खाते के लिए सोचिए: यह व्यक्ति, वस्तु या लाभ-हानि का खाता है? फिर नाम (Dr) और जमा (Cr) का नियम लगाइए।',
  'नाम पक्ष का योग जमा पक्ष के योग के बराबर होना चाहिए। यहाँ विवरण (narration) पर अंक नहीं हैं।',
];
const accountsIn = (...entries: (readonly JLine[])[]) => [...new Set(entries.flat().flatMap(l => [l.account, ...(l.also ?? [])]))].sort();
const listEn = (lines: readonly JLine[]) => lines.map(l => `${l.side === 'DR' ? 'Dr' : 'Cr'} ${l.account} ${R(Money.parse(l.amount))}`).join('; ');
const listHi = (lines: readonly JLine[]) => lines.map(l => `${l.side === 'DR' ? 'नाम' : 'जमा'} ${l.hi ?? l.account} ${R(Money.parse(l.amount))}`).join('; ');

function exact<T>(build: () => T | null): T {
  for (let i = 0; i < 500; i++) {
    const v = build();
    if (v) return v;
  }
  throw new Error('journal: could not build an exact problem');
}

const RATIOS: readonly (readonly [number, number])[] = [
  [3, 2],
  [2, 1],
  [1, 1],
  [5, 3],
  [3, 1],
  [4, 1],
];

const GENS: Gen[] = [
  // ───────────── Admission: premium for goodwill brought in cash (3 marks) ─────────────
  {
    skill: 'je-adm-premium',
    clause: 'XII.1.admission',
    title: 'Journal: premium for goodwill brought in by a new partner',
    typology: 'AP',
    make: r => {
      const [a, b] = r.pick(RATIOS);
      const den = r.pick([4, 5]);
      const goodwill = r.multiple(60000, 300000, 10000 * (a + b) * den);
      const premium = M(goodwill).mulRatio(1n, BigInt(den), 'HALF_UP');
      const [pa, pb] = allocate(premium, Fraction.fromRatio([a, b]));
      const [A, B, C] = [PEOPLE[0]!, PEOPLE[1]!, PEOPLE[2]!];
      const e1 = [dr('Cash A/c', premium), cr('Premium for Goodwill A/c', premium)];
      const e2 = [dr('Premium for Goodwill A/c', premium), cr(capital(A), pa!), cr(capital(B), pb!)];
      const accounts = accountsIn(e1, e2);
      const parts: Part[] = [entryPart('(i) Premium brought in cash', 'JOURNAL', e1, 1, { accounts }), entryPart('(ii) Premium shared by the old partners', 'JOURNAL', e2, 2, { accounts })];
      return {
        stem: `${A[0]} and ${B[0]} are partners sharing profits in the ratio ${a} : ${b}. They admit ${C[0]} for 1/${den} share in future profits. The firm's goodwill is valued at ${R(M(goodwill))}. ${C[0]} brings his share of goodwill in cash. Pass the journal entries (i) for the cash brought in and (ii) for sharing it between the old partners.`,
        parts,
        hints: [`${C[0]}'s share of goodwill = goodwill × his share.`, 'The old partners sacrifice in their old ratio here, so the premium is shared in the old ratio.', ...HINT_JOURNAL],
        working: [
          `Premium = ${R(M(goodwill))} × 1/${den} = ${R(premium)}`,
          `Sacrificing ratio = old ratio ${a} : ${b}`,
          `${A[0]} gets ${R(pa!)} and ${B[0]} gets ${R(pb!)}`,
          `(i) ${listEn(e1)}`,
          `(ii) ${listEn(e2)}`,
        ],
        distractors: [],
        hi: {
          stem: `${A[1]} और ${B[1]} ${a} : ${b} के अनुपात में लाभ बाँटने वाले साझेदार हैं। वे ${C[1]} को भविष्य के लाभ में 1/${den} भाग के लिए प्रवेश देते हैं। फर्म की ख्याति (goodwill) ${R(M(goodwill))} आँकी गई है। ${C[1]} अपनी ख्याति का भाग नकद लाता है। (i) नकद लाने की और (ii) उसे पुराने साझेदारों में बाँटने की रोज़नामचा प्रविष्टियाँ (journal entries) कीजिए।`,
          parts: ['(i) नकद लाया गया प्रीमियम', '(ii) पुराने साझेदारों में प्रीमियम का बँटवारा'],
          hints: [`${C[1]} का ख्याति भाग = ख्याति × उसका भाग।`, 'यहाँ पुराने साझेदार पुराने अनुपात में त्याग करते हैं, इसलिए प्रीमियम पुराने अनुपात में बँटेगा।', ...HINT_JOURNAL_HI],
          working: [
            `प्रीमियम = ${R(M(goodwill))} × 1/${den} = ${R(premium)}`,
            `त्याग अनुपात = पुराना अनुपात ${a} : ${b}`,
            `${A[1]} को ${R(pa!)} और ${B[1]} को ${R(pb!)}`,
            `(i) ${listHi(e1)}`,
            `(ii) ${listHi(e2)}`,
          ],
        },
      };
    },
  },
  // ───────────── Issue of shares at a premium: application and allotment (4 marks) ─────────────
  {
    skill: 'je-share-allot',
    clause: 'XII.2.issue',
    title: 'Journal: application and allotment of shares issued at a premium',
    typology: 'AP',
    make: r => {
      const n = r.multiple(10000, 50000, 5000);
      const app = r.pick([2, 3, 4]),
        prem = r.pick([1, 2, 3]),
        allotFace = r.pick([3, 4, 5]),
        call = 10 - app - allotFace;
      const res = issueShares({
        company: 'Company',
        faceValue: M(10),
        instalments: [
          { name: 'Application', face: M(app), premium: Money.ZERO },
          { name: 'Allotment', face: M(allotFace), premium: M(prem) },
          { name: 'First and Final Call', face: M(call), premium: Money.ZERO },
        ],
        offered: BigInt(n),
        categories: [{ label: 'All', applied: BigInt(n), treatment: 'FULL' }],
      });
      const conv = (k: number) => res.entries[k]!.lines.map(l => line(l.account, l.side, l.amount));
      const [e1, e2, e3] = [conv(0), conv(1), conv(2)];
      const accounts = accountsIn(e1, e2, e3);
      return {
        stem: `A company issued ${n} equity shares of ₹10 each at a premium of ₹${prem} per share, payable ₹${app} on application, ₹${allotFace + prem} on allotment (including the premium) and ₹${call} on first and final call. All the shares were applied for and allotted. Pass the journal entries for (i) application money received, (ii) application money transferred, and (iii) allotment money due.`,
        parts: [
          entryPart('(i) Application money received', 'JOURNAL', e1, 1, { accounts }),
          entryPart('(ii) Application money transferred', 'JOURNAL', e2, 1, { accounts }),
          entryPart('(iii) Allotment money due', 'JOURNAL', e3, 2, { accounts }),
        ],
        hints: [
          'Money received goes to the Bank A/c first, and to the Share Application A/c on the credit side.',
          'The premium is not share capital: it is credited to the Securities Premium A/c when it falls due.',
          ...HINT_JOURNAL,
        ],
        working: [
          `(i) ${n} × ₹${app} = ${R(M(n * app))}: ${listEn(e1)}`,
          `(ii) ${listEn(e2)}`,
          `(iii) ${n} × ₹${allotFace} = ${R(M(n * allotFace))} capital and ${n} × ₹${prem} = ${R(M(n * prem))} premium: ${listEn(e3)}`,
        ],
        distractors: [],
        hi: {
          stem: `एक कंपनी ने ₹10 वाले ${n} समता अंश ₹${prem} प्रति अंश प्रीमियम पर जारी किए, जो आवेदन पर ₹${app}, आबंटन पर ₹${allotFace + prem} (प्रीमियम सहित) और प्रथम एवं अंतिम याचना पर ₹${call} देय थे। सभी अंशों के लिए आवेदन आए और सब आबंटित हुए। (i) आवेदन राशि प्राप्ति, (ii) आवेदन राशि का हस्तांतरण और (iii) आबंटन राशि देय होने की रोज़नामचा प्रविष्टियाँ कीजिए।`,
          parts: ['(i) आवेदन राशि प्राप्त', '(ii) आवेदन राशि का हस्तांतरण', '(iii) आबंटन राशि देय'],
          hints: ['प्राप्त राशि पहले बैंक खाते में नाम होती है और अंश आवेदन खाते में जमा।', 'प्रीमियम अंश पूँजी नहीं है: देय होने पर इसे प्रतिभूति प्रीमियम खाते में जमा करते हैं।', ...HINT_JOURNAL_HI],
          working: [`(i) ${n} × ₹${app} = ${R(M(n * app))}: ${listHi(e1)}`, `(ii) ${listHi(e2)}`, `(iii) पूँजी ${R(M(n * allotFace))} और प्रीमियम ${R(M(n * prem))}: ${listHi(e3)}`],
        },
      };
    },
  },
  // ───────────── Forfeiture of shares (3 marks) ─────────────
  {
    skill: 'je-forfeit',
    clause: 'XII.2.forfeiture',
    title: 'Journal: forfeiture of shares issued at a premium',
    typology: 'AP',
    make: r => {
      const s = r.multiple(100, 900, 100);
      const app = r.pick([2, 3]),
        allotFace = r.pick([3, 4, 5]),
        prem = r.pick([1, 2]),
        call = 10 - app - allotFace;
      const missedAllotment = r.int(0, 1) === 1;
      const called = [
        { name: 'Application', face: M(app), premium: Money.ZERO },
        { name: 'Allotment', face: M(allotFace), premium: M(prem) },
        { name: 'First and Final Call', face: M(call), premium: Money.ZERO },
      ];
      const received = [M(s * app), missedAllotment ? Money.ZERO : M(s * (allotFace + prem)), Money.ZERO];
      const f = forfeit({ shares: BigInt(s), called, receivedByInstalment: received });
      const unpaidAllot = missedAllotment ? M(s * (allotFace + prem)) : Money.ZERO,
        unpaidCall = M(s * call);
      const main = [
        dr('Share Capital A/c', f.shareCapitalDebit),
        ...(f.securitiesPremiumDebit.isPositive() ? [dr('Securities Premium A/c', f.securitiesPremiumDebit)] : []),
        ...(unpaidAllot.isPositive() ? [cr('Share Allotment A/c', unpaidAllot)] : []),
        cr('Share First and Final Call A/c', unpaidCall),
        cr('Share Forfeited A/c', f.forfeitedCredit),
      ];
      const arrears = [...main.filter(l => !/Allotment|Call/.test(l.account)), cr('Calls in Arrears A/c', f.unpaidCredit)];
      const accounts = accountsIn(main, arrears);
      const what = missedAllotment ? 'the allotment money and the first and final call' : 'the first and final call';
      const whatHi = missedAllotment ? 'आबंटन राशि और प्रथम एवं अंतिम याचना' : 'प्रथम एवं अंतिम याचना';
      return {
        stem: `A company issued shares of ₹10 each at a premium of ₹${prem}, payable ₹${app} on application, ₹${allotFace + prem} on allotment (including the premium) and ₹${call} on first and final call. A shareholder holding ${s} shares did not pay ${what}. His shares were forfeited after the call. Pass the journal entry for the forfeiture.`,
        parts: [entryPart('Forfeiture entry', 'JOURNAL', main, 3, { alts: [arrears], accounts })],
        hints: [
          'Debit Share Capital with the amount CALLED UP on the forfeited shares (face value only).',
          'Debit Securities Premium only for premium that was NOT received. Credit the unpaid instalments, and the money received to Share Forfeited.',
          ...HINT_JOURNAL,
        ],
        working: [
          `Share Capital called up = ${s} × ₹10 = ${R(f.shareCapitalDebit)}`,
          f.securitiesPremiumDebit.isPositive()
            ? `Premium not received = ${s} × ₹${prem} = ${R(f.securitiesPremiumDebit)}`
            : 'The premium was received with allotment, so Securities Premium is not touched.',
          `Unpaid = ${R(f.unpaidCredit)}; money received = ${R(f.forfeitedCredit)} goes to Share Forfeited`,
          listEn(main),
        ],
        distractors: [],
        hi: {
          stem: `एक कंपनी ने ₹10 वाले अंश ₹${prem} प्रीमियम पर जारी किए, जो आवेदन पर ₹${app}, आबंटन पर ₹${allotFace + prem} (प्रीमियम सहित) और प्रथम एवं अंतिम याचना पर ₹${call} देय थे। ${s} अंश रखने वाले एक अंशधारक ने ${whatHi} नहीं चुकाई। याचना के बाद उसके अंश जब्त (forfeit) कर लिए गए। जब्ती की रोज़नामचा प्रविष्टि कीजिए।`,
          parts: ['जब्ती की प्रविष्टि'],
          hints: [
            'जब्त अंशों पर जितनी राशि मांगी गई (केवल अंकित मूल्य), उससे अंश पूँजी खाता नाम कीजिए।',
            'प्रतिभूति प्रीमियम केवल तब नाम होगा जब प्रीमियम प्राप्त नहीं हुआ। न चुकाई किश्तें जमा करें, और प्राप्त राशि अंश जब्ती खाते में जमा।',
            ...HINT_JOURNAL_HI,
          ],
          working: [
            `मांगी गई अंश पूँजी = ${s} × ₹10 = ${R(f.shareCapitalDebit)}`,
            f.securitiesPremiumDebit.isPositive() ? `प्राप्त न हुआ प्रीमियम = ${s} × ₹${prem} = ${R(f.securitiesPremiumDebit)}` : 'प्रीमियम आबंटन के साथ मिल चुका था, इसलिए प्रतिभूति प्रीमियम खाता नहीं छुआ जाएगा।',
            `न चुकाई राशि = ${R(f.unpaidCredit)}; प्राप्त राशि ${R(f.forfeitedCredit)} अंश जब्ती खाते में`,
            listHi(main),
          ],
        },
      };
    },
  },
  // ───────────── Issue of debentures at a discount, redeemable at a premium (3 marks) ─────────────
  {
    skill: 'je-deb-issue',
    clause: 'XII.2.debentures',
    title: 'Journal: debentures issued at a discount and redeemable at a premium',
    typology: 'AP',
    make: r => {
      const count = r.multiple(500, 5000, 100);
      const disc = r.pick([5, 10]),
        redPrem = r.pick([5, 10]),
        rate = r.pick([8, 9, 10, 12]);
      const res = issueDebentures({ rate: `${rate}%`, count: BigInt(count), face: M(100), issuePrice: M(100 - disc), redemptionPrice: M(100 + redPrem) });
      const deb = `${rate}% Debentures A/c`;
      const e1 = res.entries[0]!.lines.map(l => line(l.account, l.side, l.amount));
      const separate = res.entries[1]!.lines.map(l => line(l.account, l.side, l.amount));
      const loss = res.discountOnIssue.add(res.lossOnIssue);
      const combined = [
        dr('Debenture Application & Allotment A/c', res.received),
        dr('Loss on Issue of Debentures A/c', loss),
        cr(deb, M(count * 100)),
        cr('Premium on Redemption of Debentures A/c', res.premiumOnRedemption),
      ];
      const accounts = accountsIn(e1, combined, separate);
      return {
        stem: `A company issued ${count} ${rate}% debentures of ₹100 each at a discount of ${disc}%, redeemable at a premium of ${redPrem}%. The whole amount was payable on application, and all the debentures were applied for and allotted. Pass the journal entries for (i) application money received and (ii) allotment of the debentures.`,
        parts: [entryPart('(i) Application money received', 'JOURNAL', e1, 1, { accounts }), entryPart('(ii) Allotment of debentures', 'JOURNAL', combined, 2, { alts: [separate], accounts })],
        hints: [
          'The debentures account is always credited with the FACE value.',
          'The discount now and the premium payable later are both a loss on issue; the premium on redemption is a liability credited now.',
          ...HINT_JOURNAL,
        ],
        working: [
          `Received = ${count} × ₹${100 - disc} = ${R(res.received)}`,
          `Face value = ${count} × ₹100 = ${R(M(count * 100))}`,
          `Loss on issue = discount ${R(res.discountOnIssue)} + premium on redemption ${R(res.premiumOnRedemption)} = ${R(loss)}`,
          `(i) ${listEn(e1)}`,
          `(ii) ${listEn(combined)}`,
          'A separate Discount on Issue line and a Loss on Issue line for the premium on redemption is also correct.',
        ],
        distractors: [],
        hi: {
          stem: `एक कंपनी ने ₹100 वाले ${count} ${rate}% ऋणपत्र (debentures) ${disc}% बट्टे पर जारी किए, जिनका शोधन ${redPrem}% प्रीमियम पर होगा। पूरी राशि आवेदन पर देय थी और सभी ऋणपत्र आबंटित हुए। (i) आवेदन राशि प्राप्ति और (ii) ऋणपत्रों के आबंटन की रोज़नामचा प्रविष्टियाँ कीजिए।`,
          parts: ['(i) आवेदन राशि प्राप्त', '(ii) ऋणपत्रों का आबंटन'],
          hints: ['ऋणपत्र खाता सदा अंकित मूल्य से जमा होता है।', 'अभी का बट्टा और बाद में देय प्रीमियम, दोनों निर्गमन पर हानि हैं; शोधन पर प्रीमियम एक देयता है जो अभी जमा होती है।', ...HINT_JOURNAL_HI],
          working: [
            `प्राप्त राशि = ${count} × ₹${100 - disc} = ${R(res.received)}`,
            `अंकित मूल्य = ${count} × ₹100 = ${R(M(count * 100))}`,
            `निर्गमन पर हानि = बट्टा ${R(res.discountOnIssue)} + शोधन पर प्रीमियम ${R(res.premiumOnRedemption)} = ${R(loss)}`,
            `(i) ${listHi(e1)}`,
            `(ii) ${listHi(combined)}`,
            'बट्टे की अलग पंक्ति और शोधन प्रीमियम के लिए हानि की पंक्ति लिखना भी सही है।',
          ],
        },
      };
    },
  },
  // ───────────── Retirement: goodwill adjusted through capital accounts (2 marks) ─────────────
  {
    skill: 'je-retire-goodwill',
    clause: 'XII.1.retirement',
    title: "Journal: retiring partner's share of goodwill through capital accounts",
    typology: 'AP',
    make: r =>
      exact(() => {
        const old: [number, number, number] = r.pick([
          [3, 2, 1],
          [2, 2, 1],
          [4, 3, 3],
          [5, 3, 2],
          [2, 1, 1],
        ]);
        const nw: [number, number] = r.pick([
          [3, 2],
          [1, 1],
          [2, 1],
          [3, 1],
          [5, 3],
        ]);
        const [A, B, C] = [PEOPLE[0]!, PEOPLE[1]!, PEOPLE[2]!];
        const tot = old[0] + old[1] + old[2],
          ntot = nw[0] + nw[1];
        const oldF = { a: Fraction.of(old[0], tot), b: Fraction.of(old[1], tot), c: Fraction.of(old[2], tot) };
        const gain = gainingRatioOnExit(oldF, { a: Fraction.of(nw[0], ntot), b: Fraction.of(nw[1], ntot) }, 'c');
        if (gain['a']!.cmp(Fraction.ZERO) <= 0 || gain['b']!.cmp(Fraction.ZERO) <= 0) return null;
        const goodwill = r.multiple(60000, 300000, 10000);
        const g = M(goodwill);
        const share = (f: Fraction) => ((g.paise * f.num) % (f.den * 100n) === 0n ? Money.fromPaise((g.paise * f.num) / f.den) : null);
        const ca = share(gain['a']!),
          cb = share(gain['b']!),
          cc = share(oldF.c);
        if (!ca || !cb || !cc || !ca.add(cb).equals(cc)) return null;
        const e = [dr(capital(A), ca), dr(capital(B), cb), cr(capital(C), cc)];
        return {
          stem: `${A[0]}, ${B[0]} and ${C[0]} are partners sharing profits in the ratio ${old.join(' : ')}. ${C[0]} retires. ${A[0]} and ${B[0]} will share future profits ${nw.join(' : ')}. The firm's goodwill is valued at ${R(g)}. Pass the journal entry for ${C[0]}'s share of goodwill, without opening a Goodwill account.`,
          parts: [entryPart('Goodwill adjustment', 'JOURNAL', e, 2, { accounts: accountsIn(e) })],
          hints: ['Gaining ratio = new share − old share, for each continuing partner.', `The gaining partners pay ${C[0]} through their capital accounts, in the gaining ratio.`, ...HINT_JOURNAL],
          working: [
            `${C[0]}'s share of goodwill = ${R(g)} × ${old[2]}/${tot} = ${R(cc)}`,
            `${A[0]} gains ${nw[0]}/${ntot} − ${old[0]}/${tot} = ${gain['a']!.toString()}; ${B[0]} gains ${nw[1]}/${ntot} − ${old[1]}/${tot} = ${gain['b']!.toString()}`,
            `${A[0]} pays ${R(ca)}, ${B[0]} pays ${R(cb)}`,
            listEn(e),
          ],
          distractors: [],
          hi: {
            stem: `${A[1]}, ${B[1]} और ${C[1]} ${old.join(' : ')} के अनुपात में लाभ बाँटने वाले साझेदार हैं। ${C[1]} अवकाश ग्रहण (retire) करता है। ${A[1]} और ${B[1]} भविष्य में ${nw.join(' : ')} में लाभ बाँटेंगे। फर्म की ख्याति ${R(g)} आँकी गई है। ख्याति खाता खोले बिना ${C[1]} के ख्याति भाग की रोज़नामचा प्रविष्टि कीजिए।`,
            parts: ['ख्याति का समायोजन'],
            hints: ['अभिलाभ अनुपात (gaining ratio) = नया भाग − पुराना भाग, हर शेष साझेदार के लिए।', `लाभ पाने वाले साझेदार अपने पूँजी खातों से ${C[1]} को अभिलाभ अनुपात में भुगतान करते हैं।`, ...HINT_JOURNAL_HI],
            working: [
              `${C[1]} का ख्याति भाग = ${R(g)} × ${old[2]}/${tot} = ${R(cc)}`,
              `${A[1]} का अभिलाभ ${gain['a']!.toString()}; ${B[1]} का अभिलाभ ${gain['b']!.toString()}`,
              `${A[1]} देगा ${R(ca)}, ${B[1]} देगा ${R(cb)}`,
              listHi(e),
            ],
          },
        };
      }),
  },
  // ───────────── Interest on capital: fixed or fluctuating capitals (3 marks) ─────────────
  {
    skill: 'je-int-capital',
    clause: 'XII.1.appropriation',
    title: 'Journal: interest on capital with fixed or fluctuating capitals',
    typology: 'AP',
    make: r => {
      const [A, B] = [PEOPLE[r.int(0, 1) * 2]!, PEOPLE[r.int(0, 1) * 2 + 1]!];
      const ca = r.multiple(100000, 500000, 10000),
        cb = r.multiple(100000, 500000, 10000),
        rate = r.pick([5, 6, 8, 10]);
      const fixed = r.int(0, 1) === 1;
      const ia = interestPA(M(ca), BigInt(rate)),
        ib = interestPA(M(cb), BigInt(rate)),
        total = ia.add(ib);
      const to = fixed ? current : capital;
      const e1 = [dr('Interest on Capital A/c', total), cr(to(A), ia), cr(to(B), ib)];
      const e2 = [dr('Profit and Loss Appropriation A/c', total), cr('Interest on Capital A/c', total)];
      const accounts = accountsIn(e1, e2, [cr(capital(A), ia), cr(capital(B), ib), cr(current(A), ia), cr(current(B), ib)]);
      const kind = fixed ? 'fixed' : 'fluctuating',
        kindHi = fixed ? 'स्थिर (fixed)' : 'परिवर्तनशील (fluctuating)';
      return {
        stem: `${A[0]} and ${B[0]} are partners with capitals of ${R(M(ca))} and ${R(M(cb))}. Their capitals are ${kind}. The partnership deed allows interest on capital at ${rate}% per annum. Pass the journal entries (i) for allowing interest on capital and (ii) for closing the Interest on Capital account at the year end.`,
        parts: [entryPart('(i) Interest on capital allowed', 'JOURNAL', e1, 2, { accounts }), entryPart('(ii) Interest on capital closed', 'JOURNAL', e2, 1, { accounts })],
        hints: [
          `Interest = capital × ${rate}%, for a full year.`,
          fixed ? 'With fixed capitals, every adjustment goes to the partners’ CURRENT accounts.' : 'With fluctuating capitals, adjustments go straight to the partners’ CAPITAL accounts.',
          'At the year end, interest on capital is transferred to the Profit and Loss Appropriation account.',
        ],
        working: [`${A[0]}: ${R(M(ca))} × ${rate}% = ${R(ia)}`, `${B[0]}: ${R(M(cb))} × ${rate}% = ${R(ib)}`, `(i) ${listEn(e1)}`, `(ii) ${listEn(e2)}`],
        distractors: [],
        hi: {
          stem: `${A[1]} और ${B[1]} साझेदार हैं जिनकी पूँजी ${R(M(ca))} और ${R(M(cb))} है। उनकी पूँजी ${kindHi} है। साझेदारी संलेख (deed) पूँजी पर ${rate}% वार्षिक ब्याज देता है। (i) पूँजी पर ब्याज देने की और (ii) वर्ष के अंत में पूँजी पर ब्याज खाता बंद करने की रोज़नामचा प्रविष्टियाँ कीजिए।`,
          parts: ['(i) पूँजी पर ब्याज दिया गया', '(ii) पूँजी पर ब्याज खाता बंद'],
          hints: [
            `ब्याज = पूँजी × ${rate}%, पूरे वर्ष के लिए।`,
            fixed ? 'स्थिर पूँजी में हर समायोजन साझेदारों के चालू खाते (current account) में जाता है।' : 'परिवर्तनशील पूँजी में समायोजन सीधे साझेदारों के पूँजी खाते में जाते हैं।',
            'वर्ष के अंत में पूँजी पर ब्याज लाभ-हानि विनियोजन खाते में हस्तांतरित होता है।',
          ],
          working: [`${A[1]}: ${R(M(ca))} × ${rate}% = ${R(ia)}`, `${B[1]}: ${R(M(cb))} × ${rate}% = ${R(ib)}`, `(i) ${listHi(e1)}`, `(ii) ${listHi(e2)}`],
        },
      };
    },
  },
  // ───────────── Revaluation account, ledger form (4 marks) ─────────────
  {
    skill: 'je-revaluation-ledger',
    clause: 'XII.1.admission',
    title: 'Ledger: Revaluation account on admission of a partner',
    typology: 'AP',
    make: r =>
      exact(() => {
        const [a, b] = r.pick(RATIOS);
        const [A, B] = [PEOPLE[0]!, PEOPLE[1]!];
        const stock = r.multiple(2000, 20000, 1000),
          mach = r.multiple(2000, 20000, 1000),
          build = r.multiple(10000, 60000, 5000),
          pdd = r.multiple(1000, 8000, 500);
        const net = build - stock - mach - pdd;
        if (net === 0 || Math.abs(net) % (a + b) !== 0) return null;
        const [sa, sb] = allocate(M(Math.abs(net)), Fraction.fromRatio([a, b]));
        const gain = net > 0;
        const items = [dr('Stock A/c', M(stock)), dr('Machinery A/c', M(mach)), dr('Provision for Doubtful Debts A/c', M(pdd)), cr('Building A/c', M(build))];
        const shares = gain ? [dr(capital(A), sa!), dr(capital(B), sb!)] : [cr(capital(A), sa!), cr(capital(B), sb!)];
        const e = [...items, ...shares];
        const result = gain ? `a profit of ${R(M(net))}` : `a loss of ${R(M(-net))}`,
          resultHi = gain ? `${R(M(net))} का लाभ` : `${R(M(-net))} की हानि`;
        return {
          stem: `${A[0]} and ${B[0]} share profits ${a} : ${b}. On admitting a new partner they agree: stock is reduced by ${R(M(stock))}, machinery is reduced by ${R(M(mach))}, a provision for doubtful debts of ${R(M(pdd))} is created, and building is increased by ${R(M(build))}. Prepare the Revaluation Account: write each item on its side (Dr items begin "To", Cr items begin "By"), and share the result between ${A[0]} and ${B[0]}.`,
          parts: [entryPart('Revaluation A/c', 'LEDGER', e, 4, { accounts: accountsIn(e, [cr(capital(A), sa!), cr(capital(B), sb!)]) })],
          hints: [
            'A fall in an asset or a new provision is a loss: debit side. A rise in an asset is a gain: credit side.',
            'The balancing figure is the profit or loss on revaluation, shared by the OLD partners in their old ratio.',
          ],
          working: [
            `Dr side losses = ${R(M(stock))} + ${R(M(mach))} + ${R(M(pdd))} = ${R(M(stock + mach + pdd))}`,
            `Cr side gain = ${R(M(build))}`,
            `Result = ${result}, shared ${a} : ${b}: ${A[0]} ${R(sa!)}, ${B[0]} ${R(sb!)}`,
            listEn(e),
          ],
          distractors: [],
          hi: {
            stem: `${A[1]} और ${B[1]} ${a} : ${b} में लाभ बाँटते हैं। नए साझेदार के प्रवेश पर वे तय करते हैं: स्टॉक ${R(M(stock))} घटाया जाए, मशीनरी ${R(M(mach))} घटाई जाए, ${R(M(pdd))} का संदिग्ध ऋण प्रावधान बनाया जाए, और भवन ${R(M(build))} बढ़ाया जाए। पुनर्मूल्यांकन खाता (Revaluation Account) बनाइए: हर मद को उसके पक्ष में लिखिए (नाम पक्ष "To" से, जमा पक्ष "By" से), और परिणाम ${A[1]} और ${B[1]} में बाँटिए।`,
            parts: ['पुनर्मूल्यांकन खाता'],
            hints: ['परिसंपत्ति में कमी या नया प्रावधान हानि है: नाम पक्ष। परिसंपत्ति में वृद्धि लाभ है: जमा पक्ष।', 'शेष राशि पुनर्मूल्यांकन का लाभ या हानि है, जो पुराने साझेदार पुराने अनुपात में बाँटते हैं।'],
            working: [`नाम पक्ष की हानियाँ = ${R(M(stock + mach + pdd))}`, `जमा पक्ष का लाभ = ${R(M(build))}`, `परिणाम = ${resultHi}, ${a} : ${b} में: ${A[1]} ${R(sa!)}, ${B[1]} ${R(sb!)}`, listHi(e)],
          },
        };
      }),
  },
];

export const JOURNAL_GENERATORS: readonly Gen[] = GENS;
