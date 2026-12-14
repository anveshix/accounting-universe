/**
 * अपना सवाल (Bring your own question) — #/check, #/check/tb: the student's OWN homework, checked.
 *   #/check     — type the transactions of a question from the textbook, and the journal entry written for each. The app
 *                 builds the correct entries from the fields, points at the exact wrong line with the reason, gives step
 *                 marks, then checks the trial balance and the final accounts (gross profit, net profit, balance sheet).
 *   #/check/tb  — "My trial balance doesn't tally": type a trial balance, see the likely causes of the difference, and
 *                 when it agrees, get the final accounts from it.
 * Logic and every figure: packages/curriculum/src/homework.ts (engine-computed). Everything typed stays on this device
 * (localStorage). Text is English with Hindi in brackets; the Hindi is a DRAFT.
 */
import {
  ACCOUNT_SUGGESTIONS,
  ADJ_KINDS,
  ASSET_HEADS,
  EXPENSE_HEADS,
  GOODS_OUT_HEADS,
  INCOME_HEADS,
  TB_KINDS,
  TXN_KINDS,
  buildBooks,
  checkFinalAccounts,
  checkTrialBalance,
  classifyTbItem,
  exampleQuestion,
  faLinesFromBooks,
  findTallyErrors,
  parseAmount,
  txnKind,
  type AdjInput,
  type AdjKind,
  type Bi,
  type Books,
  type EntryCheck,
  type FaLine,
  type LedgerAccount,
  type LineStatus,
  type PayMode,
  type StudentTbRow,
  type TallyReport,
  type TxnKind,
  type Txn,
} from '@accounting-universe/curriculum';
import { Money, type FinalAccounts, type Side, type TbKind } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { state } from '../state';
import { recordAttempt, recordSeen } from '../store';
import { announce } from '../ui';
import { scoped } from '../profiles';

const hiOn = () => state.lang === 'hi';
/** English with Hindi in brackets beside it (or the other way round on a Hindi page). */
const bi = (en: string, hi: string): (HTMLElement | string)[] =>
  hiOn() ? [h('span', { lang: 'hi' }, hi), ' ', h('span', { class: 'bi-alt', lang: 'en' }, `(${en})`)] : [en, ' ', h('span', { class: 'bi-alt', lang: 'hi' }, `(${hi})`)];
const biT = (t: Bi) => bi(t.en, t.hi);
const pick = (en: string, hi: string) => (hiOn() ? hi : en);
const fmt = (m: Money) => m.format();
/** Marks kept in halves: 3 → "1½". */
const halfMarks = (n: number) => `${n >= 2 || n === 0 ? Math.floor(n / 2) : ''}${n % 2 ? '½' : ''}`;

// ─────────────────────────── saved work (this device only) ───────────────────────────

interface DLine {
  account: string;
  side: Side;
  amount: string;
}
interface DTxn {
  kind: TxnKind;
  date: string;
  amount: string;
  mode?: PayMode;
  party: string;
  head?: string;
  discount: string;
  recovered: string;
  tradePercent: string;
  gstPercent: string;
  interState: boolean;
  answer: DLine[];
}
interface DAdj {
  kind: AdjKind;
  account: string;
  amount: string;
}
interface DTbRow {
  account: string;
  debit: string;
  credit: string;
  /** #/check/tb only: what the item is, when the student changed it from the guess. */
  kind?: TbKind;
}
interface Saved {
  v: 1;
  txns: DTxn[];
  tb: DTbRow[];
  closing: string;
  adjs: DAdj[];
  gp: string;
  gpLoss: boolean;
  np: string;
  npLoss: boolean;
  bs: string;
  /** #/check/tb */
  own: DTbRow[];
  ownDr: string;
  ownCr: string;
  ownClosing: string;
  ownAdjs: DAdj[];
  ownGp: string;
  ownGpLoss: boolean;
  ownNp: string;
  ownNpLoss: boolean;
  ownBs: string;
}
const KEY = 'au.check.v1';
const blankLine = (side: Side): DLine => ({ account: '', side, amount: '' });
const blankTxn = (): DTxn => ({
  kind: 'CAPITAL',
  date: '',
  amount: '',
  party: '',
  head: 'cash',
  discount: '',
  recovered: '',
  tradePercent: '',
  gstPercent: '',
  interState: false,
  answer: [blankLine('DR'), blankLine('CR')],
});
const blankRow = (): DTbRow => ({ account: '', debit: '', credit: '' });
const fresh = (): Saved => ({
  v: 1,
  txns: [blankTxn()],
  tb: [],
  closing: '',
  adjs: [],
  gp: '',
  gpLoss: false,
  np: '',
  npLoss: false,
  bs: '',
  own: [blankRow(), blankRow(), blankRow(), blankRow()],
  ownDr: '',
  ownCr: '',
  ownClosing: '',
  ownAdjs: [],
  ownGp: '',
  ownGpLoss: false,
  ownNp: '',
  ownNpLoss: false,
  ownBs: '',
});
function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(scoped(KEY)) ?? 'null') as Saved | null;
    if (s && s.v === 1 && Array.isArray(s.txns) && Array.isArray(s.own)) return { ...fresh(), ...s };
  } catch {
    /* unreadable: start afresh */
  }
  return fresh();
}
let S: Saved = load();
function save(): void {
  try {
    localStorage.setItem(scoped(KEY), JSON.stringify(S));
  } catch {
    /* private mode: work is not kept between visits */
  }
}
const toTxn = (d: DTxn): Txn => ({
  kind: d.kind,
  date: d.date,
  amount: d.amount,
  ...(d.mode ? { mode: d.mode } : {}),
  party: d.party,
  ...(d.head ? { head: d.head } : {}),
  discount: d.discount,
  recovered: d.recovered,
  tradePercent: d.tradePercent,
  gstPercent: d.gstPercent,
  interState: d.interState,
  answer: d.answer,
});

// ─────────────────────────── small form helpers ───────────────────────────

