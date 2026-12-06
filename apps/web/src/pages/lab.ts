import { Machine } from '@accounting-universe/engine';
import { LAB_RUN } from '@accounting-universe/curriculum';
import { onDispose, track, unregister } from '../machine-dom';
import { state } from '../state';
import { t } from '@accounting-universe/curriculum/i18n';
import { clauseById, outcomesOf, OUTCOME_MAPPING_STATUS } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { renderBlocks } from '../render';
import { InputError, type Field, type Lab } from '../spec';
import { recordSeen } from '../store';
import { LAB_HI } from '../labs/hi';
import { decodeValues, loadSaved, save, shareUrl } from '../labstate';

type Tab = 'learn' | 'example' | 'try';
const TABS: { id: Tab; label: string }[] = [{ id: 'learn', label: '1 · Learn' }, { id: 'example', label: '2 · Worked example' }, { id: 'try', label: '3 · Try it' }];

/** Run a lab; turns an InputError into a message the student can act on, and anything else into an honest failure notice. */
export function runLab(lab: Lab, values: Record<string, string>): { node: HTMLElement; error?: { message: string; field?: string } } {
  try { return { node: renderBlocks(lab.compute(values)) }; }
  catch (e) {
    if (e instanceof InputError) return { node: h('p', { class: 'note bad', role: 'alert' }, e.message), error: { message: e.message, ...(e.field ? { field: e.field } : {}) } };
    // Engine refusals (e.g. a rule of the syllabus) are also explained rather than crashing the page.
    const msg = e instanceof Error ? e.message : String(e);
    return { node: h('p', { class: 'note bad', role: 'alert' }, `The engine could not work this out: ${msg}`), error: { message: msg } };
  }
}

function fieldInput(f: Field, value: string, onInput: () => void): HTMLElement {
  const id = `f-${f.id}`;
  const common = { id, name: f.id, 'aria-describedby': f.help ? `${id}-help` : undefined };
  let control: HTMLElement;
  if (f.type === 'textarea') control = h('textarea', { ...common, rows: 4, oninput: onInput }, value);
  else if (f.type === 'select') control = h('select', { ...common, onchange: onInput }, ...(f.options ?? []).map(o => h('option', { value: o.value, ...(o.value === value ? { selected: true } : {}) }, o.label)));
  else control = h('input', { ...common, type: 'text', value, inputmode: f.type === 'money' ? 'decimal' : f.type === 'int' || f.type === 'percent' ? 'numeric' : 'text', autocomplete: 'off', oninput: onInput });
  return h('div', { class: 'field' }, h('label', { for: id }, f.label), control, f.help ? h('small', { id: `${id}-help` }, f.help) : null);
}

