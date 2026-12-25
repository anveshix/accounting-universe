import {
  CARDS,
  CORE_SIMULATORS,
  clauseById,
  coreSimById,
  coreSimulatorsFor,
  recentActivities,
  reviewSummary,
  simulatorById,
  skillTitle,
  summariseCoreSimProgress,
  unitById,
  type Activity,
  type ClassLevel,
  type CoreSimId,
} from '@accounting-universe/curriculum';
import type { Key } from '@accounting-universe/curriculum/i18n';
import { Money } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { icon, iconForLab, type IconName } from '../icons';
import { ALL_LABS, PAGES, coverage, hrefOf, labById, titleOf } from '../labs';
import { pulseLedgerConfirmation } from '../motion';
import { state } from '../state';
import { seen, setProfile } from '../store';
import { navigate } from '../router';
import { en, topicTitle, tr } from '../i18n';
import { announce } from '../ui';
import { currentRewards, questsPanel, runCard, voucherCard } from '../rewards-ui';
import { todayPanel } from '../review-ui';
import { renderBalanceBeamSvg } from '../sim-labs/shell';
import { accountingCycle } from '../experience/cycle';
import { cashFlowBand } from '../experience/cashflow';

interface HeroVoucherLine {
  readonly lf: string;
  readonly particulars: string;
  /** Traditional (Personal / Real / Nominal) classification of the account. */
  readonly kind: 'Personal' | 'Real' | 'Nominal';
  readonly side: 'Dr' | 'Cr';
  readonly baseRupees: number;
}

const TRADITIONAL: Record<HeroVoucherLine['kind'], { rule: string; dr: string; cr: string }> = {
  Personal: { rule: 'Debit the receiver · Credit the giver', dr: 'receiver', cr: 'giver' },
  Real: { rule: 'Debit what comes in · Credit what goes out', dr: 'comes in', cr: 'goes out' },
  Nominal: { rule: 'Debit expenses & losses · Credit incomes & gains', dr: 'expense / loss', cr: 'income / gain' },
};

