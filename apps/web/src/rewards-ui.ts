import { BOSS_XP, GLOW_LEVEL, kingdomFor, QUEST_XP, type Quest, BADGES, DAILY_GOAL_XP, LEVELS, SIM_ACHIEVEMENT_BADGES, clauseById, computeRewards, rewardDelta, summariseClauses, summariseCoreSimProgress, type Attempt, type ClassLevel, type RewardInput, type Rewards, type Seen } from '@accounting-universe/curriculum';
import { h, mount, reducedMotion, svg } from './dom';
import { icon } from './icons';
import { labsOfClause } from './labs';
import { state } from './state';
import { attempts, seen } from './store';
import { announce } from './ui';
import { en, tr } from './i18n';
import type { Key } from '../../../packages/curriculum/src/i18n';

const tz = () => -new Date().getTimezoneOffset();
export async function currentRewards(): Promise<{ r: Rewards; a: Attempt[]; s: Seen[] }> {
  const [a, s] = await Promise.all([attempts(), seen()]);
  const mastered = summariseClauses(labsOfClause, a, s).filter(c => c.level === 5).length;
  return { r: computeRewards({ attempts: a, seen: s, now: Date.now(), tzOffsetMin: tz(), masteredClauses: mastered }), a, s };
}

// ── header HUD: level, XP bar, streak. Always visible, links to the quest board ──
const hud = h('a', { class: 'hud', href: '#/progress', title: 'Your level and streak' });
export const hudElement = () => hud;
export async function drawHud() {
  const { r } = await currentRewards(), L = r.level;
  hud.setAttribute('data-level', String(L.level)); hud.setAttribute('data-xp', String(r.xp)); hud.setAttribute('data-streak', String(r.streak));
  hud.setAttribute('data-combo', String(r.combo)); hud.setAttribute('data-freezes', String(r.freezes));
  hud.setAttribute('title', `Lv ${L.level}, ${r.xp} XP, ${r.streak} day streak${r.freezes ? `, ${r.freezes} streak freeze${r.freezes > 1 ? 's' : ''} saved` : ''}${r.combo > 1 ? `, combo ×${r.combo}` : ''}, ${L.title}`);
  mount(hud, h('span', { class: 'hud-lv' }, `Lv ${L.level}`), h('span', { class: 'hud-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.floor((100 * L.into) / L.span)}%` })), h('span', { class: 'hud-xp' }, `${r.xp} XP`), h('span', { class: 'hud-streak' + (r.streak ? ' on' : '') }, icon('flame', 14), String(r.streak)), r.combo > 1 ? h('span', { class: 'hud-combo', 'aria-label': `Combo ${r.combo}` }, `×${r.combo}`) : null);
}

// ── celebration: toast + confetti, triggered by every recorded attempt ──
function confetti(n: number) {
  if (reducedMotion()) return;
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#f2c14e', '#1b8a8f', '#e4572e', '#14633a', '#7a4fd1'];
  for (let i = 0; i < n; i++) layer.appendChild(h('i', { style: `left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 8) * 60}ms;--dx:${((i * 53) % 120) - 60}px` }));
  document.body.appendChild(layer); setTimeout(() => layer.remove(), 1800);
}
const TOAST_MAX = 3;
let toastBox: HTMLElement | null = null;
function toast(lines: (Node | string)[], cls: string) {
  if (!toastBox) { toastBox = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastBox); }
  const t = h('div', { class: 'toast ' + cls }, ...lines); toastBox.appendChild(t); setTimeout(() => t.remove(), 4200);
  // At most TOAST_MAX on screen (quick answers once stacked 17 down a phone): drop the oldest plain XP toast first, so level-ups and badges stay.
  while (toastBox.children.length > TOAST_MAX) (toastBox.querySelector('.toast.xp') ?? toastBox.firstElementChild)?.remove();
}
/** A one-off celebration outside the attempt flow (e.g. a simulator badge). */
export const notify = (text: string) => toast([text], 'badge');

export function initRewards() {
  void drawHud();
  window.addEventListener('au:attempt', e => {
    const { before, a } = (e as CustomEvent<{ before: { attempts: Attempt[]; seen: Seen[] }; a: Attempt }>).detail;
    const input: RewardInput = { ...before, now: a.t, tzOffsetMin: tz() }, d = rewardDelta(input, a);
    if (d.xp > 0) toast([h('b', {}, `+${d.xp} XP`), ' · ', tr(d.comeback ? 'toast.comeback' : d.combo > 1 ? 'toast.combo' : a.marks === a.outOf ? 'toast.perfect' : 'toast.keep', { n: d.combo })], 'xp');
    for (const q of d.questsJustDone) { toast([h('b', {}, tr('toast.quest')), ' · ', en(q.title), ` (+${QUEST_XP} XP)`], 'goal'); announce(`${tr('toast.quest')}: ${q.title}`); }
    if (d.voucherUnlocked) { toast([h('b', {}, tr('toast.voucher')), ' · ', tr('toast.voucherWhere')], 'badge'); announce(tr('toast.voucher')); }
    if (d.voucherWon) { toast([h('b', {}, tr('toast.voucherWon', { n: d.voucherWon })), ' · ', tr('toast.voucherWonWhy')], 'goal'); confetti(24); }
    if (d.stamped) { toast([h('b', {}, tr('toast.boss', { unit: d.stamped })), ' · ', tr('toast.bossStamp', { n: BOSS_XP })], 'level'); confetti(40); announce(tr('toast.boss', { unit: d.stamped })); }
    if (d.freezeEarned) toast([h('b', {}, tr('toast.freeze')), ' · ', tr('toast.freezeWhy')], 'badge');
    if (d.goalJustMet) { toast([tr('toast.goal', { n: DAILY_GOAL_XP })], 'goal'); confetti(24); }
    if (d.levelUp) { toast([h('b', {}, tr('toast.level', { n: d.levelUp.level })), ' · ', en(d.levelUp.title)], 'level'); confetti(40); announce(tr('toast.levelUp', { n: d.levelUp.level })); }
    for (const b of d.newBadges) { toast([`${b.icon} ${tr('toast.badge')}: `, h('b', {}, en(b.title))], 'badge'); confetti(30); }
    void drawHud();
  });
}

// ── quest board (Progress page): level ring, streak, 14-day heat strip, badge shelf, mastery map ──
function ring(pct: number, label: string, sub: string): SVGElement {
  const R = 44, C = 2 * Math.PI * R;
  return svg('svg', { viewBox: '0 0 110 110', class: 'ring', role: 'img', 'aria-label': `${label}, ${pct}% to next level` },
    svg('circle', { cx: 55, cy: 55, r: R, class: 'ring-bg' }), svg('circle', { cx: 55, cy: 55, r: R, class: 'ring-fg', 'stroke-dasharray': `${(C * pct) / 100} ${C}`, transform: 'rotate(-90 55 55)' }),
    svg('text', { x: 55, y: 55, class: 'ring-n', 'text-anchor': 'middle' }, label), svg('text', { x: 55, y: 72, class: 'ring-s', 'text-anchor': 'middle' }, sub));
}
const shade = (xp: number) => (xp === 0 ? 0 : xp < 15 ? 1 : xp < DAILY_GOAL_XP ? 2 : xp < 2 * DAILY_GOAL_XP ? 3 : 4);

export function questBoard(r: Rewards, a: readonly Attempt[], s: readonly Seen[], cls: ClassLevel): HTMLElement {
  const L = r.level, pct = Math.floor((100 * L.into) / L.span), left = L.span - L.into;
  const goalPct = Math.min(100, Math.floor((100 * r.today) / DAILY_GOAL_XP));
  const sum = summariseClauses(labsOfClause, [...a], [...s], cls);
  const simProg = summariseCoreSimProgress(s, state.profile.route);
  return h('section', { class: 'panel quest', 'data-quest': '', 'aria-labelledby': 'quest-h' },
    h('h3', { id: 'quest-h' }, 'Quest board'),
    h('div', { class: 'quest-top' },
      h('div', { class: 'quest-lv' }, ring(pct, `Lv ${L.level}`, L.title), h('p', { class: 'note' }, `${left} XP to level ${L.level + 1}`)),
      h('div', { class: 'quest-stats' },
        h('p', { class: 'stat' }, h('b', {}, icon('flame', 16), ` ${r.streak}`), ` day streak · best ${r.bestStreak}`),
        h('p', { class: 'stat' }, h('b', {}, `${r.xp} XP`), ' total'),
        h('p', { class: 'stat', 'data-freezes': String(r.freezes) }, h('b', {}, String(r.freezes)), ` streak freeze${r.freezes === 1 ? '' : 's'} saved`, r.freezeProtecting ? ' · protecting your streak today: study to keep it' : '', ' · best combo ', h('b', {}, `×${r.bestCombo}`)),
        h('div', { class: 'goal' }, h('span', {}, r.goalMet ? 'Daily goal done' : `Daily goal: ${r.today} / ${DAILY_GOAL_XP} XP`), h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Daily goal progress', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': goalPct }, h('i', { style: `width:${goalPct}%` }))),
        h('p', { class: 'hint' }, `XP rewards correct answers, fewer hints, harder modes, fixing a mistake, combos of right answers and daily quests (+${QUEST_XP} each). Every 7 days in a row earns a streak freeze. Opening pages and time on the page earn nothing.`))),
    questsPanel(r),
    h('h4', {}, 'Last 14 days'), h('div', { class: 'heat', role: 'img', 'aria-label': `XP per day, last 14 days: ${r.days.map(d => d.xp).join(', ')}` }, ...r.days.map(d => h('span', { class: `heat-c h${shade(d.xp)}`, title: `${d.day}: ${d.xp} XP` }))),
    h('h4', {}, `Badges · ${r.badges.length} of ${BADGES.length}`), h('ul', { class: 'badges' }, ...BADGES.map(b => { const on = r.badges.includes(b.id); return h('li', { class: 'badge' + (on ? ' on' : ''), 'data-badge': b.id, 'data-earned': String(on), title: b.how }, h('span', { class: 'bi', 'aria-hidden': 'true' }, on ? b.icon : icon('lock', 20)), h('b', {}, b.title), h('small', {}, on ? 'Earned' : b.how)); })),
    h('h4', {}, `Simulator Workbench Badges · ${simProg.earnedBadges.length} of ${SIM_ACHIEVEMENT_BADGES.length}`), h('ul', { class: 'badges' }, ...SIM_ACHIEVEMENT_BADGES.map(b => { const on = simProg.earnedBadges.some(eb => eb.id === b.id); return h('li', { class: 'badge' + (on ? ' on' : ''), 'data-sim-badge': b.id, 'data-earned': String(on), title: b.description }, h('span', { class: 'bi', 'aria-hidden': 'true' }, on ? icon('medal', 20) : icon('lock', 20)), h('b', {}, b.title), h('small', {}, on ? 'Earned' : b.description)); })),
    h('h4', {}, `Mastery map · Class ${cls}`), h('div', { class: 'mmap', role: 'list' }, ...sum.map(c => h('a', { role: 'listitem', class: `mcell l${c.level}${c.weak ? ' weak' : ''}`, href: `#/rescue`, 'data-level': String(c.level), title: `${clauseById(c.clause)?.title ?? c.clause}: ${LEVELS[c.level]}${c.weak ? ' (needs attention)' : ''}` }, String(c.level)))),
    h('p', { class: 'hint' }, 'Each tile is one syllabus topic, from 0 (not started) to 5 (independent mastery). Hover a tile for its name; red-edged tiles need attention.'));
}

