import { CLAUSES, LEVELS, clauseById, rescueOrder, rescuePlan, summariseClauses } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { attempts, seen } from '../store';
import { state } from '../state';
import { hrefOf, labsOfClause } from '../labs';
import { loadInto } from '../async';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';
import { titleHiOf } from '@accounting-universe/curriculum';

/** Topic title in the page language; English when no Hindi title exists. */
export const topicTitle = (id: string): string => (state.lang === 'hi' && titleHiOf(id)) || (clauseById(id)?.title ?? id);
const lvlName = (n: number) => tr(`lvl.${n}` as Key);

export function rescuePage(clause?: string): HTMLElement {
  const root = h('div', { class: 'rescue' });
  loadInto(root, async () => ({ a: await attempts(), s: await seen() }), ({ a, s }) => {
    const cls = state.profile.cls;
    if (clause && clauseById(clause)) {
      const plan = rescuePlan({ clause, labs: labsOfClause(clause), attempts: a, seen: s, hrefForLab: hrefOf });
      mount(root, h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('rescue.eyebrow')), h('h2', {}, topicTitle(clause)), h('p', { class: 'lead' }, tr('rescue.lead', { n: plan.currentLevel, name: lvlName(plan.currentLevel) }))),
        h('ol', { class: 'rescue-steps' }, ...plan.steps.map(st => h('li', { class: st.done ? 'done' : st === plan.next ? 'now' : '' }, h('b', {}, tr('rescue.step', { n: st.level, name: lvlName(st.level) }), st.done ? ' ✓' : st === plan.next ? tr('rescue.here') : ''), h('p', {}, tr(st.say as Key)), st === plan.next ? h('a', { class: 'button primary', href: st.href }, tr('rescue.start')) : null))),
        plan.next ? null : h('p', { class: 'note good' }, tr('rescue.allDone')), h('p', { class: 'after' }, h('a', { href: '#/rescue' }, tr('rescue.all'))));
      return;
    }
    const sum = summariseClauses(labsOfClause, a, s, cls);
    const order = rescueOrder(sum).slice(0, 12);
    mount(root, h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('rescue.eyebrow')), h('h2', {}, tr('rescue.where')), h('p', { class: 'lead' }, tr('rescue.whereLead'))),
      order.length === 0 ? h('p', { class: 'empty' }, tr('rescue.none')) : h('div', { class: 'cards' }, ...order.map(id => { const r = sum.find(x => x.clause === id)!; return h('a', { class: 'card', href: `#/rescue/${id}` }, h('h3', {}, topicTitle(id)), h('p', {}, r.weak ? tr('rescue.weak', { p: Math.round((r.accuracy ?? 0) * 100) }) : r.level === 0 ? lvlName(0) : tr('rescue.level', { n: r.level, name: lvlName(r.level) })), h('span', { class: `lvl l${r.level}` }, tr('rescue.lvl', { n: r.level }))); })));
    void CLAUSES; void LEVELS;
  }, tr('rescue.loading'));
  return root;
}
