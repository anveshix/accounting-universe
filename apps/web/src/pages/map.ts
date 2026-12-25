/** #/map — a coloured tree mind map and 15 Bloom flash cards for every syllabus topic. */
import { Machine } from '@accounting-universe/engine';
import { CLAUSES, FLASH_CARD, UNITS, flashCards, mindTree, type FlashCard, type FlashLang } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { state } from '../state';

const lang = (): FlashLang => (state.lang === 'hi' ? 'hi' : 'en');
const say = (en: string, hi: string) => (lang() === 'hi' ? hi : en);
const LEVELS: Record<FlashCard['level'], readonly [string, string]> = {
  REMEMBER: ['Remember', 'याद करना'],
  UNDERSTAND: ['Understand', 'समझना'],
  APPLY: ['Apply', 'लागू करना'],
  ANALYSE: ['Analyse', 'विश्लेषण'],
  EVALUATE: ['Evaluate', 'मूल्यांकन'],
  CREATE: ['Create', 'रचना'],
};

// Which cards this student says they know: a study aid on this device only, never marks or progress.
const KEY = 'au-flash-known';
const known = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
};
const remember = (s: Set<string>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* storage blocked: kept for this visit only */
  }
};

function index(): HTMLElement {
  const cls = state.profile.cls;
  const mine = known();
  const units = UNITS.filter(u => u.cls === cls);
  return h(
    'div',
    { class: 'mapindex' },
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, say(`Class ${cls}`, `कक्षा ${cls}`)),
      h('h2', {}, say('Mind maps and flash cards', 'माइंड मैप और फ़्लैश कार्ड')),
      h(
        'p',
        { class: 'lead' },
        say('Pick a topic. See the whole of it as a tree, then test yourself with 15 cards. Change class on Home.', 'टॉपिक चुनें। पूरा टॉपिक ट्री के रूप में देखें, फिर 15 कार्ड से खुद को जाँचें। कक्षा Home पर बदलें।'),
      ),
    ),
    ...units.map((u, i) =>
      h(
        'section',
        { class: `panel tm-unit tm-c${i % 6}` },
        h('h3', {}, u.title),
        h(
          'ul',
          { class: 'tm-topics' },
          ...CLAUSES.filter(c => c.unit === u.id).map(c => {
            const n = [...mine].filter(id => id.startsWith(c.id + ':')).length;
            return h(
              'li',
              {},
              h('a', { href: `#/map/${c.id}` }, mindTree(c.id, lang())?.root ?? c.title),
              n ? h('span', { class: 'chip' }, `${n}/15`, h('span', { class: 'sr-only' }, say(' cards known', ' कार्ड याद'))) : null,
            );
          }),
        ),
      ),
    ),
  );
}

function tree(id: string): HTMLElement {
  const t = mindTree(id, lang())!;
  return h(
    'section',
    { class: 'panel', 'aria-labelledby': 'tm-h' },
    h('h3', { id: 'tm-h' }, say('Mind map', 'माइंड मैप')),
    h(
      'div',
      { class: 'tm', 'data-mindtree': id },
      h('p', { class: 'tm-root' }, t.root),
      h(
        'ul',
        { class: 'tm-branches' },
        ...t.branches.map((b, i) =>
          h(
            'li',
            { class: `tm-c${i % 6}`, 'data-branch': b.key },
            h('details', { open: true }, h('summary', {}, b.label, ' ', h('span', { class: 'tm-count' }, String(b.leaves.length))), h('ul', {}, ...b.leaves.map(l => h('li', {}, l)))),
          ),
        ),
      ),
    ),
  );
}

