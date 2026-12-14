import { combineClassFiles, OUTCOME_MAPPING_STATUS, outcomeCsv, outcomeReport, SKILLS, classReport, clauseById, heatmap, makeAssignment, remedial, reportToCsv, type ClassReport } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { labsOfClause, hrefOf, titleOf } from '../labs';
import { download } from './progress';

function builder(): HTMLElement {
  const title = h('input', { type: 'text', id: 'atitle', placeholder: 'e.g. Unit 2 chapter test', maxlength: 60 });
  const mode = h('select', { id: 'amode' }, h('option', { value: 'PRACTICE' }, 'Assignment (practice mode)'), h('option', { value: 'BOARD' }, 'Chapter test (board mode: no hints)'), h('option', { value: 'BEGINNER' }, 'Guided (beginner mode)'));
  const per = h('input', { type: 'text', id: 'aper', inputmode: 'numeric', value: '2', 'aria-label': 'Questions per topic' });
  const boxes = SKILLS.map(s => ({ s, el: h('input', { type: 'checkbox', value: s.skill }) }));
  const msg = h('p', { class: 'formerr', role: 'alert' });
  return h('section', { class: 'panel' }, h('h3', {}, 'Create an assignment or chapter test'), h('p', { class: 'hint' }, 'You get a file to share (email, WhatsApp, a class drive). Every student who imports it gets the same questions. Their results come back to you in their progress files.'),
    h('div', { class: 'formgrid' }, h('label', {}, 'Title', title), h('label', {}, 'Type', mode)), h('label', { class: 'stack' }, 'Questions per topic', per),
    h('fieldset', { class: 'topicpick' }, h('legend', {}, 'Topics'), ...boxes.map(b => h('label', { class: 'radio' }, b.el, ' ', `${b.s.title} `, h('span', { class: 'cid' }, b.s.clause)))),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', onclick: () => {
      try {
        const n = Number(per.value); const a = makeAssignment({ title: title.value, mode: mode.value as 'PRACTICE' | 'BOARD' | 'BEGINNER', skills: boxes.filter(b => (b.el as HTMLInputElement).checked).map(b => b.s.skill), perSkill: n, seed: Math.floor(Math.random() * 1_000_000_000), createdAt: Date.now() });
        download(`${a.title.replace(/[^\w-]+/g, '_')}.assignment.json`, JSON.stringify(a, null, 2), 'application/json'); msg.textContent = '';
      } catch (e) { msg.textContent = e instanceof RangeError ? e.message : 'Could not create the assignment.'; }
    } }, '⬇ Download assignment file')), msg);
}

/** File.text() where the browser has it; FileReader on older browsers (and in the DOM tests). */
const readText = (f: File): Promise<string> => (typeof f.text === 'function' ? f.text() : new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(f); }));

