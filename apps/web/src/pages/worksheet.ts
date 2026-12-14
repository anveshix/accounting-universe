/**
 * Teacher worksheets (gap fixes, batch 4): pick topics, print a worksheet and its answer key on A4. The teacher's own
 * questions come in from a CSV, are listed as drafts, and go on a sheet only after the teacher has marked each one
 * checked. Nothing leaves the device; no school name is printed unless the teacher types one into the title.
 * Batch 5: the page is in Hindi when the app is, and a question type that has a Hindi version prints in Hindi.
 */
import {
  CLAUSES,
  UNITS,
  makeWorksheet,
  ownAnswerText,
  ownTemplateCsv,
  parseOwnQuestions,
  parseWorksheetCode,
  toCsv,
  OWN_COLUMNS,
  WS_MAX_ITEMS,
  WS_MAX_PER_TOPIC,
  type OwnQuestion,
  type Worksheet,
  type WsItem,
  type WsPart,
} from '@accounting-universe/curriculum';
import { t, type Key } from '@accounting-universe/curriculum/i18n';
import { h, mount } from '../dom';
import { en, topicText, tr, unitTitle } from '../i18n';
import { loadOwn, saveOwn } from '../own-store';
import { state } from '../state';
import { download } from './progress';

const readText = (f: File): Promise<string> =>
  typeof f.text === 'function'
    ? f.text()
    : new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(r.error);
        r.readAsText(f);
      });