function deck(id: string): HTMLElement {
  const all = flashCards(id, lang());
  const mine = known();
  const machine = new Machine(FLASH_CARD);
  let at = 0;
  const stage = h('div', {});
  const note = h('p', { class: 'hint', 'aria-live': 'polite' });
  const score = h('p', { class: 'hint', 'data-flash-score': '' });
  // one region that outlives redraws, so a screen reader hears each new question or answer
  const spoken = h('p', { class: 'sr-only', 'aria-live': 'polite', 'data-flash-spoken': '' });
  const why = 'fc-why';
  note.id = why;

  const draw = () => {
    const card: FlashCard = all[at]!;
    const back = machine.is('BACK');
    const level = say(...LEVELS[card.level]);
    mount(
      stage,
      h(
        'div',
        { class: `fc fc-${card.level.toLowerCase()}`, 'data-flash': card.id, 'data-level': card.level, 'data-side': back ? 'back' : 'front' },
        h('p', { class: 'fc-top' }, h('span', { class: 'fc-level' }, level), h('span', {}, `${at + 1} / ${all.length}`)),
        back
          ? h('div', { class: 'fc-face' }, ...card.back.map(l => h('p', {}, l)))
          : h('div', { class: 'fc-face' }, h('p', { class: 'fc-q' }, card.front), card.options ? h('ul', { class: 'fc-options' }, ...card.options.map(o => h('li', {}, o))) : null),
      ),
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'button', 'data-flash-prev': '', onclick: () => (go(at - 1), focus('data-flash-prev')) }, say('Previous', 'पिछला')),
        h('button', { type: 'button', class: 'primary', 'data-flash-flip': '', onclick: () => turn() }, back ? say('See question', 'प्रश्न देखें') : say('Show answer', 'उत्तर देखें')),
        h('button', { type: 'button', 'data-flash-next': '', onclick: () => (go(at + 1), focus('data-flash-next')) }, say('Next', 'अगला')),
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: back ? '' : 'unavailable', 'data-flash-know': '', ...(back ? {} : { 'aria-disabled': 'true', 'aria-describedby': why }), onclick: () => mark(true) },
          say('I knew it', 'मुझे आता था'),
        ),
        h(
          'button',
          { type: 'button', class: back ? '' : 'unavailable', 'data-flash-again': '', ...(back ? {} : { 'aria-disabled': 'true', 'aria-describedby': why }), onclick: () => mark(false) },
          say('Study again', 'फिर पढ़ना है'),
        ),
      ),
    );
    const n = all.filter(c => mine.has(c.id)).length;
    score.textContent = say(`You marked ${n} of ${all.length} as known on this device.`, `इस device पर आपने ${all.length} में से ${n} को याद माना है।`);
  };
  const announce = () => {
    const card = all[at]!;
    spoken.textContent = machine.is('BACK') ? card.back.join('. ') : `${at + 1} / ${all.length}. ${card.front}`;
  };
  // redraw() replaces the buttons, so put the keyboard back on the one just used
  const focus = (hook: string) => stage.querySelector<HTMLElement>(`[${hook}]`)?.focus();
  const turn = () => {
    machine.send('FLIP');
    note.textContent = '';
    draw();
    announce();
    focus('data-flash-flip');
  };
  const go = (i: number) => {
    machine.send('MOVE');
    at = (i + all.length) % all.length;
    note.textContent = '';
    draw();
    announce();
  };
  const mark = (yes: boolean) => {
    const sent = machine.send('MARK');
    if (!sent.ok) {
      note.textContent = sent.reason!;
      return;
    }
    if (yes) mine.add(all[at]!.id);
    else mine.delete(all[at]!.id);
    remember(mine);
    go(at + 1);
    focus('data-flash-flip');
  };

  const section = h('section', { class: 'panel', 'aria-labelledby': 'fc-h' }, h('h3', { id: 'fc-h' }, say('15 flash cards, Bloom order', '15 फ़्लैश कार्ड, ब्लूम के क्रम में')), stage, spoken, note, score);
  track(section, machine);
  onDispose(() => unregister(machine));
  draw();
  return section;
}

export function mapPage(id?: string): HTMLElement {
  if (!id) return index();
  const t = mindTree(id, lang());
  if (!t) return h('div', { class: 'panel' }, h('h2', {}, say('Topic not found', 'टॉपिक नहीं मिला')), h('a', { class: 'button', href: '#/map' }, say('All topics', 'सभी टॉपिक')));
  return h(
    'article',
    { class: 'mappage' },
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, say('Mind map and flash cards', 'माइंड मैप और फ़्लैश कार्ड')),
      h('h2', {}, t.root),
      h(
        'div',
        { class: 'actions no-print' },
        h('a', { class: 'button', href: `#/study/${id}` }, say('Study notes', 'अध्ययन नोट्स')),
        h('a', { class: 'button', href: '#/map' }, say('All topics', 'सभी टॉपिक')),
      ),
    ),
    deck(id),
    tree(id),
  );
}
