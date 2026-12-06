/**
 * Practice accounting software (#/erp): a company, ledgers under groups, six voucher types, and reports drawn by the
 * engine (packages/curriculum/src/erp.ts). Two modes:
 *   practice — a guided first year of a small store: each task is checked, the reason is shown, one attempt is recorded;
 *   own      — the student's own company, free entry (valid vouchers only).
 * The ERP_BOOKS machine decides what is accepted. Keyboard: C P R J S U open a voucher of that type, L ledgers,
 * D day book, A a ledger account, T trial balance, F final accounts, G gateway (only when not typing).
 */
import {
  ERP_BOOKS,
  ERP_GROUPS,
  ERP_MAX_SEED,
  VOUCHER_TYPES,
  checkErpTask,
  companyProblem,
  erpAttemptSeed,
  erpPractice,
  erpReports,
  fyEndOf,
  groupById,
  ledgerAccount,
  ledgerProblem,
  makeLedger,
  rupeesToPaise,
  stockProblem,
  voucherProblem,
  type ErpBook,
  type ErpLine,
  type ErpTask,
  type GroupId,
  type VoucherType,
} from '../../../../packages/curriculum/src';
import { accountHi } from '../../../../packages/curriculum/src/i18n';
import { Machine, Money, type Side } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { getProject, recordAttempt, setProject } from '../store';
import { announce } from '../ui';
import { icon } from '../icons';
import { en, tr } from '../i18n';
import { state } from '../state';

const KEY = 'erp';
const isHi = () => state.lang === 'hi';
const lang = () => (isHi() ? 'hi' : 'en');
type Screen = 'gateway' | 'ledger' | 'voucher' | 'daybook' | 'account' | 'tb' | 'final' | 'stock';
interface Saved {
  mode: 'practice' | 'own';
  seed: number;
  book: ErpBook;
  done: number[];
  wrong: Record<string, number>;
}
const isSaved = (v: unknown): v is Saved => !!v && typeof v === 'object' && ((v as Saved).mode === 'practice' || (v as Saved).mode === 'own') && typeof (v as Saved).book === 'object';
const rs = (p: string | bigint) => Money.fromPaise(BigInt(p)).format();
const gName = (id: string) => {
  const g = groupById(id);
  return g ? (isHi() ? g.hi : g.name) : id;
};
const vName = (t: VoucherType) => {
  const v = VOUCHER_TYPES.find(x => x.id === t)!;
  return isHi() ? v.hi : v.name;
};
const FA_HI: Record<string, string> = {
  'Opening Stock': 'प्रारंभिक स्टॉक',
  'Closing Stock': 'अंतिम स्टॉक',
  'Sales (net of returns)': 'विक्रय (वापसी घटाकर)',
  'Gross Profit b/d': 'सकल लाभ (नीचे लाया गया)',
  'Capital (after profit, drawings and interest on capital)': 'पूँजी (लाभ जोड़कर, आहरण घटाकर)',
};
const label = (l: string) => (!isHi() || /[ऀ-ॿ]/.test(l) ? l : (FA_HI[l] ?? (accountHi(l) !== l ? accountHi(l) : en(l))));
/** Remembered across a language switch (which redraws the page). */
let lastScreen: Screen = 'gateway';
let lastAccount = '';