// ── Ledger Kingdom (Progress page): one island per unit, topic tiles glow at level 3+. The fog is a picture only: every link stays live. ──
export function kingdomPanel(r: Rewards, a: readonly Attempt[], s: readonly Seen[], cls: ClassLevel): HTMLElement {
  const isles = kingdomFor({ summaries: summariseClauses(labsOfClause, [...a], [...s], cls), stamps: r.stamps, cls, route: state.profile.route });
  return h('section', { class: 'panel kingdom', 'data-kingdom': String(isles.filter(i => i.lit).length), 'aria-labelledby': 'kingdom-h' },
    h('h3', { id: 'kingdom-h' }, `Ledger Kingdom · Class ${cls}`),
    h('p', { class: 'hint' }, `Each island is a syllabus unit and each tile a topic. Tiles glow from level ${GLOW_LEVEL}. Half the tiles glowing, or the chapter boss beaten, lights the next island. Every topic stays open, even in the fog.`),
    h('ol', { class: 'islands' }, ...isles.map(i => h('li', { class: 'island ' + (i.stamped ? 'stamped' : i.lit ? 'lit' : 'fog'), 'data-island': i.unitId, 'data-lit': String(i.lit), 'data-stamped': String(i.stamped) },
      h('div', { class: 'island-head' }, i.stamped ? icon('star', 18) : null, h('h4', { class: 'flush-top' }, `${i.unitId} · ${i.title}`),
        h('span', { class: 'chip' + (i.stamped ? ' solved' : '') }, i.stamped ? 'Boss beaten' : i.lit ? `${i.glowing} of ${i.tiles.length} glowing` : 'In the fog')),
      h('div', { class: 'island-tiles', role: 'list', 'aria-label': `${i.title}: ${i.glowing} of ${i.tiles.length} topics at level ${GLOW_LEVEL} or above` },
        ...i.tiles.map(t => h('a', { role: 'listitem', class: `mcell l${t.level}${t.level >= GLOW_LEVEL ? ' glow' : ''}${t.weak ? ' weak' : ''}`, href: `#/study/${t.clause}`, 'data-tile': t.clause, title: `${t.title}: ${LEVELS[t.level]}` }, String(t.level)))),
      i.fogReason ? h('p', { class: 'hint island-fog' }, i.fogReason) : null,
      h('a', { class: 'button', href: `#/boss/${i.unitId}`, 'data-island-boss': i.unitId }, i.stamped ? 'Fight the boss again' : 'Chapter boss')))));
}

