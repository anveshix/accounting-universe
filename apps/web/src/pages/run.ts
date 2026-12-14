/**
 * Daily Ledger Run (#/run): warm-up revision → 5-card speed round → boss case → reward and a clear stop cue.
 * The plan is pure (packages/curriculum/src/run.ts); the steps are driven by the DAILY_RUN machine (docs/STATE_MACHINES.md).
 * Every answer is a recorded attempt; finishing the run records one `daily-run` completion (paid once per day in rewards.ts).
 */
import { DAILY_RUN, RUN_LAB, RUN_XP, checkAnswer, clauseById, isEntryPart, partMarks, dayKey, makeQuestion, planRun, skillTitle, type Question, type RunPlan } from '@accounting-universe/curriculum';
import { Machine, starterChartClassXI } from '@accounting-universe/engine';
import { titleHiOf } from '@accounting-universe/curriculum';
import { accountHi, hindiTermsIn, t } from '@accounting-universe/curriculum/i18n';
import { tr } from '../i18n';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts, recordAttempt, recordSeen } from '../store';
import { state } from '../state';
import { announce } from '../ui';
import { currentRewards, drawHud, notify, questsPanel } from '../rewards-ui';
import { detectiveCard } from './detective';
import { entryFeedback, entryInput } from '../entry-input';

const tz = () => -new Date().getTimezoneOffset();
const STEPS = ['WARMUP', 'SPEED', 'BOSS', 'REWARD'] as const;
const hiOn = () => state.lang === 'hi';
/** Text that has no Hindi yet stays English and is marked so (screen readers switch voice). */
const enText = (x: string): HTMLElement | string => (hiOn() ? h('span', { lang: 'en' }, x) : x);
const acct = (name: string) => (hiOn() ? accountHi(name) : name);

export function runPage(): HTMLElement {
  const root = h('div', { class: 'run' });
  loadInto(
    root,
    async () => ({ a: await attempts(), r0: (await currentRewards()).r }),
    ({ a, r0 }) => startRun(root, a, r0.xp, r0.runToday),
    tr('run.loading'),
  );
  return root;
}