export function erpPage(): HTMLElement {
  let saved: Saved | null = null;
  let screen: Screen = lastScreen;
  let presetType: VoucherType | null = null;
  const m = new Machine(ERP_BOOKS, { problem: null as string | null });
  const root = h('div', { class: 'erp' });
  const shell = h('section', { class: 'erp-shell', 'aria-label': tr('erp.title') });
  const unsub = track(shell, m);
  const keys = (e: KeyboardEvent) => onKey(e);
  document.addEventListener('keydown', keys);
  onDispose(() => {
    unsub();
    unregister(m);
    document.removeEventListener('keydown', keys);
  });
  let saves = 0;
  const save = () => {
    const n = ++saves;
    const data = saved ? { ...saved } : { mode: 'own', seed: 0, book: null, done: [], wrong: {} };
    void setProject(KEY, data as unknown as Record<string, unknown>)
      .catch(() => {})
      .finally(() => root.setAttribute('data-erp-saved', `${n}:${saved?.book.vouchers.length ?? 0}:${saved?.done.length ?? 0}`));
  };
  const practice = () => (saved?.mode === 'practice' ? erpPractice(saved.seed) : null);
  const currentTask = (): ErpTask | null => {
    const p = practice();
    return p ? (p.tasks.find(t => !saved!.done.includes(t.no)) ?? null) : null;
  };
  const go = (s: Screen) => {
    screen = lastScreen = s;
    draw();
  };

  function onKey(e: KeyboardEvent) {
    if (!m.is('OPEN') || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) {
      if (e.key === 'Escape') (t as HTMLElement).blur();
      return;
    }
    const k = e.key.toUpperCase();
    const vt = VOUCHER_TYPES.find(v => v.key === k);
    if (vt) {
      presetType = vt.id;
      return go('voucher');
    }
    const map: Record<string, Screen> = { L: 'ledger', D: 'daybook', A: 'account', T: 'tb', F: 'final', G: 'gateway', K: 'stock', ESCAPE: 'gateway' };
    if (map[k]) go(map[k]!);
  }

  // ───────────── start: no company ─────────────
  function startScreen(): HTMLElement {
    const name = h('input', { id: 'erp-company', type: 'text', maxlength: 40, autocomplete: 'off' });
    const fy = h('select', { id: 'erp-fy' }, ...[2025, 2026, 2027].map(y => h('option', { value: `${y}-04-01`, selected: y === 2026 }, `1 April ${y} – 31 March ${y + 1}`)));
    const msg = h('div', { 'aria-live': 'polite' });
    return h(
      'div',
      { class: 'erp-start' },
      h(
        'article',
        { class: 'panel erp-card', 'data-erp-practice-card': '' },
        icon('graduation', 28),
        h('h3', { class: 'flush-top' }, tr('erp.practiceTitle')),
        h('p', {}, tr('erp.practiceLead')),
        h(
          'button',
          {
            type: 'button',
            class: 'primary',
            'data-erp-start-practice': '',
            onclick: () => {
              const seed = 1 + Math.floor(Math.random() * ERP_MAX_SEED);
              m.ctx = { problem: null };
              if (!m.send('CREATE').ok) return;
              saved = { mode: 'practice', seed, book: erpPractice(seed).start, done: [], wrong: {} };
              save();
              go('gateway');
            },
          },
          tr('erp.practiceStart'),
        ),
      ),
      h(
        'article',
        { class: 'panel erp-card' },
        icon('building', 28),
        h('h3', { class: 'flush-top' }, tr('erp.ownTitle')),
        h('p', {}, tr('erp.ownLead')),
        h(
          'form',
          {
            class: 'escape-form',
            onsubmit: (e: Event) => {
              e.preventDefault();
              m.ctx = { problem: companyProblem(name.value, fy.value, lang()) };
              if (!m.send('CREATE').ok) return mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-erp-refused': '' }, m.ctx.problem ?? ''));
              const L = (n: string, g: GroupId) => makeLedger({ name: n, group: g, opening: '' });
              saved = {
                mode: 'own',
                seed: 0,
                book: {
                  company: name.value.trim(),
                  fyStart: fy.value,
                  ledgers: [L('Cash', 'cash'), L('Capital', 'capital'), L('Purchases', 'purchase'), L('Sales', 'sales')],
                  vouchers: [],
                  closingStock: '0',
                },
                done: [],
                wrong: {},
              };
              save();
              go('gateway');
            },
          },
          h('label', { for: 'erp-company' }, tr('erp.companyName')),
          name,
          h('label', { for: 'erp-fy' }, tr('erp.fy')),
          fy,
          h('div', { class: 'actions' }, h('button', { type: 'submit', 'data-erp-create': '' }, tr('erp.create'))),
          msg,
        ),
      ),
    );
  }

  // ───────────── the menu (gateway) ─────────────
  function menu(): HTMLElement {
    const item = (s: Screen, key: string, text: string, extra?: () => void) =>
      h(
        'button',
        { type: 'button', class: screen === s && !extra ? 'erp-mi on' : 'erp-mi', 'data-erp-go': s + (extra ? '-' + key : ''), 'aria-keyshortcuts': key, onclick: () => (extra ? extra() : go(s)) },
        h('kbd', {}, key),
        ' ',
        text,
      );
    return h(
      'nav',
      { class: 'erp-menu', 'aria-label': tr('erp.menu') },
      h('p', { class: 'erp-mh' }, tr('erp.masters')),
      item('ledger', 'L', tr('erp.ledgers')),
      h('p', { class: 'erp-mh' }, tr('erp.transactions')),
      ...VOUCHER_TYPES.map(v =>
        item('voucher', v.key, `${isHi() ? v.hi : v.name} ${tr('erp.voucher')}`, () => {
          presetType = v.id;
          go('voucher');
        }),
      ),
      item('stock', 'K', tr('erp.stock')),
      h('p', { class: 'erp-mh' }, tr('erp.reports')),
      item('daybook', 'D', tr('erp.daybook')),
      item('account', 'A', tr('erp.account')),
      item('tb', 'T', tr('erp.tb')),
      item('final', 'F', tr('erp.final')),
      item('gateway', 'G', tr('erp.gateway')),
    );
  }

  function taskCard(): HTMLElement | null {
    const p = practice();
    if (!p) return null;
    const t = currentTask();
    const n = saved!.done.length,
      total = p.tasks.length;
    if (!t)
      return h(
        'div',
        { class: 'note good erp-task', 'data-erp-task': 'done', role: 'status' },
        h('b', {}, tr('erp.allDone')),
        ' ',
        tr('erp.allDoneLead'),
        ' ',
        h('button', { type: 'button', class: 'linklike', onclick: () => go('final') }, tr('erp.final')),
      );
    return h(
      'div',
      { class: 'note info erp-task', 'data-erp-task': String(t.no) },
      h('p', { class: 'eyebrow' }, tr('erp.taskOf', { n: n + 1, total })),
      h('p', { class: 'erp-task-text' }, isHi() ? t.hi : t.text),
      h('p', { class: 'hint' }, tr(t.kind === 'LEDGER' ? 'erp.taskLedger' : t.kind === 'STOCK' ? 'erp.taskStock' : 'erp.taskVoucher')),
      h('div', { class: 'erp-progress', role: 'img', 'aria-label': tr('erp.progress', { n, total }) }, h('div', { style: `width:${Math.round((n * 100) / total)}%` })),
    );
  }

  /** Records one attempt for a finished practice task: full mark only if it was right the first time. */
  function finishTask(t: ErpTask) {
    const wrong = saved!.wrong[String(t.no)] ?? 0;
    const xii = state.profile.cls === 'XII' && state.profile.route === 'OPTION_II_COMPUTERISED';
    const clause = xii ? 'XII.C.using' : t.kind === 'LEDGER' ? 'XI.2.ledger' : t.kind === 'STOCK' ? 'XI.3.adjustments' : 'XI.2.vouchers';
    void recordAttempt({
      t: Date.now(),
      skill: `erp-${t.kind.toLowerCase()}`,
      clause,
      seed: erpAttemptSeed(saved!.seed, t.no),
      mode: 'PRACTICE',
      marks: wrong === 0 ? 1 : 0,
      outOf: 1,
      hintsUsed: 0,
      mistakes: wrong === 0 ? [] : [`Practice software task ${t.no}: ${wrong} wrong tr${wrong > 1 ? 'ies' : 'y'}`],
      correctParts: wrong === 0 ? 1 : 0,
      parts: 1,
    });
    saved!.done = [...saved!.done, t.no];
  }
  const miss = (t: ErpTask) => (saved!.wrong[String(t.no)] = (saved!.wrong[String(t.no)] ?? 0) + 1);
  const refuse = (box: HTMLElement, text: string) => mount(box, h('p', { class: 'note bad', role: 'alert', 'data-erp-refused': '' }, text));

  // ───────────── ledgers ─────────────
  function ledgerScreen(): HTMLElement {
    const b = saved!.book;
    const name = h('input', { id: 'erp-lname', type: 'text', maxlength: 40, autocomplete: 'off' });
    const group = h(
      'select',
      { id: 'erp-lgroup' },
      h('option', { value: '' }, tr('erp.chooseGroup')),
      ...ERP_GROUPS.map(g => h('option', { value: g.id }, `${gName(g.id)} — ${isHi() ? g.exampleHi : g.example}`)),
    );
    const opening = h('input', { id: 'erp-lopen', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0' });
    const msg = h('div', { 'aria-live': 'polite' });
    const byGroup = ERP_GROUPS.filter(g => b.ledgers.some(l => l.group === g.id));
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.ledgers')),
      h(
        'form',
        {
          class: 'escape-form erp-form',
          onsubmit: (e: Event) => {
            e.preventDefault();
            const input = { name: name.value, group: group.value, opening: opening.value };
            m.ctx = { problem: ledgerProblem(b, input, lang()) };
            const t = currentTask();
            if (m.ctx.problem === null && t?.kind === 'LEDGER') {
              const p = checkErpTask(t, { ledger: input }, lang());
              if (p) {
                miss(t);
                save();
                return refuse(msg, p);
              }
            }
            if (!m.send('ADD_LEDGER').ok) return refuse(msg, m.ctx.problem ?? '');
            saved!.book = { ...b, ledgers: [...b.ledgers, makeLedger({ name: input.name, group: input.group as GroupId, opening: input.opening })] };
            if (t?.kind === 'LEDGER') finishTask(t);
            save();
            announce(tr('erp.ledgerMade', { name: input.name.trim() }));
            draw();
          },
        },
        h('label', { for: 'erp-lname' }, tr('erp.ledgerName')),
        name,
        h('label', { for: 'erp-lgroup' }, tr('erp.under')),
        group,
        h('label', { for: 'erp-lopen' }, tr('erp.opening')),
        opening,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-erp-ledger-save': '' }, tr('erp.saveLedger'))),
        msg,
      ),
      h('h4', {}, tr('erp.chart')),
      h(
        'table',
        { class: 'sheet-table', 'data-erp-ledgers': '' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('erp.group')), h('th', { scope: 'col' }, tr('erp.ledgersCol')))),
        h(
          'tbody',
          {},
          ...byGroup.map(g =>
            h(
              'tr',
              {},
              h('th', { scope: 'row' }, gName(g.id)),
              h(
                'td',
                {},
                b.ledgers
                  .filter(l => l.group === g.id)
                  .map(l => label(l.name))
                  .join(', '),
              ),
            ),
          ),
        ),
      ),
    );
  }

  // ───────────── vouchers ─────────────
  function voucherScreen(): HTMLElement {
    const b = saved!.book;
    let type: VoucherType = presetType ?? 'PAYMENT';
    presetType = null;
    const t = currentTask();
    const firstDate = t?.kind === 'VOUCHER' ? (b.vouchers.at(-1)?.date ?? b.fyStart) : (b.vouchers.at(-1)?.date ?? b.fyStart);
    const date = h('input', { id: 'erp-vdate', type: 'date', value: firstDate, min: b.fyStart, max: fyEndOf(b.fyStart) });
    const narr = h('input', { id: 'erp-vnarr', type: 'text', maxlength: 120, autocomplete: 'off' });
    const list = h('datalist', { id: 'erp-ledger-list' }, ...b.ledgers.map(l => h('option', { value: l.name })));
    const rows = h('div', { class: 'erp-lines' });
    const msg = h('div', { 'aria-live': 'polite' });
    const typeBox = h('div', { class: 'erp-types', role: 'radiogroup', 'aria-label': tr('erp.vtype') });
    const drawTypes = () =>
      mount(
        typeBox,
        ...VOUCHER_TYPES.map(v =>
          h(
            'button',
            {
              type: 'button',
              role: 'radio',
              'aria-checked': String(v.id === type),
              class: v.id === type ? 'erp-type on' : 'erp-type',
              'data-erp-type': v.id,
              title: isHi() ? v.useHi : v.use,
              onclick: () => {
                type = v.id;
                drawTypes();
              },
            },
            h('kbd', {}, v.key),
            ' ',
            isHi() ? v.hi : v.name,
          ),
        ),
        h('p', { class: 'hint', 'data-erp-type-use': '' }, isHi() ? VOUCHER_TYPES.find(v => v.id === type)!.useHi : VOUCHER_TYPES.find(v => v.id === type)!.use),
      );
    drawTypes();
    let k = 0;
    const line = (side: Side) => {
      const i = ++k;
      const sd = h('select', { 'aria-label': tr('erp.drcr', { n: i }), 'data-erp-side': String(i) }, h('option', { value: 'DR' }, tr('erp.dr')), h('option', { value: 'CR' }, tr('erp.cr')));
      sd.value = side;
      const led = h('input', { type: 'text', list: 'erp-ledger-list', autocomplete: 'off', 'aria-label': tr('erp.ledgerN', { n: i }), 'data-erp-ledger': String(i) });
      const amt = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': tr('erp.amountN', { n: i }), 'data-erp-amount': String(i), placeholder: '₹' });
      const row = h(
        'div',
        { class: 'erp-line' },
        sd,
        led,
        amt,
        h('button', { type: 'button', class: 'ghost', 'aria-label': tr('erp.removeLine', { n: i }), onclick: () => rows.children.length > 2 && row.remove() }, '×'),
      );
      return row;
    };
    rows.append(line('DR'), line('CR'));
    const read = (): ErpLine[] | null => {
      const out: ErpLine[] = [];
      for (const r of [...rows.children]) {
        const [sd, led, amt] = [...r.querySelectorAll('select, input')] as [HTMLSelectElement, HTMLInputElement, HTMLInputElement];
        if (!led.value.trim() && !amt.value.trim()) continue;
        const p = rupeesToPaise(amt.value);
        if (p === null) return null;
        out.push({ ledger: led.value.trim(), side: sd.value as Side, amount: String(p) });
      }
      return out;
    };
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.voucherEntry'), ' ', h('span', { class: 'erp-vno' }, `#${b.vouchers.length + 1}`)),
      typeBox,
      h(
        'form',
        {
          class: 'escape-form erp-form',
          onsubmit: (e: Event) => {
            e.preventDefault();
            const lines = read();
            if (!lines) return refuse(msg, tr('erp.badAmount'));
            const v = { type, date: date.value, narration: narr.value.trim(), lines };
            m.ctx = { problem: voucherProblem(b, v, lang()) };
            const task = currentTask();
            if (task && task.kind !== 'VOUCHER') m.ctx = { problem: m.ctx.problem ?? tr(task.kind === 'LEDGER' ? 'erp.notNowLedger' : 'erp.notNowStock') };
            if (m.ctx.problem === null && task?.kind === 'VOUCHER') {
              const p = checkErpTask(task, { voucher: v }, lang());
              if (p) {
                miss(task);
                save();
                return refuse(msg, p);
              }
            }
            if (!m.send('ACCEPT').ok) return refuse(msg, m.ctx.problem ?? '');
            saved!.book = { ...b, vouchers: [...b.vouchers, { ...v, no: b.vouchers.length + 1 }] };
            const why = task?.kind === 'VOUCHER' ? (isHi() ? task.whyHi : task.why) : null;
            if (task?.kind === 'VOUCHER') finishTask(task);
            save();
            announce(tr('erp.accepted', { n: b.vouchers.length + 1 }));
            draw();
            if (why) mount(shell.querySelector('[data-erp-why]')!, h('p', { class: 'note good', role: 'status' }, icon('check-circle', 18), ' ', why));
          },
        },
        list,
        h('label', { for: 'erp-vdate' }, tr('erp.date')),
        date,
        h('p', { class: 'erp-lh', id: 'erp-lines-h' }, tr('erp.lines')),
        rows,
        h('button', { type: 'button', 'data-erp-add-line': '', onclick: () => rows.append(line('CR')) }, tr('erp.addLine')),
        h('label', { for: 'erp-vnarr' }, tr('erp.narration')),
        narr,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-erp-accept': '' }, tr('erp.accept'))),
        msg,
      ),
    );
  }

  // ───────────── closing stock ─────────────
  function stockScreen(): HTMLElement {
    const b = saved!.book;
    const inp = h('input', { id: 'erp-stock', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: b.closingStock === '0' ? '' : String(Number(b.closingStock) / 100) });
    const msg = h('div', { 'aria-live': 'polite' });
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.stock')),
      h('p', {}, tr('erp.stockLead')),
      h(
        'form',
        {
          class: 'escape-form erp-form',
          onsubmit: (e: Event) => {
            e.preventDefault();
            m.ctx = { problem: stockProblem(inp.value, lang()) };
            const t = currentTask();
            if (m.ctx.problem === null && t) {
              const p = t.kind === 'STOCK' ? checkErpTask(t, { stock: inp.value }, lang()) : tr('erp.notNowStockFirst');
              if (p) {
                if (t.kind === 'STOCK') miss(t);
                save();
                return refuse(msg, p);
              }
            }
            if (!m.send('SET_STOCK').ok) return refuse(msg, m.ctx.problem ?? '');
            saved!.book = { ...b, closingStock: String(rupeesToPaise(inp.value)) };
            if (t?.kind === 'STOCK') finishTask(t);
            save();
            announce(tr('erp.stockSaved'));
            go('final');
          },
        },
        h('label', { for: 'erp-stock' }, tr('erp.stockLabel')),
        inp,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-erp-stock-save': '' }, tr('erp.save'))),
        msg,
      ),
    );
  }

  // ───────────── reports ─────────────
  const table = (head: string[], body: (string | HTMLElement)[][], attrs: Record<string, string> = {}, foot?: (string | HTMLElement)[]) =>
    h(
      'table',
      { class: 'sheet-table', ...attrs },
      h('thead', {}, h('tr', {}, ...head.map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...body.map(r => h('tr', {}, ...r.map((c, i) => (i === 0 ? h('th', { scope: 'row' }, c) : h('td', { class: 'num' }, c)))))),
      foot ? h('tfoot', {}, h('tr', {}, ...foot.map((c, i) => (i === 0 ? h('th', { scope: 'row' }, c) : h('td', { class: 'num' }, c))))) : null,
    );

  function dayBook(): HTMLElement {
    const b = saved!.book;
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.daybook')),
      b.vouchers.length === 0
        ? h('p', { 'data-erp-empty': '' }, tr('erp.noVouchers'))
        : h(
            'table',
            { class: 'sheet-table', 'data-erp-daybook': '' },
            h('thead', {}, h('tr', {}, ...['#', tr('erp.date'), tr('erp.vtype'), tr('erp.particulars'), tr('erp.dr'), tr('erp.cr')].map(x => h('th', { scope: 'col' }, x)))),
            h(
              'tbody',
              {},
              ...b.vouchers.flatMap(v =>
                v.lines.map((l, i) =>
                  h(
                    'tr',
                    {},
                    h('td', {}, i ? '' : String(v.no)),
                    h('td', {}, i ? '' : v.date),
                    h('td', {}, i ? '' : vName(v.type)),
                    h('td', {}, `${l.side === 'DR' ? '' : '    '}${label(l.ledger)}`),
                    h('td', { class: 'num' }, l.side === 'DR' ? rs(l.amount) : ''),
                    h('td', { class: 'num' }, l.side === 'CR' ? rs(l.amount) : ''),
                  ),
                ),
              ),
            ),
          ),
    );
  }

  function accountScreen(): HTMLElement {
    const b = saved!.book;
    const pick = h(
      'select',
      { id: 'erp-acct', onchange: () => ((lastAccount = pick.value), draw()) },
      ...b.ledgers.map(l => h('option', { value: l.name, selected: l.name === lastAccount }, label(l.name))),
    );
    const name = lastAccount && b.ledgers.some(l => l.name === lastAccount) ? lastAccount : b.ledgers[0]!.name;
    const rows = ledgerAccount(b, name);
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.account')),
      h('label', { for: 'erp-acct' }, tr('erp.whichLedger')),
      pick,
      h('p', { class: 'hint' }, tr('erp.underGroup', { group: gName(b.ledgers.find(l => l.name === name)!.group) })),
      table(
        [tr('erp.date'), tr('erp.particulars'), tr('erp.dr'), tr('erp.cr'), tr('erp.balance')],
        rows.map(r => [
          r.date,
          r.particulars,
          r.debit.isZero() ? '' : r.debit.format(),
          r.credit.isZero() ? '' : r.credit.format(),
          `${r.balance.abs().format()} ${r.balance.isNegative() ? tr('erp.cr') : tr('erp.dr')}`,
        ]),
        { 'data-erp-account': name },
      ),
    );
  }

  function trialBalance(): HTMLElement {
    const r = erpReports(saved!.book);
    const rows = r.balances.filter(x => !x.debit.isZero() || !x.credit.isZero());
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.tb')),
      r.openingDifference.isZero() ? null : h('p', { class: 'note warn', role: 'alert' }, tr('erp.openDiff', { amt: r.openingDifference.abs().format() })),
      table(
        [tr('erp.ledgersCol'), tr('erp.group'), tr('erp.dr'), tr('erp.cr')],
        rows.map(x => [label(x.name), gName(x.group), x.debit.isZero() ? '' : x.debit.format(), x.credit.isZero() ? '' : x.credit.format()]),
        { 'data-erp-tb': '', 'data-tallies': String(r.totalDebit.equals(r.totalCredit)) },
        [tr('erp.total'), '', r.totalDebit.format(), r.totalCredit.format()],
      ),
    );
  }

  function finalScreen(): HTMLElement {
    const r = erpReports(saved!.book);
    const f = r.final;
    if (!f) return h('div', {}, h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.final')), h('p', { 'data-erp-nofinal': '' }, tr(saved!.book.vouchers.length ? 'erp.noFinalDiff' : 'erp.noFinal')));
    const side = (rows: readonly { label: string; amount: Money }[]) => rows.map(x => [label(x.label), x.amount.format()] as string[]);
    const gp = f.trading.grossProfit,
      np = f.profitLoss.netProfit;
    const tradingDr = [...side(f.trading.debit), ...(gp.isPositive() ? [[tr('erp.gpcd'), gp.format()]] : [])];
    const tradingCr = [...side(f.trading.credit), ...(gp.isNegative() ? [[tr('erp.glcd'), gp.neg().format()]] : [])];
    const plDr = [...side(f.profitLoss.debit), ...(np.isPositive() ? [[tr('erp.np'), np.format()]] : [])];
    const plCr = [...side(f.profitLoss.credit), ...(np.isNegative() ? [[tr('erp.nl'), np.neg().format()]] : [])];
    const two = (title: string, dr: string[][], cr: string[][], total: Money, attr: string, drH: string, crH: string) =>
      h(
        'section',
        { class: 'erp-two', [attr]: total.toString() },
        h('h4', {}, title),
        h('div', { class: 'erp-sides' }, table([drH, '₹'], dr, {}, [tr('erp.total'), total.format()]), table([crH, '₹'], cr, {}, [tr('erp.total'), total.format()])),
      );
    return h(
      'div',
      { 'data-erp-final': '' },
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.final')),
      h(
        'p',
        { class: 'erp-big' },
        h('span', { 'data-erp-gp': gp.toString() }, tr('erp.gpIs', { amt: gp.format() })),
        ' · ',
        h('span', { 'data-erp-np': np.toString() }, tr(np.isNegative() ? 'erp.nlIs' : 'erp.npIs', { amt: np.abs().format() })),
      ),
      two(tr('erp.trading'), tradingDr, tradingCr, f.trading.total, 'data-erp-trading', tr('erp.dr'), tr('erp.cr')),
      two(tr('erp.pl'), plDr, plCr, f.profitLoss.total, 'data-erp-pl', tr('erp.dr'), tr('erp.cr')),
      two(tr('erp.bs'), side(f.balanceSheet.liabilities), side(f.balanceSheet.assets), f.balanceSheet.totalAssets, 'data-erp-bs', tr('erp.liabilities'), tr('erp.assets')),
      h('p', { class: f.balanceSheet.balanced ? 'note good' : 'note bad', 'data-erp-balanced': String(f.balanceSheet.balanced) }, tr(f.balanceSheet.balanced ? 'erp.balanced' : 'erp.notBalanced')),
      h('p', { class: 'hint' }, tr('erp.engineNote')),
    );
  }

  function gateway(): HTMLElement {
    const b = saved!.book;
    const r = erpReports(b);
    return h(
      'div',
      {},
      h('h3', { id: 'erp-h', class: 'flush-top' }, tr('erp.gateway')),
      h(
        'dl',
        { class: 'erp-stats' },
        h('dt', {}, tr('erp.ledgers')),
        h('dd', { 'data-erp-n-ledgers': String(b.ledgers.length) }, String(b.ledgers.length)),
        h('dt', {}, tr('erp.vouchersCount')),
        h('dd', { 'data-erp-n-vouchers': String(b.vouchers.length) }, String(b.vouchers.length)),
        h('dt', {}, tr('erp.cashBank')),
        h('dd', {}, Money.sum(r.balances.filter(x => x.group === 'cash' || x.group === 'bank').map(x => x.debit.sub(x.credit))).format()),
      ),
      h('p', {}, tr('erp.keysLead')),
      h(
        'button',
        {
          type: 'button',
          class: 'ghost',
          'data-erp-close': '',
          onclick: () => {
            if (!confirm(tr('erp.closeConfirm'))) return;
            if (!m.send('CLOSE_COMPANY').ok) return;
            saved = null;
            save();
            go('gateway');
          },
        },
        tr('erp.close'),
      ),
    );
  }

  function draw() {
    if (m.is('NO_COMPANY') || !saved) return mount(shell, startScreen());
    const b = saved.book;
    const body =
      screen === 'ledger'
        ? ledgerScreen()
        : screen === 'voucher'
          ? voucherScreen()
          : screen === 'daybook'
            ? dayBook()
            : screen === 'account'
              ? accountScreen()
              : screen === 'tb'
                ? trialBalance()
                : screen === 'final'
                  ? finalScreen()
                  : screen === 'stock'
                    ? stockScreen()
                    : gateway();
    mount(
      shell,
      h(
        'div',
        { class: 'erp-bar' },
        h('b', { 'data-erp-company': '' }, b.company),
        h('span', {}, tr('erp.fyShort', { a: b.fyStart, b: fyEndOf(b.fyStart) })),
        h('span', { class: 'erp-mode', 'data-erp-mode': saved.mode }, tr(saved.mode === 'practice' ? 'erp.modePractice' : 'erp.modeOwn')),
      ),
      h('div', { class: 'erp-body' }, menu(), h('div', { class: 'erp-work', 'data-erp-screen': screen }, taskCard(), h('div', { 'data-erp-why': '' }), body)),
    );
  }

  mount(root, h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('erp.eyebrow')), h('h2', {}, tr('erp.title')), h('p', { class: 'lead' }, tr('erp.lead'))), shell);
  draw();
  void getProject(KEY)
    .catch(() => null)
    .then(v => {
      if (isSaved(v) && v.book) {
        saved = { ...v, done: v.done ?? [], wrong: v.wrong ?? {} };
        m.ctx = { problem: null };
        m.send('CREATE');
      }
    })
    .finally(() => {
      draw();
      root.setAttribute('data-erp-ready', '');
    });
  return root;
}