// ── today's three quests: picked from the student's own history, fixed for the day ──
function questText(q: Quest): (Node | string)[] {
  if (q.id === 'weak') { const c = q.clause ? clauseById(q.clause) : undefined; return [tr(`quest.${q.why ?? 'start'}` as Key, { n: q.target }), ' ', en(c ? c.title : q.clause ?? '')]; }
  return [tr(`quest.${q.id}` as Key, { n: q.target })];
}
export function questsPanel(r: Rewards): HTMLElement {
  const done = r.quests.filter(q => q.done).length;
  return h('section', { class: 'panel quests', 'data-quests': String(done), 'aria-labelledby': 'quests-h' },
    h('div', { class: 'section-head' }, h('h3', { id: 'quests-h', class: 'flush-top' }, tr('quest.head', { done, total: r.quests.length })), h('span', { class: 'hint' }, tr('quest.each', { xp: QUEST_XP }))),
    h('ul', { class: 'quest-list' }, ...r.quests.map(q => h('li', { class: 'quest-item' + (q.done ? ' done' : ''), 'data-quest': q.id },
      h('a', { href: q.href }, h('span', { class: 'quest-check', 'aria-hidden': 'true' }, q.done ? icon('check-circle', 18) : icon('target', 18)), h('span', { class: 'quest-title' }, ...questText(q))),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': q.target, 'aria-valuenow': q.progress, 'aria-label': questText(q).map(x => (typeof x === 'string' ? x : x.textContent)).join('') }, h('i', { style: `width:${Math.floor((100 * q.progress) / q.target)}%` })),
      h('small', { class: 'hint' }, q.done ? tr('quest.done') : `${q.progress} / ${q.target}`)))),
    done === r.quests.length ? h('p', { class: 'note good' }, tr('quest.all')) : null);
}

