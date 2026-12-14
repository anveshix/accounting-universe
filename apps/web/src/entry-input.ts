/**
 * Answer box for a journal entry or a ledger account (जर्नल प्रविष्टि / खाता): one row per line with Dr/Cr, the account and the
 * amount, plus "Add a line". It behaves like an input for the pages that use it: `.value` is the rows as text (see
 * serialiseLines in journal-answer.ts) and `.disabled` locks every row. Marking and the feedback text come from the curriculum
 * package (markJournal, tested there); this file only draws.
 */
import { markJournal, parseEntryText, serialiseLines, type JLine, type JStudentLine, type Part } from '@accounting-universe/curriculum';
import { Money } from '@accounting-universe/engine';
import { h } from './dom';
import { tr } from './i18n';
import { state } from './state';

export type EntryField = HTMLFieldSetElement & { value: string };
const hiOn = () => state.lang === 'hi';
const kindOf = (p: Part) => (p.kind === 'LEDGER' ? 'LEDGER' : 'JOURNAL');
const START_ROWS = 2;
const MAX_ROWS = 12;

/** The answer box for a JOURNAL or LEDGER part. `id` names the box; each row's controls get ids under it. */
export function entryInput(p: Part, id: string): EntryField {
  const kind = kindOf(p);
  const listId = `${id}-acc`;
  const list = h('datalist', { id: listId }, ...(p.accounts ?? []).map(a => h('option', { value: a })));
  const rowsBox = h('div', { class: 'entry-rows', role: 'list' });
  let count = 0;
  const rows: { side: HTMLSelectElement; account: HTMLInputElement; amount: HTMLInputElement; el: HTMLElement }[] = [];
  const addRow = (init?: JStudentLine) => {
    if (rows.length >= MAX_ROWS) return;
    const n = ++count,
      k = rows.length + 1;
    const side = h(
      'select',
      { id: `${id}-s${n}`, 'aria-label': tr('je.side', { n: k }), 'data-entry-side': '' },
      h('option', { value: 'DR' }, tr(kind === 'LEDGER' ? 'je.drTo' : 'je.dr')),
      h('option', { value: 'CR' }, tr(kind === 'LEDGER' ? 'je.crBy' : 'je.cr')),
    );
    side.value = init?.side || (rows.length === 0 ? 'DR' : 'CR');
    const account = h('input', {
      id: `${id}-a${n}`,
      type: 'text',
      list: listId,
      autocomplete: 'off',
      'aria-label': tr('je.account', { n: k }),
      placeholder: tr('je.accountPh'),
      'data-entry-account': '',
      lang: 'en',
    });
    account.value = init?.account ?? '';
    const amount = h('input', {
      id: `${id}-m${n}`,
      type: 'text',
      inputmode: 'decimal',
      autocomplete: 'off',
      'aria-label': tr('je.amount', { n: k }),
      placeholder: tr('je.amountPh'),
      'data-entry-amount': '',
    });
    amount.value = init?.amount ?? '';
    const row = { side, account, amount, el: h('div', { class: 'entry-row', role: 'listitem' }) };
    const remove = h(
      'button',
      {
        type: 'button',
        class: 'entry-remove',
        'aria-label': tr('je.remove', { n: k }),
        onclick: () => {
          if (rows.length <= 1) return;
          rows.splice(rows.indexOf(row), 1);
          row.el.remove();
          rows[0]?.account.focus();
        },
      },
      '×',
    );
    row.el.append(side, account, amount, remove);
    rows.push(row);
    rowsBox.append(row.el);
  };
  const addBtn = h(
    'button',
    {
      type: 'button',
      class: 'entry-add',
      'data-entry-add': '',
      onclick: () => {
        addRow();
        rows.at(-1)?.account.focus();
      },
    },
    tr('je.add'),
  );
  const field = h(
    'fieldset',
    { class: 'entry-input', id, 'data-entry-kind': kind, 'aria-labelledby': `${id}-label` },
    h('legend', { class: 'sr-only' }, tr(kind === 'LEDGER' ? 'je.legendLedger' : 'je.legendJournal')),
    h('p', { class: 'hint entry-how' }, tr(kind === 'LEDGER' ? 'je.howLedger' : 'je.howJournal')),
    rowsBox,
    addBtn,
    list,
  ) as EntryField;
  for (let i = 0; i < START_ROWS; i++) addRow();
  Object.defineProperty(field, 'value', {
    get: () => serialiseLines(rows.map(r => ({ side: r.side.value as 'DR' | 'CR', account: r.account.value, amount: r.amount.value }))),
    set: (text: string) => {
      rows.splice(0).forEach(r => r.el.remove());
      const lines = parseEntryText(text, kind);
      for (const l of lines.length ? lines : [undefined, undefined]) addRow(l);
      if (rows.length < START_ROWS) addRow();
    },
  });
  return field;
}

const fmt = (amount: string) => Money.parse(amount).format().replace(/\.00$/, '');
const acctName = (l: JLine) => (hiOn() && l.hi ? `${l.account} (${l.hi})` : l.account);

/** The model entry as a small table: Dr/Cr, account, amount (bilingual names on a Hindi page). */
export function modelEntry(p: Part, lines: readonly JLine[] = p.entry ?? []): HTMLElement {
  const ledger = p.kind === 'LEDGER';
  return h(
    'table',
    { class: 'entry-model', 'data-entry-model': '' },
    h('caption', {}, tr(ledger ? 'je.modelLedger' : 'je.modelJournal')),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('je.colSide')), h('th', { scope: 'col' }, tr('je.colAccount')), h('th', { scope: 'col', class: 'num' }, tr('je.colAmount')))),
    h(
      'tbody',
      {},
      ...lines.map(l =>
        h(
          'tr',
          {},
          h('td', {}, tr(l.side === 'DR' ? (ledger ? 'je.drTo' : 'je.dr') : ledger ? 'je.crBy' : 'je.cr')),
          h('td', { class: l.side === 'CR' && !ledger ? 'entry-to' : '' }, (l.side === 'CR' && !ledger ? 'To ' : '') + acctName(l)),
          h('td', { class: 'num' }, fmt(l.amount)),
        ),
      ),
    ),
  );
}

/** What the student earned on one entry part, line by line, and the entry the board expects. */
export function entryFeedback(p: Part, input: string): HTMLElement {
  const m = markJournal(p, parseEntryText(input, kindOf(p)));
  const lines = m.verdicts.filter(v => v.kind !== 'OK');
  return h(
    'div',
    { class: 'entry-feedback', 'data-entry-feedback': '', 'data-marks': `${m.marks}/${m.outOf}` },
    h('p', {}, h('b', {}, tr('je.earned', { m: m.marks, n: m.outOf })), ' ', m.balanced ? '' : tr('je.notBalanced')),
    lines.length ? h('ul', { class: 'entry-verdicts' }, ...lines.map(v => h('li', { 'data-verdict': v.kind }, hiOn() ? v.why.hi : v.why.en))) : null,
    modelEntry(p, m.against),
    p.alts?.length ? h('p', { class: 'hint' }, tr('je.alsoRight')) : null,
  );
}