/** The traditional (golden) rules of debit and credit, applied to the lines of the voucher on show. */
function traditionalRules(lines: readonly HeroVoucherLine[]): HTMLElement {
  return h(
    'details',
    { class: 'hero-trad', 'data-hero-traditional': '', open: '' },
    h('summary', {}, 'Traditional rules · Personal, Real, Nominal'),
    h('ul', { class: 'hero-trad-rules' }, ...(Object.keys(TRADITIONAL) as HeroVoucherLine['kind'][]).map(k => h('li', {}, h('b', {}, `${k} A/c: `), TRADITIONAL[k].rule))),
    h(
      'table',
      { class: 'hero-trad-table' },
      h('caption', { class: 'sr-only' }, 'Traditional rule applied to each line of this voucher'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Account'), h('th', { scope: 'col' }, 'Type'), h('th', { scope: 'col' }, 'Why this side'))),
      h(
        'tbody',
        {},
        ...lines.map(l =>
          h(
            'tr',
            {},
            h('td', {}, l.particulars.replace(/^To /, '').replace(/ \(Dr\)$/, '')),
            h('td', {}, l.kind),
            h('td', {}, `${l.side === 'Dr' ? 'Debit' : 'Credit'}: ${TRADITIONAL[l.kind][l.side === 'Dr' ? 'dr' : 'cr']}`),
          ),
        ),
      ),
    ),
    h('p', { class: 'hint' }, 'Modern view: Assets = Liabilities + Capital — both views give the same Dr = Cr.'),
  );
}

interface HeroVoucherSpec {
  readonly code: string;
  readonly tab: string;
  readonly folio: string;
  readonly title: string;
  readonly narration: string;
  readonly targetLab: CoreSimId;
  readonly errorDeltaRupees: number;
  readonly lines: readonly HeroVoucherLine[];
}

function fmtRupees(amount: number): string {
  return Money.rupees(Math.max(0, Math.round(amount))).format();
}

function getHeroVouchers(cls: ClassLevel, route: string): readonly HeroVoucherSpec[] {
  const isXII = cls === 'XII';
  const isCas = isXII && route === 'OPTION_II_COMPUTERISED';
  if (isCas) {
    return [
      {
        code: 'VCH-104',
        tab: '01 Payroll',
        folio: 'CAS · Payment Voucher',
        title: 'Maker–Checker Verified Payroll Run',
        narration: 'Being monthly establishment salaries & statutory TDS posted via CAS voucher pipeline.',
        targetLab: 'computerised-accounting-lab',
        errorDeltaRupees: 6400,
        lines: [
          { lf: '5201', particulars: 'Salaries & Wages A/c (Dr)', kind: 'Nominal', side: 'Dr', baseRupees: 64000 },
          { lf: '2108', particulars: 'To TDS Payable A/c', kind: 'Personal', side: 'Cr', baseRupees: 6400 },
          { lf: '1202', particulars: 'To HDFC Bank A/c', kind: 'Real', side: 'Cr', baseRupees: 57600 },
        ],
      },
      {
        code: 'VCH-109',
        tab: '02 Capex',
        folio: 'CAS · Asset Acquisition',
        title: 'Fixed Asset Master + Sub-Ledger Sync',
        narration: 'Being CNC equipment capitalised into Asset Register with automated SLM schedule.',
        targetLab: 'computerised-accounting-lab',
        errorDeltaRupees: 18000,
        lines: [
          { lf: '1104', particulars: 'Plant & Machinery A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 180000 },
          { lf: '1409', particulars: 'Input IGST A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 32400 },
          { lf: '1202', particulars: 'To HDFC Bank A/c', kind: 'Real', side: 'Cr', baseRupees: 212400 },
        ],
      },
      {
        code: 'VCH-115',
        tab: '03 Audit',
        folio: 'CAS · Period Lock',
        title: 'Closing Adjustment & Audit Hash',
        narration: 'Being annual depreciation batch posted and period locked against back-dated edits.',
        targetLab: 'computerised-accounting-lab',
        errorDeltaRupees: 3000,
        lines: [
          { lf: '5402', particulars: 'Depreciation Expense A/c (Dr)', kind: 'Nominal', side: 'Dr', baseRupees: 18000 },
          { lf: '1194', particulars: 'To Accumulated Depreciation A/c', kind: 'Real', side: 'Cr', baseRupees: 18000 },
        ],
      },
    ];
  }
  if (isXII) {
    return [
      {
        code: 'FOLIO XII-A',
        tab: '01 Appropriation',
        folio: 'Partnership · P&L Appropriation',
        title: 'Interest on Capital & Divisible Profit (3 : 2)',
        narration: 'Being net profit appropriated between Aarav & Meera as per Partnership Deed.',
        targetLab: 'partnership-lab',
        errorDeltaRupees: 12000,
        lines: [
          { lf: '3101', particulars: 'P&L Appropriation A/c (Dr)', kind: 'Nominal', side: 'Dr', baseRupees: 168000 },
          { lf: '2401', particulars: 'To Aarav Capital A/c (IoC + Share)', kind: 'Personal', side: 'Cr', baseRupees: 100800 },
          { lf: '2402', particulars: 'To Meera Capital A/c (IoC + Share)', kind: 'Personal', side: 'Cr', baseRupees: 67200 },
        ],
      },
      {
        code: 'FOLIO XII-B',
        tab: '02 Goodwill',
        folio: 'Admission · Sacrificing Ratio',
        title: 'Premium for Goodwill on Partner Admission',
        narration: 'Being incoming partner Kabir’s goodwill premium credited in sacrificing ratio 2 : 1.',
        targetLab: 'partnership-lab',
        errorDeltaRupees: 15000,
        lines: [
          { lf: '2490', particulars: 'Premium for Goodwill A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 90000 },
          { lf: '2401', particulars: 'To Aarav Capital A/c', kind: 'Personal', side: 'Cr', baseRupees: 60000 },
          { lf: '2402', particulars: 'To Meera Capital A/c', kind: 'Personal', side: 'Cr', baseRupees: 30000 },
        ],
      },
      {
        code: 'FOLIO XII-C',
        tab: '03 Forfeiture',
        folio: 'Company Accounts · Share Capital',
        title: 'Share Forfeiture & Pro-Rata Reissue',
        narration: 'Being 400 defaulted shares forfeited and surplus transferred to Capital Reserve.',
        targetLab: 'company-lab',
        errorDeltaRupees: 4000,
        lines: [
          { lf: '2001', particulars: 'Share Capital A/c (Dr)', kind: 'Personal', side: 'Dr', baseRupees: 40000 },
          { lf: '2014', particulars: 'To Calls-in-Arrears A/c', kind: 'Personal', side: 'Cr', baseRupees: 12000 },
          { lf: '2019', particulars: 'To Share Forfeiture A/c', kind: 'Personal', side: 'Cr', baseRupees: 28000 },
        ],
      },
    ];
  }
  return [
    {
      code: 'FOLIO XI-01',
      tab: '01 Capital',
      folio: 'Books of Original Entry · J.F. 01',
      title: 'Commencement of Business with Cash & Bank',
      narration: 'Being capital introduced by proprietor into cash chest and current bank account.',
      targetLab: 'equation-lab',
      errorDeltaRupees: 25000,
      lines: [
        { lf: '1001', particulars: 'Cash-in-Hand A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 75000 },
        { lf: '1002', particulars: 'Cash at Bank A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 175000 },
        { lf: '3001', particulars: 'To Proprietor Capital A/c', kind: 'Personal', side: 'Cr', baseRupees: 250000 },
      ],
    },
    {
      code: 'FOLIO XI-02',
      tab: '02 GST Trade',
      folio: 'Purchases Journal · J.F. 04',
      title: 'Credit Inventory Purchase with Input GST',
      narration: 'Being traded goods bought from Sharma Traders @ 18% GST (9% CGST + 9% SGST).',
      targetLab: 'journal-ledger-lab',
      errorDeltaRupees: 9000,
      lines: [
        { lf: '4101', particulars: 'Purchases A/c (Dr)', kind: 'Nominal', side: 'Dr', baseRupees: 50000 },
        { lf: '1401', particulars: 'Input CGST / SGST A/c (Dr)', kind: 'Real', side: 'Dr', baseRupees: 9000 },
        { lf: '2104', particulars: 'To Sharma Traders A/c', kind: 'Personal', side: 'Cr', baseRupees: 59000 },
      ],
    },
    {
      code: 'FOLIO XI-03',
      tab: '03 Closing',
      folio: 'Year-End Adjustment · J.F. 12',
      title: 'WDV Depreciation & Accrued Provision',
      narration: 'Being 10% WDV depreciation charged on machinery before Trial Balance extraction.',
      targetLab: 'depreciation-lab',
      errorDeltaRupees: 4000,
      lines: [
        { lf: '5301', particulars: 'Depreciation A/c (Dr)', kind: 'Nominal', side: 'Dr', baseRupees: 24000 },
        { lf: '1102', particulars: 'To Machinery A/c', kind: 'Real', side: 'Cr', baseRupees: 24000 },
      ],
    },
  ];
}

function buildHeroLedgerPreview(cls: ClassLevel, route: string): HTMLElement {
  const specs = getHeroVouchers(cls, route);
  let activeIdx = 0;
  let scalePct = 100;
  let injectError = false;
  const card = h('div', { class: 'hero-ledger-card' });

  const drawFolio = (animateTally: boolean) => {
    const cur = (specs[activeIdx] ?? specs[0])!;
    const lastCreditIdx = cur.lines.reduce((acc, l, idx) => (l.side === 'Cr' ? idx : acc), -1);

    let drSum = 0;
    let crSum = 0;
    const computedRows = cur.lines.map((line, idx) => {
      let amt = Math.round((line.baseRupees * scalePct) / 100);
      if (injectError && idx === lastCreditIdx) {
        amt = Math.max(0, amt - Math.round((cur.errorDeltaRupees * scalePct) / 100));
      }
      if (line.side === 'Dr') drSum += amt;
      else crSum += amt;
      return { ...line, amt, isTampered: injectError && idx === lastCreditIdx };
    });

    const balanced = drSum === crSum;
    const diffFormatted = fmtRupees(Math.abs(drSum - crSum));
    const drTotalText = fmtRupees(drSum);
    const crTotalText = fmtRupees(crSum);

    const tallyFoot = h(
      'tfoot',
      {},
      h(
        'tr',
        { class: balanced ? '' : 'tally-mismatch' },
        h('th', { scope: 'row', colspan: 2 }, balanced ? 'Double-Entry Tally' : `Suspense Diff (${diffFormatted})`),
        h('td', { class: 'num' }, drTotalText),
        h('td', { class: 'num' }, crTotalText),
      ),
    );

    const beamSvg = renderBalanceBeamSvg({
      leftLabel: 'Total Debit (Dr)',
      leftAmount: drTotalText,
      leftValue: drSum,
      rightLabel: 'Total Credit (Cr)',
      rightAmount: crTotalText,
      rightValue: crSum,
      balanced,
    });

    mount(
      card,
      h(
        'div',
        { class: 'hero-ledger-head' },
        h('span', { class: 'hero-ledger-kicker' }, `CBSE 055 · CLASS ${cls} · ${cur.code}`),
        h('span', { class: 'hero-ledger-badge' + (balanced ? '' : ' bad') }, icon(balanced ? 'check-circle' : 'scale', 14), ' ', balanced ? 'Dr = Cr Verified' : `Mismatch ${diffFormatted}`),
      ),
      h(
        'div',
        { class: 'hero-folio-tabs', role: 'group', 'aria-label': 'Sample accounting vouchers' },
        ...specs.map((sp, idx) =>
          h(
            'button',
            {
              type: 'button',
              class: 'hero-folio-tab' + (idx === activeIdx ? ' on' : ''),
              'aria-pressed': String(idx === activeIdx),
              onclick: () => {
                if (activeIdx === idx) return;
                activeIdx = idx;
                injectError = false;
                scalePct = 100;
                drawFolio(true);
              },
            },
            sp.tab,
          ),
        ),
      ),
      h('div', { class: 'hero-folio-meta' }, h('span', {}, cur.folio), h('p', { class: 'hero-ledger-title' }, cur.title)),
      h(
        'div',
        { class: 'hero-sandbox-controls' },
        h(
          'div',
          { class: 'hero-scale-label' },
          h('label', { for: 'hero-scale-range' }, `Scale transaction (${scalePct}%)`),
          h('input', {
            id: 'hero-scale-range',
            type: 'range',
            min: 50,
            max: 200,
            step: 25,
            value: scalePct,
            oninput: (e: Event) => {
              scalePct = Number((e.target as HTMLInputElement).value) || 100;
              drawFolio(false);
            },
          }),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'hero-error-toggle' + (injectError ? ' active' : ''),
            'aria-pressed': String(injectError),
            onclick: () => {
              injectError = !injectError;
              drawFolio(true);
            },
          },
          icon(injectError ? 'check-circle' : 'flame', 13),
          ' ',
          injectError ? 'Restore Dr = Cr' : 'Test Unbalanced Error',
        ),
      ),
      h('div', { class: 'hero-beam-wrap' }, beamSvg),
      h(
        'div',
        { class: 'hero-table-scroll', role: 'region', 'aria-label': tr('home.voucher.scroll'), tabindex: '0' },
        h(
          'table',
          { class: 'hero-ledger-table' },
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              h('th', { scope: 'col', class: 'lf-col' }, 'L.F.'),
              h('th', { scope: 'col' }, 'Particulars'),
              h('th', { scope: 'col', class: 'num' }, 'Dr (₹)'),
              h('th', { scope: 'col', class: 'num' }, 'Cr (₹)'),
            ),
          ),
          h(
            'tbody',
            {},
            ...computedRows.map(row =>
              h(
                'tr',
                { class: (row.side === 'Cr' ? 'cr-row' : 'dr-row') + (row.isTampered ? ' row-error' : '') },
                h('td', { class: 'lf-col' }, row.lf),
                h('td', {}, row.particulars),
                h('td', { class: 'num' }, row.side === 'Dr' ? fmtRupees(row.amt) : '—'),
                h('td', { class: 'num' }, row.side === 'Cr' ? fmtRupees(row.amt) : '—'),
              ),
            ),
          ),
          tallyFoot,
        ),
      ),
      traditionalRules(cur.lines),
      h(
        'div',
        { class: 'hero-folio-foot' },
        h('p', { class: 'hero-folio-narration' }, cur.narration),
        h('a', { class: 'hero-workbench-link', href: `#/sim-lab/${cur.targetLab}` }, 'Open Full Workbench'),
      ),
    );
    if (animateTally) pulseLedgerConfirmation(tallyFoot);
  };

  drawFolio(false);
  return h('div', { class: 'hero-preview', lang: 'en' }, card);
}

interface QuickDrillItem {
  readonly prompt: string;
  readonly tag: string;
  readonly options: readonly string[];
  readonly correct: number;
  readonly rule: string;
}

function getQuickDrills(cls: ClassLevel): readonly QuickDrillItem[] {
  if (cls === 'XII') {
    return [
      {
        tag: 'Partnership · Admission (CBSE XII)',
        prompt: 'Incoming partner Kabir brings ₹90,000 cash as Premium for Goodwill (sacrificing ratio 2 : 1). Which entry distributes goodwill?',
        options: [
          'Dr Premium for Goodwill A/c ₹90,000 → Cr Old Partners’ Capital A/cs (₹60,000 & ₹30,000)',
          'Dr Old Partners’ Capital A/cs ₹90,000 → Cr Premium for Goodwill A/c ₹90,000',
          'Dr Revaluation A/c ₹90,000 → Cr Kabir’s Capital A/c ₹90,000',
        ],
        correct: 0,
        rule: 'AS-26 / CBSE Partnership Rule: Cash goodwill brought in by a new partner is credited to sacrificing partners in their sacrificing ratio (2 : 1).',
      },
      {
        tag: 'Company Accounts · Share Forfeiture (CBSE XII)',
        prompt: '400 shares of ₹10 each (fully called) are forfeited for non-payment of final call of ₹3/share. What amount is debited to Share Capital A/c?',
        options: ['Dr Share Capital A/c ₹2,800 (amount received)', 'Dr Share Capital A/c ₹4,000 (called-up value: 400 × ₹10)', 'Dr Share Capital A/c ₹1,200 (unpaid call)'],
        correct: 1,
        rule: 'On forfeiture, Share Capital A/c is always debited with the CALLED-UP face value (₹4,000); received ₹2,800 goes to Share Forfeiture A/c and unpaid ₹1,200 to Calls-in-Arrears A/c.',
      },
      {
        tag: 'Financial Statements · Cash Flow (CBSE XII)',
        prompt: 'Machinery costing ₹1,20,000 (accumulated depreciation ₹45,000) is sold for ₹85,000 cash. Where does the ₹85,000 cash inflow appear?',
        options: ['Operating Activities (+₹85,000)', 'Investing Activities (+₹85,000 sale proceeds; ₹10,000 gain deducted in Operating)', 'Financing Activities (+₹85,000)'],
        correct: 1,
        rule: 'AS-3 (Revised): Cash proceeds from disposal of fixed assets (+₹85,000) belong to Investing Activities, while the non-operating gain of ₹10,000 is deducted from Net Profit in Operating Activities.',
      },
    ];
  }
  return [
    {
      tag: 'Modern Approach · Asset Swap (CBSE XI)',
      prompt: 'Purchased office furniture for ₹35,000 by cheque from HDFC Bank. Which double-entry rule applies?',
      options: [
        'Dr Furniture A/c ₹35,000 (Asset ↑) · Cr Bank A/c ₹35,000 (Asset ↓)',
        'Dr Purchases A/c ₹35,000 (Expense ↑) · Cr Cash A/c ₹35,000 (Asset ↓)',
        'Dr Bank A/c ₹35,000 (Asset ↑) · Cr Furniture A/c ₹35,000 (Asset ↓)',
      ],
      correct: 0,
      rule: 'Furniture is a Fixed Asset (not traded goods, so never Dr Purchases). Increase in Furniture Asset is Debited; decrease in Bank Asset is Credited.',
    },
    {
      tag: 'Accrual Basis · Outstanding Expense (CBSE XI)',
      prompt: 'Monthly showroom rent of ₹12,000 is due on 31 March but still unpaid. How is it adjusted at year-end?',
      options: [
        'No entry until cash is paid in April',
        'Dr Rent Expense A/c ₹12,000 (Expense ↑) · Cr Outstanding Rent A/c ₹12,000 (Liability ↑)',
        'Dr Outstanding Rent A/c ₹12,000 · Cr Cash A/c ₹12,000',
      ],
      correct: 1,
      rule: 'Matching & Accrual Concept: Expenses incurred in the current accounting period must be debited this year, and the unpaid obligation creates a Representative Personal Liability (Cr).',
    },
    {
      tag: 'GST Input Credit · Credit Purchase (CBSE XI)',
      prompt: 'Bought traded goods list-priced ₹50,000 on credit from Mehta Sons @ 18% intra-state GST (9% CGST + 9% SGST).',
      options: [
        'Dr Purchases ₹50,000 + Dr Input CGST ₹4,500 + Dr Input SGST ₹4,500 → Cr Mehta Sons ₹59,000',
        'Dr Purchases ₹59,000 → Cr Output GST ₹9,000 + Cr Mehta Sons ₹50,000',
        'Dr Mehta Sons ₹59,000 → Cr Sales ₹50,000 + Cr Output IGST ₹9,000',
      ],
      correct: 0,
      rule: 'Input GST paid on purchases is an adjustable asset/claim (Debited separately as Input CGST & Input SGST), while the supplier is Credited with the full invoice total ₹59,000.',
    },
  ];
}

function buildQuickDrillWidget(cls: ClassLevel): HTMLElement {
  const drills = getQuickDrills(cls);
  let idx = 0;
  let picked: number | null = null;
  let streak = 0;
  const box = h('section', { class: 'panel home-drill-panel', 'aria-labelledby': 'home-drill-title' });

  const draw = () => {
    const item = (drills[idx] ?? drills[0])!;
    const answered = picked !== null;
    const isRight = picked === item.correct;
    const feedbackNode = answered
      ? h('div', { class: 'note ' + (isRight ? 'good' : 'warn') + ' home-drill-feedback' }, h('b', {}, isRight ? tr('home.drill.correct') : tr('home.drill.wrong')), ' ', en(item.rule))
      : null;

    mount(
      box,
      h(
        'div',
        { class: 'home-drill-head' },
        h(
          'div',
          {},
          h('span', { class: 'kicker' }, icon('target', 14), ' ', tr('home.drill.kicker')),
          h('h3', { id: 'home-drill-title', class: 'home-drill-h3' }, tr('home.drill.h3')),
          h('p', { class: 'muted-line flush-bottom' }, tr('home.drill.sub')),
        ),
        h(
          'div',
          { class: 'home-drill-score', lang: 'en' },
          h('span', { class: 'simlab-code-pill' }, `${idx + 1} / ${drills.length}`),
          streak > 0 ? h('span', { class: 'chip solved' }, icon('flame', 13), ` ${streak} streak`) : null,
        ),
      ),
      h(
        'div',
        { class: 'home-drill-card', lang: 'en' },
        h('span', { class: 'home-drill-tag' }, item.tag),
        h('p', { class: 'home-drill-prompt' }, item.prompt),
        h(
          'div',
          { class: 'home-drill-options', role: 'group', 'aria-label': 'Double-entry options' },
          ...item.options.map((opt, optIdx) => {
            const stateCls = picked === null ? '' : optIdx === item.correct ? ' opt-correct' : optIdx === picked ? ' opt-wrong' : ' opt-dim';
            return h(
              'button',
              {
                type: 'button',
                class: 'home-drill-opt' + stateCls,
                'data-drill-opt': String(optIdx),
                onclick: () => {
                  if (picked !== null) return;
                  picked = optIdx;
                  if (optIdx === item.correct) streak++;
                  else streak = 0;
                  draw();
                },
              },
              h('span', { class: 'opt-letter' }, String.fromCharCode(65 + optIdx)),
              h('span', { class: 'opt-text' }, opt),
            );
          }),
        ),
      ),
      feedbackNode,
      h(
        'div',
        { class: 'home-drill-foot' },
        h(
          'button',
          {
            type: 'button',
            class: answered ? 'primary small' : 'small',
            onclick: () => {
              idx = (idx + 1) % drills.length;
              picked = null;
              draw();
            },
          },
          tr('home.drill.next'),
        ),
        h('a', { class: 'home-drill-trainer-link', href: '#/trainer' }, tr('home.drill.more')),
      ),
    );
    if (feedbackNode && isRight) pulseLedgerConfirmation(feedbackNode);
  };

  draw();
  return box;
}

/** One entry in a Home group: a link with an icon, a title and one line saying what it does. */
interface HomeLink {
  readonly href: string;
  /** stable hook for tests and for the other parts of the app that point at Home (data-home-…) */
  readonly hook: string;
  readonly icon: IconName;
  readonly title: () => Node | string;
  readonly sub: () => Node | string;
  readonly feature?: boolean;
}

/**
 * SIMULATE: real-work simulations shown as tiles at the top of the Simulate group. New simulations add ONE entry here
 * (the homework checker "अपना सवाल" sits in the Practise list instead, which keeps Home inside its height budget); the grid widens its first tiles so no row is left with an
 * empty slot, whatever the count.
 */
export const SIMULATE_FEATURES: readonly HomeLink[] = [
  { href: '#/erp', hook: 'data-home-erp', icon: 'monitor', title: () => tr('home.erp.btn'), sub: () => tr('home.erp.d'), feature: true },
  {
    href: '#/desk',
    hook: 'data-home-desk',
    icon: 'clipboard',
    title: () =>
      h('span', {}, tr('home.desk.t'), ' ', state.lang === 'hi' ? h('span', { class: 'bi-alt', lang: 'en' }, '(Accountant’s Desk)') : h('span', { class: 'bi-alt', lang: 'hi' }, '(एकाउंटेंट की मेज़)')),
    sub: () => tr('home.desk.d'),
  },
  { href: '#/business', hook: 'data-home-business', icon: 'wallet', title: () => tr('home.business.btn'), sub: () => tr('home.business.d') },
  { href: '#/sims', hook: 'data-home-sims', icon: 'layers', title: () => tr('home.sims.t'), sub: () => tr('home.sims.body') },
];

/** PRACTISE: question practice first, then the challenges (games that still mark every answer). */
const PRACTISE_LINKS: readonly HomeLink[] = [
  { href: '#/practice', hook: 'data-home-practice', icon: 'pencil', title: () => tr('home.practise'), sub: () => tr('home.practise.d') },
  { href: '#/check', hook: 'data-home-check', icon: 'check-circle', title: () => tr('home.check.t'), sub: () => tr('home.check.d') },
  { href: '#/weak', hook: 'data-home-weak', icon: 'target', title: () => tr('home.weak.t'), sub: () => tr('home.weak.d') },
  { href: '#/rescue', hook: 'data-home-rescue', icon: 'heart', title: () => tr('home.rescue.t'), sub: () => tr('home.rescue.d') },
  { href: '#/explain', hook: 'data-home-explain', icon: 'chalkboard', title: () => tr('home.peer.t'), sub: () => tr('home.peer.d') },
  { href: '#/detective', hook: 'data-home-detective', icon: 'search', title: () => tr('home.detective.t'), sub: () => tr('home.detective.d') },
  { href: '#/escape', hook: 'data-home-escape', icon: 'lock', title: () => tr('home.escape.btn'), sub: () => tr('home.escape.d') },
  { href: '#/arc', hook: 'data-home-arcs', icon: 'book', title: () => tr('home.arcs.btn'), sub: () => tr('home.arcs.d') },
  { href: '#/countdown', hook: 'data-home-countdown', icon: 'clock', title: () => tr('home.countdown.btn'), sub: () => tr('home.countdown.d') },
  { href: '#/league', hook: 'data-home-league', icon: 'medal', title: () => tr('home.league.btn'), sub: () => tr('home.league.d') },
];

function tile(l: HomeLink, wide: boolean): HTMLElement {
  return h(
    'a',
    { class: 'tile' + (l.feature ? ' tile-feature' : '') + (wide ? ' wide' : ''), href: l.href, [l.hook]: '' },
    h('span', { class: 'tile-icon' }, icon(l.icon, 26)),
    h('b', { class: 'tile-title' }, l.title()),
    h('span', { class: 'tile-sub' }, l.sub()),
  );
}

function launchList(links: readonly HomeLink[], label: string): HTMLElement {
  return h(
    'ul',
    { class: 'launch-list', 'aria-label': label },
    ...links.map(l =>
      h(
        'li',
        {},
        h(
          'a',
          { class: 'launch-row', href: l.href, [l.hook]: '' },
          h('span', { class: 'launch-icon' }, icon(l.icon, 20)),
          h('span', { class: 'launch-text' }, h('b', {}, l.title()), h('span', { class: 'launch-sub' }, l.sub())),
        ),
      ),
    ),
  );
}

/**
 * The four doors below the hero are accordions, not a wall of cards.
 *
 * The hero (live voucher workbench + the accounting-cycle picture) stays where it is, at the top of the page, and is
 * never collapsed: it is the product. Everything below it folds away, so a student on a 390 px phone meets one
 * decision at a time instead of ~8,000 px of scrolling.
 *
 * Collapsed content is `hidden`, not removed: every link, drill and progress panel keeps its DOM node, its ids and its
 * listeners, so saved progress, hooks and deep links are untouched. Open/closed is remembered per device.
 */
const HOME_OPEN_KEY = 'au-home-open';
const HOME_OPEN_DEFAULT: string[] = [];
function readOpenGroups(): Set<string> {
  try {
    const raw = localStorage.getItem(HOME_OPEN_KEY);
    if (raw === null) return new Set(HOME_OPEN_DEFAULT);
    const v: unknown = JSON.parse(raw);
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : HOME_OPEN_DEFAULT);
  } catch {
    return new Set(HOME_OPEN_DEFAULT);
  }
}
const openGroups = readOpenGroups();
function rememberOpen(): void {
  try {
    localStorage.setItem(HOME_OPEN_KEY, JSON.stringify([...openGroups]));
  } catch {
    /* storage blocked: the fold state lasts for this visit only */
  }
}

/** Open or close one group in place (no re-render, so nothing inside loses focus or state). */
function setGroupOpen(id: string, on: boolean, opts: { announce?: boolean } = {}): boolean {
  const section = document.getElementById(id);
  const btn = section?.querySelector<HTMLButtonElement>('.home-acc-btn');
  const body = document.getElementById(`${id}-body`);
  if (!section || !btn || !body) return false;
  if (on) openGroups.add(id);
  else openGroups.delete(id);
  rememberOpen();
  body.hidden = !on;
  btn.setAttribute('aria-expanded', String(on));
  section.classList.toggle('open', on);
  if (opts.announce) announce(`${btn.dataset['accTitle'] ?? id}: ${tr(on ? 'home.acc.open' : 'home.acc.closed')}`);
  return true;
}

interface AccordionSpec {
  readonly id: string;
  readonly iconName: IconName;
  readonly title: string;
  readonly sub: string;
  readonly actions?: HTMLElement | null;
  readonly className?: string;
  readonly children: readonly (Node | string | null | false)[];
}

function accordion(o: AccordionSpec): HTMLElement {
  const bodyId = `${o.id}-body`;
  const isOpen = openGroups.has(o.id);
  const btn = h(
    'button',
    {
      type: 'button',
      class: 'home-acc-btn',
      'data-home-acc': o.id,
      'aria-expanded': String(isOpen),
      'aria-controls': bodyId,
      'data-acc-title': o.title,
    },
    h('span', { class: 'home-group-icon' }, icon(o.iconName, 20)),
    h('span', { class: 'home-acc-copy' }, h('span', { class: 'home-acc-title' }, o.title), h('span', { class: 'muted-line home-acc-sub' }, o.sub)),
  );
  btn.addEventListener('click', () => {
    const next = !openGroups.has(o.id);
    if (setGroupOpen(o.id, next, { announce: true }) && next) {
      // reveal the first line of what just opened, so the click visibly did something on a phone
      const section = document.getElementById(o.id);
      if (section && section.getBoundingClientRect().top > window.innerHeight - 80) section.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });
  // the arrow is decoration (aria-hidden); it forwards taps to the real button so the whole right edge works
  const chev = h('span', { class: 'home-acc-chev', 'aria-hidden': 'true' }, icon('chevron', 18));
  chev.addEventListener('click', () => btn.click());
  const body = h('div', { class: 'home-acc-body', id: bodyId }, ...o.children);
  body.hidden = !isOpen;
  return h(
    'section',
    {
      // keep the group's own class (home-simulate, home-practise, …): existing CSS and hooks hang off it
      class: `home-group home-acc ${o.id}${o.className ? ' ' + o.className : ''}${isOpen ? ' open' : ''}`,
      id: o.id,
      'aria-labelledby': `${o.id}-h`,
      tabindex: -1,
    },
    h('div', { class: 'section-head home-group-head home-acc-head' }, h('h3', { id: `${o.id}-h`, class: 'home-acc-h' }, btn), o.actions ?? null, chev),
    body,
  );
}

interface Resolved {
  readonly href: string;
  readonly title: Node | string;
  readonly kind: Key;
}

/** Link and title for one remembered activity; null when it no longer exists in this version of the app. */
function resolveActivity(a: Activity): Resolved | null {
  switch (a.kind) {
    case 'practice':
      return { href: `#/practice/${encodeURIComponent(a.id)}`, title: en(skillTitle(a.id)), kind: 'home.kind.practice' };
    case 'workbench': {
      const cs = coreSimById(a.id);
      return cs ? { href: `#/sim-lab/${cs.id}`, title: state.lang === 'hi' ? cs.titleHi : cs.title, kind: 'home.kind.workbench' } : null;
    }
    case 'sim': {
      const sim = simulatorById(a.id);
      return sim ? { href: `#/sim/${sim.id}`, title: en(sim.title), kind: 'home.kind.sim' } : null;
    }
    case 'study':
      return clauseById(a.id) ? { href: `#/study/${a.id}`, title: topicTitle(a.id), kind: 'home.kind.study' } : null;
    case 'run':
      return { href: '#/run', title: tr('run.card.t'), kind: 'home.kind.run' };
    case 'lab': {
      const known = a.id.startsWith('card:') ? CARDS.some(c => c.id === a.id.slice(5)) : !!(labById(a.id) || PAGES.some(p => p.id === a.id));
      return known ? { href: hrefOf(a.id), title: en(titleOf(a.id)), kind: 'home.kind.lab' } : null;
    }
  }
}

/** "Continue where you left off": the newest activity as one big action, two more as small links, and what is due. */
export function continueBar(recent: readonly Activity[], dueCount: number): HTMLElement | null {
  const items = recent.map(resolveActivity).filter((x): x is Resolved => x !== null);
  const [top, ...more] = items;
  if (!top) return null;
  return h(
    'section',
    { class: 'panel home-continue', 'aria-labelledby': 'home-continue-h', 'data-home-continue': '' },
    h('span', { class: 'home-continue-icon' }, icon('compass', 24)),
    h(
      'div',
      { class: 'home-continue-text' },
      h('h3', { id: 'home-continue-h', class: 'flush-top' }, tr('home.continue.t')),
      h('p', { class: 'home-continue-what' }, h('span', { class: 'chip' }, tr(top.kind)), ' ', h('b', {}, top.title)),
      more.length || dueCount
        ? h(
            'p',
            { class: 'home-continue-more' },
            more.length ? h('span', {}, tr('home.continue.also'), ' ', ...more.slice(0, 2).flatMap((m, i) => [i ? ' · ' : '', h('a', { href: m.href }, m.title)])) : null,
            dueCount ? h('a', { class: 'chip hot', href: '#/progress', 'data-home-due': String(dueCount) }, icon('flame', 14), ' ', tr('home.continue.due', { n: dueCount })) : null,
          )
        : null,
    ),
    h('a', { class: 'button primary', href: top.href, 'data-home-continue-go': '' }, tr('home.continue.go')),
  );
}

export function homePage(rerender: () => void): HTMLElement {
  const cls = state.profile.cls;
  const choose = (c: ClassLevel) => {
    state.profile = { ...state.profile, cls: c };
    void setProfile(state.profile);
    rerender();
  };
  const cov = coverage(cls);
  const route = state.profile.route;
  const pct = Math.round((cov.interactive / cov.total) * 100);

  // CONTINUE + TODAY: filled from saved progress after the first paint, and silent when storage is unavailable
  // (private mode): the hero already offers a first step.
  const continueSlot = h('div', { class: 'home-continue-slot' });
  const todayBox = h('div', { class: 'today-slot today-hub' });
  void (async () => {
    try {
      const { r, a, s } = await currentRewards();
      const now = Date.now();
      const bar = continueBar(recentActivities(a, s, 6), reviewSummary(a, now).due);
      if (bar) mount(continueSlot, bar);
      mount(todayBox, runCard(r), voucherCard(r), todayPanel(a, r, now, cls), questsPanel(r));
    } catch {
      /* no stored progress: nothing to continue */
    }
  })();

  // Flagship workbenches for the chosen class and option
  const coreSims = coreSimulatorsFor(cls, route);
  const xiExposure = cls === 'XI' ? CORE_SIMULATORS.filter(s => s.id === 'computerised-accounting-lab') : [];
  const workbenchSpecs = [...coreSims, ...xiExposure];
  const workbenchGrid = h('div', { class: 'cards home-workbench-grid' });

  // On the 4-column layout the first few cards span two columns so the last row is never left with empty slots.
  const wideCount = (4 - (workbenchSpecs.length % 4)) % 4;
  const renderWorkbenches = (completedSet: ReadonlySet<string>) => {
    mount(
      workbenchGrid,
      ...workbenchSpecs.map((cs, i) => {
        const cleared = cs.missions.filter(m => completedSet.has(`${cs.id}:${m.tier}`)).length;
        const unitTitle = unitById(cs.unit)?.title ?? cs.unit;
        const titleNode = state.lang === 'hi' ? cs.titleHi : cs.title;
        return h(
          'a',
          {
            class: 'card home-workbench-card' + (i < wideCount ? ' wide' : ''),
            href: `#/sim-lab/${cs.id}`,
            'data-home-workbench': cs.id,
          },
          h(
            'div',
            { class: 'folio-card-head' },
            h('div', { class: 'card-icon' }, icon(iconForLab(cs.id, cs.title), 18)),
            h('span', { class: 'simlab-code-pill' }, en(`Lab ${cs.code}`)),
            h('span', { class: 'simlab-meta-count' }, tr('home.workbenches.missions', { done: cleared })),
          ),
          h('h4', { class: 'home-wb-title' }, titleNode),
          h('p', { class: 'simlab-card-sub' }, en(cs.subtitle)),
          h('div', { class: 'simlab-tier-dots', 'aria-hidden': 'true' }, ...cs.missions.map(m => h('i', { class: completedSet.has(`${cs.id}:${m.tier}`) ? 'done' : '' }))),
          h('div', { class: 'home-workbench-foot' }, h('small', { class: 'hint' }, en(unitTitle)), h('span', { class: 'home-workbench-cta' }, tr('home.workbenches.open'))),
        );
      }),
    );
  };
  renderWorkbenches(new Set());
  void (async () => {
    try {
      const s = await seen();
      const prog = summariseCoreSimProgress(s, route);
      renderWorkbenches(prog.completedMissions);
    } catch {
      /* keep initial zero-progress state in restricted storage */
    }
  })();

  // The one thing a new visitor should do first, per class (and per Class XII option).
  const first = cls === 'XI' ? PAGES.find(p => p.id === 'xi-ledger') : route === 'OPTION_II_COMPUTERISED' ? PAGES.find(p => p.id === 'xii-cas') : ALL_LABS.find(l => l.cls === 'XII' && !l.route);
  const firstHref = first ? ('href' in first ? first.href : `#/lab/${first.id}`) : `#/class/${cls}`;
  const firstTitle = first ? first.title : `Class ${cls} syllabus`;

  const featureWide = (4 - (SIMULATE_FEATURES.length % 4)) % 4;
  const groups = [
    ['home-simulate', 'flask', 'home.g.sim'],
    ['home-practise', 'target', 'home.g.practise'],
    ['home-learn', 'book', 'home.g.learn'],
    ['home-teach', 'chalkboard', 'home.g.teach'],
  ] as const;

  // the four groups live in the free space under the ledger workbench, beside the accounting cycle
  const side = h(
    'div',
    { class: 'home-side' },
    // SIMULATE — the heart of the app: real-work simulations, then the flagship workbenches
    accordion({
      id: 'home-simulate',
      iconName: 'flask',
      title: tr('home.g.sim.t'),
      sub: tr('home.g.sim.sub'),
      actions: h(
        'div',
        { class: 'actions flush' },
        h('a', { class: 'button small', href: '#/labs', 'data-home-labs': '' }, tr('home.labs.t')),
        h('a', { class: 'button small primary', href: '#/sims' }, tr('home.wb.more')),
      ),
      children: [
        h('div', { class: 'tile-grid' }, ...SIMULATE_FEATURES.map((l, i) => tile(l, i < featureWide))),
        h('h4', { class: 'home-sub-h', id: 'home-workbenches-title' }, tr('home.workbenches.t', { cls })),
        h('p', { class: 'muted-line home-sub-line' }, tr('home.workbenches.sub')),
        workbenchGrid,
      ],
    }),

    // PRACTISE — today's tasks first, then a drill to try right here, then every practice route and challenge
    accordion({
      id: 'home-practise',
      iconName: 'target',
      title: tr('home.g.practise.t'),
      sub: tr('home.g.practise.sub'),
      className: 'home-explore',
      children: [todayBox, h('div', { class: 'home-practise-grid' }, buildQuickDrillWidget(cls), h('div', { class: 'panel home-launch-panel' }, launchList(PRACTISE_LINKS, tr('home.g.practise.t'))))],
    }),

    // LEARN + TEACH side by side at the foot: both short, both folded by default
    h(
      'div',
      { class: 'home-foot-grid' },
      accordion({
        id: 'home-learn',
        iconName: 'book',
        title: tr('home.g.learn.t'),
        sub: tr('home.g.learn.sub'),
        className: 'panel coverage-folio',
        children: [
          launchList(
            [
              { href: '#/map', hook: 'data-home-flash', icon: 'layers', title: () => tr('home.flash.t'), sub: () => tr('home.flash.d') },
              { href: `#/class/${cls}`, hook: 'data-home-map', icon: 'compass', title: () => tr('home.map', { cls }), sub: () => tr('home.map.d') },
              { href: `#/chapter/${cls}`, hook: 'data-home-chapters', icon: 'layers', title: () => tr('home.chapters.t'), sub: () => tr('home.chapters.d') },
              { href: '#/cards', hook: 'data-home-cards', icon: 'lightbulb', title: () => tr('home.cards'), sub: () => tr('home.cards.d') },
            ],
            tr('home.g.learn.t'),
          ),
          h('p', { class: 'muted-line home-cover-line' }, h('b', {}, tr('home.cover.t', { cls })), ' ', tr('home.cover.line', { a: cov.interactive, b: cov.total, c: cov.cardsOnly, d: cov.none })),
          h('div', { class: 'meter', role: 'img', 'aria-label': tr('home.cover.aria', { a: cov.interactive, b: cov.total, pct }) }, h('div', { class: 'meterfill', style: `width:${pct}%` })),
        ],
      }),
      accordion({
        id: 'home-teach',
        iconName: 'chalkboard',
        title: tr('home.teacher.t'),
        sub: tr('home.teacher.d'),
        className: 'panel teacher-band',
        children: [
          h(
            'div',
            { class: 'actions' },
            h('a', { class: 'button primary', href: '#/teacher' }, tr('home.teacher.btn')),
            h('a', { class: 'button', href: '#/tlm', 'data-home-tlm': '' }, tr('home.tlm.btn')),
          ),
        ],
      }),
    ),
  );

  const hero = h(
    'section',
    { class: 'hero hero-split' },
    h(
      'div',
      { class: 'hero-copy' },
      h('p', { class: 'eyebrow' }, tr('home.eyebrow')),
      h('h2', {}, tr('home.h2a'), h('span', { class: 'hero-accent' }, tr('home.h2b')), tr('home.h2c')),
      h('p', { class: 'lead' }, tr('home.lead')),
      h(
        'div',
        { class: 'classpick', role: 'radiogroup', 'aria-label': tr('home.chooseClass') },
        ...(['XI', 'XII'] as ClassLevel[]).map(c =>
          h(
            'button',
            {
              type: 'button',
              role: 'radio',
              'aria-checked': String(c === cls),
              class: 'bigchoice' + (c === cls ? ' on' : ''),
              onclick: () => choose(c),
            },
            h('b', {}, tr('ui.class', { cls: c })),
            h('span', {}, tr(c === 'XI' ? 'home.xi.sub' : 'home.xii.sub')),
          ),
        ),
      ),
      cls === 'XII'
        ? h(
            'fieldset',
            { class: 'routebox' },
            h('legend', {}, tr('home.route.legend')),
            ...(
              [
                ['OPTION_I_ANALYSIS', tr('home.route.1')],
                ['OPTION_II_COMPUTERISED', tr('home.route.2')],
              ] as const
            ).map(([v, label]) =>
              h(
                'label',
                { class: 'radio' },
                h('input', {
                  type: 'radio',
                  name: 'route',
                  value: v,
                  ...(route === v ? { checked: true } : {}),
                  onchange: () => {
                    state.profile = { ...state.profile, route: v };
                    void setProfile(state.profile);
                    rerender();
                  },
                }),
                ' ',
                label,
              ),
            ),
            route === 'OPTION_II_COMPUTERISED' ? h('p', { class: 'note info route-note' }, tr('home.route.note')) : null,
          )
        : null,
      h(
        'div',
        { class: 'actions hero-actions' },
        h('button', { type: 'button', class: 'primary', 'data-start': '', onclick: () => navigate(firstHref) }, tr('home.start'), en(firstTitle)),
        h('button', { type: 'button', onclick: () => navigate('#/practice') }, tr('home.practise')),
      ),
      // the live accounting cycle fills the space under the buttons on wide screens
      accountingCycle(),
      // …and under it, the same cash seen through the three activities of the cash-flow statement
      cashFlowBand(),
    ),
    h('div', { class: 'hero-right' }, buildHeroLedgerPreview(cls, route), side),
  );

  // QUICK NAV: the four groups (they open in place) plus the Coach and progress, one tap from the first screen on any device.
  // A div, not <nav>: the header nav stays the only one.
  const hi = state.lang === 'hi';
  const quicknav = h(
    'div',
    { class: 'home-jump home-quicknav', role: 'navigation', 'aria-label': tr('home.jump.aria'), 'data-home-quicknav': '' },
    ...groups.map(([id, ic, key]) => h('a', { class: 'home-jump-link', href: `#${id}`, 'data-home-jump': id, onclick: (e: Event) => jumpTo(e, id) }, icon(ic, 18), h('span', {}, tr(key)))),
    h('a', { class: 'home-jump-link', href: '#/tutor', 'data-home-coach': '' }, icon('lightbulb', 18), h('span', {}, hi ? 'लूका पैसियोली से पूछें' : 'Ask Luca Pacioli')),
    h('a', { class: 'home-jump-link', href: '#/progress', 'data-home-progress': '' }, icon('medal', 18), h('span', {}, hi ? 'मेरी प्रगति' : 'My progress')),
  );

  return h('div', { class: 'home' }, quicknav, hero, continueSlot);
}

/** Jump-bar links open their group, then scroll to it, without changing the address (the hash is the app's router). */
function jumpTo(e: Event, id: string): void {
  e.preventDefault();
  setGroupOpen(id, true); // a jump to a folded section must actually show it
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); // optional: jsdom has no scrolling
  el.focus({ preventScroll: true });
}