export function labPage(baseLab: Lab, startTab: Tab = 'learn', shared?: string): HTMLElement {
  const hi = state.lang === 'hi' ? LAB_HI[baseLab.id] : undefined;
  const lab: Lab = hi ? { ...baseLab, title: hi.title, summary: hi.summary, concept: hi.concept, realWorld: hi.realWorld, walkthrough: hi.walkthrough } : baseLab;
  const panel = h('div', { class: 'tabpanel', id: 'labpanel', role: 'tabpanel', tabindex: 0 });
  const fromLink = decodeValues(lab, shared);
  const values: Record<string, string> = { ...(fromLink ?? loadSaved(lab) ?? lab.example) };
  if (fromLink) startTab = 'try';
  const tabBtns = new Map<Tab, HTMLElement>();
  let current: Tab = startTab;

  const clauseNotes = lab.clauses.map(id => clauseById(id)).filter(Boolean).map(c => h('li', {}, h('span', { class: 'cid' }, c!.id), ' ', c!.title, c!.limit ? h('em', { class: 'limit' }, ` — Syllabus limit: ${c!.limit}`) : null));

  const los = [...new Map(lab.clauses.flatMap(c => outcomesOf(c)).map(o => [o.id, o])).values()];
  function learn() {
    // Two columns on wide screens: the idea on the left, the syllabus reference beside it (one column on phones).
    return h('div', { class: 'learn-grid' }, h('div', { class: 'prose' },
      h('h3', {}, 'The idea'), ...lab.concept.map(p => h('p', {}, p)),
      h('h3', {}, 'Where you see it in real life'), h('p', { class: 'real-world' }, lab.realWorld),
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', onclick: () => select('example') }, 'See a worked example →'))),
      h('aside', { class: 'prose learn-aside', 'aria-label': 'Syllabus reference' },
      h('h3', {}, 'Syllabus clauses covered'), h('ul', { class: 'clauses' }, ...clauseNotes),
      ...(los.length ? [h('h3', {}, t(state.lang, 'learn.outcomes')), state.lang === 'hi' ? h('p', { lang: 'hi', class: 'muted' }, t('hi', 'learn.outcomesNote')) : null, h('p', { class: 'muted' }, `Wording from the CBSE 2026-27 curriculum. Which outcomes this lab serves is ${OUTCOME_MAPPING_STATUS}.`),
        h('ul', { class: 'lo-list', 'data-outcomes': String(los.length) }, ...los.map(o => h('li', { 'data-outcome': o.id }, h('code', {}, o.id), ' ', o.text)))] : [])));
  }
  function example() {
    const res = runLab(lab, lab.example);
    return h('div', {},
      h('h3', {}, 'The question'),
      h('table', { class: 'data inputs' }, h('tbody', {}, ...lab.fields.map(f => h('tr', {}, h('th', { scope: 'row' }, f.label), h('td', {}, f.type === 'select' ? (f.options?.find(o => o.value === (lab.example[f.id] ?? ''))?.label ?? (lab.example[f.id] ?? '')) : (lab.example[f.id] ?? '')))))),
      h('h3', {}, 'Step by step'), h('ol', { class: 'walk' }, ...lab.walkthrough.map(s => h('li', {}, s))),
      h('h3', {}, 'The result'), res.node,
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', onclick: () => select('try') }, 'Now try your own numbers →')));
  }
  function tryIt() {
    const out = h('div', { class: 'result', 'aria-live': 'polite' }), lm = new Machine(LAB_RUN);
    track(out, lm); onDispose(() => unregister(lm));
    const status = h('span', { class: 'muted', role: 'status' });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (focusError = false) => {
      for (const el of Array.from(form.querySelectorAll('[aria-invalid]'))) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
      const r = runLab(lab, values);
      if (r.error) r.node.id = 'lab-error';
      mount(out, r.node); lm.send(r.error ? 'RUN_ERROR' : 'RUN_OK');        // data-state on .result: IDLE | OK | ERROR
      if (r.error?.field) {
        const el = form.querySelector(`#f-${r.error.field}`) as HTMLElement | null;
        el?.setAttribute('aria-invalid', 'true'); el?.setAttribute('aria-describedby', 'lab-error');
        if (focusError) el?.focus();
      }
    };
    const live = () => { clearTimeout(timer); timer = setTimeout(() => run(), 300); onDispose(() => clearTimeout(timer)); };
    const setAll = (src: (id: string) => string, rerun = true) => {
      for (const f of lab.fields) { values[f.id] = src(f.id); const el = form.querySelector(`#f-${f.id}`) as HTMLInputElement | null; if (el) el.value = values[f.id]!; }
      save(lab, values);
      if (rerun) run(); else mount(out, h('p', { class: 'note info' }, 'All fields are empty. Type your numbers, and the answer appears here.'));
    };
    const fields: HTMLElement[] = [];
    let group: string | undefined;
    for (const f of lab.fields) {
      if (f.group && f.group !== group) { group = f.group; fields.push(h('h4', { class: 'fgroup' }, f.group)); }
      fields.push(fieldInput(f, values[f.id] ?? '', () => { const el = form.querySelector(`#f-${f.id}`) as HTMLInputElement; values[f.id] = el.value; save(lab, values); live(); }));
    }
    const snapshot = () => Array.from(out.querySelectorAll('td, .val')).map(e => e.textContent ?? '');
    const whatIfNote = h('p', { class: 'hint whatif-prompt', role: 'status' });
    const apply = (w: NonNullable<Lab['whatIf']>[number]) => {
      const before = snapshot();
      setAll(id => w.set[id] ?? values[id] ?? '');
      const cells = Array.from(out.querySelectorAll('td, .val'));
      let moved = 0;
      const seen = new Map<string, number>();
      for (const t of before) seen.set(t, (seen.get(t) ?? 0) + 1);
      for (const c of cells) {                       // a figure is "new" if it was not in the old result (multiset match)
        const t = c.textContent ?? '', left = seen.get(t) ?? 0;
        if (left > 0) seen.set(t, left - 1); else if (/\d/.test(t)) { c.classList.add('moved'); moved++; }
      }
      whatIfNote.textContent = `${w.prompt}${moved ? ` (${moved} new or changed figure${moved > 1 ? 's' : ''} highlighted below.)` : ''}`;
    };
    const chips = lab.whatIf?.length ? h('div', { class: 'whatif' }, h('strong', {}, 'What if… '), ...lab.whatIf.map(w => h('button', { type: 'button', class: 'chip', 'data-whatif': w.label, onclick: () => apply(w) }, w.label)), whatIfNote) : null;
    const copy = async () => {
      const url = shareUrl(lab, values);
      try { await navigator.clipboard.writeText(url); status.textContent = 'Link copied — anyone who opens it sees these numbers.'; }
      catch { status.textContent = url; }
    };
    const form = h('form', { class: 'labform', onsubmit: (e: Event) => { e.preventDefault(); clearTimeout(timer); run(true); } },
      h('div', { class: 'fieldgrid' }, ...fields),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary' }, 'Work it out'),
        h('button', { type: 'button', onclick: () => setAll(id => lab.example[id] ?? '') }, 'Reset to example'),
        h('button', { type: 'button', onclick: () => setAll(() => '', false) }, 'Clear all'),
        h('button', { type: 'button', onclick: () => void copy() }, 'Copy link to these numbers'), status));
    const wrap = h('div', {}, h('p', { class: 'hint' }, 'Change any number — the answer updates as you type (or press “Work it out”). Money can be typed as 125000 or 1,25,000. Your numbers stay in this browser tab; the link above carries them only if you copy it.'), chips, form, out);
    queueMicrotask(() => run());
    return wrap;
  }
  function select(t: Tab) {
    current = t; root.setAttribute('data-tab', t);
    for (const [id, b] of tabBtns) { b.setAttribute('aria-selected', String(id === t)); b.tabIndex = id === t ? 0 : -1; }
    mount(panel, t === 'learn' ? learn() : t === 'example' ? example() : tryIt());
    panel.setAttribute('aria-labelledby', `tab-${t}`);
    void recordSeen({ lab: lab.id, tab: t, t: Date.now() });
  }
  const tablist = h('div', { class: 'tabs', role: 'tablist', 'aria-label': `${lab.title} sections` },
    ...TABS.map((t, i) => {
      const b = h('button', { type: 'button', role: 'tab', id: `tab-${t.id}`, 'aria-controls': 'labpanel', 'aria-selected': 'false', onclick: () => select(t.id),
        onkeydown: ((e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!; select(n.id); tabBtns.get(n.id)!.focus(); } }) as EventListener }, t.label);
      tabBtns.set(t.id, b); return b;
    }));
  const root = h('article', { class: 'labpage' },
    h('header', { class: 'labhead', ...(hi ? { lang: 'hi' } : {}) }, h('p', { class: 'eyebrow' }, `Class ${lab.cls}`), h('h2', {}, lab.title), h('p', { class: 'lead' }, lab.summary)),
    hi ? h('p', { class: 'note warn', 'data-draft': 'hi-lab' }, `${t('hi', 'draft.body')} (समझाने वाला पाठ हिंदी में है; फ़ील्ड के नाम और गणना की तालिकाएँ अंग्रेज़ी में रहती हैं।)`) : null,
    tablist, panel,
    lab.skills.length ? h('p', { class: 'after' }, 'Ready to test yourself? ', h('a', { href: `#/practice/${lab.skills[0]}` }, 'Practise this topic →')) : null);
  select(current);
  void current;
  return root;
}

/** Engine output of a lab's worked example, for the tutor's "facts". Never throws. */
export function runLabFacts(lab: Lab) { try { return lab.compute({ ...lab.example }); } catch { return []; } }
