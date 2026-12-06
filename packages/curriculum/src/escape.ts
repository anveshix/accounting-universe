/**
 * Accounting Escape Room: five locks, one per stage of the accounting cycle. Each lock opens with a CODE that is an amount
 * computed by the engine from the same month of transactions (the Classroom TLM kit for the seed):
 *   1 Journal        — total of the entries in which Cash is debited (rules of debit and credit)
 *   2 Ledger         — closing balance of the Bank account (posting and balancing)
 *   3 Trial balance  — total of the debit column (balance method)
 *   4 Rectification  — the amount placed in Suspense because of one posting error (engine `rectify`)
 *   5 Final accounts — net profit for the month, given the closing stock (engine `finalAccounts`)
 * Pure and deterministic: the same seed gives the same room, so a whole class can play "room 42" together.
 */
import { Money, finalAccounts, rectify, type RectLine, type TbKind, type TbLine } from '../../engine/src';
import { buildTlmKit, type TlmKit } from './tlm';
import { Rng } from './rng';
import { accountHi } from './i18n/glossary-hi';

/** Hindi wording of a lock (DRAFT, see i18n/glossary-hi.ts). */
export interface EscapeLockHi {
  readonly title: string;
  readonly task: string;
  readonly hint: string;
  readonly working: readonly string[];
}
const nameHi = (n: string) => (n === 'Suspense A/c' ? 'उचंत खाता' : accountHi(n));
const sideHi = (s: string) => (s === 'DR' ? 'नाम' : 'जमा');

export type LockId = 'journal' | 'ledger' | 'tb' | 'rectify' | 'final';
export interface EscapeLock {
  readonly id: LockId;
  readonly no: number;
  readonly title: string;
  readonly clause: string;
  readonly task: string;
  readonly hint: string;
  readonly code: Money;
  /** The worked solution, shown once the lock is open. */
  readonly working: readonly string[];
  readonly hi: EscapeLockHi;
}
export type EscapeErrorKind = 'omitted-debtor' | 'rent-wrong-side' | 'furniture-zero-dropped';
export interface EscapeRoom {
  readonly seed: number;
  readonly kit: TlmKit;
  readonly closingStock: Money;
  readonly error: { readonly kind: EscapeErrorKind; readonly text: string; readonly hi: string };
  readonly locks: readonly EscapeLock[];
}

/** Room numbers are 1..99 999 999 so each lock's attempt seed (room × 10 + lock) stays an ordinary practice seed. */
export const ESCAPE_MAX_SEED = 99_999_999;
const KIND: Record<string, TbKind> = {
  cash: 'CURRENT_ASSET',
  bank: 'CURRENT_ASSET',
  debtors: 'DEBTORS',
  furniture: 'FIXED_ASSET',
  capital: 'CAPITAL',
  creditors: 'CURRENT_LIABILITY',
  purchases: 'PURCHASES',
  sales: 'SALES',
  rent: 'INDIRECT_EXPENSE',
  drawings: 'DRAWINGS',
};