let uid = 0;
const nextId = (p: string) => `${p}-${++uid}`;
function field(labelEn: string, labelHi: string, control: HTMLElement): HTMLElement {
  const id = control.id || nextId('hw');
  control.id = id;
  return h('div', { class: 'fgroup' }, h('label', { for: id }, ...bi(labelEn, labelHi)), control);
}
function textIn(value: string, onInput: (v: string) => void, attrs: Record<string, string> = {}): HTMLInputElement {
  return h('input', { type: 'text', value, autocomplete: 'off', ...attrs, oninput: (e: Event) => onInput((e.target as HTMLInputElement).value) });
}
function amountIn(value: string, onInput: (v: string) => void, label?: string): HTMLInputElement {
  return textIn(value, onInput, { inputmode: 'decimal', class: 'num', placeholder: '0', ...(label ? { 'aria-label': label } : {}) });
}
function select<T extends string>(value: T | undefined, options: readonly { id: T; en: string; hi: string }[], onChange: (v: T) => void, attrs: Record<string, string> = {}): HTMLSelectElement {
  const el = h('select', { ...attrs, onchange: (e: Event) => onChange((e.target as HTMLSelectElement).value as T) });
  if (value === undefined) el.appendChild(h('option', { value: '', disabled: true, selected: true }, pick('Choose…', 'चुनें…')));
  for (const o of options) el.appendChild(h('option', { value: o.id, selected: o.id === value }, `${pick(o.en, o.hi)}`));
  return el;
}
const SIDES = [
  { id: 'DR' as const, en: 'Dr', hi: 'नाम' },
  { id: 'CR' as const, en: 'Cr', hi: 'जमा' },
];
const MODE_TEXT: Record<PayMode, [string, string]> = { CASH: ['Cash', 'नकद'], BANK: ['Bank / cheque', 'बैंक / चेक'], CREDIT: ['On credit', 'उधार'] };
const STATUS_TEXT: Record<LineStatus, [string, string]> = {
  OK: ['Right', 'सही'],
  WRONG_AMOUNT: ['Wrong amount', 'ग़लत राशि'],
  WRONG_SIDE: ['Wrong side', 'ग़लत पक्ष'],
  WRONG_ACCOUNT: ['Wrong account', 'ग़लत खाता'],
  MISSING: ['Missing', 'छूटा'],
  EXTRA: ['Not needed', 'अनावश्यक'],
};
const suggestions = () => h('datalist', { id: 'hw-accounts' }, ...ACCOUNT_SUGGESTIONS.map(n => h('option', { value: n })));

// ─────────────────────────── page ───────────────────────────

export function checkPage(sub?: string): HTMLElement {
  S = load();
  const mode = sub === 'tb' ? 'tb' : 'txns';
  const root = h('div', { class: 'hw', 'data-check': mode });
  const tab = (id: 'txns' | 'tb', en: string, hi: string) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        'aria-selected': String(mode === id),
        'data-check-tab': id,
        onclick: () => {
          location.hash = id === 'tb' ? '#/check/tb' : '#/check';
        },
      },
      ...bi(en, hi),
    );
  const body = h('div', {});
  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, ...bi('Class XI · Your own homework', 'कक्षा XI · आपका अपना गृहकार्य')),
      h('h2', {}, ...bi('Bring your own question', 'अपना सवाल')),
      h(
        'p',
        { class: 'lead' },
        ...bi(
          'Type a question from your book and the answer you wrote. See exactly which line is wrong and why, with step marks, then check your trial balance and final accounts.',
          'अपनी किताब का प्रश्न और अपना लिखा उत्तर भरें। देखें कौन-सी पंक्ति ग़लत है और क्यों, चरण अंकों के साथ; फिर अपना तलपट और अंतिम खाते जाँचें।',
        ),
      ),
      h('p', { class: 'muted hw-private' }, ...bi('What you type stays on this device.', 'आप जो लिखते हैं वह इसी डिवाइस पर रहता है।')),
    ),
    h(
      'div',
      { class: 'tabs', role: 'tablist', 'aria-label': pick('Checker sections', 'जाँच के भाग') },
      tab('txns', 'Transactions → journal, ledger, trial balance', 'लेन-देन → रोज़नामचा, खाता, तलपट'),
      tab('tb', 'My trial balance doesn’t tally', 'मेरा तलपट नहीं मिलता'),
    ),
    suggestions(),
    body,
  );
  if (mode === 'tb') ownTb(body);
  else txnDesk(body);
  void recordSeen({ lab: 'xi-check', tab: 'try', t: Date.now() });
  return root;
}

// ─────────────────────────── transactions → journal ───────────────────────────

function txnDesk(body: HTMLElement): void {
  const list = h('ol', { class: 'hw-txns' });
  const out = h('div', { class: 'hw-out', 'aria-live': 'polite' });
  const renderList = () => {
    mount(list, ...S.txns.map((t, i) => h('li', { class: 'hw-txn panel', 'data-txn': String(i + 1) }, txnCard(t, i, renderList))));
    save();
  };
  renderList();
  const add = h(
    'button',
    {
      type: 'button',
      class: 'button',
      'data-add-txn': '',
      onclick: () => {
        S.txns.push(blankTxn());
        renderList();
        (list.lastElementChild?.querySelector('select') as HTMLSelectElement | null)?.focus();
      },
    },
    ...bi('+ Add a transaction', '+ लेन-देन जोड़ें'),
  );
  const example = h(
    'button',
    {
      type: 'button',
      class: 'button ghost',
      'data-example': '',
      onclick: () => {
        S = { ...fresh(), txns: exampleQuestion().map(t => ({ ...blankTxn(), ...t, answer: t.answer.map(l => ({ ...l })) }) as DTxn) };
        renderList();
        mount(out);
        announce(pick('Example loaded: Mohan’s first month, with two mistakes in the answer.', 'उदाहरण भरा गया: मोहन का पहला महीना, उत्तर में दो ग़लतियाँ।'));
      },
    },
    ...bi('Try an example', 'उदाहरण देखें'),
  );
  const clearAll = h(
    'button',
    {
      type: 'button',
      class: 'button ghost',
      'data-clear': '',
      onclick: () => {
        if (!confirm(pick('Clear the whole question and your answers?', 'पूरा प्रश्न और उत्तर मिटाएँ?'))) return;
        const keep = { own: S.own, ownDr: S.ownDr, ownCr: S.ownCr };
        S = { ...fresh(), ...keep };
        renderList();
        mount(out);
      },
    },
    ...bi('Clear', 'मिटाएँ'),
  );
  const check = h('button', { type: 'submit', class: 'button primary', 'data-check-journal': '' }, ...bi('Check my journal', 'मेरा रोज़नामचा जाँचें'));
  mount(
    body,
    h(
      'section',
      { class: 'hw-help' },
      h(
        'p',
        { class: 'hint' },
        ...bi(
          'For each transaction: choose what happened, fill its details from the question, then write your journal entry exactly as in your notebook (any order, “A/c” optional).',
          'हर लेन-देन के लिए: चुनें क्या हुआ, प्रश्न से विवरण भरें, फिर अपनी कॉपी की तरह रोज़नामचा प्रविष्टि लिखें (क्रम कोई भी, “A/c” लिखना ज़रूरी नहीं)।',
        ),
      ),
    ),
    h(
      'form',
      {
        class: 'hw-form',
        novalidate: true,
        onsubmit: (e: Event) => {
          e.preventDefault();
          save();
          const books = buildBooks(S.txns.map(toTxn));
          mount(out, ...journalResult(books));
          (out.querySelector('h3') as HTMLElement | null)?.focus?.();
        },
      },
      list,
      h('div', { class: 'actions' }, add, example, clearAll),
      h('div', { class: 'actions' }, check),
    ),
    out,
  );
}