// ── Home: today's mystery voucher (opens only after a fully-right answer) ──
export function voucherCard(r: Rewards): HTMLElement {
  const v = r.voucherToday, st = v.answered ? (v.won ? 'won' : 'used') : v.unlocked ? 'ready' : 'locked';
  return h('section', { class: 'panel voucher-card ' + st, 'data-voucher-card': st, 'aria-labelledby': 'voucher-card-h' },
    h('span', { class: 'voucher-icon' }, icon('gift', 32)),
    h('div', { class: 'run-card-text' }, h('h3', { id: 'voucher-card-h', class: 'flush-top' }, tr('voucher.t')),
      h('p', {}, st === 'won' ? tr('voucher.won', { xp: v.won }) : st === 'used' ? tr('voucher.lost') : st === 'ready' ? tr('voucher.ready') : tr('voucher.locked'))),
    h('a', { class: 'button' + (st === 'ready' ? ' primary' : ''), href: '#/voucher', 'data-voucher-link': '' }, st === 'ready' ? tr('voucher.open') : tr('voucher.see')));
}

// ── Home: the one big daily action ──
export function runCard(r: Rewards): HTMLElement {
  return h('section', { class: 'panel run-card' + (r.runToday ? ' done' : ''), 'data-run-card': r.runToday ? 'done' : 'todo', 'aria-labelledby': 'run-card-h' },
    h('div', { class: 'run-card-text' }, h('h3', { id: 'run-card-h', class: 'flush-top' }, tr('run.card.t')), h('p', {}, r.runToday ? tr('run.card.done') : tr('run.card.d'))),
    h('a', { class: 'button' + (r.runToday ? '' : ' primary'), href: '#/run', 'data-run-start': '' }, r.runToday ? tr('run.card.again') : tr('run.card.start')));
}
