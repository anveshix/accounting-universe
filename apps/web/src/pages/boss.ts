/**
 * Chapter boss (#/boss, #/boss/<unit>): three Board-mode questions from one syllabus unit — one each of the CBSE typologies
 * RU, AP and AEC. At least 70 % of the marks in one try stamps the unit (+BOSS_XP once, paid by rewards.ts from the stored
 * attempts). A retry is a fresh set of questions; an unfinished try is resumed. Logic: packages/curriculum/src/bonus.ts;
 * steps: the CHAPTER_BOSS machine.
 */
import {
  BOSS_PASS_DEN,
  BOSS_PASS_NUM,
  BOSS_XP,
  CHAPTER_BOSS,
  bossPassed,
  bossPlan,
  bossRecord,
  bossRecords,
  bossUnits,
  makeQuestion,
  type Attempt,
  type BossPlan,
  type Typology,
} from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts } from '../store';
import { state } from '../state';
import { questionCard } from './run';
import { icon } from '../icons';

const PASS_PCT = (100 * BOSS_PASS_NUM) / BOSS_PASS_DEN;
const TYPOLOGY: Record<Typology, string> = { RU: 'Remembering & understanding', AP: 'Applying', AEC: 'Analysing, evaluating, creating' };
const pct = (m: number, o: number) => (o === 0 ? 0 : Math.floor((100 * m) / o));

export function bossPage(unitArg?: string): HTMLElement {
  const root = h('div', { class: 'boss' });
  loadInto(
    root,
    async () => attempts(),
    a => (unitArg ? bossFight(root, a, unitArg) : bossList(root, a)),
    'chapter bosses',
  );
  return root;
}

function head(title: string, lead: string): HTMLElement {
  return h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, `Class ${state.profile.cls} · Chapter boss`), h('h2', {}, title), h('p', { class: 'lead' }, lead));
}

function bossList(root: HTMLElement, all: readonly Attempt[]) {
  const recs = bossRecords(all);
  const units = bossUnits(state.profile.cls, state.profile.route);
  mount(
    root,
    head('Chapter bosses', `Three Board-style questions per unit (one of each CBSE type). Score ${PASS_PCT} % or more in one try to stamp the unit and earn +${BOSS_XP} XP once.`),
    h(
      'ul',
      { class: 'boss-list' },
      ...units.map(u => {
        const r = recs.get(u.id),
          stamped = !!r && r.stampedAt !== null;
        const best = r?.tries.filter(t => t.complete).reduce((b, t) => Math.max(b, pct(t.marks, t.outOf)), -1) ?? -1;
        return h(
          'li',
          { class: 'boss-item' + (stamped ? ' stamped' : ''), 'data-boss-unit': u.id, 'data-stamped': String(stamped) },
          h('span', { class: 'boss-stamp', 'aria-hidden': 'true' }, icon('star', 26)),
          h('div', {}, h('b', {}, `${u.id} · ${u.title}`), h('small', { class: 'hint' }, stamped ? 'Stamped ✓' : best >= 0 ? `Best so far ${best} % · need ${PASS_PCT} %` : 'Not tried yet')),
          h('a', { class: 'button' + (stamped ? '' : ' primary'), href: `#/boss/${u.id}` }, stamped ? 'Fight again' : 'Fight the boss'),
        );
      }),
    ),
  );
}