function headOptions(kind: ReturnType<typeof txnKind>['heads']) {
  switch (kind) {
    case 'EXPENSE':
      return EXPENSE_HEADS;
    case 'INCOME':
      return INCOME_HEADS;
    case 'ASSET':
      return ASSET_HEADS;
    case 'GOODS_OUT':
      return GOODS_OUT_HEADS;
    case 'CAPITAL_INTO':
      return [{ id: 'cash', en: 'Cash', hi: 'नकद' }, { id: 'bank', en: 'Bank', hi: 'बैंक' }, ...ASSET_HEADS];
    default:
      return [];
  }
}

function txnCard(t: DTxn, i: number, rerender: () => void): HTMLElement {
  const info = txnKind(t.kind);
  const box = h('div', {});
  const onKind = (k: TxnKind) => {
    const ni = txnKind(k);
    t.kind = k;
    if (t.mode && !ni.modes.includes(t.mode)) delete t.mode;
    if (!t.mode && ni.modes.length === 1) t.mode = ni.modes[0]!;
    const opts = headOptions(ni.heads);
    if (!opts.some(o => o.id === t.head)) {
      const first = opts[0]?.id;
      if (first) t.head = first;
      else delete t.head;
    }
    rerender();
  };
  const fields: HTMLElement[] = [
    field('What happened', 'क्या हुआ', select(t.kind, TXN_KINDS, onKind, { 'data-kind': '' })),
    field(
      'Date',
      'दिनांक',
      textIn(t.date, v => ((t.date = v), save()), { placeholder: pick('e.g. Apr 5', 'जैसे 5 अप्रैल'), class: 'hw-date' }),
    ),
  ];
  const heads = headOptions(info.heads);
  if (heads.length)
    fields.push(
      field(
        info.heads === 'GOODS_OUT' ? 'What happened to the goods' : info.heads === 'CAPITAL_INTO' ? 'Brought in as' : 'Which account',
        info.heads === 'GOODS_OUT' ? 'माल का क्या हुआ' : info.heads === 'CAPITAL_INTO' ? 'क्या लाया' : 'कौन-सा खाता',
        select(t.head, heads, v => ((t.head = v), save()), { 'data-head': '' }),
      ),
    );
  fields.push(
    field(
      info.amountEn,
      info.amountHi,
      amountIn(t.amount, v => ((t.amount = v), save())),
    ),
  );
  if (info.modes.length)
    fields.push(
      field(
        'Paid / received by',
        'भुगतान का तरीका',
        select(
          t.mode,
          info.modes.map(m => ({ id: m, en: MODE_TEXT[m][0], hi: MODE_TEXT[m][1] })),
          v => ((t.mode = v), rerender()),
          { 'data-mode': '' },
        ),
      ),
    );
  const showParty = info.party === 'always' || info.party === 'lender' || (info.party === 'credit' && t.mode === 'CREDIT');
  if (showParty)
    fields.push(
      field(
        info.party === 'lender'
          ? 'Lender (optional)'
          : t.kind === 'PAY_CREDITOR' || t.kind === 'PURCHASE' || t.kind === 'PURCHASE_RETURN' || t.kind === 'ASSET_BUY'
            ? 'Supplier’s name (optional)'
            : 'Customer’s name (optional)',
        info.party === 'lender' ? 'ऋणदाता (वैकल्पिक)' : 'पक्ष का नाम (वैकल्पिक)',
        textIn(t.party, v => ((t.party = v), save()), { list: 'hw-accounts', 'data-party': '' }),
      ),
    );
  if (info.discount)
    fields.push(
      field(
        t.kind === 'PAY_CREDITOR' ? 'Discount received (if any)' : 'Discount allowed (if any)',
        t.kind === 'PAY_CREDITOR' ? 'प्राप्त बट्टा (यदि हो)' : 'दिया गया बट्टा (यदि हो)',
        amountIn(t.discount, v => ((t.discount = v), save())),
      ),
    );
  if (info.recovered)
    fields.push(
      field(
        'Amount recovered (if any)',
        'वसूल राशि (यदि हो)',
        amountIn(t.recovered, v => ((t.recovered = v), save())),
      ),
    );
  if (info.gst) {
    fields.push(
      field(
        'Trade discount % (if any)',
        'व्यापारिक बट्टा % (यदि हो)',
        textIn(t.tradePercent, v => ((t.tradePercent = v), save()), { inputmode: 'numeric', class: 'num', placeholder: '0' }),
      ),
    );
    fields.push(
      field(
        'GST % (if any)',
        'GST % (यदि हो)',
        textIn(t.gstPercent, v => ((t.gstPercent = v), save()), { inputmode: 'numeric', class: 'num', placeholder: '0' }),
      ),
    );
    const cb = h('input', { type: 'checkbox', checked: t.interState, onchange: (e: Event) => ((t.interState = (e.target as HTMLInputElement).checked), save()) });
    fields.push(h('div', { class: 'fgroup hw-check' }, h('label', {}, cb, ' ', ...bi('Other state (IGST)', 'अन्य राज्य (IGST)'))));
  }
  const note =
    t.kind === 'OTHER'
      ? h(
          'p',
          { class: 'note warn' },
          ...bi(
            'This kind is not checked yet. Your entry is posted to the ledger as you wrote it, so the trial balance still works.',
            'यह प्रकार अभी नहीं जाँचा जाता। आपकी प्रविष्टि जैसी लिखी वैसी खाते में जाती है, ताकि तलपट बन सके।',
          ),
        )
      : null;
  const entryRows = h('tbody', {});
  const renderEntry = () => {
    mount(
      entryRows,
      ...t.answer.map((l, j) =>
        h(
          'tr',
          {},
          h(
            'td',
            {},
            textIn(l.account, v => ((l.account = v), save()), { list: 'hw-accounts', 'aria-label': pick(`Account, line ${j + 1}`, `खाता, पंक्ति ${j + 1}`), placeholder: pick('Account', 'खाता') }),
          ),
          h(
            'td',
            {},
            select(l.side, SIDES, v => ((l.side = v), save()), { 'aria-label': pick(`Debit or credit, line ${j + 1}`, `नाम या जमा, पंक्ति ${j + 1}`) }),
          ),
          h(
            'td',
            {},
            amountIn(l.amount, v => ((l.amount = v), save()), pick(`Amount, line ${j + 1}`, `राशि, पंक्ति ${j + 1}`)),
          ),
          h(
            'td',
            {},
            t.answer.length > 1
              ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': pick(`Remove line ${j + 1}`, `पंक्ति ${j + 1} हटाएँ`), onclick: () => (t.answer.splice(j, 1), renderEntry(), save()) }, '×')
              : null,
          ),
        ),
      ),
    );
  };
  renderEntry();
  mount(
    box,
    h(
      'div',
      { class: 'hw-txn-head' },
      h('b', {}, ...bi(`Transaction ${i + 1}`, `लेन-देन ${i + 1}`)),
      S.txns.length > 1 ? h('button', { type: 'button', class: 'button ghost small', onclick: () => (S.txns.splice(i, 1), rerender()) }, ...bi('Remove', 'हटाएँ')) : null,
    ),
    h('div', { class: 'fieldgrid' }, ...fields),
    note,
    h('p', { class: 'hw-sub' }, ...bi('Your journal entry', 'आपकी रोज़नामचा प्रविष्टि')),
    h(
      'div',
      { class: 'tablewrap' },
      h(
        'table',
        { class: 'inputs hw-entry' },
        h('thead', {}, h('tr', {}, h('th', {}, ...bi('Account', 'खाता')), h('th', {}, ...bi('Dr / Cr', 'नाम / जमा')), h('th', { class: 'num' }, ...bi('Amount ₹', 'राशि ₹')), h('th', {}))),
        entryRows,
      ),
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'button ghost small',
        onclick: () => (t.answer.push(blankLine(t.answer.filter(l => l.side === 'DR').length > t.answer.filter(l => l.side === 'CR').length ? 'CR' : 'DR')), renderEntry(), save()),
      },
      ...bi('+ line', '+ पंक्ति'),
    ),
  );
  return box;
}

