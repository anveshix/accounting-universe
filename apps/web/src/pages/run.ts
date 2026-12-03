/**
 * Daily Ledger Run (#/run): warm-up revision → 5-card speed round → boss case → reward and a clear stop cue.
 * The plan is pure (packages/curriculum/src/run.ts); the steps are driven by the DAILY_RUN machine (docs/STATE_MACHINES.md).
 * Every answer is a recorded attempt; finishing the run records one `daily-run` completion (paid once per day in rewards.ts).
 */
import { DAILY_RUN, RUN_LAB, RUN_XP, checkAnswer, clauseById, dayKey, makeQuestion, planRun, skillTitle, type Question, type RunPlan } from '../../../../packages/curriculum/src';
import { Machine, starterChartClassXI } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts, recordAttempt, recordSeen } from '../store';
import { state } from '../state';
import { announce } from '../ui';
import { currentRewards, drawHud, notify, questsPanel } from '../rewards-ui';
import { detectiveCard } from './detective';

const tz = () => -new Date().getTimezoneOffset();
const STEPS = [
  ['WARMUP', 'Warm-up'],
  ['SPEED', 'Speed round'],
  ['BOSS', 'Boss case'],
  ['REWARD', 'Reward'],
] as const;

export function runPage(): HTMLElement {
  const root = h('div', { class: 'run' });
  loadInto(
    root,
    async () => ({ a: await attempts(), r0: (await currentRewards()).r }),
    ({ a, r0 }) => startRun(root, a, r0.xp, r0.runToday),
    'your daily run',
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
          msg.textContent = r.reason ?? '';
          return;
        }
        m.ctx.answered = false;
        draw();
      },
    },
    'Next step →',
  );
  const answered = () => {
    m.ctx.answered = true;
    msg.hidden = true;
    next.classList.add('ready');
    next.focus();
  };

  function stepper(): HTMLElement {
    const at = STEPS.findIndex(([s]) => s === m.state);
    return h(
      'ol',
      { class: 'run-steps', 'aria-label': 'Run progress' },
      ...STEPS.map(([, label], k) =>
        h('li', { class: k < at ? 'done' : k === at ? 'now' : '', ...(k === at ? { 'aria-current': 'step' } : {}) }, h('span', { class: 'run-step-n' }, String(k + 1)), label),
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
        h('h3', {}, plan.warmup.why === 'due' ? 'Warm-up: due for revision' : 'Warm-up'),
        h('p', { class: 'hint' }, `${skillTitle(q.skill)} · ${clauseById(q.clause)?.title ?? q.clause}`),
        questionCard(q, 'PRACTICE', (marks, outOf) => {
          score.warm = marks === outOf ? 1 : 0;
          answered();
        }),
      );
    } else if (m.is('SPEED')) {
      body = h(
        'div',
        {},
        h('h3', {}, 'Speed round: 5 debit/credit cards'),
        h('p', { class: 'hint' }, 'Right answers in a row build a combo (+1 XP each, up to +5). A wrong one only resets the combo.'),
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
        h('h3', {}, b.kind === 'detective' ? 'Boss case: Error Detective' : 'Boss case: board-style question'),
        h('p', { class: 'hint' }, b.kind === 'detective' ? 'Name the error, decide if the trial balance notices, and fix it.' : 'Exam conditions: no hints. Read the working afterwards.'),
        card,
      );
    } else {
      body = h('div', { class: 'run-reward', 'data-run-reward': '' }, h('p', {}, 'Adding up your run…'));
      void finish(body);
    }
    mount(
      root,
      h(
        'header',
        { class: 'labhead' },
        h('p', { class: 'eyebrow' }, `Class ${state.profile.cls} · ${plan.round === 0 ? 'Today’s run' : `Extra round ${plan.round}`}`),
        h('h2', {}, 'Daily Ledger Run'),
        h('p', { class: 'lead' }, 'Five to eight minutes: one revision question, five quick cards, one boss case. Then you are done for today.'),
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
    if (firstToday) notify(`Daily run complete · +${RUN_XP} XP`);
    const total = 1 + plan.speed.length + 1,
      right = score.warm + score.speed + score.boss;
    mount(
      box,
      h('h3', {}, right === total ? 'Perfect run ✓' : 'Run complete ✓'),
      h(
        'ul',
        { class: 'run-stats' },
        h('li', { 'data-run-right': String(right) }, h('b', {}, `${right} / ${total}`), ' fully right'),
        h('li', { 'data-run-xp': String(r.xp - xpBefore) }, h('b', {}, `+${r.xp - xpBefore} XP`), ' this session', firstToday ? ` (includes the +${RUN_XP} daily-run bonus)` : ''),
        h('li', {}, h('b', {}, `${r.streak} day${r.streak === 1 ? '' : 's'}`), ' streak', r.freezes ? ` · ${r.freezes} freeze${r.freezes > 1 ? 's' : ''} saved` : ''),
      ),
      score.speed < plan.speed.length || !score.warm || !score.boss
        ? h('p', { class: 'hint' }, 'The questions you missed come back in your revision queue in a day or two. Fixing one earns the Comeback bonus.')
        : null,
      questsPanel(r),
      h(
        'div',
        { class: 'run-stop', 'data-run-stop': '' },
        h('p', { class: 'run-stop-t' }, 'That is enough for today.'),
        h('p', {}, 'Short daily practice beats a long session before the exam. Tomorrow’s focus: ', h('b', {}, plan.tomorrow.title), '.'),
      ),
      h(
        'div',
        { class: 'actions' },
        h('a', { class: 'button primary', href: '#/' }, 'Back to Home'),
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
          'One more round (no extra bonus)',
        ),
      ),
    );
    announce('Run complete');
  }
  draw();
}