function startRun(root: HTMLElement, history: Awaited<ReturnType<typeof attempts>>, xpBefore: number, alreadyDone: boolean) {
  let round = alreadyDone ? 1 : 0;
  const stage = h('section', { class: 'run-stage', 'aria-live': 'off' });
  const m = new Machine(DAILY_RUN, { answered: false });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  let plan: RunPlan, score: { warm: number; warmOf: number; speed: number; boss: number; bossOf: number };
  const fresh = () => {
    const now = Date.now();
    plan = planRun({ attempts: history, now, day: dayKey(now, tz()), cls: state.profile.cls, route: state.profile.route, round });
    score = { warm: 0, warmOf: 1, speed: 0, boss: 0, bossOf: 1 };
    void recordSeen({ lab: RUN_LAB, tab: 'try', t: now });
  };
  fresh();
  const msg = h('p', { class: 'note warn', role: 'alert', hidden: true });
  const next = h(
    'button',
    {
      type: 'button',
      class: 'primary run-next',
      'data-run-next': '',
      onclick: () => {
        const r = m.send('NEXT');
        if (!r.ok) {
          msg.hidden = false;
          msg.textContent = hiOn() ? tr(m.is('SPEED') ? 'run.answerCards' : 'run.answerFirst') : (r.reason ?? '');
          return;
        }
        m.ctx.answered = false;
        draw();
      },
    },
    tr('run.next'),
  );
  const answered = () => {
    m.ctx.answered = true;
    msg.hidden = true;
    next.classList.add('ready');
    next.focus();
  };

  function stepper(): HTMLElement {
    const at = STEPS.findIndex(s => s === m.state);
    return h(
      'ol',
      { class: 'run-steps', 'aria-label': tr('run.progress') },
      ...STEPS.map((step, k) =>
        h('li', { class: k < at ? 'done' : k === at ? 'now' : '', ...(k === at ? { 'aria-current': 'step' } : {}) }, h('span', { class: 'run-step-n' }, String(k + 1)), tr(`run.step.${step}`)),
      ),
    );
  }

  function draw() {
    next.classList.remove('ready');
    msg.hidden = true;
    let body: HTMLElement;
    if (m.is('WARMUP')) {
      const q = makeQuestion(plan.warmup.skill, plan.warmup.seed);
      body = h(
        'div',
        {},
        h('h3', {}, tr(plan.warmup.why === 'due' ? 'run.warmDue' : 'run.warm')),
        h('p', { class: 'hint' }, enText(skillTitle(q.skill)), ' · ', (hiOn() && titleHiOf(q.clause)) || enText(clauseById(q.clause)?.title ?? q.clause)),
        questionCard(q, 'PRACTICE', (marks, outOf) => {
          score.warm = marks === outOf ? 1 : 0;
          answered();
        }),
      );
    } else if (m.is('SPEED')) {
      body = h(
        'div',
        {},
        h('h3', {}, tr('run.speedT', { n: plan.speed.length })),
        h('p', { class: 'hint' }, tr('run.speedHint')),
        speedRound(plan, n => {
          score.speed = n;
          answered();
        }),
      );
    } else if (m.is('BOSS')) {
      const b = plan.boss;
      const card =
        b.kind === 'detective'
          ? detectiveCard(b.seed, (correct, parts) => {
              score.boss = correct === parts ? 1 : 0;
              answered();
            })
          : questionCard(makeQuestion(b.skill, b.seed), 'BOARD', (marks, outOf) => {
              score.boss = marks === outOf ? 1 : 0;
              answered();
            });
      body = h(
        'div',
        {},
        h('h3', {}, tr(b.kind === 'detective' ? 'run.bossDet' : 'run.bossBoard')),
        h('p', { class: 'hint' }, tr(b.kind === 'detective' ? 'run.bossDetHint' : 'run.bossBoardHint')),
        b.kind === 'detective' && hiOn() ? h('p', { class: 'note warn', 'data-run-english': '' }, tr('run.detEnglish')) : null,
        b.kind === 'detective' && hiOn() ? h('div', { lang: 'en' }, card) : card,
      );
    } else {
      body = h('div', { class: 'run-reward', 'data-run-reward': '' }, h('p', {}, tr('run.adding')));
      void finish(body);
    }
    mount(
      root,
      h(
        'header',
        { class: 'labhead' },
        h('p', { class: 'eyebrow' }, plan.round === 0 ? tr('run.eyebrow', { cls: state.profile.cls }) : tr('run.eyebrowExtra', { cls: state.profile.cls, n: plan.round })),
        h('h2', {}, tr('run.title')),
        h('p', { class: 'lead' }, tr('run.lead')),
      ),
      stepper(),
      stage,
    );
    mount(stage, body, msg, m.is('REWARD') ? null : h('div', { class: 'actions run-actions' }, next));
  }

  async function finish(box: HTMLElement) {
    await recordSeen({ lab: RUN_LAB, tab: 'example', t: Date.now() });
    const { r } = await currentRewards();
    void drawHud();
    const firstToday = plan.round === 0 && !alreadyDone;
    if (firstToday) notify(tr('run.toast', { n: RUN_XP }));
    const total = 1 + plan.speed.length + 1,
      right = score.warm + score.speed + score.boss;
    mount(
      box,
      h('h3', {}, tr(right === total ? 'run.perfect' : 'run.complete')),
      h(
        'ul',
        { class: 'run-stats' },
        h('li', { 'data-run-right': String(right) }, h('b', {}, `${right} / ${total}`), tr('run.right')),
        h('li', { 'data-run-xp': String(r.xp - xpBefore) }, h('b', {}, `+${r.xp - xpBefore} XP`), tr('run.session'), firstToday ? tr('run.bonus', { n: RUN_XP }) : ''),
        h(
          'li',
          {},
          h('b', {}, r.streak === 1 ? tr('run.day1') : tr('run.days', { n: r.streak })),
          tr('run.streak'),
          r.freezes ? (r.freezes > 1 ? tr('run.freezes', { n: r.freezes }) : tr('run.freeze1')) : '',
        ),
      ),
      score.speed < plan.speed.length || !score.warm || !score.boss ? h('p', { class: 'hint' }, tr('run.missed')) : null,
      questsPanel(r),
      h(
        'div',
        { class: 'run-stop', 'data-run-stop': '' },
        h('p', { class: 'run-stop-t' }, tr('run.enough')),
        h('p', {}, tr('run.tomorrow'), h('b', {}, (hiOn() && titleHiOf(plan.tomorrow.clause)) || enText(plan.tomorrow.title)), hiOn() ? '।' : '.'),
      ),
      h(
        'div',
        { class: 'actions' },
        h('a', { class: 'button primary', href: '#/' }, tr('run.home')),
        h(
          'button',
          {
            type: 'button',
            'data-run-again': '',
            onclick: () => {
              if (!m.can('AGAIN')) return;
              void attempts().then(a => {
                if (!m.send('AGAIN').ok) return;
                round++;
                alreadyDone = true;
                history = a;
                xpBefore = r.xp;
                m.ctx.answered = false;
                fresh();
                draw();
              });
            },
          },
          tr('run.again'),
        ),
      ),
    );
    announce(tr('run.done'));
  }
  draw();
}