function entryView(e: EntryCheck, i: number, t: DTxn): HTMLElement {
  const bad = e.lines.filter(l => l.status !== 'OK');
  const verdict =
    e.status === 'CORRECT'
      ? bi('Correct', 'सही')
      : e.status === 'PARTLY'
        ? bi('Half right', 'आधा सही')
        : e.status === 'WRONG'
          ? bi('Needs correcting', 'सुधार चाहिए')
          : e.status === 'NOT_ANSWERED'
            ? bi('Not answered', 'उत्तर नहीं')
            : e.status === 'NOT_CHECKED'
              ? bi('Not checked (posted as you wrote it)', 'जाँचा नहीं (जैसा लिखा वैसा खतौनी)')
              : bi('Cannot check yet', 'अभी जाँच नहीं हो सकती');
  const tone = e.status === 'CORRECT' ? 'good' : e.status === 'PARTLY' ? 'warn' : e.status === 'WRONG' ? 'bad' : '';
  return h(
    'li',
    { class: `hw-res ${tone}`, 'data-entry': String(i + 1), 'data-status': e.status },
    h(
      'p',
      { class: 'hw-res-head' },
      h('b', {}, ...bi(`Transaction ${i + 1}`, `लेन-देन ${i + 1}`)),
      t.date ? ` · ${t.date}` : '',
      ' — ',
      ...verdict,
      e.outOfHalves ? h('span', { class: 'hw-marks' }, ` ${halfMarks(e.halves)} / ${halfMarks(e.outOfHalves)}`) : null,
    ),
    ...e.notes.map(n => h('p', { class: 'note warn' }, ...biT(n))),
    bad.length
      ? h('ul', { class: 'hw-why' }, ...bad.map(l => h('li', { 'data-line': l.status }, h('span', { class: 'hw-tag' }, ...bi(STATUS_TEXT[l.status][0], STATUS_TEXT[l.status][1])), ' ', ...biT(l.why))))
      : null,
    e.correct.lines.length && e.status !== 'CORRECT' && e.status !== 'NOT_CHECKED'
      ? h(
          'details',
          {},
          h('summary', {}, ...bi('Show the correct entry', 'सही प्रविष्टि देखें')),
          entryTable(e),
          e.correct.gst
            ? h(
                'p',
                { class: 'hint' },
                ...bi(
                  `Bill: taxable value ${fmt(e.correct.gst.taxable)}${e.correct.gst.tradeDiscount.isZero() ? '' : ` after trade discount ${fmt(e.correct.gst.tradeDiscount)}`}; GST ${fmt(e.correct.gst.cgst.add(e.correct.gst.sgst).add(e.correct.gst.igst))}; total ${fmt(e.correct.gst.total)}.`,
                  `बिल: कर योग्य मूल्य ${fmt(e.correct.gst.taxable)}${e.correct.gst.tradeDiscount.isZero() ? '' : ` (व्यापारिक बट्टा ${fmt(e.correct.gst.tradeDiscount)} घटाकर)`}; GST ${fmt(e.correct.gst.cgst.add(e.correct.gst.sgst).add(e.correct.gst.igst))}; कुल ${fmt(e.correct.gst.total)}।`,
                ),
              )
            : null,
        )
      : null,
  );
}

function entryTable(e: EntryCheck): HTMLElement {
  const dr = e.correct.lines.filter(l => l.side === 'DR'),
    cr = e.correct.lines.filter(l => l.side === 'CR');
  return h(
    'table',
    { class: 'data hw-journal' },
    h('thead', {}, h('tr', {}, h('th', {}, ...bi('Particulars', 'विवरण')), h('th', { class: 'num' }, ...bi('Dr ₹', 'नाम ₹')), h('th', { class: 'num' }, ...bi('Cr ₹', 'जमा ₹')))),
    h(
      'tbody',
      {},
      ...dr.map((l, k) => h('tr', {}, h('td', {}, `${l.acct.en} A/c`, k === dr.length - 1 ? ' ...Dr.' : ''), h('td', { class: 'num' }, fmt(l.amount)), h('td', {}))),
      ...cr.map(l => h('tr', {}, h('td', { class: 'hw-to' }, `To ${l.acct.en} A/c`), h('td', {}), h('td', { class: 'num' }, fmt(l.amount)))),
    ),
  );
}

