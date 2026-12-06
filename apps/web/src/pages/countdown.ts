/**
 * Exam countdown (#/countdown): the student enters the date of their first board paper (from the official date sheet; the
 * app never invents one), then sees the days left, ONE board-pattern paper per week (the same for everyone that week),
 * an error-pattern report from this device's attempts, and their self-marked paper scores. The scores are kept in the
 * 'countdown' project, never as attempts, so they do not change mastery. The EXAM_COUNTDOWN machine decides what is allowed.
 */
import {
  EXAM_COUNTDOWN,
  buildPaper,
  countdownWeeks,
  daysLeft,
  dayKey,
  errorPatterns,
  examDateProblem,
  scoreProblem,
  weekStart,
  weeklyPaperSeed,
  type ErrorPatterns,
} from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { attempts, getProject, setProject } from '../store';
import { announce } from '../ui';
import { icon } from '../icons';
import { tr } from '../i18n';
import type { Key } from '../../../../packages/curriculum/src/i18n';
import { state } from '../state';
import { paperHref } from './paper';

const KEY = 'countdown';
const DATE_SHEET = 'https://www.cbse.gov.in/';
const isHi = () => state.lang === 'hi';
const lang = () => (isHi() ? 'hi' : 'en');
const tz = () => -new Date().getTimezoneOffset();
interface Score {
  readonly week: string;
  readonly seed: number;
  readonly marks: number;
  readonly outOf: number;
}
interface Saved {
  exam: string | null;
  scores: Score[];
}
const isSaved = (v: unknown): v is Saved => !!v && typeof v === 'object' && Array.isArray((v as Saved).scores) && ((v as Saved).exam === null || typeof (v as Saved).exam === 'string');
const fmt = (day: string) => new Date(day + 'T00:00:00Z').toLocaleDateString(isHi() ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const unitName = (id: string) => tr(`unit.${id}` as Key);

export function countdownPage(): HTMLElement {
  const today = dayKey(Date.now(), tz());
  const saved: Saved = { exam: null, scores: [] };
  let report: ErrorPatterns | null = null;
  const m = new Machine(EXAM_COUNTDOWN, { problem: null as string | null });
  const root = h('div', { class: 'countdown' });
  const stage = h('section', { class: 'panel cd-stage', 'aria-labelledby': 'cd-h' });
  const reportBox = h('section', { class: 'panel cd-report', 'aria-labelledby': 'cd-report-h', 'data-cd-report': '' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });

  let saves = 0;
  const save = () => {
    const n = ++saves;
    void setProject(KEY, { exam: saved.exam, scores: saved.scores })
      .catch(() => {})
      .finally(() => root.setAttribute('data-cd-saved', `${n}:${m.state}:${saved.scores.length}`));
  };

  function dateForm(current: string | null): HTMLElement {
    const input = h('input', { id: 'cd-date', type: 'date', value: current ?? '' });
    const msg = h('div', { 'aria-live': 'polite' });
    return h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          m.ctx = { problem: examDateProblem(today, input.value, lang()) };
          const r = m.send('SET_DATE');
          if (!r.ok) return mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-cd-refused': '' }, m.ctx.problem ?? r.reason ?? ''));
          saved.exam = input.value;
          save();
          announce(tr('cd.set', { n: daysLeft(today, input.value) }));
          draw();
        },
      },
      h('label', { for: 'cd-date' }, tr('cd.dateLabel')),
      input,
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-cd-set': '' }, tr(current ? 'cd.change' : 'cd.start'))),
      msg,
    );
  }

  function scoreForm(seed: number, outOf: number, week: string): HTMLElement {
    const input = h('input', { id: 'cd-score', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: `0–${outOf}` });
    const msg = h('div', { 'aria-live': 'polite' });
    return h(
      'form',
      {
        class: 'escape-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          m.ctx = { problem: scoreProblem(input.value, outOf, lang()) };
          const r = m.send('LOG_SCORE');
          if (!r.ok) return mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-cd-refused': '' }, m.ctx.problem ?? r.reason ?? ''));
          saved.scores = [...saved.scores.filter(s => s.seed !== seed), { week, seed, marks: Number(input.value.trim()), outOf }].sort((a, b) => a.week.localeCompare(b.week));
          save();
          announce(tr('cd.logged'));
          draw();
        },
      },
      h('label', { for: 'cd-score' }, tr('cd.scoreLabel', { outOf })),
      input,
      h('div', { class: 'actions' }, h('button', { type: 'submit', 'data-cd-log': '' }, tr('cd.log'))),
      msg,
    );
  }

  function draw() {
    if (m.is('NO_DATE')) {
      mount(
        stage,
        h('h3', { id: 'cd-h', class: 'flush-top' }, tr('cd.noDateTitle')),
        h('p', {}, tr('cd.noDateLead')),
        dateForm(null),
        h('p', { class: 'hint' }, tr('cd.dateSheet'), ' ', h('a', { href: DATE_SHEET, target: '_blank', rel: 'noopener' }, 'cbse.gov.in')),
      );
    } else {
      const exam = saved.exam!,
        left = daysLeft(today, exam);
      const cls = state.profile.cls,
        route = state.profile.route;
      const seed = weeklyPaperSeed(today),
        outOf = buildPaper({ cls, route, seed }).maxMarks,
        week = weekStart(today);
      const mine = saved.scores.find(s => s.seed === seed);
      const weeks = countdownWeeks(today, exam);
      mount(
        stage,
        h(
          'div',
          { class: 'cd-days', role: 'status' },
          icon('target', 28),
          h('span', { 'data-cd-days': String(left) }, String(left)),
          h('h3', { id: 'cd-h', class: 'flush-top' }, tr(left === 1 ? 'cd.dayLeft' : 'cd.daysLeft', { date: fmt(exam) })),
        ),
        h('p', { class: 'hint' }, tr('cd.ownDate')),
        h(
          'article',
          { class: 'cd-week', 'data-cd-week': week },
          h('p', { class: 'eyebrow' }, tr('cd.weekOf', { date: fmt(week) })),
          h('h4', { class: 'flush-top' }, tr('cd.weekPaper', { outOf })),
          h('p', {}, tr('cd.weekLead')),
          h('a', { class: 'button primary', href: paperHref(cls, route, seed), 'data-cd-paper': String(seed) }, icon('clipboard', 18), tr('cd.open')),
          mine ? h('p', { class: 'note good', 'data-cd-mine': String(mine.marks) }, tr('cd.mine', { marks: mine.marks, outOf: mine.outOf })) : null,
          scoreForm(seed, outOf, week),
          h('p', { class: 'hint' }, tr('cd.selfMarked')),
        ),
        saved.scores.length
          ? h(
              'table',
              { class: 'sheet-table', 'data-cd-scores': '' },
              h('caption', {}, tr('cd.scoresCaption')),
              h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('cd.week')), h('th', { scope: 'col' }, tr('cd.marks')), h('th', { scope: 'col' }, '%'))),
              h(
                'tbody',
                {},
                ...saved.scores.map(s => h('tr', {}, h('th', { scope: 'row' }, fmt(s.week)), h('td', {}, `${s.marks} / ${s.outOf}`), h('td', {}, String(Math.round((s.marks * 100) / s.outOf))))),
              ),
            )
          : null,
        h(
          'details',
          { class: 'cd-weeks' },
          h('summary', {}, tr('cd.allWeeks', { n: weeks.length })),
          h('ol', {}, ...weeks.map(w => h('li', { ...(w.current ? { 'aria-current': 'date' } : {}) }, h('a', { href: paperHref(cls, route, w.seed) }, tr('cd.weekOf', { date: fmt(w.start) }))))),
        ),
        h('details', { class: 'cd-change' }, h('summary', {}, tr('cd.changeDate')), dateForm(exam), h('button', { type: 'button', 'data-cd-clear': '', onclick: clear }, tr('cd.clear'))),
      );
    }
    drawReport();
  }

  function clear() {
    if (!m.send('CLEAR').ok) return;
    saved.exam = null;
    save();
    draw();
  }

  function drawReport() {
    if (!report) return mount(reportBox, h('h3', { id: 'cd-report-h', class: 'flush-top' }, tr('cd.reportTitle', { n: 28 })), h('p', { class: 'hint' }, tr('cd.loading')));
    const r = report;
    const change = (c: string) => tr(`cd.change.${c}` as Key);
    mount(
      reportBox,
      h('h3', { id: 'cd-report-h', class: 'flush-top' }, tr('cd.reportTitle', { n: r.windowDays })),
      r.attempts === 0
        ? h('p', { 'data-cd-empty': '' }, tr('cd.reportEmpty'))
        : h('p', { 'data-cd-stats': String(r.attempts) }, tr('cd.stats', { n: r.attempts, right: r.fullyRight ?? 0, hint: r.hinted ?? 0 })),
      h(
        'table',
        { class: 'sheet-table cd-units' },
        h('caption', {}, tr('cd.unitsCaption')),
        h(
          'thead',
          {},
          h('tr', {}, h('th', { scope: 'col' }, tr('cd.unit')), h('th', { scope: 'col' }, tr('cd.now')), h('th', { scope: 'col' }, tr('cd.before')), h('th', { scope: 'col' }, tr('cd.trend'))),
        ),
        h(
          'tbody',
          {},
          ...r.units.map(u =>
            h(
              'tr',
              { 'data-cd-unit': u.unit, 'data-change': u.change },
              h('th', { scope: 'row' }, unitName(u.unit)),
              h('td', {}, u.accuracy === null ? '—' : `${u.accuracy}%`),
              h('td', {}, u.previous === null ? '—' : `${u.previous}%`),
              h('td', {}, change(u.change)),
            ),
          ),
        ),
      ),
      r.mistakes.length ? h('div', {}, h('h4', {}, tr('cd.mistakes')), h('ul', { 'data-cd-mistakes': '' }, ...r.mistakes.map(x => h('li', {}, `${x.mistake} (×${x.count})`)))) : null,
      r.focus.length
        ? h(
            'div',
            { 'data-cd-focus': r.focus.join(' ') },
            h('h4', {}, tr('cd.focus')),
            h('div', { class: 'actions' }, ...r.focus.map(u => h('a', { class: 'button', href: `#/boss/${u}` }, tr('cd.focusBtn', { unit: unitName(u) })))),
          )
        : null,
      h('p', { class: 'hint' }, tr('cd.private')),
    );
  }

  mount(root, h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('cd.eyebrow')), h('h2', {}, tr('cd.title')), h('p', { class: 'lead' }, tr('cd.lead'))), stage, reportBox);
  draw();
  void Promise.all([getProject(KEY).catch(() => null), attempts().catch(() => [])])
    .then(([v, all]) => {
      if (isSaved(v)) {
        saved.scores = v.scores;
        if (v.exam && examDateProblem(today, v.exam) === null) {
          saved.exam = v.exam;
          m.ctx = { problem: null };
          m.send('SET_DATE');
        }
      }
      report = errorPatterns({ attempts: all, now: Date.now(), cls: state.profile.cls, route: state.profile.route });
    })
    .finally(() => {
      draw();
      root.setAttribute('data-cd-ready', '');
    });
  return root;
}
