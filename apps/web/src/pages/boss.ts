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
} from '@accounting-universe/curriculum';
import { Machine } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { loadInto } from '../async';
import { attempts } from '../store';
import { state } from '../state';
import { questionCard } from './run';
import { icon } from '../icons';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

const PASS_PCT = (100 * BOSS_PASS_NUM) / BOSS_PASS_DEN;
const TYPOLOGY: Record<Typology, string> = { RU: 'Remembering & understanding', AP: 'Applying', AEC: 'Analysing, evaluating, creating' };
const typologyName = (t: Typology) => (state.lang === 'hi' ? tr(`typology.${t}`) : TYPOLOGY[t]);
/** Unit title in the page language (the syllabus data keeps the official English title). */
const unitTitle = (u: { id: string; title: string }) => (state.lang === 'hi' ? tr(`unit.${u.id}` as Key) : u.title);
const pct = (m: number, o: number) => (o === 0 ? 0 : Math.floor((100 * m) / o));

export function bossPage(unitArg?: string): HTMLElement {
  const root = h('div', { class: 'boss' });
  loadInto(
    root,
    async () => attempts(),
    a => (unitArg ? bossFight(root, a, unitArg) : bossList(root, a)),
    tr('boss.loading'),
  );
  return root;
}

function head(title: string, lead: string): HTMLElement {
  return h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('boss.eyebrow', { cls: state.profile.cls })), h('h2', {}, title), h('p', { class: 'lead' }, lead));
}

function bossList(root: HTMLElement, all: readonly Attempt[]) {
  const recs = bossRecords(all);
  const units = bossUnits(state.profile.cls, state.profile.route);
  mount(
    root,
    head(tr('boss.listTitle'), tr('boss.listLead', { p: PASS_PCT, xp: BOSS_XP })),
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
          h(
            'div',
            {},
            h('b', {}, `${u.id} · ${unitTitle(u)}`),
            h('small', { class: 'hint' }, stamped ? tr('boss.stamped') : best >= 0 ? tr('boss.best', { b: best, p: PASS_PCT }) : tr('boss.notTried')),
          ),
          h('a', { class: 'button' + (stamped ? '' : ' primary'), href: `#/boss/${u.id}` }, tr(stamped ? 'boss.again' : 'boss.fight')),
        );
      }),
    ),
  );
}

function bossFight(root: HTMLElement, all: readonly Attempt[], unitId: string) {
  const found = bossUnits(state.profile.cls, state.profile.route).find(u => u.id === unitId);
  if (!found) {
    mount(root, head(tr('boss.none'), tr('boss.noneLead')), h('a', { class: 'button primary', href: '#/boss' }, tr('boss.seeAll')));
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
    msg.textContent = state.lang === 'hi' ? tr('boss.answerFirst') : (reason ?? '');
  };

  function draw() {
    msg.hidden = true;
    if (m.is('READY')) {
      mount(
        stage,
        h(
          'ul',
          { class: 'boss-rules' },
          h('li', {}, tr('boss.rule1')),
          h('li', {}, tr('boss.rule2')),
          h('li', {}, stampedBefore ? tr('boss.rule3a', { p: PASS_PCT }) : tr('boss.rule3b', { p: PASS_PCT, xp: BOSS_XP })),
          k > 0 ? h('li', {}, tr('boss.resume', { k, n: plan.items.length })) : null,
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
            tr(k > 0 ? 'boss.continue' : 'boss.start'),
          ),
          h('a', { class: 'button', href: '#/boss' }, tr('boss.all')),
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
        tr(last ? 'boss.result' : 'boss.nextQ'),
      );
      mount(
        stage,
        h('p', { class: 'eyebrow', 'data-boss-q': String(k + 1) }, tr('boss.qOf', { k: k + 1, n: plan.items.length, type: typologyName(it.typology) })),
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
            ? h('p', {}, h('b', {}, tr('boss.stampedNow', { unit: unitTitle(unit) })), firstStamp ? tr('boss.firstXp', { xp: BOSS_XP }) : tr('boss.already'))
            : h('p', {}, tr('boss.notYet', { p: PASS_PCT })),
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
            tr('boss.retry'),
          ),
          h('a', { class: 'button' + (passed ? ' primary' : ''), href: '#/boss' }, tr('boss.all')),
        ),
      );
    }
  }

  mount(root, head(tr('boss.fightTitle', { unit: unitTitle(unit) }), tr('boss.fightLead', { id: unit.id, marks: unit.marks })), stage);
  draw();
}
