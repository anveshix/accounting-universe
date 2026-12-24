/**
 * Weak-topic practice (कमज़ोर विषय अभ्यास): reads the student's own answers, shows each topic's mastery and the Bloom level
 * where marks are lost, and builds a 30- or 50-question set that mixes fundamentals (RU) with application (AP) and
 * higher-order (AEC) questions. Every question comes from a generator, so the engine computes every answer.
 * The flow is the WEAK_PRACTICE state machine (CHOOSE → PRACTISE → RESULTS). An unfinished set is kept on this device.
 */
import {
  BANDS,
  PRACTICE_SIZES,
  WEAK_PRACTICE,
  buildPracticeSet,
  clauseById,
  makeQuestion,
  quickCheckSet,
  summariseSet,
  titleHiOf,
  topicStats,
  weakTopics,
  type Attempt,
  type PracticeItem,
  type SetResult,
  type TopicStat,
} from '@accounting-universe/curriculum';
import type { Key } from '@accounting-universe/curriculum/i18n';
import { Machine } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { attempts } from '../store';
import { state } from '../state';
import { loadInto } from '../async';
import { en, topicTitle, tr } from '../i18n';
import { onDispose, track, unregister } from '../machine-dom';
import { questionCard } from './run';
import { scoped } from '../profiles';

const SAVE_KEY = 'au-weak-set',
  BI_KEY = 'au-weak-bilingual';

interface Saved {
  readonly v: 1;
  readonly cls: string;
  readonly route: string;
  readonly items: PracticeItem[];
  readonly results: (SetResult | null)[];
  /** Mastery of each topic in the set when it started, so the results can show before → after. */
  readonly before: Record<string, number | null>;
}