function printSheet(what: string) {
  document.body.setAttribute('data-print', what);
  const done = () => {
    document.body.removeAttribute('data-print');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

const newSeed = () => 1 + Math.floor(Math.random() * 999_999_998);
const marksText = (m: number) => tr(m === 1 ? 'ws.marks1' : 'ws.marksN', { n: m });
const plural = (n: number, one: Key, many: Key, vars: Record<string, string | number> = {}) => tr(n === 1 ? one : many, { n, ...vars });
const hiOn = () => state.lang === 'hi';
/** Text that may be English or Hindi (typed by the teacher, or a draft Hindi line that kept an English term): marked lang="en" when it has no Devanagari in it. */
const typed = (s: string) => (/[\u0900-\u097F]/.test(s) ? s : en(s));

/** The library's error messages in the page language; anything else stays English, marked lang="en". */
function errorText(e: unknown): HTMLElement | string {
  if (!(e instanceof RangeError)) return tr('ws.fail');
  const known: [Key, Record<string, number>][] = [
    ['ws.errTopic', {}],
    ['ws.errUnknown', {}],
    ['ws.errPer', { max: WS_MAX_PER_TOPIC }],
    ['ws.errSeed', {}],
    ['ws.errMax', { max: WS_MAX_ITEMS }],
  ];
  for (const [k, v] of known) if (t('en', k, v) === e.message) return tr(k, v);
  return en(e.message);
}

/** What one question looks like in the page language: its Hindi version where it has one, otherwise the English marked lang="en". */
interface Shown {
  stem: HTMLElement | string;
  label: (k: number) => HTMLElement | string;
  options: (k: number) => readonly (HTMLElement | string)[];
  answer: (k: number) => HTMLElement | string;
  working: readonly (HTMLElement | string)[];
}
function shownOf(it: WsItem): Shown {
  const hi = hiOn() ? it.hi : undefined;
  if (hi)
    return {
      stem: typed(hi.stem),
      label: k => (hi.labels[k] ? typed(hi.labels[k]) : ''),
      options: k => (hi.options[k] ?? it.parts[k]?.options ?? []).map(typed),
      // a choice is answered with its Hindi option; amounts, entries and words stay as the engine wrote them
      answer: k => (it.parts[k]!.kind === 'CHOICE' ? typed(hi.answers[k] ?? it.parts[k]!.answer) : en(it.parts[k]!.answer)),
      working: hi.working.map(typed),
    };
  return {
    stem: it.source === 'own' ? typed(it.stem) : en(it.stem),
    label: k => (it.parts[k]!.label ? en(it.parts[k]!.label) : ''),
    options: k => (it.parts[k]!.options ?? []).map(o => (it.source === 'own' ? typed(o) : en(o))),
    answer: k => (it.source === 'own' ? typed(it.parts[k]!.answer) : en(it.parts[k]!.answer)),
    working: it.working.map(w => (it.source === 'own' ? typed(w) : en(w))),
  };
}

function partBlank(p: WsPart, options: readonly (HTMLElement | string)[]): HTMLElement {
  if (p.kind === 'CHOICE') return h('ol', { class: 'ws-options', type: 'a' }, ...options.map(o => h('li', {}, o)));
  if (p.kind === 'JOURNAL' || p.kind === 'LEDGER') {
    const rows = Math.max(3, p.answer.split('\n').length + 1);
    const cols: Key[] = ['ws.colDate', 'ws.colPart', 'ws.colLf', 'ws.colDr', 'ws.colCr'];
    return h(
      'table',
      { class: 'sheet-table ws-journal' },
      h('thead', {}, h('tr', {}, ...cols.map(k => h('th', { scope: 'col' }, tr(k))))),
      h('tbody', {}, ...Array.from({ length: rows }, () => h('tr', {}, ...[0, 1, 2, 3, 4].map(() => h('td', { class: 'blank' }, ' '))))),
    );
  }
  return h('p', { class: 'ws-line' }, tr('ws.answerLine'), h('span', { class: 'ws-rule' }, ' '));
}

function questionBlock(it: WsItem): HTMLElement {
  const parts = it.parts;
  const s = shownOf(it);
  const single = parts.length === 1 && !parts[0]!.label;
  return h(
    'li',
    { class: 'ws-q', value: it.no, 'data-ws-q': it.no, 'data-ws-hi': hiOn() && it.hi ? '' : undefined },
    h('p', { class: 'ws-stem' }, s.stem, ' ', h('span', { class: 'ws-marks' }, `[${marksText(it.marks)}]`)),
    single
      ? partBlank(parts[0]!, s.options(0))
      : parts.map((p, k) => h('div', { class: 'ws-part' }, h('p', { class: 'ws-plabel' }, s.label(k), ' ', h('span', { class: 'ws-marks' }, `(${p.marks})`)), partBlank(p, s.options(k)))),
    parts.some(p => p.kind === 'MONEY' || p.kind === 'FRACTION') ? h('div', { class: 'ws-space', style: `min-height:${Math.min(it.marks, 6) * 1.6}rem`, 'aria-hidden': 'true' }) : null,
  );
}

function groups(ws: Worksheet): { clause: string; items: WsItem[] }[] {
  const out: { clause: string; items: WsItem[] }[] = [];
  for (const it of ws.items) {
    const g = out.at(-1);
    if (g && g.clause === it.clause) g.items.push(it);
    else out.push({ clause: it.clause, items: [it] });
  }
  return out;
}

function sheets(ws: Worksheet, working: boolean, typedTitle: string): HTMLElement[] {
  // with no title typed, the library names the sheet "Worksheet"; the Hindi page says it in Hindi
  const name = typedTitle.trim() ? typed(ws.title) : tr('ws.sheetHead');
  const head = (what: string) => h('div', { class: 'sheet-head' }, h('b', {}, en('Accounting Universe'), ' · ', name), h('span', {}, tr('ws.head', { what, code: ws.code, m: ws.marks })));
  const sheet = h(
    'section',
    { class: 'sheet ws-sheet', 'data-sheet': 'ws-sheet', 'aria-label': tr('ws.sheetAria') },
    head(tr('ws.sheetHead')),
    h('p', { class: 'sheet-name' }, tr('ws.nameLine')),
    h('p', { class: 'sheet-task' }, h('b', {}, tr('ws.instrHead')), tr('ws.instr')),
    ...groups(ws).map(g => h('div', { class: 'ws-group' }, h('h4', { class: 'ws-topic' }, topicText(g.clause)), h('ol', { class: 'ws-list', start: g.items[0]!.no }, ...g.items.map(questionBlock)))),
  );
  const key = h(
    'section',
    { class: 'sheet ws-key', 'data-sheet': 'ws-key', 'aria-label': tr('ws.keyAria') },
    head(tr('ws.keyHead')),
    h(
      'ol',
      { class: 'ws-keylist' },
      ...ws.items.map(it => {
        const s = shownOf(it);
        return h(
          'li',
          { value: it.no, 'data-ws-key': it.no },
          h('p', {}, h('b', {}, tr('ws.qNo', { n: it.no })), ` · ${marksText(it.marks)}`, it.source === 'own' ? h('span', { class: 'ws-own-tag' }, tr('ws.ownTag')) : null),
          h(
            'ul',
            { class: 'ws-answers' },
            ...it.parts.map((p, k) => {
              const label = s.label(k);
              return h('li', {}, label ? h('span', {}, label, ': ') : null, h('b', { class: 'ws-ans' }, s.answer(k)), ` (${p.marks})`);
            }),
          ),
          working && s.working.length ? h('ol', { class: 'ws-working' }, ...s.working.map(w => h('li', {}, w))) : null,
        );
      }),
    ),
  );
  return [sheet, key];
}

/** Topic picker: Class XII first (board year), grouped by unit. */
function topicPicker(chosen: ReadonlySet<string>): { el: HTMLElement; picked: () => string[] } {
  const boxes: HTMLInputElement[] = [];
  const order = [...UNITS.filter(u => u.cls === 'XII'), ...UNITS.filter(u => u.cls === 'XI')];
  const el = h(
    'fieldset',
    { class: 'topicpick ws-topics', 'data-ws-topics': '' },
    h('legend', {}, tr('ws.topics')),
    ...order
      .filter(u => CLAUSES.some(c => c.unit === u.id))
      .map(u =>
        h(
          'div',
          { class: 'ws-unit' },
          h('p', { class: 'ws-unit-title' }, tr('ws.unit', { cls: u.cls, t: unitTitle(u) })),
          ...CLAUSES.filter(c => c.unit === u.id).map(c => {
            const b = h('input', { type: 'checkbox', value: c.id, checked: chosen.has(c.id) });
            boxes.push(b);
            return h('label', { class: 'radio' }, b, ' ', topicText(c.id), ' ', h('span', { class: 'cid', lang: 'en' }, c.id));
          }),
        ),
      ),
  );
  return { el, picked: () => boxes.filter(b => b.checked).map(b => b.value) };
}

function ownPanel(onChange: () => void): HTMLElement {
  let list = loadOwn();
  const report = h('div', { class: 'ws-own-report', 'aria-live': 'polite', 'data-own-report': '' });
  const listEl = h('div', { 'data-own-list': '' });
  const save = (next: OwnQuestion[]) => {
    if (!saveOwn(next)) {
      mount(report, h('p', { class: 'formerr', role: 'alert' }, tr('ws.noRoom')));
      return false;
    }
    list = next;
    draw();
    onChange();
    return true;
  };
  // the teacher's own questions are shown as written: they may be in English or in Hindi
  const draw = () => {
    const drafts = list.filter(q => !q.checked).length;
    mount(
      listEl,
      list.length === 0
        ? h('p', { class: 'empty' }, tr('ws.noOwn'))
        : [
            h(
              'p',
              { class: 'hint', 'data-own-count': `${list.length - drafts}/${list.length}` },
              tr('ws.ownSummary', { qs: plural(list.length, 'ws.q1', 'ws.qN'), c: list.length - drafts, d: drafts }),
            ),
            h(
              'ol',
              { class: 'own-list' },
              ...list.map(q =>
                h(
                  'li',
                  { class: 'own-row' + (q.checked ? ' ok' : ''), 'data-own-id': q.id },
                  h(
                    'p',
                    {},
                    h('span', { class: q.checked ? 'own-status checked' : 'own-status draft', 'data-own-status': q.checked ? 'checked' : 'draft' }, q.checked ? tr('ws.checked') : tr('ws.draft')),
                    ' ',
                    h('span', { class: 'cid', lang: 'en' }, q.clause),
                    ' ',
                    topicText(q.clause),
                  ),
                  h('p', { class: 'own-stem' }, typed(q.stem), ' ', h('span', { class: 'ws-marks' }, `[${marksText(q.marks)}]`)),
                  q.options ? h('ol', { class: 'ws-options', type: 'a' }, ...q.options.map(o => h('li', {}, typed(o)))) : null,
                  h(
                    'p',
                    {},
                    tr('ws.answer'),
                    h('b', {}, typed(ownAnswerText(q))),
                    q.explanation ? [' · ', typed(q.explanation)] : '',
                    q.author ? h('span', { class: 'hint' }, tr('ws.from'), typed(q.author)) : null,
                  ),
                  h(
                    'div',
                    { class: 'actions' },
                    h(
                      'button',
                      { type: 'button', class: q.checked ? 'secondary' : 'primary', 'data-own-check': q.id, onclick: () => save(list.map(x => (x.id === q.id ? { ...x, checked: !x.checked } : x))) },
                      q.checked ? tr('ws.uncheck') : tr('ws.check'),
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'secondary',
                        'data-own-remove': q.id,
                        onclick: () => {
                          if (confirm(tr('ws.removeAsk'))) save(list.filter(x => x.id !== q.id));
                        },
                      },
                      tr('ws.remove'),
                    ),
                  ),
                ),
              ),
            ),
          ],
    );
  };
  const file = h('input', { type: 'file', id: 'owncsv', accept: '.csv,text/csv', 'aria-label': tr('ws.importAria') });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    let text: string;
    try {
      text = await readText(f);
    } catch {
      mount(report, h('p', { class: 'formerr', role: 'alert' }, tr('ws.readFail')));
      return;
    }
    file.value = '';
    const r = parseOwnQuestions(text, list);
    const added = r.questions.length;
    if (added && !save([...list, ...r.questions])) return;
    mount(
      report,
      h('p', { 'data-own-added': added }, plural(added, 'ws.added1', 'ws.addedN'), r.repeats ? tr('ws.repeats', { n: r.repeats }) : '', added ? tr('ws.readEach') : ''),
      r.problems.length
        ? h(
            'div',
            { class: 'note', 'data-own-problems': r.problems.length },
            h('b', {}, plural(r.problems.length, 'ws.problems1', 'ws.problemsN')),
            h('ul', {}, ...r.problems.slice(0, 50).map(p => h('li', {}, tr('ws.line', { n: p.line }), en(p.message)))),
            r.problems.length > 50 ? h('p', { class: 'hint' }, tr('ws.more', { n: r.problems.length - 50 })) : null,
          )
        : null,
    );
  });
  draw();
  return h(
    'section',
    { class: 'panel', 'data-own': '' },
    h('h3', {}, tr('ws.ownTitle')),
    h('p', { class: 'hint' }, tr('ws.ownHint')),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        { type: 'button', class: 'secondary', 'data-own-template': '', onclick: () => download('accounting-universe-questions-template.csv', ownTemplateCsv(CLAUSES), 'text/csv') },
        tr('ws.template'),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'secondary',
          'data-own-export': '',
          onclick: () =>
            download(
              'accounting-universe-my-questions.csv',
              toCsv([
                [...OWN_COLUMNS, 'checked'],
                ...list.map(q => [q.clause, q.stem, q.answer, String(q.marks), q.kind.toLowerCase(), (q.options ?? []).join('|'), q.explanation ?? '', q.author ?? '', q.checked ? 'yes' : 'no']),
              ]),
              'text/csv',
            ),
        },
        tr('ws.export'),
      ),
    ),
    h('label', { class: 'stack' }, tr('ws.import'), file),
    report,
    listEl,
  );
}