function journalResult(b: Books): (HTMLElement | null)[] {
  const got = b.entries.reduce((s, e) => s + e.halves, 0);
  const outOf = b.entries.reduce((s, e) => s + e.outOfHalves, 0);
  const mistakes = b.entries.flatMap((e, i) => e.lines.filter(l => l.status !== 'OK').map(l => `T${i + 1}:${l.status}`));
  if (outOf > 0)
    void recordAttempt({
      t: Date.now(),
      skill: 'homework-journal',
      clause: 'XI.2.journal',
      seed: 0,
      mode: 'PRACTICE',
      marks: got,
      outOf,
      hintsUsed: 0,
      mistakes,
      correctParts: b.entries.filter(e => e.status === 'CORRECT').length,
      parts: b.entries.filter(e => e.outOfHalves > 0).length,
    });
  announce(pick(`Journal checked: ${halfMarks(got)} out of ${halfMarks(outOf)}.`, `रोज़नामचा जाँचा: ${halfMarks(outOf)} में से ${halfMarks(got)}।`));
  const tbSection = h('section', { class: 'hw-step' });
  const faSection = h('section', { class: 'hw-step' });
  if (b.tb.length) {
    if (!S.tb.length || S.tb.length < b.tb.length) S.tb = [...S.tb, ...Array.from({ length: b.tb.length - S.tb.length }, blankRow)];
    tbStep(tbSection, b);
    faStep(faSection, faLinesFromBooks(b), 'books');
  }
  return [
    h('h3', { tabindex: '-1' }, ...bi('1. Journal', '1. रोज़नामचा')),
    outOf
      ? h(
          'p',
          { class: `hw-score ${got === outOf ? 'good' : ''}`, 'data-score': `${got}/${outOf}` },
          ...bi(`Step marks: ${halfMarks(got)} out of ${halfMarks(outOf)}`, `चरण अंक: ${halfMarks(outOf)} में से ${halfMarks(got)}`),
          h('span', { class: 'muted' }, ' · ', ...bi('½ mark for each side of an entry', 'हर प्रविष्टि के प्रत्येक पक्ष पर ½ अंक')),
        )
      : null,
    ...b.warnings.map(w => h('p', { class: 'note warn', role: 'alert' }, ...biT(w))),
    b.skipped.length
      ? h(
          'p',
          { class: 'note warn' },
          ...bi(`Left out of the ledger until fixed: transaction ${b.skipped.map(i => i + 1).join(', ')}.`, `ठीक होने तक खाते में नहीं: लेन-देन ${b.skipped.map(i => i + 1).join(', ')}।`),
        )
      : null,
    h('ol', { class: 'hw-results' }, ...b.entries.map((e, i) => entryView(e, i, S.txns[i]!))),
    b.ledger.length
      ? h(
          'section',
          { class: 'hw-step' },
          h('h3', {}, ...bi('2. Ledger', '2. खाता बही')),
          h(
            'details',
            { 'data-ledger': '' },
            h('summary', {}, ...bi(`Show the ${b.ledger.length} ledger accounts (from the correct entries)`, `${b.ledger.length} खाते देखें (सही प्रविष्टियों से)`)),
            h('div', { class: 'hw-ledgers' }, ...b.ledger.map(ledgerView)),
          ),
        )
      : null,
    b.tb.length ? tbSection : null,
    b.tb.length ? faSection : null,
  ];
}

function ledgerView(a: LedgerAccount): HTMLElement {
  const rows = Math.max(a.debit.length + (a.balanceSide === 'CR' ? 1 : 0), a.credit.length + (a.balanceSide === 'DR' ? 1 : 0));
  const dr = [...a.debit.map(r => [r.date, r.particulars, fmt(r.amount)]), ...(a.balanceSide === 'CR' ? [['', 'To Balance c/d', fmt(a.balance)]] : [])];
  const cr = [...a.credit.map(r => [r.date, r.particulars, fmt(r.amount)]), ...(a.balanceSide === 'DR' ? [['', 'By Balance c/d', fmt(a.balance)]] : [])];
  const cell = (r: string[] | undefined) => [h('td', {}, r?.[0] ?? ''), h('td', {}, r?.[1] ?? ''), h('td', { class: 'num' }, r?.[2] ?? '')];
  return h(
    'div',
    { class: 'tablewrap hw-ledger' },
    h(
      'table',
      { class: 'data' },
      h('caption', {}, ...bi(`${a.acct.en} A/c`, `${a.acct.hi} खाता`)),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          h('th', {}, ...bi('Date', 'दिनांक')),
          h('th', {}, 'Dr. ', ...bi('Particulars', 'विवरण')),
          h('th', { class: 'num' }, '₹'),
          h('th', {}, ...bi('Date', 'दिनांक')),
          h('th', {}, 'Cr. ', ...bi('Particulars', 'विवरण')),
          h('th', { class: 'num' }, '₹'),
        ),
      ),
      h(
        'tbody',
        {},
        ...Array.from({ length: rows }, (_, k) => h('tr', {}, ...cell(dr[k]), ...cell(cr[k]))),
        h('tr', { class: 'total' }, h('td', {}), h('td', {}), h('td', { class: 'num' }, h('b', {}, fmt(a.total))), h('td', {}), h('td', {}), h('td', { class: 'num' }, h('b', {}, fmt(a.total)))),
      ),
    ),
  );
}

// ─────────────────────────── trial balance ───────────────────────────

function tbInputs(rows: DTbRow[], onChange: () => void, withKind?: boolean): HTMLElement {
  const tbody = h('tbody', {});
  const render = () => {
    mount(
      tbody,
      ...rows.map((r, j) => {
        const kindCell = withKind ? h('td', {}, kindSelect(r)) : null;
        return h(
          'tr',
          {},
          h(
            'td',
            {},
            textIn(r.account, v => ((r.account = v), onChange()), { list: 'hw-accounts', 'aria-label': pick(`Account, row ${j + 1}`, `खाता, पंक्ति ${j + 1}`), placeholder: pick('Account', 'खाता') }),
          ),
          h(
            'td',
            {},
            amountIn(r.debit, v => ((r.debit = v), onChange()), pick(`Debit, row ${j + 1}`, `नाम, पंक्ति ${j + 1}`)),
          ),
          h(
            'td',
            {},
            amountIn(r.credit, v => ((r.credit = v), onChange()), pick(`Credit, row ${j + 1}`, `जमा, पंक्ति ${j + 1}`)),
          ),
          kindCell,
          h(
            'td',
            {},
            rows.length > 1
              ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': pick(`Remove row ${j + 1}`, `पंक्ति ${j + 1} हटाएँ`), onclick: () => (rows.splice(j, 1), render(), onChange()) }, '×')
              : null,
          ),
        );
      }),
    );
  };
  render();
  return h(
    'div',
    {},
    h(
      'div',
      { class: 'tablewrap' },
      h(
        'table',
        { class: 'inputs hw-tb' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', {}, ...bi('Account', 'खाता')),
            h('th', { class: 'num' }, ...bi('Debit ₹', 'नाम ₹')),
            h('th', { class: 'num' }, ...bi('Credit ₹', 'जमा ₹')),
            withKind ? h('th', {}, ...bi('What it is', 'यह क्या है')) : null,
            h('th', {}),
          ),
        ),
        tbody,
      ),
    ),
    h('button', { type: 'button', class: 'button ghost small', onclick: () => (rows.push(blankRow()), render(), onChange()) }, ...bi('+ row', '+ पंक्ति')),
  );
}

