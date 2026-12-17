import {
  combineClassFiles,
  OUTCOME_MAPPING_STATUS,
  outcomeCsv,
  outcomeReport,
  SKILLS,
  classReport,
  heatmap,
  makeAssignment,
  remedial,
  reportToCsv,
  type ClassReport,
} from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { en, topicText, tr } from '../i18n';
import { labsOfClause, hrefOf, titleOf } from '../labs';
import { state } from '../state';
import { download } from './progress';

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);
/** Topics joined with "; ", each in the page language. */
const topicList = (ids: readonly string[]) => (ids.length ? ids.flatMap((c, i) => (i ? ['; ', topicText(c)] : [topicText(c)])) : ['—']);
const scrolls = (t: string) => tr('tch.scrolls', { t });

function builder(): HTMLElement {
  const title = h('input', { type: 'text', id: 'atitle', placeholder: tr('tch.bTitlePh'), maxlength: 60 });
  const mode = h(
    'select',
    { id: 'amode' },
    h('option', { value: 'PRACTICE' }, tr('tch.bPractice')),
    h('option', { value: 'BOARD' }, tr('tch.bBoard')),
    h('option', { value: 'BEGINNER' }, tr('tch.bBeginner')),
  );
  const per = h('input', { type: 'text', id: 'aper', inputmode: 'numeric', value: '2', 'aria-label': tr('tch.bPer') });
  const boxes = SKILLS.map(s => ({ s, el: h('input', { type: 'checkbox', value: s.skill }) }));
  const msg = h('p', { class: 'formerr', role: 'alert' });
  return h(
    'section',
    { class: 'panel' },
    h('h3', {}, tr('tch.bTitle')),
    h('p', { class: 'hint' }, tr('tch.bHint')),
    h('div', { class: 'formgrid' }, h('label', {}, tr('tch.bTitleLabel'), title), h('label', {}, tr('tch.bType'), mode)),
    h('label', { class: 'stack' }, tr('tch.bPer'), per),
    h(
      'fieldset',
      { class: 'topicpick' },
      h('legend', {}, tr('tch.bTopics')),
      ...boxes.map(b => h('label', { class: 'radio' }, b.el, ' ', skillParts(b.s.title), ' ', h('span', { class: 'cid', lang: 'en' }, b.s.clause))),
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'primary',
          onclick: () => {
            try {
              const a = makeAssignment({
                title: title.value,
                mode: mode.value as 'PRACTICE' | 'BOARD' | 'BEGINNER',
                skills: boxes.filter(b => b.el.checked).map(b => b.s.skill),
                perSkill: Number(per.value),
                seed: Math.floor(Math.random() * 1_000_000_000),
                createdAt: Date.now(),
              });
              download(`${a.title.replace(/[^\w-]+/g, '_')}.assignment.json`, JSON.stringify(a, null, 2), 'application/json');
              mount(msg);
            } catch (e) {
              mount(msg, e instanceof RangeError ? en(e.message) : tr('tch.bFail'));
            }
          },
        },
        tr('tch.bDownload'),
      ),
    ),
    msg,
  );
}

/** File.text() where the browser has it; FileReader on older browsers (and in the DOM tests). */
const readText = (f: File): Promise<string> =>
  typeof f.text === 'function'
    ? f.text()
    : new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(r.error);
        r.readAsText(f);
      });

function table(label: string, cols: readonly string[], numCols: readonly number[], rows: HTMLElement[], cls = 'data'): HTMLElement {
  return h(
    'div',
    { class: 'tablewrap', role: 'region', 'aria-label': scrolls(label), tabindex: '0' },
    h('table', { class: cls }, h('thead', {}, h('tr', {}, ...cols.map((t, i) => h('th', { scope: 'col', class: numCols.includes(i) ? 'num' : '' }, t)))), h('tbody', {}, ...rows)),
  );
}