/** A compact question: one input per part, one check, then marks + the full working. Hints only in PRACTICE mode. */
export function questionCard(q: Question, mode: 'PRACTICE' | 'BOARD', onDone: (marks: number, outOf: number) => void): HTMLElement {
  let hints = 0,
    done = false;
  const inputs = q.parts.map((p, i) =>
    p.kind === 'CHOICE'
      ? h('select', { id: `rq-${i}` }, h('option', { value: '' }, '— choose —'), ...(p.options ?? []).map(o => h('option', { value: o }, o)))
      : h('input', {
          id: `rq-${i}`,
          type: 'text',
          autocomplete: 'off',
          inputmode: p.kind === 'FRACTION' || p.kind === 'TEXT' ? 'text' : 'decimal',
          placeholder: p.kind === 'FRACTION' ? 'e.g. 3/10' : p.kind === 'TEXT' ? 'type your answer' : 'amount in ₹',
        }),
  );
  const out = h('div', { 'aria-live': 'polite' }),
    hintBox = h('div', { class: 'hintbox' });
  const submit = h('button', { type: 'submit', class: 'primary' }, 'Check');
  const hintBtn =
    mode === 'PRACTICE' && q.hints.length
      ? h(
          'button',
          {
            type: 'button',
            onclick: () => {
              if (done || hints >= q.hints.length) return;
              hints++;
              mount(hintBox, h('ol', { class: 'hintlist' }, ...q.hints.slice(0, hints).map(x => h('li', {}, x))));
            },
          },
          'Hint (−2 XP)',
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
          mount(out, h('p', { class: 'note warn', role: 'alert' }, 'Answer every part first.'));
          return;
        }
        done = true;
        let marks = 0,
          correctParts = 0;
        const mistakes: string[] = [];
        q.parts.forEach((p, i) => {
          if (checkAnswer(p, inputs[i]!.value)) {
            marks += p.marks;
            correctParts++;
          } else {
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
          h('p', { class: 'note ' + (full ? 'good' : 'bad'), role: 'status' }, full ? `✓ Correct. ${marks} / ${q.marks}` : `${marks} / ${q.marks}. Read the working below.`),
          ...q.parts.flatMap((p, i) =>
            checkAnswer(p, inputs[i]!.value) ? [] : [h('p', { class: 'note bad', 'data-part': String(i), 'data-answer': p.answer }, h('b', {}, p.label), ` — answer: ${p.answer}`)],
          ),
          h('ol', { class: 'walk' }, ...q.working.map(w => h('li', {}, w))),
        );
        announce(full ? 'Correct' : 'Not quite');
        onDone(marks, q.marks);
      },
    },
    h('p', { class: 'stem' }, q.stem),
    ...q.parts.map((p, i) =>
      h('div', { class: 'field' }, h('label', { for: `rq-${i}` }, p.label, ' ', h('span', { class: 'marks' }, `[${p.marks}]`)), inputs[i]!, p.unit ? h('small', {}, p.unit) : null),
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
    sel.append(h('option', { value: '' }, '— choose —'), ...list.map(a => h('option', { value: a.id }, a.name)));
    return sel;
  };
  function card() {
    const item = plan.speed[k]!;
    const dr = opts(h('select', { id: 'sdr' })),
      cr = opts(h('select', { id: 'scr' })),
      out = h('div', { 'aria-live': 'polite' });
    const submit = h('button', { type: 'submit', class: 'primary' }, 'Check');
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
              h(
                'p',
                { class: 'note ' + (right === plan.speed.length ? 'good' : 'info'), role: 'status', 'data-speed-done': String(right) },
                `Speed round done: ${right} of ${plan.speed.length} right.`,
              ),
            );
            onDone(right);
          }
        },
      },
      k + 1 < plan.speed.length ? 'Next card' : 'Finish the round',
    );
    const form = h(
      'form',
      {
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (submit.disabled) return;
          if (!dr.value || !cr.value) {
            mount(out, h('p', { class: 'note warn', role: 'alert' }, 'Choose an account for both the debit and the credit side.'));
            return;
          }
          const ok = dr.value === item.dr && cr.value === item.cr;
          if (ok) {
            right++;
            combo++;
          } else combo = 0;
          const msgs = [
            dr.value !== item.dr ? `Debit ${chart.get(item.dr).name}, not ${chart.get(dr.value).name}.` : '',
            cr.value !== item.cr ? `Credit ${chart.get(item.cr).name}, not ${chart.get(cr.value).name}.` : '',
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
            h('p', { class: 'note ' + (ok ? 'good' : 'bad'), role: 'status' }, ok ? (combo > 1 ? `✓ Correct · combo ×${combo}` : '✓ Correct') : `Not quite. ${msgs.join(' ')}`),
            h('p', { class: 'hint' }, item.why),
          );
          announce(ok ? (combo > 1 ? `Correct, combo ${combo}` : 'Correct') : 'Not quite');
          cont.focus();
        },
      },
      h('div', { class: 'speed-meter', 'aria-hidden': 'true' }, ...plan.speed.map((_, i) => h('i', { class: i < k ? 'done' : i === k ? 'now' : '' }))),
      h('p', { class: 'eyebrow' }, `Card ${k + 1} of ${plan.speed.length}`, combo > 1 ? h('span', { class: 'combo-chip', 'data-combo': String(combo) }, ` · combo ×${combo}`) : null),
      h('p', { class: 'stem' }, item.text),
      h('div', { class: 'speed-sides' }, h('div', { class: 'field' }, h('label', { for: 'sdr' }, 'Debit (Dr.)'), dr), h('div', { class: 'field' }, h('label', { for: 'scr' }, 'Credit (Cr.)'), cr)),
      h('div', { class: 'actions' }, submit, cont),
      out,
    );
    mount(box, form);
    dr.focus();
  }
  card();
  return box;
}
