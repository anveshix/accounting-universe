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
import { en, tr } from '../i18n';
import { state } from '../state';
import { accountHi } from '../../../../packages/curriculum/src/i18n';

const isHi = () => state.lang === 'hi';
/** Hindi labels for the engine's final-account rows (DRAFT); anything else falls back to English, marked lang="en". */
const FA_HI: Record<string, string> = {
  'Opening Stock': 'प्रारंभिक स्टॉक',
  'Closing Stock': 'अंतिम स्टॉक',
  'Sales (net of returns)': 'विक्रय (वापसी घटाकर)',
  'Gross Profit b/d': 'सकल लाभ (नीचे लाया गया)',
  'Capital (after profit, drawings and interest on capital)': 'पूँजी (लाभ जोड़कर, आहरण घटाकर)',
};
const faLabel = (l: string) => (!isHi() || /[ऀ-ॿ]/.test(l) ? l : (FA_HI[l] ?? (accountHi(l) !== l ? accountHi(l) : en(l))));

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
  const months = h('ol', { class: 'biz-months', 'aria-label': tr('biz.months') });
  const shop = h('dl', { class: 'biz-shop', 'aria-label': 'Your shop now' });
  let s = fresh();
  /** Saved on this device; `data-biz-saved` says what the last finished save holds (decisions:stage:posted). */
  const save = () => {
    const snap = { ...s, decisions: [...s.decisions] };
    void setProject(KEY, snap)
      .then(() => root.setAttribute('data-biz-saved', `${snap.decisions.length}:${snap.stage}:${snap.posted}`))
      .catch(() => {});
  };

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
    if (s.stage === 'count' || s.stage === 'closed') m.ctx.left = 0; // the last month was fully posted before the year end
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
      h('div', {}, h('dt', {}, tr('biz.cash')), h('dd', { 'data-biz-cash': '' }, bal('cash').format())),
      h('div', {}, h('dt', {}, tr('biz.bank')), h('dd', { 'data-biz-bank': '' }, bal('bank').format())),
      h('div', {}, h('dt', {}, tr('biz.stock')), h('dd', { 'data-biz-stock': '' }, String(T.reduce((n, t) => n + t.units, 0)))),
      h('div', {}, h('dt', {}, tr('biz.sales')), h('dd', {}, bal('sales').neg().format())),
    );
  }

  function drawMonths() {
    const now = curMonth();
    mount(
      months,
      ...[...BUSINESS_MONTHS.map(x => ({ no: x.no, label: isHi() ? `${x.hi.month}: ${x.hi.title}` : `${x.month}: ${x.title}` })), { no: 6, label: tr('biz.yearEnd') }].map(x =>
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
    const mo = BUSINESS_MONTHS[s.decisions.length]!,
      w = isHi() ? mo.hi : mo;
    mount(
      stage,
      h('p', { class: 'eyebrow' }, tr('biz.monthOf', { n: mo.no, month: w.month })),
      h('h3', { id: 'biz-h', class: 'flush-top' }, w.title),
      h('p', { class: 'lead' }, w.story),
      h('p', {}, h('b', {}, w.question)),
      h(
        'div',
        { class: 'biz-choices' },
        ...w.choices.map((c, k) =>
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
                announce(tr('biz.chose', { choice: c.label }));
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
      w = isHi() ? mo.hi : mo,
      T = monthTxns();
    const journal = h(
      'table',
      { class: 'sheet-table biz-journal', 'data-biz-journal': '' },
      h('thead', {}, h('tr', {}, h('th', {}, tr('biz.date')), h('th', {}, tr('biz.particulars')), h('th', { class: 'num' }, tr('biz.drCol')), h('th', { class: 'num' }, tr('biz.crCol')))),
      h(
        'tbody',
        {},
        ...T.slice(0, s.posted).flatMap(t => [
          h('tr', {}, h('td', {}, t.date), h('td', {}, tr('biz.lineDr', { account: name(t.dr) })), h('td', { class: 'num' }, t.amount.format()), h('td', {})),
          h('tr', {}, h('td', {}), h('td', { class: 'biz-cr' }, tr('biz.lineCr', { account: name(t.cr) })), h('td', {}), h('td', { class: 'num' }, t.amount.format())),
        ]),
      ),
    );
    const head = [h('p', { class: 'eyebrow' }, tr('biz.monthOf', { n: mo.no, month: w.month })), h('h3', { id: 'biz-h', class: 'flush-top' }, tr('biz.write', { title: w.title }))];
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
        last ? tr('biz.goYearEnd') : tr('biz.onTo', { month: isHi() ? BUSINESS_MONTHS[s.decisions.length]!.hi.month : BUSINESS_MONTHS[s.decisions.length]!.month }),
      );
      mount(
        stage,
        ...head,
        h('p', { class: 'note good', role: 'status', 'data-biz-month-done': String(T.length - s.missed) }, tr('biz.monthDone', { month: w.month, right: T.length - s.missed, n: T.length })),
        journal,
        h('div', { class: 'actions' }, btn),
      );
      btn.focus({ preventScroll: true });
      return;
    }
    const t = T[s.posted]!;
    const pick = (id: string, label: string) =>
      h('label', { class: 'biz-pick' }, label, h('select', { id }, h('option', { value: '' }, tr('biz.choose')), ...BUSINESS_ACCOUNTS.map(a => h('option', { value: a.id }, isHi() ? a.hi : a.name))));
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
          const note = checkBusinessEntry(t, dr, cr, isHi() ? 'hi' : 'en');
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
          announce(tr('biz.posted', { dr: name(t.dr), cr: name(t.cr) }));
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
      h('p', { class: 'biz-txn', id: 'biz-txn', 'data-biz-txn': `${mo.no}.${t.no}` }, h('b', {}, `${t.date} · `), isHi() ? t.hi : t.text),
      h('div', { class: 'biz-picks' }, pick('biz-dr', tr('biz.debit')), pick('biz-cr', tr('biz.credit'))),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-biz-post': '' }, tr('biz.post'))),
    );
    mount(stage, ...head, h('p', { class: 'hint' }, tr('biz.entryOf', { n: s.posted + 1, total: T.length })), form, msg, s.posted ? journal : null);
    (form.querySelector('#biz-dr') as HTMLSelectElement).focus({ preventScroll: true });
  }

  function drawCount() {
    const u = businessUnits(s.decisions),
      y = businessYearEnd(s.decisions);
    const input = h('input', { id: 'biz-stock-value', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: tr('biz.amount') });
    const msg = h('div', { 'aria-live': 'polite' });
    let tries = 0;
    const form = h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (!input.value.trim()) return mount(msg, h('p', { class: 'note warn', role: 'alert' }, tr('biz.stockEmpty')));
          m.ctx.correct = checkAnswer({ label: 'Closing stock', kind: 'MONEY', answer: y.closingStock.toString(), marks: 1 }, input.value);
          const r = m.send('COUNT');
          if (!r.ok) {
            tries++;
            mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-biz-refused': '' }, isHi() ? tr('biz.stockWrong') : (r.reason ?? '')));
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
      h('label', { for: 'biz-stock-value' }, tr('biz.stockLabel')),
      input,
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-biz-count': '' }, tr('biz.count'))),
    );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, tr('biz.monthSix')),
      h('h3', { id: 'biz-h', class: 'flush-top' }, tr('biz.countTitle')),
      h('p', { class: 'lead' }, tr('biz.countLead', { bought: u.bought, sold: u.sold, cost: NOTEBOOK_COST })),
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
        h('tbody', {}, ...rows.map(r => h('tr', {}, h('td', {}, faLabel(r.label)), h('td', { class: 'num' }, r.amount.format())))),
        h('tfoot', {}, h('tr', {}, h('th', {}, tr('biz.total')), h('th', { class: 'num' }, total.format()))),
      );
    mount(
      stage,
      h('p', { class: 'eyebrow' }, tr('biz.sixMonths')),
      h('div', { class: 'escape-out', role: 'status' }, icon('bar-chart', 28), h('h3', { id: 'biz-h', class: 'flush-top' }, tr('biz.final'))),
      h('p', { class: 'lead' }, tr('biz.finalLead')),
      h(
        'div',
        { class: 'biz-results' },
        h('div', {}, h('span', {}, tr('biz.gp')), h('b', { 'data-biz-gp': '' }, fa.trading.grossProfit.format())),
        h('div', {}, h('span', {}, tr('biz.np')), h('b', { 'data-biz-profit': fa.profitLoss.netProfit.toString() }, fa.profitLoss.netProfit.format())),
        h('div', {}, h('span', {}, tr('biz.cs')), h('b', {}, y.closingStock.format())),
      ),
      h(
        'div',
        { class: 'biz-fa-grid' },
        // the engine returns the profit figures separately; they are the balancing rows of the debit sides
        side(tr('biz.tradingDr'), [...fa.trading.debit, { label: tr('biz.gpcd'), amount: fa.trading.grossProfit }], fa.trading.total),
        side(tr('biz.tradingCr'), fa.trading.credit, fa.trading.total),
        side(tr('biz.plDr'), [...fa.profitLoss.debit, { label: tr('biz.npRow'), amount: fa.profitLoss.netProfit }], fa.profitLoss.total),
        side(tr('biz.plCr'), fa.profitLoss.credit, fa.profitLoss.total),
        side(tr('biz.bsL'), fa.balanceSheet.liabilities, fa.balanceSheet.totalLiabilities),
        side(tr('biz.bsA'), fa.balanceSheet.assets, fa.balanceSheet.totalAssets),
      ),
      h('p', { class: 'hint' }, tr('biz.again')),
      h('div', { class: 'actions' }, restartBtn(tr('biz.newBiz'), true), h('a', { class: 'button', href: '#/' }, tr('biz.home'))),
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
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('biz.eyebrow')), h('h2', {}, tr('biz.title')), h('p', { class: 'lead' }, tr('biz.lead'))),
    months,
    h(
      'div',
      { class: 'biz-layout' },
      stage,
      h('aside', { class: 'panel biz-side', 'aria-label': tr('biz.shopAria') }, h('h3', { class: 'flush-top' }, tr('biz.shop')), shop, restartBtn(tr('biz.startOver'))),
    ),
  );
  void getProject(KEY)
    .then(v => {
      if (isSaved(v)) restore(v);
    })
    .catch(() => {})
    .finally(draw);
  return root;
}

const name = (id: string) => {
  const a = BUSINESS_ACCOUNTS.find(x => x.id === id)!;
  return isHi() ? a.hi : a.name;
};