export function teacherPage(): HTMLElement {
  const out = h('div', { class: 'teacherout', 'aria-live': 'polite' });
  const files: { file: string; data: unknown }[] = [];
  let last: ClassReport | null = null;
  const draw = () => {
    if (files.length === 0) { mount(out, h('p', { class: 'empty' }, 'No files loaded yet.')); return; }
    const all = combineClassFiles(files), merged = all.files;
    const r = classReport(merged, labsOfClause); last = r;
    mount(out,
      h('p', { class: 'hint', 'data-loaded': String(files.length) }, `${files.length} file${files.length === 1 ? '' : 's'} loaded, ${r.students.length} student${r.students.length === 1 ? '' : 's'}.`),
      all.combined.length ? h('div', { class: 'note', 'data-combined': '' }, h('b', {}, 'Combined files from the same student:'), h('ul', {}, ...all.combined.map(c => h('li', {}, `${c.name}: ${c.files.join(', ')}`))), h('p', { class: 'hint' }, 'Each attempt is counted once. If two different students share a name, ask them to save their full names.')) : null,
      dupes.length ? h('div', { class: 'note', 'data-dupes': '' }, h('b', {}, 'Already loaded, not added again:'), h('ul', {}, ...dupes.map(d => h('li', {}, d)))) : null,
      r.skipped.length ? h('div', { class: 'note warn' }, h('b', {}, 'Skipped files:'), h('ul', {}, ...r.skipped.map(s => h('li', {}, s)))) : null,
      h('section', { class: 'panel' }, h('h3', {}, `Students (${r.students.length})`), h('div', { class: 'tablewrap', role: 'region', 'aria-label': 'Students (scrolls)', tabindex: '0' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['Student', 'Attempts', 'Accuracy', 'Weak topics'].map((t, i) => h('th', { scope: 'col', class: i === 1 || i === 2 ? 'num' : '' }, t)))),
        h('tbody', {}, ...r.students.map(s => h('tr', {}, h('th', { scope: 'row' }, s.name), h('td', { class: 'num' }, String(s.attempts)), h('td', { class: 'num' }, s.accuracy === null ? '—' : `${Math.round(s.accuracy * 100)}%`), h('td', {}, s.weakClauses.length ? s.weakClauses.map(c => clauseById(c)?.title ?? c).join('; ') : '—')))))),
        h('p', { class: 'hint' }, 'Only the files you loaded appear here. Nothing is uploaded or stored.')),
      h('section', { class: 'panel' }, h('h3', {}, 'Topics across the class'), r.clauses.length === 0 ? h('p', { class: 'empty' }, 'No practice recorded yet.') : h('div', { class: 'tablewrap', role: 'region', 'aria-label': 'Topics across the class (scrolls)', tabindex: '0' }, h('table', { class: 'data' }, h('thead', {}, h('tr', {}, ['Topic', 'Students', 'Accuracy', 'Struggling', 'Most common mistake'].map((t, i) => h('th', { scope: 'col', class: i >= 1 && i <= 3 ? 'num' : '' }, t)))),
        h('tbody', {}, ...r.clauses.map(c => h('tr', { class: c.strugglingStudents > 0 ? 'flag' : '' }, h('th', { scope: 'row' }, clauseById(c.clause)?.title ?? c.clause), h('td', { class: 'num' }, String(c.students)), h('td', { class: 'num' }, c.accuracy === null ? '—' : `${Math.round(c.accuracy * 100)}%`), h('td', { class: 'num' }, String(c.strugglingStudents)), h('td', {}, c.topMistake ?? '—')))))),
        h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => last && download('class-report.csv', reportToCsv(last), 'text/csv') }, '⬇ Download CSV'))),
      (() => { const rows = outcomeReport(merged); return h('section', { class: 'panel', 'data-report': 'outcomes' }, h('h3', {}, 'By learning outcome'),
        h('p', { class: 'hint' }, `Official CBSE 2026-27 learning outcomes, reached through the topics mapped to them (mapping ${OUTCOME_MAPPING_STATUS}). “Struggling” = at least 2 attempts and below 60% on the last 10.`),
        rows.length === 0 ? h('p', { class: 'empty' }, 'No practice on a mapped outcome yet.') : h('div', { class: 'tablewrap', role: 'region', 'aria-label': 'By learning outcome (scrolls)', tabindex: '0' }, h('table', { class: 'data' },
          h('thead', {}, h('tr', {}, ...['Outcome', 'Students', 'Attempts', 'Accuracy', 'Struggling'].map(t => h('th', { scope: 'col' }, t)))),
          h('tbody', {}, ...rows.map(o => h('tr', { class: o.struggling > 0 ? 'flag' : '', 'data-outcome': o.outcome }, h('th', { scope: 'row' }, h('code', {}, o.outcome), ' ', o.text),
            h('td', { class: 'num' }, String(o.students)), h('td', { class: 'num' }, String(o.attempts)), h('td', { class: 'num' }, o.accuracy === null ? '—' : `${Math.round(o.accuracy * 100)}%`), h('td', { class: 'num' }, String(o.struggling))))))),
        h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => download('outcome-report.csv', outcomeCsv(rows), 'text/csv') }, '⬇ Download outcome CSV'))); })(),
      (() => { const hm = heatmap(merged); if (hm.students.length === 0 || hm.clauses.length === 0) return null;
        const cls = (x: number | null) => (x === null ? 'hm-none' : x >= 0.8 ? 'hm-good' : x >= 0.6 ? 'hm-ok' : 'hm-bad');
        return h('section', { class: 'panel' }, h('h3', {}, 'Heat-map: who is stuck where'), h('p', { class: 'hint' }, 'Each cell is a student’s accuracy on a topic. Red below 60%, amber 60–79%, green 80%+; a dash means not attempted.'),
          h('div', { class: 'tablewrap', role: 'region', 'aria-label': 'Heat-map (scrolls)', tabindex: '0' }, h('table', { class: 'data heatmap' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Student'), ...hm.clauses.map(c => h('th', { scope: 'col', title: clauseById(c)?.title ?? c }, c.replace(/^X(I|II)\./, ''))))),
            h('tbody', {}, ...hm.students.map((nm, i) => h('tr', {}, h('th', { scope: 'row' }, nm), ...hm.cells[i]!.map(x => h('td', { class: cls(x) }, x === null ? '—' : `${Math.round(x * 100)}%`))))))));
      })(),
      (() => { const rem = remedial(r, labsOfClause); return h('section', { class: 'panel' }, h('h3', {}, 'Suggested remedial work'), rem.length === 0 ? h('p', { class: 'empty' }, 'No topic stands out as a problem yet.') : h('ol', {}, ...rem.slice(0, 8).map(x => h('li', {}, h('b', {}, clauseById(x.clause)?.title ?? x.clause), ' — ', x.reason, '. ', x.labs.length ? h('span', {}, 'Send them to: ', ...x.labs.map(id => h('a', { class: 'pill', href: hrefOf(id) }, titleOf(id)))) : 'No lab exists for this topic yet.')))); })(),
      r.mistakes.length ? h('section', { class: 'panel' }, h('h3', {}, 'Most common mistakes'), h('ol', {}, ...r.mistakes.slice(0, 8).map(m => h('li', {}, `${m.mistake} (×${m.count})`)))) : null);
  };
  const loaded = new Set<string>(); const dupes: string[] = [];
  const load = async (list: File[]) => {
    dupes.length = 0;
    for (const f of list) {
      if (!/\.json$/i.test(f.name)) continue;
      const id = `${f.name}|${f.size}|${f.lastModified}`;
      if (loaded.has(id)) { dupes.push(f.name); continue; }
      loaded.add(id);
      try { files.push({ file: f.name, data: JSON.parse(await readText(f)) }); } catch { files.push({ file: f.name, data: null }); }
    }
    draw();
  };
  const pick = (e: Event) => { const el = e.target as HTMLInputElement; void load(Array.from(el.files ?? [])).then(() => { el.value = ''; }); };
  const input = h('input', { type: 'file', multiple: true, accept: 'application/json,.json', id: 'tfiles', onchange: pick });
  const folder = h('input', { type: 'file', multiple: true, id: 'tfolder', webkitdirectory: '', onchange: pick });
  const drop = h('div', { class: 'dropzone', 'data-dropzone': '',
    ondragover: (e: Event) => { e.preventDefault(); drop.classList.add('over'); },
    ondragleave: () => drop.classList.remove('over'),
    ondrop: (e: Event) => { e.preventDefault(); drop.classList.remove('over'); void load(Array.from((e as DragEvent).dataTransfer?.files ?? [])); } },
    h('p', {}, 'Or drop all the files here at once.'));
  draw();
  return h('div', { class: 'teacher' },
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, 'Teacher dashboard'), h('h2', {}, 'See where the class is stuck'), h('p', { class: 'lead' }, 'There are no accounts and no server. Each student exports a progress file from “My Progress” and gives it to you; you load the files here. Everything is calculated in your browser and nothing is uploaded, so one student’s data is never visible to another.')),
    h('section', { class: 'panel', 'data-ws-link': '' }, h('h3', {}, 'Worksheets with answer keys (उत्तर कुंजी सहित वर्कशीट)'), h('p', { class: 'hint' }, 'Print a worksheet on any topic, with its answer key, and add questions you or your department wrote.'), h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/teacher/worksheet' }, 'Make a worksheet'))),
    builder(),
    h('section', { class: 'panel', 'data-bulk': '' }, h('h3', {}, 'Load the class'), h('p', { class: 'hint' }, 'Select every progress file at once (hold Ctrl, or tap “Select all” on a phone), or pick the folder where WhatsApp or email saved them. Several files from the same student are combined.'),
      h('div', { class: 'field' }, h('label', { for: 'tfiles' }, 'Students’ progress files (.json)'), input),
      h('div', { class: 'field' }, h('label', { for: 'tfolder' }, 'Or a whole folder'), folder), drop,
      h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => { files.length = 0; loaded.clear(); dupes.length = 0; (input as HTMLInputElement).value = ''; (folder as HTMLInputElement).value = ''; draw(); } }, 'Clear loaded files'))), out);
}