export function worksheetPage(rest: readonly string[] = []): HTMLElement {
  const fromCode = rest[0] ? parseWorksheetCode(rest[0]) : null;
  const out = h('div', { class: 'ws-out', 'data-ws-out': '', 'aria-live': 'polite' });
  const title = h('input', { type: 'text', id: 'wstitle', maxlength: 80, placeholder: tr('ws.titlePh') });
  const per = h('input', { type: 'number', id: 'wsper', min: 1, max: 10, value: String(fromCode?.perTopic ?? 2), inputmode: 'numeric' });
  const seed = h('input', { type: 'text', id: 'wsseed', inputmode: 'numeric', maxlength: 9, placeholder: tr('ws.seedPh'), value: fromCode ? String(fromCode.seed) : '' });
  const working = h('input', { type: 'checkbox', id: 'wswork', checked: true });
  const useOwn = h('input', { type: 'checkbox', id: 'wsown', checked: true });
  const ownCount = h('span', { 'data-ws-owncount': '' });
  const showOwn = () => {
    ownCount.textContent = tr('ws.ownCount', { n: loadOwn().filter(q => q.checked).length });
  };
  showOwn();
  const msg = h('p', { class: 'formerr', role: 'alert' });
  const picker = topicPicker(new Set(fromCode?.clauses ?? []));
  const make = () => {
    mount(msg);
    const s = seed.value.trim() ? Number(seed.value.trim()) : newSeed();
    let ws: Worksheet;
    try {
      ws = makeWorksheet({ title: title.value, clauses: picker.picked(), perTopic: Number(per.value), seed: s, own: useOwn.checked ? loadOwn() : [] });
    } catch (e) {
      mount(msg, errorText(e));
      mount(out);
      return;
    }
    seed.value = String(ws.seed);
    const someEnglish = hiOn() && ws.items.some(it => it.source === 'bank' && !it.hi);
    mount(
      out,
      h(
        'div',
        { class: 'panel ws-bar' },
        h(
          'p',
          { 'data-ws-summary': '' },
          h('b', {}, tr('ws.summary', { n: ws.items.length, m: ws.marks })),
          ws.own ? tr('ws.summaryOwn', { n: ws.own }) : '',
          tr('ws.setCode'),
          h('code', { 'data-ws-code': ws.code, lang: 'en' }, ws.code),
          tr('ws.keepCode'),
        ),
        h('p', { class: 'hint' }, tr('ws.reopen'), h('a', { href: `#/teacher/worksheet/${ws.code}` }, tr('ws.link')), ws.own ? tr('ws.ownDevice') : hiOn() ? '।' : '.'),
        someEnglish ? h('p', { class: 'hint', 'data-ws-hinote': '' }, tr('ws.hiNote')) : null,
        h(
          'div',
          { class: 'actions' },
          h('button', { type: 'button', class: 'primary', 'data-print-btn': 'ws-sheet', onclick: () => printSheet('ws-sheet') }, tr('ws.printSheet')),
          h('button', { type: 'button', class: 'secondary', 'data-print-btn': 'ws-key', onclick: () => printSheet('ws-key') }, tr('ws.printKey')),
          h('button', { type: 'button', class: 'secondary', 'data-print-btn': 'ws-both', onclick: () => printSheet('ws-both') }, tr('ws.printBoth')),
        ),
      ),
      h('div', { class: 'tlm-sheets ws-sheets' }, ...sheets(ws, working.checked, title.value)),
    );
  };
  const root = h(
    'div',
    { class: 'ws' },
    h(
      'header',
      { class: 'labhead ws-head' },
      h('p', { class: 'eyebrow' }, h('a', { href: '#/teacher' }, tr('tch.eyebrow')), tr('ws.eyebrow')),
      h('h2', {}, tr('ws.title')),
      h('p', { class: 'lead' }, tr('ws.lead')),
    ),
    h(
      'section',
      { class: 'panel', 'data-ws-form': '' },
      h('h3', {}, tr('ws.make')),
      h('div', { class: 'formgrid' }, h('label', {}, tr('ws.titleLabel'), title), h('label', {}, tr('ws.perLabel'), per), h('label', {}, tr('ws.seedLabel'), seed)),
      h('label', { class: 'radio' }, useOwn, tr('ws.useOwn'), ownCount),
      h('label', { class: 'radio' }, working, tr('ws.working')),
      picker.el,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', 'data-ws-make': '', onclick: make }, tr('ws.makeBtn'))),
      msg,
    ),
    out,
    ownPanel(showOwn),
  );
  if (rest[0] && !fromCode) mount(msg, tr('ws.badCode'));
  if (fromCode) make();
  return root;
}