function kindSelect(r: DTbRow): HTMLElement {
  const d = parseAmount(r.debit),
    side: Side = d && !d.isZero() ? 'DR' : 'CR';
  const guess = r.account.trim() ? classifyTbItem(r.account, side) : null;
  const value = r.kind ?? guess?.kind;
  const el = select(value, TB_KINDS, v => ((r.kind = v), save()), { 'aria-label': pick('What it is', 'यह क्या है') });
  return h(
    'span',
    { class: 'hw-kind' },
    el,
    guess && !guess.sure && !r.kind ? h('span', { class: 'hw-unsure', title: pick('Guessed from its side: please check', 'पक्ष से अनुमान: कृपया जाँचें') }, ' ?') : null,
  );
}

function tbStep(sec: HTMLElement, b: Books): void {
  const out = h('div', { 'aria-live': 'polite' });
  mount(
    sec,
    h('h3', {}, ...bi('3. Trial balance', '3. तलपट')),
    h(
      'p',
      { class: 'hint' },
      ...bi('Write your trial balance (from your own ledger) and check it. One mark is split as ½ per correct balance.', 'अपना तलपट (अपने खातों से) लिखें और जाँचें। हर सही शेष पर ½ अंक।'),
    ),
    tbInputs(S.tb, save),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'button primary',
          'data-check-tb': '',
          onclick: () => {
            const c = checkTrialBalance(b.tb, S.tb as StudentTbRow[]);
            void recordAttempt({
              t: Date.now(),
              skill: 'homework-tb',
              clause: 'XI.2.tb',
              seed: 0,
              mode: 'PRACTICE',
              marks: c.halves,
              outOf: c.outOfHalves,
              hintsUsed: 0,
              mistakes: c.rows.filter(r => r.status !== 'OK').map(r => r.status),
              correctParts: c.halves,
              parts: c.outOfHalves,
            });
            const bad = c.rows.filter(r => r.status !== 'OK');
            mount(
              out,
              h(
                'p',
                { class: `hw-score ${bad.length === 0 ? 'good' : ''}`, 'data-tb-score': `${c.halves}/${c.outOfHalves}` },
                ...bi(`${c.halves} of ${c.outOfHalves} balances right`, `${c.outOfHalves} में से ${c.halves} शेष सही`),
              ),
              ...c.notes.map(n => h('p', { class: 'note warn' }, ...biT(n))),
              bad.length
                ? h('ul', { class: 'hw-why' }, ...bad.map(r => h('li', {}, h('span', { class: 'hw-tag' }, ...bi(STATUS_TEXT[r.status][0], STATUS_TEXT[r.status][1])), ' ', ...biT(r.why))))
                : null,
              c.tally ? tallyView(c.tally) : null,
              h('details', {}, h('summary', {}, ...bi('Show the correct trial balance', 'सही तलपट देखें')), correctTb(b)),
            );
            announce(pick(`${c.halves} of ${c.outOfHalves} balances right.`, `${c.outOfHalves} में से ${c.halves} शेष सही।`));
          },
        },
        ...bi('Check my trial balance', 'मेरा तलपट जाँचें'),
      ),
    ),
    out,
  );
}

function correctTb(b: Books): HTMLElement {
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data' },
      h('thead', {}, h('tr', {}, h('th', {}, ...bi('Account', 'खाता')), h('th', { class: 'num' }, ...bi('Dr ₹', 'नाम ₹')), h('th', { class: 'num' }, ...bi('Cr ₹', 'जमा ₹')))),
      h(
        'tbody',
        {},
        ...b.tb.map(r => h('tr', {}, h('td', {}, r.acct.en), h('td', { class: 'num' }, r.debit.isZero() ? '' : fmt(r.debit)), h('td', { class: 'num' }, r.credit.isZero() ? '' : fmt(r.credit)))),
        h(
          'tr',
          { class: 'total' },
          h('td', {}, h('b', {}, ...bi('Total', 'योग'))),
          h('td', { class: 'num' }, h('b', {}, fmt(b.totalDebit))),
          h('td', { class: 'num' }, h('b', {}, fmt(b.totalCredit))),
        ),
      ),
    ),
  );
}

function tallyView(r: TallyReport): HTMLElement {
  const agrees = r.difference.isZero();
  return h(
    'div',
    { class: `hw-tally note ${agrees ? 'good' : 'warn'}`, 'data-tally': agrees ? 'agrees' : 'differs' },
    h(
      'p',
      {},
      h('b', {}, ...bi('Why doesn’t it tally?', 'मिलान क्यों नहीं?')),
      ' ',
      ...bi(
        `Debit ${fmt(r.totalDebit)} · Credit ${fmt(r.totalCredit)}${agrees ? '' : ` · difference ${fmt(r.difference.abs())}`}`,
        `नाम ${fmt(r.totalDebit)} · जमा ${fmt(r.totalCredit)}${agrees ? '' : ` · अंतर ${fmt(r.difference.abs())}`}`,
      ),
    ),
    h('ul', {}, ...r.findings.map(f => h('li', { 'data-finding': f.kind, 'data-strength': f.strength }, f.strength === 'fixes' && !agrees ? h('b', {}, '✓ ') : null, ...biT(f.text)))),
    agrees ? null : h('p', { class: 'muted' }, ...bi('These are leads to check in your ledger, not certainties.', 'ये अपने खातों में जाँचने के संकेत हैं, निश्चित उत्तर नहीं।')),
  );
}

// ─────────────────────────── final accounts ───────────────────────────

