import { LEVELS, assignmentProgress, mistakeTally, nextSkill, parseAssignment, SKILLS, summariseClauses, type Assignment } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { type Attempt, type Seen, assignmentsAll, exportAll, importProgress, resetAll, saveAssignment, setProfile, storageMode } from '../store';
import { state } from '../state';
import { labsOfClause } from '../labs';
import { parseExport } from '@accounting-universe/curriculum';
import { announce } from '../ui';
import { loadInto } from '../async';
import { currentRewards, kingdomPanel, questBoard } from '../rewards-ui';
import { reviewPanel } from '../review-ui';
import { topicTitle, tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';
import { activeProfileId, renameProfile } from '../profiles';
import { progressFileName, shareOrSave } from '../share';
import { whoPanel } from '../who-ui';
import { icon } from '../icons';

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function progressPage(): HTMLElement {
  const root = h('div', { class: 'progress' });
  function view(a: Attempt[], s: Seen[], asg: Assignment[]) {
    const cls = state.profile.cls;
    const sum = summariseClauses(labsOfClause, a, s, cls);
    const started = sum.filter(x => x.level > 0);
    const weak = sum.filter(x => x.weak);
    const tally = mistakeTally(a).slice(0, 5);
    const next = nextSkill(a, cls, state.profile.route);
    const nextTitle = SKILLS.find(x => x.skill === next)?.title ?? next;
    const en = (x: string) => (state.lang === 'hi' ? h('span', { lang: 'en' }, x) : x);
    void LEVELS;
    const name = h('input', { type: 'text', id: 'pname', value: state.profile.name, maxlength: 40, autocomplete: 'off', placeholder: tr('prog.namePh') });
    const msg = h('p', { 'aria-live': 'polite', class: 'hint' }),
      asgMsg = h('p', { 'aria-live': 'polite', class: 'hint' });
    const asgIn = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      hidden: true,
      'aria-label': tr('prog.asgImportLabel'),
      onchange: async (e: Event) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const p = parseAssignment(JSON.parse(await f.text()));
          if (!p.ok) {
            asgMsg.textContent = tr('prog.asgBad', { r: p.reason });
            return;
          }
          asgMsg.textContent = (await saveAssignment(p.value)) ? tr('prog.asgOk', { t: p.value.title }) : tr('prog.asgDup');
          res.reload();
        } catch {
          asgMsg.textContent = tr('prog.badJsonAsg');
        }
      },
    });
    const fileIn = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      'aria-label': tr('prog.restoreLabel'),
      hidden: true,
      onchange: async (e: Event) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const p = parseExport(JSON.parse(await f.text()));
          if (!p.ok) {
            msg.textContent = tr('prog.restoreBad', { r: p.reason });
            return;
          }
          const r = await importProgress(p.value);
          msg.textContent =
            r.attemptsAdded === 0 && r.seenAdded === 0 && !r.profileTaken
              ? tr('prog.restoreNothing', { n: p.value.attempts.length })
              : tr(r.attemptsAdded === 1 ? 'prog.restored1' : 'prog.restored', { n: r.attemptsAdded, here: r.attemptsAlreadyHere ? tr('prog.already', { n: r.attemptsAlreadyHere }) : '' });
          if (r.attemptsAdded > 0 || r.seenAdded > 0 || r.profileTaken) setTimeout(() => location.reload(), 900);
        } catch {
          msg.textContent = tr('prog.badJson');
        }
      },
    });
    mount(
      root,
      h(
        'header',
        { class: 'labhead' },
        h('p', { class: 'eyebrow' }, tr('prog.eyebrow')),
        h('h2', {}, tr('prog.class', { cls })),
        h('p', { class: 'lead' }, tr('prog.lead', { a: a.length, s: started.length, n: sum.length, mode: storageMode === 'indexeddb' ? 'IndexedDB' : tr('prog.modeMem') })),
      ),
      h('section', { class: 'panel' }, h('h3', {}, tr('prog.next')), h('p', {}, tr('prog.practise'), en(nextTitle)), h('a', { class: 'button primary', href: `#/practice/${next}` }, tr('prog.go'))),
      weak.length
        ? h(
            'section',
            { class: 'panel' },
            h('h3', {}, tr('prog.weak')),
            h('ul', {}, ...weak.map(w => h('li', {}, topicTitle(w.clause), tr('prog.weakRow', { p: Math.round((w.accuracy ?? 0) * 100) })))),
          )
        : null,
      tally.length ? h('section', { class: 'panel' }, h('h3', {}, tr('prog.mistakes')), h('ol', {}, ...tally.map(t => h('li', {}, en(t.mistake), ` (×${t.count})`)))) : null,
      h(
        'section',
        { class: 'panel' },
        h('h3', {}, tr('prog.asg')),
        asg.length === 0
          ? h('p', { class: 'empty' }, tr('prog.asgNone'))
          : h(
              'ul',
              { class: 'queue' },
              ...asg.map(x => {
                const p = assignmentProgress(x, a);
                return h(
                  'li',
                  {},
                  h('div', {}, h('b', {}, x.title), tr('prog.asgRow', { d: p.done, n: x.items.length }), p.outOf ? tr('prog.asgMarks', { m: p.marks, o: p.outOf }) : ''),
                  h('a', { class: 'button small', href: `#/assignment/${x.id}` }, tr('prog.open')),
                );
              }),
            ),
        h('div', { class: 'actions' }, h('button', { type: 'button', onclick: () => asgIn.click() }, tr('prog.asgImport')), asgIn),
        asgMsg,
      ),
      h(
        'section',
        { class: 'panel' },
        h('h3', {}, tr('prog.levels')),
        h('p', {}, h('a', { href: '#/rescue' }, tr('prog.stuck'))),
        h('p', { class: 'hint' }, tr('prog.levelsHint')),
        h(
          'div',
          { class: 'tablewrap', role: 'region', 'aria-label': tr('prog.levels'), tabindex: '0' },
          h(
            'table',
            { class: 'data' },
            h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('prog.topic')), h('th', { scope: 'col' }, tr('prog.level')), h('th', { scope: 'col', class: 'num' }, tr('prog.acc')))),
            h(
              'tbody',
              {},
              ...sum.map(r =>
                h(
                  'tr',
                  {},
                  h('th', { scope: 'row' }, topicTitle(r.clause)),
                  h('td', {}, h('span', { class: `lvl l${r.level}` }, `${r.level} · ${tr(`lvl.${r.level}` as Key)}`)),
                  h('td', { class: 'num' }, r.accuracy === null ? '—' : `${Math.round(r.accuracy * 100)}%`),
                ),
              ),
            ),
          ),
        ),
      ),
      whoPanel(),
      h(
        'section',
        { class: 'panel' },
        h('h3', {}, tr('prog.data')),
        h('div', { class: 'field' }, h('label', { for: 'pname' }, tr('prog.name')), name),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                state.profile = { ...state.profile, name: name.value.trim() };
                void setProfile(state.profile);
                renameProfile(activeProfileId(), state.profile.name);
                announce(tr('prog.nameSaved'));
                msg.textContent = tr('prog.saved');
              },
            },
            tr('prog.saveName'),
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'primary',
              'data-send-teacher': '',
              onclick: async () => {
                if (!state.profile.name) {
                  msg.textContent = tr('prog.sendNoName');
                  (name as HTMLInputElement).focus();
                  return;
                }
                const f = progressFileName(state.profile.name, cls);
                const r = await shareOrSave(f, JSON.stringify(await exportAll(), null, 2), 'application/json', {
                  title: tr('prog.sendTitle'),
                  text: tr('prog.sendText', { n: state.profile.name, cls }),
                });
                if (r !== 'cancelled') msg.textContent = r === 'shared' ? tr('prog.sent') : tr('prog.sendSaved', { f });
              },
            },
            icon('send', 16),
            ' ' + tr('prog.send'),
          ),
          h(
            'button',
            {
              type: 'button',
              onclick: async () => {
                download(`accounting-universe-${(state.profile.name || 'progress').replace(/[^\w-]+/g, '_')}.json`, JSON.stringify(await exportAll(), null, 2), 'application/json');
                msg.textContent = tr('prog.exported');
              },
            },
            tr('prog.export'),
          ),
          h('button', { type: 'button', onclick: () => fileIn.click() }, tr('prog.restore')),
          fileIn,
          h(
            'button',
            {
              type: 'button',
              class: 'danger',
              onclick: async () => {
                if (confirm(tr('prog.confirmDelete'))) {
                  await resetAll();
                  announce(tr('prog.deleted'));
                  res.reload();
                }
              },
            },
            tr('prog.delete'),
          ),
        ),
        msg,
      ),
    );
  }
  const res = loadInto(
    root,
    async () => ({ ...(await currentRewards()), asg: (await assignmentsAll()) as unknown as Assignment[] }),
    d => {
      view(d.a, d.s, d.asg);
      root.querySelector('.labhead')?.after(questBoard(d.r, d.a, d.s, state.profile.cls));
      root.querySelector('[data-quest]')?.after(kingdomPanel(d.r, d.a, d.s, state.profile.cls));
      root.querySelector('[data-kingdom]')?.after(reviewPanel(d.a, Date.now()));
    },
    tr('prog.loading'),
  );
  return root;
}