function bossFight(root: HTMLElement, all: readonly Attempt[], unitId: string) {
  const found = bossUnits(state.profile.cls, state.profile.route).find(u => u.id === unitId);
  if (!found) {
    mount(
      root,
      head('No boss here', 'This unit has no chapter boss for your class and route (project units have none).'),
      h('a', { class: 'button primary', href: '#/boss' }, 'See the chapter bosses'),
    );
    return;
  }
  const unit = found;
  const rec = bossRecord(all, unitId);
  let stampedBefore = rec.stampedAt !== null;
  let plan: BossPlan = bossPlan(unitId, rec.nextTry);
  // resume an unfinished try: first answers to this try's questions
  const firstBySeed = new Map<number, Attempt>();
  for (const a of [...all].sort((x, y) => x.t - y.t)) if (!firstBySeed.has(a.seed)) firstBySeed.set(a.seed, a);
  let k = 0,
    marks = 0,
    outOf = 0;
  for (const it of plan.items) {
    const a = firstBySeed.get(it.seed);
    if (!a || a.skill !== it.skill) break;
    k++;
    marks += a.marks;
    outOf += a.outOf;
  }
  const m = new Machine(CHAPTER_BOSS, { answered: false, last: false });
  const stage = h('section', { class: 'boss-stage' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const msg = h('p', { class: 'note warn', role: 'alert', hidden: true });
  const refuse = (reason: string | undefined) => {
    msg.hidden = false;
    msg.textContent = reason ?? '';
  };

  function draw() {
    msg.hidden = true;
    if (m.is('READY')) {
      mount(
        stage,
        h(
          'ul',
          { class: 'boss-rules' },
          h('li', {}, 'Three questions: one each of remembering & understanding, applying, and analysing / evaluating.'),
          h('li', {}, 'Board mode: no hints, double XP for every mark.'),
          h('li', {}, `${PASS_PCT} % of the marks or more stamps the unit${stampedBefore ? ' (already stamped: this is for practice and XP)' : ` and earns +${BOSS_XP} XP`}.`),
          k > 0 ? h('li', {}, `You are resuming: ${k} of ${plan.items.length} already answered.`) : null,
        ),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'primary',
              'data-boss-start': '',
              onclick: () => {
                if (m.send('START').ok) draw();
              },
            },
            k > 0 ? 'Continue the fight' : 'Start the fight',
          ),
          h('a', { class: 'button', href: '#/boss' }, 'All chapter bosses'),
        ),
      );
    } else if (m.is('FIGHT')) {
      const it = plan.items[k]!,
        last = k === plan.items.length - 1;
      m.ctx.answered = false;
      m.ctx.last = last;
      const go = h(
        'button',
        {
          type: 'button',
          class: 'primary',
          'data-boss-next': '',
          onclick: () => {
            const r = m.send(last ? 'FINISH' : 'NEXT');
            if (!r.ok) return refuse(r.reason);
            k++;
            draw();
          },
        },
        last ? 'See the result' : 'Next question →',
      );
      mount(
        stage,
        h('p', { class: 'eyebrow', 'data-boss-q': String(k + 1) }, `Question ${k + 1} of ${plan.items.length} · ${TYPOLOGY[it.typology]}`),
        questionCard(makeQuestion(it.skill, it.seed), 'BOARD', (mk, of) => {
          marks += mk;
          outOf += of;
          m.ctx.answered = true;
          go.focus();
        }),
        msg,
        h('div', { class: 'actions' }, go),
      );
    } else {
      const passed = bossPassed(marks, outOf),
        firstStamp = passed && !stampedBefore;
      if (passed) stampedBefore = true;
      mount(
        stage,
        h(
          'div',
          { class: 'boss-result ' + (passed ? 'won' : 'lost'), 'data-boss-result': passed ? 'PASSED' : 'FAILED', role: 'status' },
          h('p', { class: 'boss-score' }, h('b', {}, `${marks} / ${outOf}`), ` · ${pct(marks, outOf)} %`),
          passed
            ? h('p', {}, h('b', {}, `${unit.title}: stamped`), firstStamp ? ` +${BOSS_XP} XP.` : ' (already stamped earlier).')
            : h('p', {}, `Not yet: ${PASS_PCT} % stamps the unit. Read the working above each answer, then try a fresh set.`),
        ),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: passed ? '' : 'primary',
              'data-boss-retry': '',
              onclick: () => {
                plan = bossPlan(unitId, plan.tryNo + 1);
                k = marks = outOf = 0;
                if (m.send('RETRY').ok) draw();
              },
            },
            'Try again (new questions)',
          ),
          h('a', { class: 'button' + (passed ? ' primary' : ''), href: '#/boss' }, 'All chapter bosses'),
        ),
      );
    }
  }

  mount(root, head(`Boss: ${unit.title}`, `Unit ${unit.id} · ${unit.marks} marks in the board paper.`), stage);
  draw();
}
