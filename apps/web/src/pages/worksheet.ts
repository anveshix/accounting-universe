/**
 * Teacher worksheets (gap fixes, batch 4): pick topics, print a worksheet and its answer key on A4. The teacher's own
 * questions come in from a CSV, are listed as drafts, and go on a sheet only after the teacher has marked each one
 * checked. Nothing leaves the device; no school name is printed unless the teacher types one into the title.
 */
import {
  CLAUSES,
  UNITS,
  clauseById,
  makeWorksheet,
  ownAnswerText,
  ownTemplateCsv,
  parseOwnQuestions,
  parseWorksheetCode,
  toCsv,
  OWN_COLUMNS,
  type OwnQuestion,
  type Worksheet,
  type WsItem,
  type WsPart,
} from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { loadOwn, saveOwn } from '../own-store';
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
const marksText = (m: number) => `${m} mark${m === 1 ? '' : 's'}`;

function partBlank(p: WsPart): HTMLElement {
  if (p.kind === 'CHOICE') return h('ol', { class: 'ws-options', type: 'a' }, ...(p.options ?? []).map(o => h('li', {}, o)));
  if (p.kind === 'JOURNAL' || p.kind === 'LEDGER') {
    const rows = Math.max(3, p.answer.split('\n').length + 1);
    return h(
      'table',
      { class: 'sheet-table ws-journal' },
      h('thead', {}, h('tr', {}, ...['Date', 'Particulars', 'L.F.', 'Dr ₹', 'Cr ₹'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, ...Array.from({ length: rows }, () => h('tr', {}, ...[0, 1, 2, 3, 4].map(() => h('td', { class: 'blank' }, ' '))))),
    );
  }
  return h('p', { class: 'ws-line' }, 'Answer (उत्तर): ', h('span', { class: 'ws-rule' }, ' '));
}

function questionBlock(it: WsItem): HTMLElement {
  const parts = it.parts;
  const single = parts.length === 1 && !parts[0]!.label;
  return h(
    'li',
    { class: 'ws-q', value: it.no, 'data-ws-q': it.no },
    h('p', { class: 'ws-stem' }, it.stem, ' ', h('span', { class: 'ws-marks' }, `[${marksText(it.marks)}]`)),
    single ? partBlank(parts[0]!) : parts.map(p => h('div', { class: 'ws-part' }, h('p', { class: 'ws-plabel' }, p.label, ' ', h('span', { class: 'ws-marks' }, `(${p.marks})`)), partBlank(p))),
    parts.some(p => p.kind === 'MONEY' || p.kind === 'FRACTION') ? h('div', { class: 'ws-space', style: `min-height:${Math.min(it.marks, 6) * 1.6}rem`, 'aria-hidden': 'true' }) : null,
  );
}

function groups(ws: Worksheet): { clause: string; topic: string; items: WsItem[] }[] {
  const out: { clause: string; topic: string; items: WsItem[] }[] = [];
  for (const it of ws.items) {
    const g = out.at(-1);
    if (g && g.clause === it.clause) g.items.push(it);
    else out.push({ clause: it.clause, topic: it.topic, items: [it] });
  }
  return out;
}

function sheets(ws: Worksheet, working: boolean): HTMLElement[] {
  const head = (what: string) => h('div', { class: 'sheet-head' }, h('b', {}, `Accounting Universe · ${ws.title}`), h('span', {}, `${what} · Set ${ws.code} · ${ws.marks} marks`));
  const sheet = h(
    'section',
    { class: 'sheet ws-sheet', 'data-sheet': 'ws-sheet', 'aria-label': 'Worksheet preview' },
    head('Worksheet (वर्कशीट)'),
    h('p', { class: 'sheet-name' }, 'Name (नाम): ______________________  Class/Section (कक्षा/वर्ग): __________  Date (दिनांक): ____________'),
    h('p', { class: 'sheet-task' }, h('b', {}, 'Instructions (निर्देश). '), 'Answer every question. Show your working; money to the nearest paisa (₹). Marks are shown in brackets.'),
    ...groups(ws).map(g => h('div', { class: 'ws-group' }, h('h4', { class: 'ws-topic' }, g.topic), h('ol', { class: 'ws-list', start: g.items[0]!.no }, ...g.items.map(questionBlock)))),
  );
  const key = h(
    'section',
    { class: 'sheet ws-key', 'data-sheet': 'ws-key', 'aria-label': 'Answer key preview' },
    head('Answer key (उत्तर कुंजी)'),
    h(
      'ol',
      { class: 'ws-keylist' },
      ...ws.items.map(it =>
        h(
          'li',
          { value: it.no, 'data-ws-key': it.no },
          h('p', {}, h('b', {}, `Q${it.no}`), ` · ${marksText(it.marks)}`, it.source === 'own' ? h('span', { class: 'ws-own-tag' }, ' · your own question') : null),
          h('ul', { class: 'ws-answers' }, ...it.parts.map(p => h('li', {}, p.label ? h('span', {}, `${p.label}: `) : null, h('b', { class: 'ws-ans' }, p.answer), ` (${p.marks})`))),
          working && it.working.length ? h('ol', { class: 'ws-working' }, ...it.working.map(w => h('li', {}, w))) : null,
        ),
      ),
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
    h('legend', {}, 'Topics (विषय)'),
    ...order
      .filter(u => CLAUSES.some(c => c.unit === u.id))
      .map(u =>
        h(
          'div',
          { class: 'ws-unit' },
          h('p', { class: 'ws-unit-title' }, `Class ${u.cls} · ${u.title}`),
          ...CLAUSES.filter(c => c.unit === u.id).map(c => {
            const b = h('input', { type: 'checkbox', value: c.id, checked: chosen.has(c.id) });
            boxes.push(b);
            return h('label', { class: 'radio' }, b, ' ', `${c.title} `, h('span', { class: 'cid' }, c.id));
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
      mount(report, h('p', { class: 'formerr', role: 'alert' }, 'This device has no room left to save these questions. Remove some, or import a smaller file.'));
      return false;
    }
    list = next;
    draw();
    onChange();
    return true;
  };
  const draw = () => {
    const drafts = list.filter(q => !q.checked).length;
    mount(
      listEl,
      list.length === 0
        ? h('p', { class: 'empty' }, 'No questions of your own yet.')
        : [
            h(
              'p',
              { class: 'hint', 'data-own-count': `${list.length - drafts}/${list.length}` },
              `${list.length} question${list.length === 1 ? '' : 's'}: ${list.length - drafts} checked, ${drafts} waiting for you to check. Only checked questions can go on a worksheet.`,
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
                    h(
                      'span',
                      { class: q.checked ? 'own-status checked' : 'own-status draft', 'data-own-status': q.checked ? 'checked' : 'draft' },
                      q.checked ? 'Checked (जाँचा गया)' : 'Draft (जाँच बाकी)',
                    ),
                    ' ',
                    h('span', { class: 'cid' }, q.clause),
                    ' ',
                    clauseById(q.clause)?.title ?? '',
                  ),
                  h('p', { class: 'own-stem' }, q.stem, ' ', h('span', { class: 'ws-marks' }, `[${marksText(q.marks)}]`)),
                  q.options ? h('ol', { class: 'ws-options', type: 'a' }, ...q.options.map(o => h('li', {}, o))) : null,
                  h('p', {}, 'Answer: ', h('b', {}, ownAnswerText(q)), q.explanation ? ` · ${q.explanation}` : '', q.author ? h('span', { class: 'hint' }, ` · from ${q.author}`) : null),
                  h(
                    'div',
                    { class: 'actions' },
                    h(
                      'button',
                      { type: 'button', class: q.checked ? 'secondary' : 'primary', 'data-own-check': q.id, onclick: () => save(list.map(x => (x.id === q.id ? { ...x, checked: !x.checked } : x))) },
                      q.checked ? 'Back to draft' : 'Mark as checked',
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'secondary',
                        'data-own-remove': q.id,
                        onclick: () => {
                          if (confirm('Remove this question from this device?')) save(list.filter(x => x.id !== q.id));
                        },
                      },
                      'Remove',
                    ),
                  ),
                ),
              ),
            ),
          ],
    );
  };
  const file = h('input', { type: 'file', id: 'owncsv', accept: '.csv,text/csv', 'aria-label': 'CSV file of your questions' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    let text: string;
    try {
      text = await readText(f);
    } catch {
      mount(report, h('p', { class: 'formerr', role: 'alert' }, 'Could not read that file.'));
      return;
    }
    file.value = '';
    const r = parseOwnQuestions(text, list);
    const added = r.questions.length;
    if (added && !save([...list, ...r.questions])) return;
    mount(
      report,
      h(
        'p',
        { 'data-own-added': added },
        `${added} new question${added === 1 ? '' : 's'} added as draft${added === 1 ? '' : 's'}.`,
        r.repeats ? ` ${r.repeats} already in your list, not added again.` : '',
        added ? ' Read each one below and mark it checked.' : '',
      ),
      r.problems.length
        ? h(
            'div',
            { class: 'note', 'data-own-problems': r.problems.length },
            h('b', {}, `${r.problems.length} line${r.problems.length === 1 ? '' : 's'} not added. Fix them in the spreadsheet and import the file again:`),
            h('ul', {}, ...r.problems.slice(0, 50).map(p => h('li', {}, `Line ${p.line}: ${p.message}`))),
            r.problems.length > 50 ? h('p', { class: 'hint' }, `…and ${r.problems.length - 50} more.`) : null,
          )
        : null,
    );
  });
  draw();
  return h(
    'section',
    { class: 'panel', 'data-own': '' },
    h('h3', {}, 'Your own questions (अपने प्रश्न)'),
    h(
      'p',
      { class: 'hint' },
      'Bring in questions written by you or your department from a spreadsheet saved as CSV. Each row is checked as it comes in, and each question waits as a draft until you read it and mark it checked. They stay on this device only.',
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        { type: 'button', class: 'secondary', 'data-own-template': '', onclick: () => download('accounting-universe-questions-template.csv', ownTemplateCsv(CLAUSES), 'text/csv') },
        '⬇ Download the CSV template',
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
        '⬇ Save my list as CSV',
      ),
    ),
    h('label', { class: 'stack' }, 'Import a CSV file', file),
    report,
    listEl,
  );
}

export function worksheetPage(rest: readonly string[] = []): HTMLElement {
  const fromCode = rest[0] ? parseWorksheetCode(rest[0]) : null;
  const out = h('div', { class: 'ws-out', 'data-ws-out': '', 'aria-live': 'polite' });
  const title = h('input', { type: 'text', id: 'wstitle', maxlength: 80, placeholder: 'e.g. Class XII · Shares revision' });
  const per = h('input', { type: 'number', id: 'wsper', min: 1, max: 10, value: String(fromCode?.perTopic ?? 2), inputmode: 'numeric' });
  const seed = h('input', { type: 'text', id: 'wsseed', inputmode: 'numeric', maxlength: 9, placeholder: 'new set', value: fromCode ? String(fromCode.seed) : '' });
  const working = h('input', { type: 'checkbox', id: 'wswork', checked: true });
  const useOwn = h('input', { type: 'checkbox', id: 'wsown', checked: true });
  const ownCount = h('span', { 'data-ws-owncount': '' });
  const showOwn = () => {
    const n = loadOwn().filter(q => q.checked).length;
    ownCount.textContent = ` (${n} checked)`;
  };
  showOwn();
  const msg = h('p', { class: 'formerr', role: 'alert' });
  const picker = topicPicker(new Set(fromCode?.clauses ?? []));
  const make = () => {
    msg.textContent = '';
    const s = seed.value.trim() ? Number(seed.value.trim()) : newSeed();
    let ws: Worksheet;
    try {
      ws = makeWorksheet({ title: title.value, clauses: picker.picked(), perTopic: Number(per.value), seed: s, own: useOwn.checked ? loadOwn() : [] });
    } catch (e) {
      msg.textContent = e instanceof RangeError ? e.message : 'Could not make the worksheet.';
      mount(out);
      return;
    }
    seed.value = String(ws.seed);
    mount(
      out,
      h(
        'div',
        { class: 'panel ws-bar' },
        h(
          'p',
          { 'data-ws-summary': '' },
          h('b', {}, `${ws.items.length} questions, ${ws.marks} marks`),
          ws.own ? ` (${ws.own} of your own)` : '',
          '. Set code ',
          h('code', { 'data-ws-code': ws.code }, ws.code),
          ': keep it to print the same questions again.',
        ),
        h(
          'p',
          { class: 'hint' },
          'Reopen this set: ',
          h('a', { href: `#/teacher/worksheet/${ws.code}` }, 'link to this set'),
          ws.own ? '. Your own questions are added from this device, so another device prints only the generated ones.' : '.',
        ),
        h(
          'div',
          { class: 'actions' },
          h('button', { type: 'button', class: 'primary', 'data-print-btn': 'ws-sheet', onclick: () => printSheet('ws-sheet') }, 'Print worksheet'),
          h('button', { type: 'button', class: 'secondary', 'data-print-btn': 'ws-key', onclick: () => printSheet('ws-key') }, 'Print answer key'),
          h('button', { type: 'button', class: 'secondary', 'data-print-btn': 'ws-both', onclick: () => printSheet('ws-both') }, 'Print both'),
        ),
      ),
      h('div', { class: 'tlm-sheets ws-sheets' }, ...sheets(ws, working.checked)),
    );
  };
  const root = h(
    'div',
    { class: 'ws' },
    h(
      'header',
      { class: 'labhead ws-head' },
      h('p', { class: 'eyebrow' }, h('a', { href: '#/teacher' }, 'Teacher dashboard'), ' · Worksheets'),
      h('h2', {}, 'Print a worksheet with its answer key (उत्तर कुंजी सहित वर्कशीट)'),
      h('p', { class: 'lead' }, 'Pick topics and how many questions each. Every answer in the key is worked out by the accounting engine. Print on A4, or save as PDF from the print window.'),
    ),
    h(
      'section',
      { class: 'panel', 'data-ws-form': '' },
      h('h3', {}, 'Make a worksheet'),
      h(
        'div',
        { class: 'formgrid' },
        h('label', {}, 'Title (printed at the top)', title),
        h('label', {}, 'Questions per topic (1 to 10)', per),
        h('label', {}, 'Set number (leave blank for new questions)', seed),
      ),
      h('label', { class: 'radio' }, useOwn, ' Add my checked questions on these topics', ownCount),
      h('label', { class: 'radio' }, working, ' Show the working in the answer key'),
      picker.el,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', 'data-ws-make': '', onclick: make }, 'Make worksheet')),
      msg,
    ),
    out,
    ownPanel(showOwn),
  );
  if (rest[0] && !fromCode) msg.textContent = 'That set code is not valid. Pick topics below to make a new worksheet.';
  if (fromCode) make();
  return root;
}