/** A compact question: one input per part, one check, then marks + the full working. Hints only in PRACTICE mode. */
/**
 * One question with its check, hints and working. `bilingual` (weak-topic practice) adds the other language beside the page language:
 * the Hindi (or English) stem under the stem and Hindi beside each English option, or, when the question has no Hindi yet, a line of key terms in both languages.
 */
export function questionCard(q: Question, mode: 'PRACTICE' | 'BOARD', onDone: (marks: number, outOf: number) => void, opts: { bilingual?: boolean } = {}): HTMLElement {
  let hints = 0,
    done = false;
  // Draft Hindi when chosen and the question has it; otherwise its own text stays English and is marked so.
  const hi = hiOn() && q.hi ? q.hi : null,
    fb = hiOn() && !hi;
  const qt = (x: string) => (fb ? h('span', { lang: 'en' }, x) : x);
  const bi = !!opts.bilingual,
    hiOf = (k: number, o: string) => q.hi?.options?.[k]?.[q.parts[k]!.options?.indexOf(o) ?? -1];
  const optLabel = (k: number, o: string) => {
    if (hi) return hiOf(k, o) ?? o;
    const other = bi && !hiOn() ? hiOf(k, o) : undefined;
    return other && other !== o ? `${o} (${other})` : o;
  };
  const second = !bi
    ? null
    : q.hi
      ? hi
        ? h('p', { class: 'stem stem-2', lang: 'en', 'data-bilingual': 'en' }, q.stem)
        : h('p', { class: 'stem stem-2', lang: 'hi', 'data-bilingual': 'hi' }, q.hi.stem)
      : (() => {
          const terms = hindiTermsIn([q.stem, ...q.parts.map(p => p.label)].join(' '));
          return terms.length
            ? h(
                'p',
                { class: 'keyterms', 'data-bilingual': 'terms' },
                h('b', {}, tr('weak.keyTerms')),
                ' ',
                ...terms.flatMap(([e, x], i) => [i ? ', ' : '', h('span', { lang: 'en' }, e), ' (', h('span', { lang: 'hi' }, x), ')']),
              )
            : null;
        })();
  const hintsT = hi ? hi.hints : q.hints,
    workingT = hi ? hi.working : q.working;
  const inputs = q.parts.map((p, i) =>
    isEntryPart(p)
      ? entryInput(p, `rq-${i}`)
      : p.kind === 'CHOICE'
        ? h('select', { id: `rq-${i}` }, h('option', { value: '' }, tr('run.choose')), ...(p.options ?? []).map(o => h('option', { value: o }, optLabel(i, o))))
        : h('input', {
            id: `rq-${i}`,
            type: 'text',
            autocomplete: 'off',
            inputmode: p.kind === 'FRACTION' || p.kind === 'TEXT' ? 'text' : 'decimal',
            placeholder: tr(p.kind === 'FRACTION' ? 'run.phFrac' : p.kind === 'TEXT' ? 'run.phText' : 'run.phAmt'),
          }),
  );
  const out = h('div', { 'aria-live': 'polite' }),
    hintBox = h('div', { class: 'hintbox' });
  const submit = h('button', { type: 'submit', class: 'primary' }, tr('run.check'));
  const hintBtn =
    mode === 'PRACTICE' && q.hints.length
      ? h(
          'button',
          {
            type: 'button',
            onclick: () => {
              if (done || hints >= hintsT.length) return;
              hints++;
              mount(hintBox, h('ol', { class: 'hintlist' }, ...hintsT.slice(0, hints).map(x => h('li', {}, qt(x)))));
            },
          },
          tr('run.hint'),
        )
      : null;
  const form = h(
    'form',
    {
      class: 'question run-q',
      'data-skill': q.skill,
      'data-seed': String(q.seed),
      onsubmit: (e: Event) => {
        e.preventDefault();
        if (done) return;
        if (inputs.some(i => !i.value.trim())) {
          mount(out, h('p', { class: 'note warn', role: 'alert' }, tr('run.allParts')));
          return;
        }
        done = true;
        let marks = 0,
          correctParts = 0;
        const mistakes: string[] = [];
        q.parts.forEach((p, i) => {
          const got = partMarks(p, inputs[i]!.value); // journal and ledger parts earn step marks (halves)
          marks += got;
          if (got === p.marks) correctParts++;
          else if (!isEntryPart(p)) {
            const d = q.distractors.find(x => x.part === i && checkAnswer({ ...p, answer: x.value }, inputs[i]!.value));
            if (d) mistakes.push(d.mistake);
          }
        });
        void recordAttempt({ t: Date.now(), skill: q.skill, clause: q.clause, seed: q.seed, mode, marks, outOf: q.marks, hintsUsed: hints, mistakes, correctParts, parts: q.parts.length });
        for (const i of inputs) i.disabled = true;
        submit.disabled = true;
        if (hintBtn) hintBtn.disabled = true;
        const full = marks === q.marks;
        form.setAttribute('data-state', full ? 'RIGHT' : 'REVIEW');
        form.setAttribute('data-marks', `${marks}/${q.marks}`);
        mount(
          out,
          h('p', { class: 'note ' + (full ? 'good' : 'bad'), role: 'status' }, tr(full ? 'run.correctMarks' : 'run.reviewMarks', { m: marks, n: q.marks })),
          ...q.parts.flatMap((p, i) =>
            partMarks(p, inputs[i]!.value) === p.marks
              ? []
              : isEntryPart(p)
                ? [h('div', { class: 'note bad', 'data-part': String(i) }, h('b', {}, hi?.parts[i] ?? qt(p.label)), entryFeedback(p, inputs[i]!.value))]
                : [h('p', { class: 'note bad', 'data-part': String(i), 'data-answer': p.answer }, h('b', {}, hi?.parts[i] ?? qt(p.label)), tr('run.answer', { a: optLabel(i, p.answer) }))],
          ),
          h('ol', { class: 'walk' }, ...workingT.map(w => h('li', {}, qt(w)))),
        );
        announce(tr(full ? 'run.correct' : 'run.notQuite'));
        onDone(marks, q.marks);
      },
    },
    fb ? h('p', { class: 'note warn', 'data-run-english': '' }, t('hi', 'practice.noHindi')) : null,
    h('p', { class: 'stem' }, hi ? hi.stem : qt(q.stem)),
    second,
    ...q.parts.map((p, i) =>
      h(
        'div',
        { class: 'field' + (isEntryPart(p) ? ' field-entry' : '') },
        h(
          isEntryPart(p) ? 'div' : 'label',
          isEntryPart(p) ? { id: `rq-${i}-label`, class: 'label' } : { for: `rq-${i}` },
          hi?.parts[i] ?? qt(p.label),
          ' ',
          h('span', { class: 'marks' }, `[${p.marks}]`),
        ),
        inputs[i]!,
        p.unit ? h('small', {}, p.unit) : null,
      ),
    ),
    h('div', { class: 'actions' }, submit, hintBtn),
    hintBox,
    out,
  );
  return form;
}