export function buildEscapeRoom(seed: number): EscapeRoom {
  if (!Number.isInteger(seed) || seed < 1 || seed > ESCAPE_MAX_SEED) throw new Error(`Room number must be 1 to ${ESCAPE_MAX_SEED}.`);
  const kit = buildTlmKit('XI.2.ledger', seed);
  const T = kit.txns;
  const r = new Rng(seed * 7 + 3);

  // 1 · journal: entries with Cash debited
  const cashDr = T.filter(t => t.dr.id === 'cash');
  const lock1: EscapeLock = {
    id: 'journal',
    no: 1,
    title: 'The Journal lock',
    clause: 'XI.2.rules',
    task: 'Journalise the ten transactions. The code is the TOTAL of the amounts of every entry in which Cash is DEBITED.',
    hint: 'Cash is debited when cash comes IN (capital brought in, cash sales). Money paid out of cash is a credit to Cash.',
    code: Money.sum(cashDr.map(t => t.amount)),
    working: [...cashDr.map(t => `Transaction ${t.no}: ${t.dr.name} Dr ${t.amount.format()} — ${t.why}`), `Total = ${Money.sum(cashDr.map(t => t.amount)).format()}`],
    hi: {
      title: 'रोज़नामचा ताला',
      task: 'दसों लेन-देनों की रोज़नामचा प्रविष्टियाँ कीजिए। कोड: उन सभी प्रविष्टियों की राशियों का योग जिनमें रोकड़ खाता नाम किया गया है।',
      hint: 'रोकड़ तब नाम होती है जब नकद आता है (पूँजी लाना, नकद विक्रय)। रोकड़ से किया गया भुगतान रोकड़ खाते में जमा होता है।',
      working: [...cashDr.map(t => `लेन-देन ${t.no}: ${nameHi(t.dr.name)} नाम ${t.amount.format()} — ${t.whyHi}`), `योग = ${Money.sum(cashDr.map(t => t.amount)).format()}`],
    },
  };

  // 2 · ledger: Bank account balance
  const bank = kit.ledger.find(l => l.account.id === 'bank')!;
  const lock2: EscapeLock = {
    id: 'ledger',
    no: 2,
    title: 'The Ledger lock',
    clause: 'XI.2.ledger',
    task: 'Post the journal to the Bank account and balance it. The code is the closing balance (balance c/d) of the Bank account.',
    hint: 'Debit side: money paid INTO the bank (cash deposited, cheques received). Credit side: cheques you paid. Balance = bigger side − smaller side.',
    code: bank.balance,
    working: [
      ...bank.rows.map(x => `${x.side === 'DR' ? 'Dr' : 'Cr'} · To/By ${x.particulars} ${x.amount.format()} (transaction ${x.no})`),
      `Debit total ${bank.totalDr.format()} − credit total ${bank.totalCr.format()} = ${bank.balance.format()} (${bank.balanceSide === 'DR' ? 'debit' : 'credit'} balance)`,
    ],
    hi: {
      title: 'खाता बही ताला',
      task: 'रोज़नामचे से बैंक खाते में खतौनी कीजिए और उसका शेष निकालिए। कोड: बैंक खाते का अंतिम शेष (शेष आगे ले गए)।',
      hint: 'नाम पक्ष: बैंक में आई राशि (जमा की गई नकदी, मिले हुए चेक)। जमा पक्ष: आपके द्वारा दिए गए चेक। शेष = बड़ा पक्ष − छोटा पक्ष।',
      working: [
        ...bank.rows.map(x => `${sideHi(x.side)} · ${nameHi(x.particulars)} ${x.amount.format()} (लेन-देन ${x.no})`),
        `नाम योग ${bank.totalDr.format()} − जमा योग ${bank.totalCr.format()} = ${bank.balance.format()} (${sideHi(bank.balanceSide)} शेष)`,
      ],
    },
  };

  // 3 · trial balance
  const tb = kit.trialBalance;
  const lock3: EscapeLock = {
    id: 'tb',
    no: 3,
    title: 'The Trial Balance lock',
    clause: 'XI.2.tb',
    task: 'Balance every ledger account and prepare the trial balance (balance method). The code is the total of the DEBIT column.',
    hint: 'Assets, expenses and drawings have debit balances; capital, liabilities and income have credit balances. Both columns must agree.',
    code: tb.totalDr,
    working: [
      ...tb.rows.map(x => `${x.account.name}: ${x.debit.isZero() ? `credit ${x.credit.format()}` : `debit ${x.debit.format()}`}`),
      `Debit total ${tb.totalDr.format()} = credit total ${tb.totalCr.format()}`,
    ],
    hi: {
      title: 'तलपट ताला',
      task: 'प्रत्येक खाते का शेष निकालकर तलपट (शेष विधि) बनाइए। कोड: नाम स्तंभ का योग।',
      hint: 'परिसंपत्तियों, व्ययों और आहरण के शेष नाम होते हैं; पूँजी, देयताओं और आय के शेष जमा। दोनों स्तंभों के योग बराबर होने चाहिए।',
      working: [
        ...tb.rows.map(x => `${nameHi(x.account.name)}: ${x.debit.isZero() ? `जमा ${x.credit.format()}` : `नाम ${x.debit.format()}`}`),
        `नाम योग ${tb.totalDr.format()} = जमा योग ${tb.totalCr.format()}`,
      ],
    },
  };

  // 4 · rectification: one posting error, computed by the engine's rectify()
  const kinds: EscapeErrorKind[] = ['omitted-debtor', 'rent-wrong-side', 'furniture-zero-dropped'];
  const kind = kinds[r.int(0, kinds.length - 1)]!;
  const sale = T.find(t => t.dr.id === 'debtors')!,
    rent = T.find(t => t.dr.id === 'rent')!,
    furn = T.find(t => t.dr.id === 'furniture')!;
  let wrong: RectLine[], right: RectLine[], text: string, textHi: string;
  if (kind === 'omitted-debtor') {
    right = [
      { account: 'Debtors', side: 'DR', amount: sale.amount },
      { account: 'Sales', side: 'CR', amount: sale.amount },
    ];
    wrong = [{ account: 'Sales', side: 'CR', amount: sale.amount }];
    text = `Transaction ${sale.no} (credit sale, ${sale.amount.format()}) was posted to the Sales account but never posted to the customer’s (debtor’s) account.`;
    textHi = `लेन-देन ${sale.no} (उधार विक्रय, ${sale.amount.format()}) की खतौनी विक्रय खाते में तो हुई, पर ग्राहक (देनदार) के खाते में नहीं हुई।`;
  } else if (kind === 'rent-wrong-side') {
    right = [
      { account: 'Rent', side: 'DR', amount: rent.amount },
      { account: 'Cash', side: 'CR', amount: rent.amount },
    ];
    wrong = [
      { account: 'Rent', side: 'CR', amount: rent.amount },
      { account: 'Cash', side: 'CR', amount: rent.amount },
    ];
    text = `In transaction ${rent.no}, rent of ${rent.amount.format()} was posted to the CREDIT side of the Rent account. Cash was posted correctly.`;
    textHi = `लेन-देन ${rent.no} में ${rent.amount.format()} किराये की खतौनी किराया खाते के जमा पक्ष में कर दी गई। रोकड़ की खतौनी सही हुई।`;
  } else {
    const posted = Money.fromPaise(furn.amount.paise / 10n);
    right = [
      { account: 'Furniture', side: 'DR', amount: furn.amount },
      { account: 'Bank', side: 'CR', amount: furn.amount },
    ];
    wrong = [
      { account: 'Furniture', side: 'DR', amount: posted },
      { account: 'Bank', side: 'CR', amount: furn.amount },
    ];
    text = `In transaction ${furn.no}, the Furniture account was debited with ${posted.format()} instead of ${furn.amount.format()} (a zero was dropped). Bank was posted correctly.`;
    textHi = `लेन-देन ${furn.no} में फ़र्नीचर खाते को ${furn.amount.format()} के स्थान पर ${posted.format()} से नाम किया गया (एक शून्य छूट गया)। बैंक की खतौनी सही हुई।`;
  }
  const fix = rectify(wrong, right);
  const susp = fix.lines.find(l => l.account === 'Suspense A/c');
  if (!susp) throw new Error(`Room ${seed}: the posting error must put a difference in Suspense.`);
  const lock4: EscapeLock = {
    id: 'rectify',
    no: 4,
    title: 'The Suspense lock',
    clause: 'XI.2.errors',
    task: `The shop’s clerk made ONE posting error, so their trial balance did not agree and the difference was put in a Suspense account. ${text} The code is the amount in the Suspense account.`,
    hint: 'Ask: by how much is one side of the trial balance short? An amount missing from one side shows once; an amount posted to the wrong side shows twice.',
    code: susp.amount,
    working: [`Rectifying entry: ${fix.lines.map(l => `${l.account} ${l.side === 'DR' ? 'Dr' : 'Cr'} ${l.amount.format()}`).join(' · ')}`, `Suspense: ${susp.amount.format()}`],
    hi: {
      title: 'उचंत ताला',
      task: `दुकान के लिपिक ने खतौनी में एक गलती की, इसलिए तलपट नहीं मिला और अंतर उचंत खाते में डाल दिया गया। ${textHi} कोड: उचंत खाते की राशि।`,
      hint: 'सोचिए: तलपट का कौन-सा पक्ष कितना कम है? किसी एक पक्ष से छूटी राशि एक बार दिखती है; गलत पक्ष में लिखी राशि दोगुनी दिखती है।',
      working: [`सुधार प्रविष्टि: ${fix.lines.map(l => `${nameHi(l.account)} ${sideHi(l.side)} ${l.amount.format()}`).join(' · ')}`, `उचंत: ${susp.amount.format()}`],
    },
  };

  // 5 · final accounts from the (correct) trial balance + closing stock, by the engine's finalAccounts()
  const amt = (id: string) => T.filter(t => t.dr.id === id || t.cr.id === id).reduce((s, t) => s + (t.dr.id === id ? 1n : -1n) * t.amount.paise, 0n);
  const salesP = -amt('sales'),
    purchP = amt('purchases'),
    rentP = amt('rent');
  // closing stock: a multiple of ₹1,000 between ₹5,000 and purchases, high enough that the month shows a profit
  const lo = Number((purchP + rentP - salesP) / 100n) + 5000;
  const closingStock = Money.rupees(r.multiple(Math.max(5000, lo), Number(purchP / 100n), 1000));
  const lines: TbLine[] = tb.rows.map(x =>
    x.debit.isZero() ? { name: x.account.name, kind: KIND[x.account.id]!, credit: x.credit } : { name: x.account.name, kind: KIND[x.account.id]!, debit: x.debit },
  );
  const fa = finalAccounts(lines, [{ type: 'CLOSING_STOCK', amount: closingStock }]);
  if (!fa.balanceSheet.balanced || fa.profitLoss.netProfit.isNegative()) throw new Error(`Room ${seed}: final accounts invalid.`);
  const lock5: EscapeLock = {
    id: 'final',
    no: 5,
    title: 'The Final Accounts lock',
    clause: 'XI.3.trading-pl',
    task: `Closing stock at the end of the month is ${closingStock.format()}. Prepare the Trading and Profit & Loss account from the correct trial balance. The code is the NET PROFIT.`,
    hint: 'Gross profit = Sales + Closing stock − Purchases. Net profit = Gross profit − indirect expenses (here: rent). Drawings are not an expense.',
    code: fa.profitLoss.netProfit,
    working: [
      `Gross profit = ${fa.trading.grossProfit.format()}`,
      `Net profit = gross profit − rent = ${fa.profitLoss.netProfit.format()}`,
      `Balance sheet totals agree: ${fa.balanceSheet.totalAssets.format()}`,
    ],
    hi: {
      title: 'अंतिम खाते ताला',
      task: `माह के अंत में अंतिम स्टॉक ${closingStock.format()} है। सही तलपट से व्यापार खाता तथा लाभ-हानि खाता बनाइए। कोड: शुद्ध लाभ।`,
      hint: 'सकल लाभ = विक्रय + अंतिम स्टॉक − क्रय। शुद्ध लाभ = सकल लाभ − अप्रत्यक्ष व्यय (यहाँ: किराया)। आहरण व्यय नहीं है।',
      working: [
        `सकल लाभ = ${fa.trading.grossProfit.format()}`,
        `शुद्ध लाभ = सकल लाभ − किराया = ${fa.profitLoss.netProfit.format()}`,
        `तुलन-पत्र के दोनों योग बराबर: ${fa.balanceSheet.totalAssets.format()}`,
      ],
    },
  };
  return { seed, kit, closingStock, error: { kind, text, hi: textHi }, locks: [lock1, lock2, lock3, lock4, lock5] };
}

/** Attempt seed recorded for a lock of a room (an ordinary practice seed, under 1 000 000 000). */
export const escapeAttemptSeed = (room: number, lockNo: number) => room * 10 + lockNo;
