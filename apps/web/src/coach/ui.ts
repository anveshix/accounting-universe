/**
 * The Accounting Coach panel (#/tutor): a chat that answers from the app's own notes at the student's level, checks that
 * level with real questions (the same marked cards as every other page), and suggests what to do next.
 * Works offline. The numbers in any question are always worked out by the engine, never by the coach.
 */
import { makeQuestion, quickCheckSet, topicStats, type PracticeItem } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { topicTitle } from '../i18n';
import { questionCard } from '../pages/run';
import { state } from '../state';
import { attempts } from '../store';
import { CoachIndex, intentOf, levelFrom, nextSteps, shape, type Level, type LevelInfo } from './engine';

const LEVEL_TEXT: Record<Level, { name: string; hi: string; line: string }> = {
  starter: { name: 'Starter', hi: 'शुरुआती', line: 'I will explain in plain words with a worked example.' },
  building: { name: 'Building', hi: 'बनता हुआ', line: 'I will give the rule and the method, then a question.' },
  confident: { name: 'Confident', hi: 'आत्मविश्वासी', line: 'I will keep it short and point out where marks are lost.' },
};
const CHIPS = ['Traditional rules of debit and credit', 'Quiz me', 'What should I study next?', 'My level', 'What is goodwill?'];

export function coachPanel(): HTMLElement {
  const index = new CoachIndex();
  let info: LevelInfo = { level: 'starter', tested: 0, total: 0, mean: null };
  let lastClause: string | undefined;
  let stats = topicStats([], state.profile.cls, state.profile.route);
  let quizSeed = (Date.now() % 9973) + 1;

  const log = h('div', { class: 'coach-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation with the coach' });
  const levelBox = h('div', { class: 'coach-level', 'data-coach-level': '' });
  const stage = h('div', { class: 'coach-stage' });

  const bubble = (who: 'me' | 'coach', ...kids: (Node | string | null)[]) => {
    const b = h('div', { class: `coach-msg coach-${who}` }, ...kids.filter((k): k is Node | string => k !== null));
    log.append(b);
    b.scrollIntoView?.({ block: 'nearest' });
    return b;
  };
  const say = (text: string) => bubble('coach', h('p', {}, text));
  const links = (steps: ReturnType<typeof nextSteps>) => h('ol', { class: 'coach-steps' }, ...steps.map(s => h('li', {}, h('a', { href: s.href }, s.label), ' — ', s.why)));

  const drawLevel = () => {
    const t = LEVEL_TEXT[info.level];
    mount(
      levelBox,
      h('span', { class: `coach-badge coach-${info.level}`, 'data-level': info.level }, `Level: ${t.name} (${t.hi})`),
      h('span', { class: 'hint' }, info.tested ? ` ${info.tested} of ${info.total} topics tried. ${t.line}` : ` No answers recorded yet. ${t.line}`),
    );
  };
  const refresh = async () => {
    stats = topicStats(await attempts(), state.profile.cls, state.profile.route);
    info = levelFrom(stats);
    drawLevel();
  };

  const questionFor = (): PracticeItem | undefined => {
    const set = quickCheckSet(state.profile.cls, state.profile.route, quizSeed++);
    return (lastClause && set.find(i => i.clause === lastClause)) || set[Math.floor(Math.random() * set.length)];
  };
  const runQuiz = (n: number) => {
    const set = quickCheckSet(state.profile.cls, state.profile.route, quizSeed++);
    const step = Math.max(1, Math.floor(set.length / n));
    const items = lastClause && n === 1 ? [questionFor()!].filter(Boolean) : Array.from({ length: Math.min(n, set.length) }, (_, i) => set[i * step]!);
    let k = 0;
    const next = () => {
      if (k >= items.length) {
        mount(stage, null);
        void refresh().then(() => {
          say(`Done. Your level now reads ${LEVEL_TEXT[info.level].name}. Here is what I suggest next:`);
          bubble('coach', links(nextSteps(stats, topicTitle)));
        });
        return;
      }
      const it = items[k++]!;
      lastClause = it.clause;
      mount(
        stage,
        h('p', { class: 'eyebrow' }, `Question ${k} of ${items.length} · ${topicTitle(it.clause)}`),
        questionCard(makeQuestion(it.skill, it.seed), 'PRACTICE', () => {
          stage.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'primary', 'data-coach-next': '', onclick: next }, k < items.length ? 'Next question' : 'See my level')));
        }),
      );
      stage.scrollIntoView?.({ block: 'nearest' });
    };
    say(n === 1 ? 'Here is one question. Take your time; hints cost a little.' : `Let me check your level with ${items.length} questions across the syllabus. No marks are lost for trying.`);
    next();
  };

  const reply = (q: string) => {
    const intent = intentOf(q);
    if (intent === 'hello') return say('Namaste! Ask me any accounting rule, or say “quiz me”. I answer from your notes and check your level with real questions.');
    if (intent === 'level') {
      say(
        `You are at ${LEVEL_TEXT[info.level].name} level${info.mean === null ? ' (no answers yet, so this is a starting guess)' : ` (about ${Math.round(info.mean * 100)}% across ${info.tested} topics)`}.`,
      );
      return bubble('coach', h('button', { type: 'button', class: 'primary', 'data-coach-check': '', onclick: () => runQuiz(5) }, 'Check my level (5 questions)'));
    }
    if (intent === 'quiz') return runQuiz(lastClause ? 1 : 5);
    if (intent === 'plan') {
      say('Based on your answers so far:');
      return bubble('coach', links(nextSteps(stats, topicTitle)));
    }
    const hits = index.search(q, 3);
    if (!hits.length) return say('I could not find that in the course. Try a syllabus word such as “goodwill”, “depreciation” or “journal”, or ask for “what should I study next”.');
    const top = hits[0]!.entry;
    lastClause = top.clause ?? lastClause;
    const a = shape(top, info.level);
    bubble(
      'coach',
      h('h4', {}, a.title),
      ...a.lines.map(l => h('p', {}, l)),
      a.hi && state.lang === 'hi' ? h('p', { lang: 'hi' }, a.hi) : a.hi ? h('details', {}, h('summary', {}, 'हिंदी में'), h('p', { lang: 'hi' }, a.hi)) : null,
      h('p', { class: 'hint' }, a.tip, ' ', h('a', { href: a.href }, 'Open the note')),
      hits.length > 1
        ? h(
            'p',
            { class: 'hint' },
            'Also see: ',
            ...hits.slice(1).flatMap((x, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'linklike', onclick: () => ask(x.entry.title) }, x.entry.title)]),
          )
        : null,
    );
  };
  const ask = (q: string) => {
    const t = q.trim();
    if (!t) return;
    bubble('me', h('p', {}, t));
    reply(t);
  };

  const input = h('input', { type: 'text', id: 'coachq', maxlength: 200, autocomplete: 'off', placeholder: 'Ask a rule, e.g. “debit and credit”, “forfeiture”, “saajhedari”…' });
  const form = h(
    'form',
    {
      class: 'coach-form',
      onsubmit: (e: Event) => {
        e.preventDefault();
        ask(input.value);
        input.value = '';
      },
    },
    h('label', { for: 'coachq', class: 'sr-only' }, 'Ask the coach'),
    input,
    h('button', { type: 'submit', class: 'primary', 'data-coach-send': '' }, 'Ask'),
  );
  const chips = h('div', { class: 'coach-chips', role: 'group', 'aria-label': 'Suggested questions' }, ...CHIPS.map(c => h('button', { type: 'button', class: 'chip-btn', onclick: () => ask(c) }, c)));

  const panel = h(
    'section',
    { class: 'panel coach', 'data-coach': '' },
    h('h3', {}, 'Accounting Coach'),
    h('p', { class: 'hint' }, 'Answers come from this app’s own notes and rule cards, shaped to your level. Figures in questions are always worked out by the accounting engine. Works offline.'),
    levelBox,
    log,
    stage,
    chips,
    form,
  );
  drawLevel();
  void refresh().then(() => {
    say(
      info.tested
        ? `Welcome back. You are at ${LEVEL_TEXT[info.level].name} level. What shall we work on?`
        : 'Hello! I am your accounting coach. Ask me any rule, or say “quiz me” so I can see what you already know.',
    );
  });
  return panel;
}