/** Five debit/credit cards; each is one recorded attempt (skill rules-trainer). Shows a local combo so the streak of right answers is felt. */
function speedRound(plan: RunPlan, onDone: (right: number) => void): HTMLElement {
  const chart = starterChartClassXI(),
    list = chart.list();
  const box = h('div', { class: 'speed', 'data-speed': '' });
  let k = 0,
    right = 0,
    combo = 0;
  const opts = (sel: HTMLSelectElement) => {
    sel.append(h('option', { value: '' }, tr('run.choose')), ...list.map(a => h('option', { value: a.id }, acct(a.name))));
    return sel;
  };
  function card() {
    const item = plan.speed[k]!;
    const dr = opts(h('select', { id: 'sdr' })),
      cr = opts(h('select', { id: 'scr' })),
      out = h('div', { 'aria-live': 'polite' });
    const submit = h('button', { type: 'submit', class: 'primary' }, tr('run.check'));
    const cont = h(
      'button',
      {
        type: 'button',
        class: 'primary',
        hidden: true,
        'data-speed-next': '',
        onclick: () => {
          k++;
          if (k < plan.speed.length) card();
          else {
            mount(
              box,
              h('p', { class: 'note ' + (right === plan.speed.length ? 'good' : 'info'), role: 'status', 'data-speed-done': String(right) }, tr('run.speedDone', { r: right, n: plan.speed.length })),
            );
            onDone(right);
          }
        },
      },
      tr(k + 1 < plan.speed.length ? 'run.nextCard' : 'run.finishRound'),
    );
    const form = h(
      'form',
      {
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (submit.disabled) return;
          if (!dr.value || !cr.value) {
            mount(out, h('p', { class: 'note warn', role: 'alert' }, tr('run.bothSides')));
            return;
          }
          const ok = dr.value === item.dr && cr.value === item.cr;
          if (ok) {
            right++;
            combo++;
          } else combo = 0;
          // recorded in English (teacher reports read the same words); shown in the page language
          const msgs = [
            dr.value !== item.dr ? `Debit ${chart.get(item.dr).name}, not ${chart.get(dr.value).name}.` : '',
            cr.value !== item.cr ? `Credit ${chart.get(item.cr).name}, not ${chart.get(cr.value).name}.` : '',
          ].filter(Boolean);
          const shown = [
            dr.value !== item.dr ? tr('run.drNot', { a: acct(chart.get(item.dr).name), b: acct(chart.get(dr.value).name) }) : '',
            cr.value !== item.cr ? tr('run.crNot', { a: acct(chart.get(item.cr).name), b: acct(chart.get(cr.value).name) }) : '',
          ].filter(Boolean);
          void recordAttempt({
            t: Date.now(),
            skill: 'rules-trainer',
            clause: 'XI.2.rules',
            seed: plan.seed * 100 + k + 1,
            mode: 'BEGINNER',
            marks: ok ? 1 : 0,
            outOf: 1,
            hintsUsed: 0,
            mistakes: ok ? [] : [msgs.join(' ')],
            correctParts: ok ? 1 : 0,
            parts: 1,
          });
          dr.disabled = cr.disabled = submit.disabled = true;
          cont.hidden = false;
          mount(
            out,
            h(
              'p',
              { class: 'note ' + (ok ? 'good' : 'bad'), role: 'status' },
              ok ? (combo > 1 ? tr('run.correctCombo', { n: combo }) : `✓ ${tr('run.correct')}`) : tr('run.notQuiteMsg', { m: shown.join(' ') }),
            ),
            h('p', { class: 'hint' }, hiOn() && item.hi ? item.hi.why : item.why),
          );
          announce(ok ? (combo > 1 ? tr('run.comboAnnounce', { n: combo }) : tr('run.correct')) : tr('run.notQuite'));
          cont.focus();
        },
      },
      h('div', { class: 'speed-meter', 'aria-hidden': 'true' }, ...plan.speed.map((_, i) => h('i', { class: i < k ? 'done' : i === k ? 'now' : '' }))),
      h(
        'p',
        { class: 'eyebrow' },
        tr('run.cardOf', { k: k + 1, n: plan.speed.length }),
        combo > 1 ? h('span', { class: 'combo-chip', 'data-combo': String(combo) }, tr('run.combo', { n: combo })) : null,
      ),
      h('p', { class: 'stem' }, hiOn() && item.hi ? item.hi.text : item.text),
      h('div', { class: 'speed-sides' }, h('div', { class: 'field' }, h('label', { for: 'sdr' }, tr('run.dr')), dr), h('div', { class: 'field' }, h('label', { for: 'scr' }, tr('run.cr')), cr)),
      h('div', { class: 'actions' }, submit, cont),
      out,
    );
    mount(box, form);
    dr.focus();
  }
  card();
  return box;
}