/** Every panel of the class report. Text that comes from the files (names, mistakes, reasons, lab names) stays English, marked lang="en" on the Hindi page. */
function report(merged: Parameters<typeof outcomeReport>[0], r: ClassReport): (HTMLElement | null)[] {
  const students = h(
    'section',
    { class: 'panel' },
    h('h3', {}, tr('tch.students', { n: r.students.length })),
    table(
      tr('tch.colStudents'),
      [tr('tch.colStudent'), tr('tch.colAttempts'), tr('tch.colAccuracy'), tr('tch.colWeak')],
      [1, 2],
      r.students.map(s =>
        h('tr', {}, h('th', { scope: 'row' }, en(s.name)), h('td', { class: 'num' }, String(s.attempts)), h('td', { class: 'num' }, pct(s.accuracy)), h('td', {}, ...topicList(s.weakClauses))),
      ),
    ),
    h('p', { class: 'hint' }, tr('tch.studentsHint')),
  );
  const topics = h(
    'section',
    { class: 'panel' },
    h('h3', {}, tr('tch.topics')),
    r.clauses.length === 0
      ? h('p', { class: 'empty' }, tr('tch.noPractice'))
      : table(
          tr('tch.topics'),
          [tr('tch.colTopic'), tr('tch.colStudents'), tr('tch.colAccuracy'), tr('tch.colStruggling'), tr('tch.colMistake')],
          [1, 2, 3],
          r.clauses.map(c =>
            h(
              'tr',
              { class: c.strugglingStudents > 0 ? 'flag' : '' },
              h('th', { scope: 'row' }, topicText(c.clause)),
              h('td', { class: 'num' }, String(c.students)),
              h('td', { class: 'num' }, pct(c.accuracy)),
              h('td', { class: 'num' }, String(c.strugglingStudents)),
              h('td', {}, c.topMistake ? en(c.topMistake) : '—'),
            ),
          ),
        ),
    h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => download('class-report.csv', reportToCsv(r), 'text/csv') }, tr('tch.csv'))),
  );
  const rows = outcomeReport(merged);
  // the status is one fixed English phrase; while it says the mapping is pending, the Hindi page says so in Hindi
  const status = state.lang === 'hi' && OUTCOME_MAPPING_STATUS.startsWith('pending') ? 'समीक्षा बाकी' : OUTCOME_MAPPING_STATUS;
  const outcomes = h(
    'section',
    { class: 'panel', 'data-report': 'outcomes' },
    h('h3', {}, tr('tch.outcomes')),
    h('p', { class: 'hint' }, tr('tch.outcomesHint', { status })),
    rows.length === 0
      ? h('p', { class: 'empty' }, tr('tch.noOutcome'))
      : table(
          tr('tch.outcomes'),
          [tr('tch.colOutcome'), tr('tch.colStudents'), tr('tch.colAttempts'), tr('tch.colAccuracy'), tr('tch.colStruggling')],
          [],
          rows.map(o =>
            h(
              'tr',
              { class: o.struggling > 0 ? 'flag' : '', 'data-outcome': o.outcome },
              h('th', { scope: 'row' }, h('code', { lang: 'en' }, o.outcome), ' ', en(o.text)),
              h('td', { class: 'num' }, String(o.students)),
              h('td', { class: 'num' }, String(o.attempts)),
              h('td', { class: 'num' }, pct(o.accuracy)),
              h('td', { class: 'num' }, String(o.struggling)),
            ),
          ),
        ),
    h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => download('outcome-report.csv', outcomeCsv(rows), 'text/csv') }, tr('tch.outcomeCsv'))),
  );
  const hm = heatmap(merged);
  const cls = (x: number | null) => (x === null ? 'hm-none' : x >= 0.8 ? 'hm-good' : x >= 0.6 ? 'hm-ok' : 'hm-bad');
  const titleOfTopic = (c: string) => {
    const t = topicText(c);
    return typeof t === 'string' ? t : (t.textContent ?? c);
  };
  const heat =
    hm.students.length === 0 || hm.clauses.length === 0
      ? null
      : h(
          'section',
          { class: 'panel' },
          h('h3', {}, tr('tch.heat')),
          h('p', { class: 'hint' }, tr('tch.heatHint')),
          h(
            'div',
            { class: 'tablewrap', role: 'region', 'aria-label': scrolls(tr('tch.heat')), tabindex: '0' },
            h(
              'table',
              { class: 'data heatmap' },
              h(
                'thead',
                {},
                h('tr', {}, h('th', { scope: 'col' }, tr('tch.colStudent')), ...hm.clauses.map(c => h('th', { scope: 'col', title: titleOfTopic(c), lang: 'en' }, c.replace(/^X(I|II)\./, '')))),
              ),
              h('tbody', {}, ...hm.students.map((nm, i) => h('tr', {}, h('th', { scope: 'row' }, en(nm)), ...hm.cells[i]!.map(x => h('td', { class: cls(x) }, pct(x)))))),
            ),
          ),
        );
  const rem = remedial(r, labsOfClause);
  const remedy = h(
    'section',
    { class: 'panel' },
    h('h3', {}, tr('tch.remedial')),
    rem.length === 0
      ? h('p', { class: 'empty' }, tr('tch.noRemedial'))
      : h(
          'ol',
          {},
          ...rem
            .slice(0, 8)
            .map(x =>
              h(
                'li',
                {},
                h('b', {}, topicText(x.clause)),
                ' — ',
                en(x.reason),
                '. ',
                x.labs.length ? h('span', {}, tr('tch.sendTo'), ...x.labs.map(id => h('a', { class: 'pill', href: hrefOf(id) }, en(titleOf(id))))) : tr('tch.noLab'),
              ),
            ),
        ),
  );
  const mistakes = r.mistakes.length
    ? h('section', { class: 'panel' }, h('h3', {}, tr('tch.mistakes')), h('ol', {}, ...r.mistakes.slice(0, 8).map(m => h('li', {}, en(m.mistake), ` (×${m.count})`))))
    : null;
  return [students, topics, outcomes, heat, remedy, mistakes];
}