function load(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(scoped(SAVE_KEY)) ?? 'null') as Saved | null;
    if (!s || s.v !== 1 || !Array.isArray(s.items) || !Array.isArray(s.results) || s.items.length === 0) return null;
    if (s.cls !== state.profile.cls || s.route !== state.profile.route) return null;
    return s.items.every(it => clauseById(it.clause)) ? s : null;
  } catch {
    return null;
  }
}
function save(s: Saved | null): void {
  try {
    if (s) localStorage.setItem(scoped(SAVE_KEY), JSON.stringify(s));
    else localStorage.removeItem(scoped(SAVE_KEY));
  } catch {
    /* private mode: the set simply is not kept */
  }
}
const bilingualOn = (): boolean => {
  try {
    return localStorage.getItem(BI_KEY) !== '0';
  } catch {
    return true;
  }
};

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}`);
const bandName = (b: string) => tr(`weak.b.${b}` as Key);

/** Topic title in the page language, with the other language in brackets where it exists. */
function topicLine(id: string): (HTMLElement | string)[] {
  const hi = titleHiOf(id),
    enT = clauseById(id)?.title ?? id;
  if (state.lang === 'hi') return hi ? [hi, ' ', h('span', { class: 'muted', lang: 'en' }, `(${enT})`)] : [en(enT)];
  return hi ? [topicTitle(id), ' ', h('span', { class: 'muted', lang: 'hi' }, `(${hi})`)] : [enT];
}

export function weakPage(focus?: string): HTMLElement {
  const root = h('div', { class: 'weak' });
  const cls = state.profile.cls,
    route = state.profile.route;
  const m = new Machine(WEAK_PRACTICE, { ready: false, answered: false, last: false });
  const stage = h('section', { class: 'weak-stage' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const msg = h('p', { class: 'note warn', role: 'alert', hidden: true });
  const refuse = (reason: string | undefined, hiReason?: string) => {
    msg.hidden = false;
    msg.textContent = state.lang === 'hi' ? (hiReason ?? tr('weak.answerFirst')) : (reason ?? '');
  };
  let set: Saved | null = load(),
    k = 0,
    bi = bilingualOn();

  const start = (s: Saved) => {
    set = s;
    save(s);
    const open = s.results.findIndex(r => !r);
    k = open < 0 ? s.items.length - 1 : open;
    m.ctx.ready = true;
    const r = m.send('START');
    if (!r.ok) return refuse(r.reason);
    draw([]);
  };
  const fresh = (items: readonly PracticeItem[], stats: readonly TopicStat[]): Saved => ({
    v: 1,
    cls,
    route,
    items: [...items],
    results: items.map(() => null),
    before: Object.fromEntries(stats.map(s => [s.clause, s.mastery])),
  });

  function chooseView(a: readonly Attempt[]) {
    const stats = topicStats(a, cls, route),
      weak = weakTopics(stats),
      strong = stats.filter(s => s.status === 'strong'),
      tested = stats.filter(s => s.status !== 'untested');
    const resumable = set && set.results.some(r => !r) ? set : null;
    const buildAndStart = (size: (typeof PRACTICE_SIZES)[number], only?: string) => {
      const res = buildPracticeSet({ attempts: a, cls, route, size, seed: Date.now() % 1_000_003, ...(only ? { focus: [only] } : {}) });
      m.ctx.ready = res.ok;
      if (!res.ok) {
        m.send('START'); // refused by the machine's guard: there is nothing to practise yet
        return refuse(res.reason, res.reasonHi);
      }
      start(fresh(res.set.items, stats));
    };
    const quick = quickCheckSet(cls, route, (Date.now() % 997) + 1);
    const toggle = h('input', {
      type: 'checkbox',
      id: 'weak-bi',
      'data-weak-bilingual': '',
      onchange: (e: Event) => {
        bi = (e.target as HTMLInputElement).checked;
        try {
          localStorage.setItem(BI_KEY, bi ? '1' : '0');
        } catch {
          /* not kept */
        }
      },
    }) as HTMLInputElement;
    toggle.checked = bi;
    const card = (s: TopicStat) =>
      h(
        'article',
        { class: `card weak-card weak-${s.status}`, 'data-weak-topic': s.clause, 'data-weak-status': s.status },
        h('h3', {}, ...topicLine(s.clause)),
        h('p', {}, h('span', { class: `weak-badge weak-${s.status}` }, tr(`weak.st.${s.status}` as Key)), ' ', tr('weak.mastery', { p: pct(s.mastery), n: s.attempts })),
        s.weakestBand ? h('p', {}, tr('weak.band', { b: bandName(s.weakestBand) })) : null,
        s.mistakes[0] ? h('p', { class: 'muted-line' }, tr('weak.slip'), ' ', en(s.mistakes[0])) : null,
        h('button', { type: 'button', 'data-weak-focus': s.clause, onclick: () => buildAndStart(30, s.clause) }, tr('weak.focus', { n: 30 })),
      );
    const focusFirst = focus && clauseById(focus) ? stats.find(s => s.clause === focus) : undefined;
    const list = focusFirst ? [focusFirst, ...weak.filter(s => s !== focusFirst)] : weak;
    mount(
      stage,
      resumable
        ? h(
            'div',
            { class: 'note', 'data-weak-resume': '' },
            h('p', {}, tr('weak.resume', { k: resumable.results.findIndex(r => !r) + 1, n: resumable.items.length })),
            h(
              'div',
              { class: 'actions' },
              h('button', { type: 'button', class: 'primary', onclick: () => start(resumable) }, tr('boss.continue')),
              h(
                'button',
                {
                  type: 'button',
                  onclick: () => {
                    save(null);
                    set = null;
                    draw(a);
                  },
                },
                tr('weak.drop'),
              ),
            ),
          )
        : null,
      h('p', { class: 'weak-toggle' }, toggle, ' ', h('label', { for: 'weak-bi' }, tr('weak.bilingual'))),
      h(
        'div',
        { class: 'actions' },
        ...PRACTICE_SIZES.map(n => h('button', { type: 'button', class: 'primary', 'data-weak-start': String(n), onclick: () => buildAndStart(n) }, tr('weak.set', { n }))),
        h('button', { type: 'button', 'data-weak-start': 'quick', onclick: () => start(fresh(quick, stats)) }, tr('weak.quick', { n: quick.length })),
      ),
      msg,
      tested.length === 0 ? h('p', { class: 'empty', 'data-weak-empty': '' }, tr('weak.empty')) : null,
      list.length ? h('h3', {}, tr('weak.focusTitle')) : null,
      list.length ? h('div', { class: 'cards weak-cards' }, ...list.map(card)) : null,
      strong.length
        ? h(
            'details',
            { class: 'weak-strong' },
            h('summary', {}, tr('weak.strongTitle', { n: strong.length })),
            h('ul', {}, ...strong.map(s => h('li', { 'data-weak-topic': s.clause, 'data-weak-status': 'strong' }, ...topicLine(s.clause), ` · ${pct(s.mastery)}%`))),
          )
        : null,
    );
  }

  function practiseView() {
    const s = set!,
      it = s.items[k]!,
      last = k === s.items.length - 1;
    m.ctx.answered = !!s.results[k];
    m.ctx.last = last;
    const go = h(
      'button',
      {
        type: 'button',
        class: 'primary',
        'data-weak-next': last ? 'finish' : 'next',
        onclick: () => {
          const r = m.send(last ? 'FINISH' : 'NEXT');
          if (!r.ok) return refuse(r.reason);
          if (!last) k++;
          draw([]);
        },
      },
      tr(last ? 'weak.finish' : 'weak.next'),
    );
    const stop = h(
      'button',
      {
        type: 'button',
        'data-weak-stop': '',
        onclick: () => {
          if (m.send('STOP').ok) draw([]);
        },
      },
      tr('weak.stop'),
    );
    const done = s.results.filter(r => r).length;
    mount(
      stage,
      h(
        'div',
        { class: 'meter', role: 'img', 'aria-label': tr('weak.qOf', { k: k + 1, n: s.items.length, b: bandName(it.band) }) },
        h('div', { class: 'meterfill', style: `width:${Math.round((done / s.items.length) * 100)}%` }),
      ),
      h('p', { class: 'eyebrow', 'data-weak-q': String(k + 1), 'data-weak-band': it.band }, tr('weak.qOf', { k: k + 1, n: s.items.length, b: bandName(it.band) })),
      h('p', { class: 'weak-meta' }, h('b', {}, ...topicLine(it.clause)), ' · ', h('span', { class: `weak-why weak-${it.why}`, 'data-weak-why': it.why }, tr(`weak.why.${it.why}` as Key))),
      questionCard(
        makeQuestion(it.skill, it.seed),
        'PRACTICE',
        (mk, of) => {
          s.results[k] = { marks: mk, outOf: of };
          save(s);
          m.ctx.answered = true;
          msg.hidden = true;
          go.focus();
        },
        { bilingual: bi },
      ),
      msg,
      h('div', { class: 'actions' }, go, stop),
    );
  }

  function resultsView() {
    const s = set!,
      sum = summariseSet(
        s.items,
        s.results.map(r => r ?? undefined),
      );
    const scoreP = sum.outOf ? Math.round((sum.marks / sum.outOf) * 100) : 0;
    const box = h('div', { class: 'weak-after' }, h('p', {}, tr('weak.loading')));
    mount(
      stage,
      h(
        'div',
        { class: 'boss-result', role: 'status', 'data-weak-result': `${sum.marks}/${sum.outOf}` },
        h('h3', { class: 'flush-top' }, tr('weak.results')),
        h('p', { class: 'boss-score' }, h('b', {}, tr('weak.score', { m: sum.marks, n: sum.outOf, p: scoreP }))),
      ),
      h('h3', {}, tr('weak.byBand')),
      h('ul', { class: 'weak-bands' }, ...BANDS.filter(b => sum.byBand[b].outOf > 0).map(b => h('li', { 'data-weak-band': b }, `${bandName(b)}: ${sum.byBand[b].marks} / ${sum.byBand[b].outOf}`))),
      box,
      msg,
    );
    // Mastery after the set comes from the saved answers, so it is the same number the next visit will show.
    void attempts().then(a => {
      const after = new Map(topicStats(a, cls, route).map(t => [t.clause, t.mastery]));
      mount(
        box,
        h('h3', {}, tr('weak.byTopic')),
        h(
          'ul',
          { class: 'weak-topics' },
          ...sum.byTopic.map(t =>
            h('li', { 'data-weak-topic': t.clause }, ...topicLine(t.clause), ` · ${t.marks} / ${t.outOf} · ${pct(s.before[t.clause] ?? null)}% → ${pct(after.get(t.clause) ?? null)}%`),
          ),
        ),
        sum.again.length
          ? h('div', {}, h('h3', {}, tr('weak.again')), h('ul', { 'data-weak-again': '' }, ...sum.again.map(c => h('li', {}, ...topicLine(c)))))
          : h('p', { class: 'note good' }, tr('weak.allGood')),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'primary',
              'data-weak-again': '',
              onclick: () => {
                if (!m.send('AGAIN').ok) return;
                save(null);
                set = null;
                draw(a);
              },
            },
            tr('weak.back'),
          ),
        ),
      );
    });
  }

  function draw(a: readonly Attempt[]) {
    msg.hidden = true;
    if (m.is('CHOOSE')) {
      // Coming back from a set: read the answers again so the topic list shows the new mastery.
      if (a.length === 0) {
        void attempts().then(chooseView);
        return;
      }
      chooseView(a);
    } else if (m.is('PRACTISE')) practiseView();
    else resultsView();
  }

  loadInto(
    root,
    () => attempts(),
    a => {
      mount(root, h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('weak.eyebrow')), h('h2', {}, tr('weak.title')), h('p', { class: 'lead' }, tr('weak.lead'))), stage);
      chooseView(a);
    },
    tr('weak.loading'),
  );
  return root;
}
