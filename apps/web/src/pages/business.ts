/**
 * Run Your Own Business (#/business): six months of the student's own stationery shop. Each month: a decision, then a
 * journal entry for every transaction it causes; at the year end the student values the closing stock and the engine
 * prepares the final accounts from THEIR ledger (packages/curriculum/src/business.ts). The BUSINESS_STORY machine decides
 * what is allowed. Only the decisions and the place in the story are saved, on this device (IndexedDB "projects").
 */
import {
  BUSINESS_ACCOUNTS,
  BUSINESS_DECISIONS,
  BUSINESS_MONTHS,
  BUSINESS_STORY,
  NOTEBOOK_COST,
  businessAttemptSeed,
  businessMonthTxns,
  businessTxns,
  businessUnits,
  businessYearEnd,
  checkAnswer,
  checkBusinessEntry,
} from '../../../../packages/curriculum/src';
import { Machine, Money, type Row } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { getProject, recordAttempt, setProject } from '../store';
import { announce } from '../ui';
import { navigate } from '../router';
import { icon } from '../icons';

const KEY = 'business-story';
interface Saved {
  decisions: number[];
  posted: number;
  missed: number;
  /** 'decide': the month is booked and the next decision is due. */
  stage: 'decide' | 'book' | 'count' | 'closed';
}
const fresh = (): Saved => ({ decisions: [], posted: 0, missed: 0, stage: 'book' });
const isSaved = (v: unknown): v is Saved => {
  const s = v as Saved | null;
  return (
    !!s &&
    Array.isArray(s.decisions) &&
    s.decisions.length <= BUSINESS_DECISIONS &&
    s.decisions.every(d => d === 0 || d === 1) &&
    Number.isInteger(s.posted) &&
    Number.isInteger(s.missed) &&
    ['decide', 'book', 'count', 'closed'].includes(s.stage)
  );
};