/** "Depreciation: SLM and WDV · Bloom: Apply" reads as two things, so it is drawn as two: the topic, then a quiet
 *  band label. One middle dot per row across 160 rows was the chrome the audit counted (§4.3). */
function skillParts(title: string): (HTMLElement | string)[] {
  const i = title.lastIndexOf(' · Bloom: ');
  if (i < 0) return [en(title)];
  return [en(title.slice(0, i)), h('span', { class: 'bloom-tag' }, en(title.slice(i + 3)))];
}

export function teacherPage(): HTMLElement {
  const out = h('div', { class: 'teacherout', 'aria-live': 'polite' });
  const files: { file: string; data: unknown }[] = [];
  const loaded = new Set<string>();
  const dupes: string[] = [];
  const count = (n: number, one: 'tch.file1' | 'tch.student1', many: 'tch.fileN' | 'tch.studentN') => tr(n === 1 ? one : many, { n });
  const draw = () => {
    if (files.length === 0) {
      mount(out, h('p', { class: 'empty' }, tr('tch.none')));
      return;
    }
    const all = combineClassFiles(files);
    const r = classReport(all.files, labsOfClause);
    mount(
      out,
      h(
        'p',
        { class: 'hint', 'data-loaded': String(files.length) },
        tr('tch.loaded', { files: count(files.length, 'tch.file1', 'tch.fileN'), students: count(r.students.length, 'tch.student1', 'tch.studentN') }),
      ),
      all.combined.length
        ? h(
            'div',
            { class: 'note', 'data-combined': '' },
            h('b', {}, tr('tch.combined')),
            h('ul', {}, ...all.combined.map(c => h('li', {}, en(`${c.name}: ${c.files.join(', ')}`)))),
            h('p', { class: 'hint' }, tr('tch.combinedHint')),
          )
        : null,
      dupes.length ? h('div', { class: 'note', 'data-dupes': '' }, h('b', {}, tr('tch.dupes')), h('ul', {}, ...dupes.map(d => h('li', {}, en(d))))) : null,
      r.skipped.length ? h('div', { class: 'note warn' }, h('b', {}, tr('tch.skipped')), h('ul', {}, ...r.skipped.map(s => h('li', {}, en(s))))) : null,
      ...report(all.files, r),
    );
  };
  const load = async (list: File[]) => {
    dupes.length = 0;
    for (const f of list) {
      if (!/\.json$/i.test(f.name)) continue;
      const id = `${f.name}|${f.size}|${f.lastModified}`;
      if (loaded.has(id)) {
        dupes.push(f.name);
        continue;
      }
      loaded.add(id);
      try {
        files.push({ file: f.name, data: JSON.parse(await readText(f)) });
      } catch {
        files.push({ file: f.name, data: null });
      }
    }
    draw();
  };
  const pick = (e: Event) => {
    const el = e.target as HTMLInputElement;
    void load(Array.from(el.files ?? [])).then(() => {
      el.value = '';
    });
  };
  const input = h('input', { type: 'file', multiple: true, accept: 'application/json,.json', id: 'tfiles', onchange: pick });
  const folder = h('input', { type: 'file', multiple: true, id: 'tfolder', webkitdirectory: '', onchange: pick });
  const drop = h(
    'div',
    {
      class: 'dropzone',
      'data-dropzone': '',
      ondragover: (e: Event) => {
        e.preventDefault();
        drop.classList.add('over');
      },
      ondragleave: () => drop.classList.remove('over'),
      ondrop: (e: Event) => {
        e.preventDefault();
        drop.classList.remove('over');
        void load(Array.from((e as DragEvent).dataTransfer?.files ?? []));
      },
    },
    h('p', {}, tr('tch.drop')),
  );
  draw();
  return h(
    'div',
    { class: 'teacher' },
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('tch.eyebrow')), h('h2', {}, tr('tch.title')), h('p', { class: 'lead' }, tr('tch.lead'))),
    h(
      'section',
      { class: 'panel', 'data-ws-link': '' },
      h('h3', {}, tr('tch.wsTitle')),
      h('p', { class: 'hint' }, tr('tch.wsHint')),
      h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/teacher/worksheet' }, tr('tch.wsMake'))),
    ),
    builder(),
    h(
      'section',
      { class: 'panel', 'data-bulk': '' },
      h('h3', {}, tr('tch.loadTitle')),
      h('p', { class: 'hint' }, tr('tch.loadHint')),
      h('div', { class: 'field' }, h('label', { for: 'tfiles' }, tr('tch.filesLabel')), input),
      h('div', { class: 'field' }, h('label', { for: 'tfolder' }, tr('tch.folderLabel')), folder),
      drop,
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              files.length = 0;
              loaded.clear();
              dupes.length = 0;
              input.value = '';
              folder.value = '';
              draw();
            },
          },
          tr('tch.clear'),
        ),
      ),
    ),
    out,
  );
}