type FaWhere = 'books' | 'own';
function faStep(sec: HTMLElement, lines: FaLine[], where: FaWhere): void {
  const own = where === 'own';
  const adjs = own ? S.ownAdjs : S.adjs;
  const out = h('div', { 'aria-live': 'polite' });
  const adjBox = h('div', {});
  const accountOpts = (need: 'expense' | 'income' | 'asset' | 'none') =>
    lines
      .filter(l => (need === 'asset' ? l.kind === 'FIXED_ASSET' : need === 'expense' ? /EXPENSE/.test(l.kind) : need === 'income' ? /INCOME/.test(l.kind) : false))
      .map(l => ({ id: l.name, en: l.name, hi: l.name }));
  const renderAdj = () => {
    mount(
      adjBox,
      ...adjs.map((a, j) => {
        const info = ADJ_KINDS.find(k => k.id === a.kind)!;
        const opts = accountOpts(info.needs);
        return h(
          'div',
          { class: 'fieldgrid hw-adj' },
          field(
            'Adjustment',
            'समायोजन',
            select(a.kind, ADJ_KINDS, v => ((a.kind = v), (a.account = ''), renderAdj(), save())),
          ),
          info.needs !== 'none'
            ? field(
                'On',
                'किस पर',
                select(a.account || undefined, opts, v => ((a.account = v), save())),
              )
            : null,
          field(
            info.percent ? 'Rate %' : 'Amount ₹',
            info.percent ? 'दर %' : 'राशि ₹',
            amountIn(a.amount, v => ((a.amount = v), save())),
          ),
          h('button', { type: 'button', class: 'icon-btn', 'aria-label': pick(`Remove adjustment ${j + 1}`, `समायोजन ${j + 1} हटाएँ`), onclick: () => (adjs.splice(j, 1), renderAdj(), save()) }, '×'),
        );
      }),
    );
  };
  renderAdj();
  const val = (k: 'closing' | 'gp' | 'np' | 'bs') => (own ? S[`own${k[0]!.toUpperCase()}${k.slice(1)}` as 'ownClosing'] : S[k]);
  const set = (k: 'closing' | 'gp' | 'np' | 'bs', v: string) => {
    if (own) (S as unknown as Record<string, string>)[`own${k[0]!.toUpperCase()}${k.slice(1)}`] = v;
    else S[k] = v;
    save();
  };
  const lossBox = (which: 'gp' | 'np') => {
    const key = own ? (which === 'gp' ? 'ownGpLoss' : 'ownNpLoss') : which === 'gp' ? 'gpLoss' : 'npLoss';
    return h(
      'label',
      { class: 'hw-loss' },
      h('input', { type: 'checkbox', checked: S[key], onchange: (e: Event) => ((S[key] = (e.target as HTMLInputElement).checked), save()) }),
      ' ',
      ...bi('it is a loss', 'यह हानि है'),
    );
  };
  mount(
    sec,
    h('h3', {}, ...bi(own ? 'Final accounts from this trial balance' : '4. Final accounts', own ? 'इस तलपट से अंतिम खाते' : '4. अंतिम खाते')),
    h(
      'p',
      { class: 'hint' },
      ...bi(
        'Add closing stock and the adjustments in your question, prepare the accounts in your notebook, then enter three figures to check (1 mark each).',
        'अंतिम स्टॉक और प्रश्न के समायोजन जोड़ें, कॉपी में खाते बनाएँ, फिर जाँच के लिए तीन आँकड़े भरें (प्रत्येक 1 अंक)।',
      ),
    ),
    h(
      'div',
      { class: 'fieldgrid' },
      field(
        'Closing stock ₹',
        'अंतिम स्टॉक ₹',
        amountIn(val('closing'), v => set('closing', v)),
      ),
    ),
    adjBox,
    h('button', { type: 'button', class: 'button ghost small', onclick: () => (adjs.push({ kind: 'OUTSTANDING', account: '', amount: '' }), renderAdj(), save()) }, ...bi('+ adjustment', '+ समायोजन')),
    h(
      'div',
      { class: 'fieldgrid hw-fa-answers' },
      h(
        'div',
        {},
        field(
          'Your gross profit ₹',
          'आपका सकल लाभ ₹',
          amountIn(val('gp'), v => set('gp', v)),
        ),
        lossBox('gp'),
      ),
      h(
        'div',
        {},
        field(
          'Your net profit ₹',
          'आपका शुद्ध लाभ ₹',
          amountIn(val('np'), v => set('np', v)),
        ),
        lossBox('np'),
      ),
      field(
        'Your balance sheet total ₹',
        'आपके तुलन पत्र का योग ₹',
        amountIn(val('bs'), v => set('bs', v)),
      ),
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'button primary',
          'data-check-fa': where,
          onclick: () => {
            const f = checkFinalAccounts(
              lines,
              val('closing'),
              adjs as AdjInput[],
              own ? { gp: S.ownGp, gpIsLoss: S.ownGpLoss, np: S.ownNp, npIsLoss: S.ownNpLoss, bsTotal: S.ownBs } : { gp: S.gp, gpIsLoss: S.gpLoss, np: S.np, npIsLoss: S.npLoss, bsTotal: S.bs },
            );
            if (!f.accounts) {
              mount(out, h('p', { class: 'note warn', role: 'alert' }, ...biT(f.problem!)));
              return;
            }
            const answered = f.parts.filter(p => p.status !== 'NOT_ANSWERED').length;
            if (answered)
              void recordAttempt({
                t: Date.now(),
                skill: 'homework-final-accounts',
                clause: 'XI.3.trading-pl',
                seed: 0,
                mode: 'PRACTICE',
                marks: f.marks,
                outOf: f.outOf,
                hintsUsed: 0,
                mistakes: f.parts.filter(p => p.status === 'WRONG').map(p => p.part),
                correctParts: f.marks,
                parts: f.outOf,
              });
            mount(
              out,
              h('p', { class: `hw-score ${f.marks === f.outOf ? 'good' : ''}`, 'data-fa-score': `${f.marks}/${f.outOf}` }, ...bi(`${f.marks} out of ${f.outOf}`, `${f.outOf} में से ${f.marks}`)),
              h(
                'ul',
                { class: 'hw-why' },
                ...f.parts.map(p =>
                  h(
                    'li',
                    { 'data-part': p.part, 'data-status': p.status },
                    h(
                      'span',
                      { class: 'hw-tag' },
                      ...bi(p.status === 'OK' ? 'Right' : p.status === 'WRONG' ? 'Check' : 'Not entered', p.status === 'OK' ? 'सही' : p.status === 'WRONG' ? 'जाँचें' : 'नहीं भरा'),
                    ),
                    ' ',
                    ...biT(p.why),
                  ),
                ),
              ),
              h('details', {}, h('summary', {}, ...bi('Show the Trading A/c, P&L A/c and Balance Sheet', 'व्यापार खाता, लाभ-हानि खाता और तुलन पत्र देखें')), faTables(f.accounts)),
            );
            announce(pick(`Final accounts: ${f.marks} out of ${f.outOf}.`, `अंतिम खाते: ${f.outOf} में से ${f.marks}।`));
          },
        },
        ...bi('Check my final accounts', 'मेरे अंतिम खाते जाँचें'),
      ),
    ),
    out,
  );
}