export function businessPage(): HTMLElement {
  const root = h('div', { class: 'business' });
  const m = new Machine(BUSINESS_STORY, { correct: false, left: 0, last: false });
  const stage = h('section', { class: 'biz-stage panel', 'aria-labelledby': 'biz-h' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const months = h('ol', { class: 'biz-months', 'aria-label': 'Months' });
  const shop = h('dl', { class: 'biz-shop', 'aria-label': 'Your shop now' });
  let s = fresh();
  const save = () => void setProject(KEY, { ...s }).catch(() => {});

  /** Month being decided or booked (1..5); 6 = year end. */
  const curMonth = () => (m.is('DECIDE') ? s.decisions.length + 1 : m.is('BOOK') ? s.decisions.length : 6);
  const monthTxns = () => businessMonthTxns(s.decisions.length, s.decisions);
  const setCtx = () => {
    const n = m.is('BOOK') ? monthTxns().length : 0;
    m.ctx.left = n - s.posted;
    m.ctx.last = s.decisions.length === BUSINESS_DECISIONS;
  };

  function restore(v: Saved) {
    s = v;
    for (let k = 1; k <= s.decisions.length; k++) {
      m.send('CHOOSE');
      if (k < s.decisions.length) {
        m.ctx.left = 0;
        m.ctx.last = false;
        m.send('NEXT_MONTH');
      }
    }
    setCtx();
    if (s.stage === 'decide') {
      m.ctx.left = 0;
      m.send('NEXT_MONTH');
    }
    if ((s.stage === 'count' || s.stage === 'closed') && m.send('YEAR_END').ok && s.stage === 'closed') {
      m.ctx.correct = true;
      m.send('COUNT');
    }
  }

  function drawShop() {
    // the shop's position after the entries posted so far, straight from the transactions
    const done = businessTxns(s.decisions.slice(0, Math.max(0, s.decisions.length - 1)));
    const cur = m.is('BOOK') ? monthTxns().slice(0, s.posted) : m.is('DECIDE') ? [] : s.decisions.length ? monthTxns() : [];
    const T = [...done, ...cur];
    const bal = (id: string) => Money.sum(T.map(t => (t.dr === id ? t.amount : t.cr === id ? t.amount.neg() : Money.ZERO)));
    mount(
      shop,
      h('div', {}, h('dt', {}, 'Cash'), h('dd', { 'data-biz-cash': '' }, bal('cash').format())),
      h('div', {}, h('dt', {}, 'Bank'), h('dd', { 'data-biz-bank': '' }, bal('bank').format())),
      h('div', {}, h('dt', {}, 'Notebooks on the shelf'), h('dd', { 'data-biz-stock': '' }, String(T.reduce((n, t) => n + t.units, 0)))),
      h('div', {}, h('dt', {}, 'Sales so far'), h('dd', {}, bal('sales').neg().format())),
    );
  }

  function drawMonths() {
    const now = curMonth();
    mount(
      months,
      ...[...BUSINESS_MONTHS.map(x => ({ no: x.no, label: `${x.month}: ${x.title}` })), { no: 6, label: 'September: year end' }].map(x =>
        h(
          'li',
          {
            class: x.no < now || m.is('CLOSED') ? 'done' : x.no === now ? 'now' : '',
            'data-month': String(x.no),
            'data-month-state': x.no < now || m.is('CLOSED') ? 'done' : x.no === now ? 'now' : 'todo',
            ...(x.no === now ? { 'aria-current': 'step' } : {}),
          },
          icon(x.no < now || m.is('CLOSED') ? 'check-circle' : x.no === 6 ? 'bar-chart' : 'wallet', 20),
          h('span', {}, x.label),
        ),
      ),
    );
  }

  function draw() {
    setCtx();
    drawMonths();
    drawShop();
    if (m.is('DECIDE')) return drawDecide();
    if (m.is('BOOK')) return drawBook();
    if (m.is('COUNT')) return drawCount();
    return drawClosed();
  }

  function drawDecide() {
    const mo = BUSINESS_MONTHS[s.decisions.length]!;
    mount(
      stage,
      h('p', { class: 'eyebrow' }, `Month ${mo.no} of 6 · ${mo.month}`),
      h('h3', { id: 'biz-h', class: 'flush-top' }, mo.title),
      h('p', { class: 'lead' }, mo.story),
      h('p', {}, h('b', {}, mo.question)),
      h(
        'div',
        { class: 'biz-choices' },
        ...mo.choices.map((c, k) =>
          h(
            'button',
            {
              type: 'button',
              class: 'biz-choice',
              'data-biz-choice': String(k),
              onclick: () => {
                if (!m.send('CHOOSE').ok) return;
                s = { ...s, decisions: [...s.decisions, k], posted: 0, missed: 0, stage: 'book' };
                save();
                announce(`You chose: ${c.label}`);
                draw();
              },
            },
            h('b', {}, c.label),
            h('span', {}, c.detail),
          ),
        ),
      ),
    );
    stage.querySelector<HTMLButtonElement>('[data-biz-choice="0"]')?.focus({ preventScroll: true });
  }

  function drawBook() {
    const mo = BUSINESS_MONTHS[s.decisions.length - 1]!,
      T = monthTxns();
    const journal = h(
      'table',
      { class: 'sheet-table biz-journal', 'data-biz-journal': '' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Particulars'), h('th', { class: 'num' }, 'Dr (₹)'), h('th', { class: 'num' }, 'Cr (₹)'))),
      h(
        'tbody',
        {},
        ...T.slice(0, s.posted).flatMap(t => [
          h('tr', {}, h('td', {}, t.date), h('td', {}, `${name(t.dr)} A/c Dr`), h('td', { class: 'num' }, t.amount.format()), h('td', {})),
          h('tr', {}, h('td', {}), h('td', { class: 'biz-cr' }, `To ${name(t.cr)} A/c`), h('td', {}), h('td', { class: 'num' }, t.amount.format())),
        ]),
      ),
    );
    const head = [h('p', { class: 'eyebrow' }, `Month ${mo.no} of 6 · ${mo.month}`), h('h3', { id: 'biz-h', class: 'flush-top' }, `${mo.title}: write the journal`)];
    if (m.ctx.left === 0) {
      const last = m.ctx.last;
      const btn = h(
        'button',
        {
          type: 'button',
          class: 'primary',
          'data-biz-next': '',
          onclick: () => {
            const r = m.send(last ? 'YEAR_END' : 'NEXT_MONTH');
            if (!r.ok) return;
            s = { ...s, posted: 0, missed: 0, stage: last ? 'count' : 'decide' };
            save();
            draw();
          },
        },
        last ? 'Go to the year end' : `On to ${BUSINESS_MONTHS[s.decisions.length]!.month}`,
      );
      mount(
        stage,
        ...head,
        h(
          'p',
          { class: 'note good', role: 'status', 'data-biz-month-done': String(T.length - s.missed) },
          `${mo.month} is in the books: ${T.length - s.missed} of ${T.length} entries right first time.`,
        ),
        journal,
        h('div', { class: 'actions' }, btn),
      );
      btn.focus({ preventScroll: true });
      return;
    }
    const t = T[s.posted]!;
    const pick = (id: string, label: string) =>
      h('label', { class: 'biz-pick' }, label, h('select', { id }, h('option', { value: '' }, 'Choose an account'), ...BUSINESS_ACCOUNTS.map(a => h('option', { value: a.id }, a.name))));
    const msg = h('div', { 'aria-live': 'polite' });
    let wrongHere = false;
    const form = h(
      'form',
      {
        class: 'biz-entry',
        onsubmit: (e: Event) => {
          e.preventDefault();
          const dr = (form.querySelector('#biz-dr') as HTMLSelectElement).value,
            cr = (form.querySelector('#biz-cr') as HTMLSelectElement).value;
          const note = checkBusinessEntry(t, dr, cr);
          m.ctx.correct = note === null;
          const r = m.send('POST');
          if (!r.ok) {
            if (dr && cr && dr !== cr && !wrongHere) {
              wrongHere = true;
              s.missed++;
              save();
            }
            mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-biz-refused': '' }, note ?? r.reason ?? ''));
            return;
          }
          s = { ...s, posted: s.posted + 1 };
          save();
          announce(`Posted: ${name(t.dr)} debit, ${name(t.cr)} credit`);
          if (s.posted === T.length) {
            void recordAttempt({
              t: Date.now(),
              skill: `business-m${mo.no}`,
              clause: mo.clause,
              seed: businessAttemptSeed(mo.no, s.decisions),
              mode: 'PRACTICE',
              marks: T.length - s.missed,
              outOf: T.length,
              hintsUsed: 0,
              mistakes: s.missed ? [`Run Your Own Business, ${mo.month}: ${s.missed} journal entr${s.missed > 1 ? 'ies' : 'y'} needed another try`] : [],
              correctParts: T.length - s.missed,
              parts: T.length,
            });
          }
          draw();
        },
      },
      h('p', { class: 'biz-txn', id: 'biz-txn', 'data-biz-txn': `${mo.no}.${t.no}` }, h('b', {}, `${t.date} · `), t.text),
      h('div', { class: 'biz-picks' }, pick('biz-dr', 'Debit'), pick('biz-cr', 'Credit')),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-biz-post': '' }, 'Post the entry')),
    );
    mount(stage, ...head, h('p', { class: 'hint' }, `Entry ${s.posted + 1} of ${T.length}`), form, msg, s.posted ? journal : null);
    (form.querySelector('#biz-dr') as HTMLSelectElement).focus({ preventScroll: true });
  }

  function drawCount() {
    const u = businessUnits(s.decisions),
      y = businessYearEnd(s.decisions);
    const input = h('input', { id: 'biz-stock-value', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'amount in ₹' });
    const msg = h('div', { 'aria-live': 'polite' });
    let tries = 0;
    const form = h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!input.value.trim()) return mount(msg, h('p', { class: 'note warn', role: 'alert' }, 'Type the value of the closing stock first.'));
          m.ctx.correct = checkAnswer({ label: 'Closing stock', kind: 'MONEY', answer: y.closingStock.toString(), marks: 1 }, input.value);
          const r = m.send('COUNT');
          if (!r.ok) {
            tries++;
            mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-biz-refused': '' }, r.reason ?? ''));
            return;
          }
          void recordAttempt({
            t: Date.now(),
            skill: 'business-stock',
            clause: 'XI.3.trading-pl',
            seed: businessAttemptSeed(6, s.decisions),
            mode: 'PRACTICE',
            marks: tries ? 0 : 1,
            outOf: 1,
            hintsUsed: 0,
            mistakes: tries ? ['Run Your Own Business: closing stock needed another try'] : [],
            correctParts: tries ? 0 : 1,
            parts: 1,
          });
          s = { ...s, stage: 'closed' };
          save();
          draw();
        },
      },
      h('label', { for: 'biz-stock-value' }, 'Closing stock (₹)'),
      input,
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-biz-count': '' }, 'Count the stock')),
    );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, 'Month 6 of 6 · September'),
      h('h3', { id: 'biz-h', class: 'flush-top' }, 'Year end: count the stock'),
      h('p', { class: 'lead' }, `You bought ${u.bought} notebooks and sold ${u.sold}. Unsold notebooks are valued at cost price (₹${NOTEBOOK_COST} each).`),
      form,
      msg,
    );
    input.focus({ preventScroll: true });
  }

  function drawClosed() {
    const y = businessYearEnd(s.decisions),
      fa = y.accounts;
    const side = (title: string, rows: readonly Row[], total: Money) =>
      h(
        'table',
        { class: 'sheet-table biz-fa' },
        h('caption', {}, title),
        h('tbody', {}, ...rows.map(r => h('tr', {}, h('td', {}, r.label), h('td', { class: 'num' }, r.amount.format())))),
        h('tfoot', {}, h('tr', {}, h('th', {}, 'Total'), h('th', { class: 'num' }, total.format()))),
      );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, 'Your first six months'),
      h('div', { class: 'escape-out', role: 'status' }, icon('bar-chart', 28), h('h3', { id: 'biz-h', class: 'flush-top' }, 'Your final accounts')),
      h('p', { class: 'lead' }, 'Prepared by the engine from the journal you wrote. Every figure comes from your own decisions.'),
      h(
        'div',
        { class: 'biz-results' },
        h('div', {}, h('span', {}, 'Gross profit'), h('b', { 'data-biz-gp': '' }, fa.trading.grossProfit.format())),
        h('div', {}, h('span', {}, 'Net profit'), h('b', { 'data-biz-profit': fa.profitLoss.netProfit.toString() }, fa.profitLoss.netProfit.format())),
        h('div', {}, h('span', {}, 'Closing stock'), h('b', {}, y.closingStock.format())),
      ),
      h(
        'div',
        { class: 'biz-fa-grid' },
        side('Trading A/c: debit', fa.trading.debit, fa.trading.total),
        side('Trading A/c: credit', fa.trading.credit, fa.trading.total),
        side('Profit & Loss A/c: debit', fa.profitLoss.debit, fa.profitLoss.total),
        side('Profit & Loss A/c: credit', fa.profitLoss.credit, fa.profitLoss.total),
        side('Balance Sheet: liabilities', fa.balanceSheet.liabilities, fa.balanceSheet.totalLiabilities),
        side('Balance Sheet: assets', fa.balanceSheet.assets, fa.balanceSheet.totalAssets),
      ),
      h(
        'p',
        { class: 'hint' },
        'Try it again with different decisions. Does buying more notebooks change the profit? (Unsold notebooks stay as closing stock at cost.) Does a lower price or a helper pay off?',
      ),
      h('div', { class: 'actions' }, restartBtn('Start a new business', true), h('a', { class: 'button', href: '#/' }, 'Home')),
    );
  }

  function restartBtn(label: string, primary = false) {
    return h(
      'button',
      {
        type: 'button',
        class: primary ? 'primary' : '',
        'data-biz-restart': '',
        onclick: () => {
          s = fresh();
          void setProject(KEY, { ...s })
            .catch(() => {})
            .finally(() => navigate('#/business'));
        },
      },
      label,
    );
  }

  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, 'Class XI · whole accounting cycle'),
      h('h2', {}, 'Run Your Own Business'),
      h(
        'p',
        { class: 'lead' },
        'Six months of your own stationery shop. Each month you take a decision, then write the journal for what happens. At the year end your own ledger becomes your final accounts.',
      ),
    ),
    months,
    h('div', { class: 'biz-layout' }, stage, h('aside', { class: 'panel biz-side', 'aria-label': 'Your shop' }, h('h3', { class: 'flush-top' }, 'Your shop now'), shop, restartBtn('Start over'))),
  );
  void getProject(KEY)
    .then(v => {
      if (isSaved(v)) restore(v);
    })
    .catch(() => {})
    .finally(draw);
  return root;
}

const name = (id: string) => BUSINESS_ACCOUNTS.find(a => a.id === id)!.name;