function tAccount(
  caption: string[] | (HTMLElement | string)[],
  left: readonly { label: string; amount: Money }[],
  right: readonly { label: string; amount: Money }[],
  total: Money,
  heads: [string, string],
): HTMLElement {
  const n = Math.max(left.length, right.length);
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data hw-fa' },
      h('caption', {}, ...caption),
      h('thead', {}, h('tr', {}, h('th', {}, heads[0]), h('th', { class: 'num' }, '₹'), h('th', {}, heads[1]), h('th', { class: 'num' }, '₹'))),
      h(
        'tbody',
        {},
        ...Array.from({ length: n }, (_, k) =>
          h(
            'tr',
            {},
            h('td', {}, left[k]?.label ?? ''),
            h('td', { class: 'num' }, left[k] ? fmt(left[k]!.amount) : ''),
            h('td', {}, right[k]?.label ?? ''),
            h('td', { class: 'num' }, right[k] ? fmt(right[k]!.amount) : ''),
          ),
        ),
        h('tr', { class: 'total' }, h('td', {}), h('td', { class: 'num' }, h('b', {}, fmt(total))), h('td', {}), h('td', { class: 'num' }, h('b', {}, fmt(total)))),
      ),
    ),
  );
}

function faTables(fa: FinalAccounts): HTMLElement {
  const row = (r: { label: string; amount: Money }) => ({ label: r.label, amount: r.amount });
  return h(
    'div',
    { class: 'hw-fa-wrap' },
    tAccount(bi('Trading A/c', 'व्यापार खाता'), fa.trading.debit.map(row), fa.trading.credit.map(row), fa.trading.total, ['Dr.', 'Cr.']),
    tAccount(bi('Profit and Loss A/c', 'लाभ-हानि खाता'), fa.profitLoss.debit.map(row), fa.profitLoss.credit.map(row), fa.profitLoss.total, ['Dr.', 'Cr.']),
    tAccount(bi('Balance Sheet', 'तुलन पत्र'), fa.balanceSheet.liabilities.map(row), fa.balanceSheet.assets.map(row), fa.balanceSheet.totalAssets, [
      pick('Liabilities', 'देयताएँ'),
      pick('Assets', 'परिसंपत्तियाँ'),
    ]),
  );
}

// ─────────────────────────── my trial balance doesn't tally ───────────────────────────

function ownTb(body: HTMLElement): void {
  const out = h('div', { 'aria-live': 'polite' });
  const faSec = h('section', { class: 'hw-step' });
  mount(
    body,
    h(
      'p',
      { class: 'hint' },
      ...bi(
        'Copy your trial balance as you wrote it, with the totals you got. You will see the likely reasons it does not agree; when it agrees, you can check your final accounts from it.',
        'अपना तलपट जैसा लिखा वैसा भरें, अपने योग सहित। आपको न मिलने के संभावित कारण दिखेंगे; मिल जाने पर इससे अंतिम खाते जाँच सकते हैं।',
      ),
    ),
    tbInputs(S.own, save, true),
    h(
      'div',
      { class: 'fieldgrid' },
      field(
        'Your debit total ₹ (optional)',
        'आपका नाम योग ₹ (वैकल्पिक)',
        amountIn(S.ownDr, v => ((S.ownDr = v), save())),
      ),
      field(
        'Your credit total ₹ (optional)',
        'आपका जमा योग ₹ (वैकल्पिक)',
        amountIn(S.ownCr, v => ((S.ownCr = v), save())),
      ),
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'button primary',
          'data-find': '',
          onclick: () => {
            const bad: number[] = [];
            const rows: { name: string; side: Side; amount: Money; kind: TbKind }[] = [];
            S.own.forEach((r, j) => {
              if (!r.account.trim() && !r.debit.trim() && !r.credit.trim()) return;
              const d = r.debit.trim() ? parseAmount(r.debit) : Money.ZERO,
                c = r.credit.trim() ? parseAmount(r.credit) : Money.ZERO;
              if (!r.account.trim() || !d || !c || d.isZero() === c.isZero()) return void bad.push(j + 1);
              const side: Side = d.isZero() ? 'CR' : 'DR';
              rows.push({ name: r.account.trim(), side, amount: d.isZero() ? c : d, kind: r.kind ?? classifyTbItem(r.account, side).kind });
            });
            if (bad.length || !rows.length) {
              mount(
                out,
                h(
                  'p',
                  { class: 'note warn', role: 'alert' },
                  ...bi(
                    rows.length ? `Row ${bad.join(', ')}: write the account and ONE amount, in either the debit or the credit column.` : 'Write at least one row.',
                    rows.length ? `पंक्ति ${bad.join(', ')}: खाता और एक ही राशि लिखें, नाम या जमा स्तंभ में।` : 'कम से कम एक पंक्ति लिखें।',
                  ),
                ),
              );
              mount(faSec);
              return;
            }
            const typed = { debit: S.ownDr.trim() ? parseAmount(S.ownDr) : null, credit: S.ownCr.trim() ? parseAmount(S.ownCr) : null };
            const rep = findTallyErrors(rows, typed);
            mount(out, tallyView(rep));
            if (rep.difference.isZero()) {
              // the same name twice would confuse the final accounts: number them
              const seen = new Map<string, number>();
              const lines: FaLine[] = rows.map(r => {
                const n = (seen.get(r.name) ?? 0) + 1;
                seen.set(r.name, n);
                return { name: n > 1 ? `${r.name} (${n})` : r.name, kind: r.kind, side: r.side, amount: r.amount };
              });
              faStep(faSec, lines, 'own');
            } else mount(faSec);
            announce(
              rep.difference.isZero()
                ? pick('Your trial balance agrees.', 'आपका तलपट मिलता है।')
                : pick(`Difference ${fmt(rep.difference.abs())}. ${rep.findings.length} things to check.`, `अंतर ${fmt(rep.difference.abs())}। ${rep.findings.length} बातें जाँचें।`),
            );
          },
        },
        ...bi('Find why', 'कारण खोजें'),
      ),
    ),
    out,
    faSec,
  );
}
