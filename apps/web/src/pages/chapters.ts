/**
 * Chapter studio (#/chapter …): every chapter of CBSE Accountancy 2026-27 gets a colourful mind map and 25 board-style
 * questions, plus three classroom routines common in Western schools and rare in Indian ones.
 *   #/chapter               — chapter cards for the student's class (switch to the other class)
 *   #/chapter/<id>          — the mind map; "Test me" hides the details for blank-map recall (US retrieval practice)
 *   #/chapter/<id>/quiz     — 25 questions with confidence-based marking (UCL scheme) and a calibration chart
 *   #/chapter/<id>/ticket   — exit ticket 3-2-1 (US/UK formative assessment), kept on this device
 * Content and scoring rules: packages/curriculum/src/chapters.ts and chapter-bank/. The quiz flow is the CHAPTER_QUIZ
 * state machine. Progress stays on this device. Hindi is a DRAFT.
 */
import {
  CBM_MARKS,
  CHAPTER_QUIZ,
  TICKET_MAX,
  chapterById,
  chaptersFor,
  checkTicket,
  cbmMark,
  contentOf,
  optionsOf,
  summariseQuiz,
  summariseRecall,
  type Chapter,
  type ChapterContent,
  type Confidence,
  type ExitTicket,
  type QKind,
  type QuizSummary,
  type RecallMark,
} from '@accounting-universe/curriculum';
import { Machine } from '@accounting-universe/engine';
import { h, mount, svg } from '../dom';
import { state } from '../state';
import { recordSeen } from '../store';
import { announce } from '../ui';
import { onDispose, setAvailability, track, unregister } from '../machine-dom';

const hiOn = () => state.lang === 'hi';
/** English with Hindi in brackets beside it (or the other way round on a Hindi page). */
const bi = (en: string, hi: string): (HTMLElement | string)[] =>
  hiOn() ? [h('span', { lang: 'hi' }, hi), ' ', h('span', { class: 'bi-alt', lang: 'en' }, `(${en})`)] : [en, ' ', h('span', { class: 'bi-alt', lang: 'hi' }, `(${hi})`)];
const pick = (en: string, hi: string) => (hiOn() ? hi : en);
const roman = (c: Chapter) => `${c.cls} · ${pick('Chapter', 'अध्याय')} ${c.no}`;

// ───────────────────────── storage (this device only) ─────────────────────────
const KEY = 'au-chapters-v1';
interface Run {
  readonly seed: number;
  readonly answers: { readonly choice: string; readonly conf: Confidence; readonly right: boolean }[];
}
interface ChapterSave {
  quizBest?: number;
  cbmBest?: number;
  recallBest?: number;
  ticket?: ExitTicket & { readonly t: number };
  run?: Run | undefined;
}
type Saves = Record<string, ChapterSave>;
function loadAll(): Saves {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return s && typeof s === 'object' && !Array.isArray(s) ? (s as Saves) : {};
  } catch {
    return {};
  }
}
function saveOne(id: string, patch: Partial<ChapterSave>): void {
  const all = loadAll();
  all[id] = { ...all[id], ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: progress is simply not kept */
  }
}
const savedOf = (id: string): ChapterSave => loadAll()[id] ?? {};

// ───────────────────────── labels ─────────────────────────
export const KIND_LABEL: Readonly<Record<QKind, readonly [string, string]>> = {
  MCQ: ['Multiple choice', 'बहुविकल्पीय'],
  AR: ['Assertion–Reason', 'अभिकथन–कारण'],
  CASE: ['Case based', 'केस आधारित'],
  NUM: ['Numerical', 'आंकिक'],
  TF: ['True or false', 'सही या गलत'],
};
const LEVEL_LABEL = { RU: ['Remember & understand', 'स्मरण व बोध'], AP: ['Apply', 'अनुप्रयोग'], AEC: ['Analyse & evaluate', 'विश्लेषण व मूल्यांकन'] } as const;
export const CONF_LABEL: Readonly<Record<Confidence, readonly [string, string]>> = { 3: ['Sure', 'पक्का'], 2: ['Think so', 'शायद'], 1: ['Guessing', 'अंदाज़ा'] };
const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Where a Western idea comes from, shown on the page so teachers know it is an innovation, not the board pattern. */
function ideaNote(en: string, hi: string): HTMLElement {
  return h('p', { class: 'chapter-idea', 'data-idea': '' }, h('b', {}, pick('New idea', 'नवाचार')), ' ', pick(en, hi));
}

// ───────────────────────── page entry ─────────────────────────
export function chaptersPage(rest: readonly string[] = []): HTMLElement {
  const [id, tab] = rest;
  if (!id || id === 'XI' || id === 'XII') return chapterList(rest);
  const c = chapterById(id);
  const k = c && contentOf(c.id);
  if (!c || !k) return h('div', { class: 'panel' }, h('h2', {}, ...bi('Chapter not found', 'अध्याय नहीं मिला')), h('a', { href: '#/chapter' }, ...bi('All chapters', 'सभी अध्याय')));
  const which: 'map' | 'quiz' | 'ticket' = tab === 'quiz' || tab === 'ticket' ? tab : 'map';
  const root = h('div', { class: 'chapter-studio', 'data-chapter': c.id, 'data-chapter-tab': which });
  const tabBtn = (t: typeof which, en: string, hi: string) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        'aria-selected': String(which === t),
        'data-chapter-tabbtn': t,
        onclick: () => {
          location.hash = t === 'map' ? `#/chapter/${c.id}` : `#/chapter/${c.id}/${t}`;
        },
      },
      // Tabs, eyebrows and section labels speak the page's language (UX audit 2026-11, P2). The Hindi-in-brackets
      // pairs stay where a *term* is being taught — the chapter title, the idea line, the mind-map words.
      pick(en, hi),
    );
  const body = h('div', {});
  mount(
    root,
    h(
      'header',
      { class: 'labhead chapter-head', 'data-cls': c.cls },
      h('p', { class: 'eyebrow' }, h('a', { href: '#/chapter' }, pick('Chapter studio', 'अध्याय स्टूडियो')), ' · ', roman(c)),
      h('h2', {}, ...bi(c.en, c.hi)),
    ),
    h(
      'div',
      { class: 'tabs', role: 'tablist', 'aria-label': pick('Chapter sections', 'अध्याय के भाग') },
      tabBtn('map', 'Mind map', 'माइंड मैप'),
      tabBtn('quiz', '25 questions', '25 प्रश्न'),
      tabBtn('ticket', 'Exit ticket', 'निकास पर्ची'),
    ),
    body,
  );
  if (which === 'quiz') quizView(body, c, k);
  else if (which === 'ticket') ticketView(body, c);
  else mapView(body, c, k);
  void recordSeen({ lab: `chapter-${c.id}`, tab: which === 'quiz' ? 'try' : 'learn', t: Date.now() });
  return root;
}

// ───────────────────────── chapter list ─────────────────────────
function chapterList(rest: readonly string[]): HTMLElement {
  const cls = rest[0] === 'XI' || rest[0] === 'XII' ? rest[0] : state.profile.cls;
  const list = chaptersFor(cls, state.profile.route);
  const all = loadAll();
  const other = cls === 'XI' ? 'XII' : 'XI';
  return h(
    'div',
    { class: 'chapter-studio chapter-list-page', 'data-chapter-list': cls },
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, ...bi(`Class ${cls} · every chapter`, `कक्षा ${cls} · हर अध्याय`)),
      h('h2', {}, ...bi('Chapter studio', 'अध्याय स्टूडियो')),
      h(
        'p',
        { class: 'lead' },
        ...bi(
          'A colourful mind map and 25 board-style questions for each chapter, with three study routines from schools in the UK and USA: say how sure you are, recall the blank map, and write an exit ticket.',
          'हर अध्याय के लिए रंगीन माइंड मैप और बोर्ड जैसे 25 प्रश्न, साथ में ब्रिटेन और अमेरिका के स्कूलों की तीन अध्ययन विधियाँ: बताइए आप कितने निश्चित हैं, खाली मैप से याद कीजिए, और निकास पर्ची लिखिए।',
        ),
      ),
      h('a', { class: 'button small', href: `#/chapter/${other}`, 'data-chapter-switch': other }, ...bi(`Show Class ${other}`, `कक्षा ${other} देखें`)),
    ),
    h(
      'ol',
      { class: 'chapter-cards' },
      ...list.map((c, i) => {
        const s = all[c.id] ?? {};
        const chip = (label: string, done: boolean, attr: string) => h('span', { class: 'chapter-chip' + (done ? ' done' : ''), [attr]: '' }, label);
        return h(
          'li',
          { class: `chapter-card mm-c${i % 6}` },
          h(
            'a',
            { href: `#/chapter/${c.id}`, 'data-chapter-card': c.id },
            h('span', { class: 'chapter-no' }, String(c.no)),
            h('span', { class: 'chapter-titles' }, h('b', {}, hiOn() ? c.hi : c.en), h('span', { class: 'bi-alt', lang: hiOn() ? 'en' : 'hi' }, hiOn() ? c.en : c.hi)),
            h(
              'span',
              { class: 'chapter-chips' },
              chip(s.quizBest !== undefined ? `${s.quizBest}/25` : pick('Quiz', 'क्विज़'), s.quizBest !== undefined, 'data-chip-quiz'),
              chip(s.recallBest !== undefined ? `${pick('Recall', 'स्मरण')} ${s.recallBest}%` : pick('Recall', 'स्मरण'), s.recallBest !== undefined, 'data-chip-recall'),
              chip(pick('Ticket', 'पर्ची'), !!s.ticket, 'data-chip-ticket'),
            ),
          ),
        );
      }),
    ),
  );
}

// ───────────────────────── mind map ─────────────────────────
const VB_W = 1240,
  CX = VB_W / 2,
  LEAF_H = 48,
  LEAF_GAP = 10,
  BRANCH_GAP = 26;

/** Branches alternate right and left so both sides stay balanced; leaves stack outward from their branch. */
export function mindMapSvg(c: Chapter, k: ChapterContent): SVGElement {
  const right = k.branches.map((_, i) => i).filter(i => i % 2 === 0),
    left = k.branches.map((_, i) => i).filter(i => i % 2 === 1);
  const sideH = (ids: number[]) => ids.reduce((t, i) => t + k.branches[i]!.leaves.length * (LEAF_H + LEAF_GAP) - LEAF_GAP, 0) + BRANCH_GAP * Math.max(0, ids.length - 1);
  const H = Math.max(sideH(right), sideH(left), 160) + 60,
    CY = H / 2;
  const g = svg('g', {});
  const root = svg('svg', { viewBox: `0 0 ${VB_W} ${H}`, class: 'mindmap-svg', role: 'img', 'aria-label': `${c.en} (${c.hi}): ${pick('mind map', 'माइंड मैप')}`, 'data-mindmap': c.id }, g);
  const text = (x: number, y: number, s: string, cls: string, anchor = 'middle') => svg('text', { x, y, class: cls, 'text-anchor': anchor, 'dominant-baseline': 'middle' }, s);
  const place = (ids: number[], dir: 1 | -1) => {
    let y = CY - sideH(ids) / 2;
    for (const i of ids) {
      const b = k.branches[i]!;
      const blockH = b.leaves.length * (LEAF_H + LEAF_GAP) - LEAF_GAP;
      const by = y + blockH / 2;
      const bx = CX + dir * 260; // branch centre
      const lx = CX + dir * 492; // leaf centre
      const grp = svg('g', { class: `mm-branch mm-c${i % 6}`, 'data-branch': i });
      grp.appendChild(svg('path', { class: 'mm-link mm-link-main', d: `M ${CX + dir * 100} ${CY} C ${CX + dir * 140} ${CY}, ${bx - dir * 150} ${by}, ${bx - dir * 100} ${by}` }));
      b.leaves.forEach((l, j) => {
        const ly = y + j * (LEAF_H + LEAF_GAP) + LEAF_H / 2;
        grp.appendChild(svg('path', { class: 'mm-link', d: `M ${bx + dir * 100} ${by} C ${bx + dir * 125} ${by}, ${lx - dir * 140} ${ly}, ${lx - dir * 115} ${ly}` }));
        grp.appendChild(svg('rect', { class: 'mm-leaf', x: lx - 115, y: ly - LEAF_H / 2, width: 230, height: LEAF_H, rx: 12 }));
        grp.appendChild(text(lx, l.hi ? ly - 9 : ly, l.en, 'mm-leaf-en'));
        if (l.hi) grp.appendChild(text(lx, ly + 11, l.hi, 'mm-leaf-hi'));
      });
      grp.appendChild(svg('rect', { class: 'mm-node', x: bx - 100, y: by - 30, width: 200, height: 60, rx: 16 }));
      grp.appendChild(text(bx, by - 10, b.en, 'mm-node-en'));
      grp.appendChild(text(bx, by + 13, b.hi, 'mm-node-hi'));
      g.appendChild(grp);
      y += blockH + BRANCH_GAP;
    }
  };
  place(right, 1);
  place(left, -1);
  g.appendChild(svg('rect', { class: 'mm-root', x: CX - 100, y: CY - 46, width: 200, height: 92, rx: 46 }));
  const words = c.en.split(' ');
  const half = Math.ceil(words.length / 2);
  const lines = c.en.length > 22 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [c.en];
  lines.forEach((ln, i) => g.appendChild(text(CX, CY - 14 - (lines.length - 1) * 9 + i * 19, ln, 'mm-root-en')));
  g.appendChild(text(CX, CY + 24, c.hi.length > 24 ? c.hi.slice(0, 23) + '…' : c.hi, 'mm-root-hi'));
  return root;
}

/** The same map as colourful cards: readable on a phone, and the board for blank-map recall. */
function mapCards(k: ChapterContent, recall: Record<string, RecallMark> | null, onMark?: (key: string, m: RecallMark) => void): HTMLElement {
  return h(
    'ol',
    { class: 'mm-cards' + (recall ? ' recalling' : '') },
    ...k.branches.map((b, i) =>
      h(
        'li',
        { class: `mm-card mm-c${i % 6}`, 'data-branch': i },
        h('h4', {}, b.en, ' ', h('span', { class: 'bi-alt', lang: 'hi' }, b.hi)),
        h(
          'ul',
          {},
          ...b.leaves.map((l, j) => {
            const key = `${i}.${j}`;
            const words = h('span', { class: 'mm-leaf-words' }, l.en, l.hi ? h('span', { class: 'bi-alt', lang: 'hi' }, ` (${l.hi})`) : null);
            if (!recall) return h('li', {}, words);
            const mark = recall[key];
            if (mark) return h('li', { 'data-leaf': key, 'data-mark': mark }, words, h('span', { class: 'mm-mark' }, mark === 'recalled' ? '✓' : '✗'));
            const li = h('li', { 'data-leaf': key, 'data-mark': 'hidden' });
            const reveal = h(
              'button',
              {
                type: 'button',
                class: 'mm-reveal',
                'data-reveal': key,
                onclick: () => {
                  mount(
                    li,
                    words,
                    h(
                      'span',
                      { class: 'mm-judge' },
                      h('button', { type: 'button', class: 'small good-btn', 'data-recalled': key, onclick: () => onMark?.(key, 'recalled') }, ...bi('I had it', 'याद था')),
                      h('button', { type: 'button', class: 'small bad-btn', 'data-missed': key, onclick: () => onMark?.(key, 'missed') }, ...bi('Missed', 'भूल गया')),
                    ),
                  );
                  li.setAttribute('data-mark', 'shown');
                },
              },
              pick('Recall, then tap to check', 'याद करें, फिर देखें'),
            );
            li.appendChild(reveal);
            return li;
          }),
        ),
      ),
    ),
  );
}

function mapView(body: HTMLElement, c: Chapter, k: ChapterContent): void {
  let recall: Record<string, RecallMark> | null = null;
  const area = h('div', { class: 'mm-area' });
  const out = h('div', { 'aria-live': 'polite' });
  const draw = () => {
    if (!recall) {
      mount(
        area,
        h('div', { class: 'mm-scroll' }, mindMapSvg(c, k)),
        h('div', { class: 'mm-phone-only' }, mapCards(k, null)),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'primary',
              'data-recall-start': '',
              onclick: () => {
                recall = {};
                draw();
              },
            },
            ...bi('Test me: blank map', 'मेरी परीक्षा: खाली मैप'),
          ),
          h('a', { class: 'button', href: `#/chapter/${c.id}/quiz` }, ...bi('Start the 25 questions', '25 प्रश्न शुरू करें')),
        ),
        ideaNote(
          'Blank-map recall comes from retrieval-practice research in US classrooms: pulling an idea out of memory fixes it better than reading it again.',
          'खाली मैप से स्मरण अमेरिकी कक्षाओं के पुनर्प्राप्ति-अभ्यास शोध से आया है: किसी बात को स्मृति से निकालना, दोबारा पढ़ने से बेहतर याद कराता है।',
        ),
      );
      mount(out);
      return;
    }
    const sum = summariseRecall(k, recall);
    mount(
      area,
      h(
        'p',
        { class: 'note', 'data-recall-help': '' },
        ...bi('Say each hidden point to yourself first, then reveal it and mark yourself honestly.', 'हर छिपे बिंदु को पहले मन में बोलिए, फिर खोलकर ईमानदारी से अंक दीजिए।'),
      ),
      mapCards(k, recall, (key, m) => {
        recall![key] = m;
        draw();
      }),
    );
    if (sum.done) {
      const pct = Math.round((sum.recalled / sum.total) * 100);
      const prev = savedOf(c.id).recallBest;
      if (prev === undefined || pct > prev) saveOne(c.id, { recallBest: pct });
      mount(
        out,
        h(
          'div',
          { class: 'panel recall-result', 'data-recall-result': pct },
          h('h3', {}, ...bi(`You recalled ${sum.recalled} of ${sum.total} (${pct}%)`, `आपने ${sum.total} में से ${sum.recalled} याद किए (${pct}%)`)),
          sum.weakBranches.length
            ? h('p', {}, pick('Re-read these branches first: ', 'पहले ये शाखाएँ दोबारा पढ़िए: '), sum.weakBranches.map(i => `${k.branches[i]!.en} (${k.branches[i]!.hi})`).join(', '))
            : h('p', {}, ...bi('Every point recalled. Try the 25 questions next.', 'हर बिंदु याद रहा। अब 25 प्रश्न हल कीजिए।')),
          h(
            'div',
            { class: 'actions' },
            h(
              'button',
              {
                type: 'button',
                'data-recall-again': '',
                onclick: () => {
                  recall = {};
                  draw();
                },
              },
              ...bi('Try again', 'फिर से'),
            ),
            h(
              'button',
              {
                type: 'button',
                onclick: () => {
                  recall = null;
                  draw();
                },
              },
              ...bi('Show the full map', 'पूरा मैप देखें'),
            ),
          ),
        ),
      );
      announce(pick(`Recalled ${sum.recalled} of ${sum.total}`, `${sum.total} में से ${sum.recalled} याद`));
    } else mount(out, h('p', { class: 'muted-line', 'data-recall-progress': '' }, pick(`${sum.marked} of ${sum.total} checked`, `${sum.total} में से ${sum.marked} जाँचे`)));
  };
  mount(body, area, out);
  draw();
}

// ───────────────────────── quiz with confidence-based marking ─────────────────────────
function quizView(body: HTMLElement, c: Chapter, k: ChapterContent): void {
  const qs = k.questions;
  let run: Run = savedOf(c.id).run ?? { seed: 1 + Math.floor(Math.random() * 999_999), answers: [] };
  if (run.answers.length > qs.length) run = { seed: run.seed, answers: [] };
  let i = Math.min(run.answers.length, qs.length - 1);
  let choice: string | null = null;
  const m = new Machine(CHAPTER_QUIZ, { chosen: false, last: false });
  const stage = h('section', { class: 'quiz-stage' });
  const unsub = track(stage, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  const msg = h('p', { class: 'note warn', role: 'alert', hidden: true, 'data-quiz-refusal': '' });
  const refuse = (reason: string | undefined) => {
    msg.hidden = false;
    const hi: Record<string, string> = { 'Pick an option first, then say how sure you are.': 'पहले एक विकल्प चुनिए, फिर बताइए आप कितने निश्चित हैं।' };
    msg.textContent = (hiOn() && reason && hi[reason]) || (reason ?? '');
  };
  const persist = () => saveOne(c.id, { run });

  const finish = () => {
    const sum = summariseQuiz(run.answers.map(a => ({ right: a.right, conf: a.conf })));
    const prev = savedOf(c.id);
    saveOne(c.id, {
      quizBest: Math.max(prev.quizBest ?? 0, sum.right),
      cbmBest: Math.max(prev.cbmBest ?? -Infinity, sum.cbm),
      run: undefined,
    });
    drawResults(sum);
  };

  const drawResults = (sum: QuizSummary) => {
    const wrongSure = run.answers.map((a, n) => ({ a, q: qs[n]! })).filter(x => x.a.conf === 3 && !x.a.right);
    const verdict: Record<QuizSummary['verdict'], readonly [string, string]> = {
      'well-calibrated': ['Well calibrated: when you said "sure" you were right. Trust your sure answers.', 'संतुलित आत्मविश्वास: जब आपने "पक्का" कहा, आप सही थे।'],
      'over-confident': ['Over-confident: some "sure" answers were wrong. Those are hidden gaps; revise them first.', 'अति-आत्मविश्वास: कुछ "पक्के" उत्तर गलत थे। ये छिपी कमियाँ हैं; पहले इन्हें दोहराइए।'],
      'under-confident': ['Under-confident: you know more than you think. Say "sure" when you can explain why.', 'कम आत्मविश्वास: आप जितना सोचते हैं उससे अधिक जानते हैं।'],
      'too-few': ['Answer a few more questions to see your calibration.', 'संतुलन देखने के लिए कुछ और प्रश्न हल कीजिए।'],
    };
    mount(
      stage,
      h(
        'div',
        { class: 'panel quiz-results', 'data-quiz-results': '' },
        h(
          'div',
          { class: 'quiz-scores' },
          h('div', { class: 'quiz-score', 'data-score': sum.right }, h('b', {}, `${sum.right}/${sum.answered}`), h('span', {}, ...bi('Correct', 'सही'))),
          h('div', { class: 'quiz-score cbm', 'data-cbm': sum.cbm }, h('b', {}, `${sum.cbm}/${sum.cbmMax}`), h('span', {}, ...bi('Confidence marks', 'आत्मविश्वास अंक'))),
          h('div', { class: 'quiz-score warn', 'data-confident-wrong': sum.confidentWrong }, h('b', {}, String(sum.confidentWrong)), h('span', {}, ...bi('Sure but wrong', 'पक्का पर गलत'))),
        ),
        h('h3', {}, ...bi('How well did your confidence match your answers?', 'आपका आत्मविश्वास उत्तरों से कितना मेल खाया?')),
        h(
          'div',
          { class: 'calib', role: 'img', 'aria-label': sum.calibration.map(x => `${CONF_LABEL[x.conf][0]}: ${x.n ? Math.round(x.accuracy! * 100) + '%' : '—'}`).join(', '), 'data-calibration': '' },
          ...[...sum.calibration]
            .reverse()
            .map(x =>
              h(
                'div',
                { class: `calib-row conf-${x.conf}` },
                h('span', { class: 'calib-label' }, ...bi(CONF_LABEL[x.conf][0], CONF_LABEL[x.conf][1])),
                h('span', { class: 'calib-bar' }, h('span', { class: 'calib-fill', style: `width:${x.n ? Math.round(x.accuracy! * 100) : 0}%` })),
                h('span', { class: 'calib-num' }, x.n ? `${x.right}/${x.n} · ${Math.round(x.accuracy! * 100)}%` : '—'),
              ),
            ),
        ),
        h('p', { class: `note ${sum.verdict === 'over-confident' ? 'warn' : 'good'}`, 'data-verdict': sum.verdict }, pick(verdict[sum.verdict][0], verdict[sum.verdict][1])),
        wrongSure.length
          ? h(
              'details',
              { open: true, class: 'quiz-gaps' },
              h('summary', {}, ...bi('Revise these first (you were sure, but wrong)', 'पहले इन्हें दोहराइए (आप निश्चित थे, पर गलत)')),
              h('ol', {}, ...wrongSure.map(x => h('li', {}, h('p', { class: 'q-text' }, x.q.q), h('p', {}, h('b', {}, pick('Answer: ', 'उत्तर: ')), x.q.a), h('p', { class: 'muted-line' }, x.q.why)))),
            )
          : null,
        ideaNote(
          'Confidence-based marking is used at University College London: a confident mistake costs most, because it is the mistake a student never goes back to.',
          'आत्मविश्वास-आधारित अंकन यूनिवर्सिटी कॉलेज लंदन में प्रयोग होता है: आत्मविश्वासी गलती सबसे महँगी है, क्योंकि उसे छात्र कभी दोबारा नहीं देखता।',
        ),
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'primary',
              'data-quiz-again': '',
              onclick: () => {
                const r = m.send('AGAIN');
                if (!r.ok) return refuse(r.reason);
                run = { seed: 1 + Math.floor(Math.random() * 999_999), answers: [] };
                i = 0;
                persist();
                drawQuestion();
              },
            },
            ...bi('Try again (new order)', 'फिर से (नया क्रम)'),
          ),
          h('a', { class: 'button', href: `#/chapter/${c.id}/ticket` }, ...bi('Write the exit ticket', 'निकास पर्ची लिखें')),
        ),
      ),
    );
    announce(pick(`Score ${sum.right} of ${sum.answered}`, `${sum.answered} में से ${sum.right}`));
  };

  const drawQuestion = () => {
    const q = qs[i]!;
    choice = null;
    m.ctx.chosen = false;
    m.ctx.last = i === qs.length - 1;
    msg.hidden = true;
    const opts = optionsOf(q, run.seed + i * 7919);
    const name = `q-${c.id}-${i}`;
    const confRow = h('div', { class: 'conf-row', role: 'group', 'aria-label': pick('Check: how sure are you?', 'जाँचें: आप कितने निश्चित हैं?') });
    const setAvail = () => {
      for (const b of confRow.querySelectorAll('button')) setAvailability(b, m.why('CHECK'));
    };
    const optList = h(
      'div',
      { class: 'q-options', role: 'radiogroup', 'aria-label': pick('Options', 'विकल्प') },
      ...opts.map((o, n) =>
        h(
          'label',
          { class: 'q-option', 'data-option': n },
          h('input', {
            type: 'radio',
            name,
            value: o,
            onchange: () => {
              choice = o;
              m.ctx.chosen = true;
              msg.hidden = true;
              setAvail();
            },
          }),
          h('span', { class: 'q-letter' }, String.fromCharCode(65 + n)),
          h('span', { class: 'q-option-text' }, o),
        ),
      ),
    );
    const feedback = h('div', { 'aria-live': 'polite' });
    for (const conf of [3, 2, 1] as Confidence[]) {
      const [r, w] = CBM_MARKS[conf];
      confRow.appendChild(
        h(
          'button',
          {
            type: 'button',
            class: `conf-btn conf-${conf}`,
            'data-conf': conf,
            onclick: () => {
              const res = m.send('CHECK');
              if (!res.ok) return refuse(res.reason);
              const right = choice === q.a;
              run = { seed: run.seed, answers: [...run.answers, { choice: choice!, conf, right }] };
              persist();
              for (const el of stage.querySelectorAll('input, .conf-btn')) (el as HTMLInputElement).disabled = true;
              for (const lab of optList.querySelectorAll('label')) {
                const v = (lab.querySelector('input') as HTMLInputElement).value;
                if (v === q.a) lab.classList.add('is-right');
                else if (v === choice) lab.classList.add('is-wrong');
              }
              const mark = cbmMark(right, conf);
              mount(
                feedback,
                h(
                  'div',
                  { class: `note ${right ? 'good' : 'bad'} q-feedback`, 'data-result': right ? 'right' : 'wrong' },
                  h(
                    'p',
                    {},
                    h('b', {}, right ? pick('Right!', 'सही!') : pick('Not this time.', 'इस बार नहीं।')),
                    ' ',
                    pick(`${CONF_LABEL[conf][0]}: ${sgn(mark)} marks.`, `${CONF_LABEL[conf][1]}: ${sgn(mark)} अंक।`),
                  ),
                  right ? null : h('p', {}, h('b', {}, pick('Answer: ', 'उत्तर: ')), q.a),
                  h('p', {}, q.why),
                ),
                h(
                  'div',
                  { class: 'actions' },
                  m.ctx.last
                    ? h(
                        'button',
                        {
                          type: 'button',
                          class: 'primary',
                          'data-quiz-finish': '',
                          onclick: () => {
                            const r2 = m.send('FINISH');
                            if (!r2.ok) return refuse(r2.reason);
                            finish();
                          },
                        },
                        ...bi('See my results', 'मेरा परिणाम देखें'),
                      )
                    : h(
                        'button',
                        {
                          type: 'button',
                          class: 'primary',
                          'data-quiz-next': '',
                          onclick: () => {
                            const r2 = m.send('NEXT');
                            if (!r2.ok) return refuse(r2.reason);
                            i++;
                            drawQuestion();
                          },
                        },
                        ...bi('Next question', 'अगला प्रश्न'),
                      ),
                ),
              );
              (feedback.querySelector('button') as HTMLButtonElement | null)?.focus();
            },
          },
          h('b', {}, ...bi(CONF_LABEL[conf][0], CONF_LABEL[conf][1])),
          h('span', { class: 'conf-marks' }, `${sgn(r)} / ${sgn(w)}`),
        ),
      );
    }
    setAvail();
    const score = run.answers.filter(a => a.right).length;
    mount(
      stage,
      h(
        'div',
        { class: 'quiz-top' },
        h('span', { class: 'quiz-count', 'data-quiz-count': i + 1 }, pick(`Question ${i + 1} of ${qs.length}`, `प्रश्न ${i + 1} / ${qs.length}`)),
        h('span', { class: 'quiz-progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': qs.length, 'aria-valuenow': i }, h('span', { style: `width:${(i / qs.length) * 100}%` })),
        h('span', { class: 'quiz-running' }, pick(`${score} right so far`, `अब तक ${score} सही`)),
      ),
      h(
        'article',
        { class: `q-card kind-${q.kind}`, 'data-kind': q.kind, 'data-lv': q.lv },
        h(
          'p',
          { class: 'q-chips' },
          h('span', { class: `q-kind kind-${q.kind}` }, ...bi(KIND_LABEL[q.kind][0], KIND_LABEL[q.kind][1])),
          h('span', { class: `q-lv lv-${q.lv}` }, pick(LEVEL_LABEL[q.lv][0], LEVEL_LABEL[q.lv][1])),
        ),
        h('p', { class: 'q-text', 'data-q-text': '' }, q.q),
        optList,
        h('p', { class: 'conf-ask' }, ...bi('Check it: how sure are you?', 'जाँचें: आप कितने निश्चित हैं?')),
        confRow,
        msg,
        feedback,
      ),
      i === 0
        ? ideaNote(
            'Confidence-based marking (UCL, London): Sure gives +3 if right but −6 if wrong; Think so +2/−2; Guessing +1/0. Be honest about what you know.',
            'आत्मविश्वास-आधारित अंकन (UCL, लंदन): पक्का सही +3, गलत −6; शायद +2/−2; अंदाज़ा +1/0। जो जानते हैं, उसके बारे में ईमानदार रहिए।',
          )
        : null,
    );
  };

  mount(body, stage);
  if (run.answers.length >= qs.length) {
    // a finished run that was not closed (tab closed on the results page): show its results
    m.ctx.chosen = true;
    m.ctx.last = true;
    m.send('CHECK');
    m.send('FINISH');
    finish();
  } else drawQuestion();
}

// ───────────────────────── exit ticket 3-2-1 ─────────────────────────
function ticketView(body: HTMLElement, c: Chapter): void {
  const saved = savedOf(c.id).ticket;
  const field = (key: string, value: string, label: string) =>
    h('label', { class: 'ticket-field' }, h('span', {}, label), h('textarea', { rows: 2, maxlength: TICKET_MAX + 20, 'data-ticket': key }, value));
  const form = h(
    'form',
    { class: 'panel ticket', 'data-ticket-form': '' },
    h('fieldset', { class: 'ticket-3' }, h('legend', {}, h('b', {}, '3 '), ...bi('things I learnt', 'बातें जो मैंने सीखीं')), ...[0, 1, 2].map(n => field(`l${n}`, saved?.learnt[n] ?? '', `${n + 1}.`))),
    h(
      'fieldset',
      { class: 'ticket-2' },
      h('legend', {}, h('b', {}, '2 '), ...bi('questions I still have, or links to other chapters', 'प्रश्न जो अभी बाकी हैं, या दूसरे अध्यायों से संबंध')),
      ...[0, 1].map(n => field(`q${n}`, saved?.questions[n] ?? '', `${n + 1}.`)),
    ),
    h(
      'fieldset',
      { class: 'ticket-1' },
      h('legend', {}, h('b', {}, '1 '), ...bi('muddiest point (what is still unclear)', 'सबसे उलझा हुआ बिंदु (जो अभी स्पष्ट नहीं)')),
      field('m', saved?.muddiest ?? '', '1.'),
    ),
  );
  const out = h('div', { 'aria-live': 'polite' });
  const read = (): ExitTicket => {
    const v = (k: string) => (form.querySelector(`[data-ticket="${k}"]`) as HTMLTextAreaElement).value;
    return { learnt: [v('l0'), v('l1'), v('l2')], questions: [v('q0'), v('q1')], muddiest: v('m') };
  };
  const asText = (t: ExitTicket) =>
    [
      `${c.cls} · Ch ${c.no} ${c.en} — Exit ticket 3-2-1`,
      ...t.learnt.map((x, n) => `Learnt ${n + 1}: ${x.trim()}`),
      ...t.questions.map((x, n) => `Question ${n + 1}: ${x.trim()}`),
      `Muddiest point: ${t.muddiest.trim()}`,
    ].join('\n');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const t = read();
    const bad = checkTicket(t);
    if (bad) {
      mount(out, h('p', { class: 'note warn', role: 'alert', 'data-ticket-refusal': '' }, pick(bad.en, bad.hi)));
      return;
    }
    saveOne(c.id, { ticket: { ...t, t: Date.now() } });
    const copy = h(
      'button',
      {
        type: 'button',
        'data-ticket-copy': '',
        onclick: () => {
          void navigator.clipboard?.writeText(asText(t)).then(
            () => announce(pick('Copied', 'कॉपी हो गया')),
            () => undefined,
          );
        },
      },
      ...bi('Copy for my teacher', 'शिक्षक के लिए कॉपी करें'),
    );
    mount(
      out,
      h(
        'div',
        { class: 'note good', 'data-ticket-saved': '' },
        h('p', {}, ...bi('Saved on this device. Show it to your teacher, or copy it into your class group.', 'इस उपकरण पर सहेजा गया। शिक्षक को दिखाइए या कक्षा समूह में कॉपी कीजिए।')),
        h(
          'p',
          {},
          ...bi('Your muddiest point is your next study target.', 'आपका सबसे उलझा बिंदु ही आपका अगला अध्ययन लक्ष्य है।'),
          ' ',
          h('a', { href: `#/chapter/${c.id}` }, ...bi('Back to the map', 'मैप पर वापस')),
        ),
        copy,
      ),
    );
    announce(pick('Exit ticket saved', 'निकास पर्ची सहेजी गई'));
  });
  form.appendChild(h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-ticket-save': '' }, ...bi('Save my exit ticket', 'पर्ची सहेजें'))));
  mount(
    body,
    h(
      'p',
      { class: 'lead' },
      ...bi(
        'Before you close the chapter, write 3 things you learnt, 2 questions or links, and the 1 point that is still muddy.',
        'अध्याय बंद करने से पहले 3 सीखी बातें, 2 प्रश्न या संबंध, और 1 उलझा हुआ बिंदु लिखिए।',
      ),
    ),
    saved
      ? h('p', { class: 'muted-line', 'data-ticket-last': '' }, pick(`Last saved ${new Date(saved.t).toLocaleDateString('en-IN')}`, `पिछली बार सहेजा: ${new Date(saved.t).toLocaleDateString('hi-IN')}`))
      : null,
    form,
    out,
    ideaNote(
      'The 3-2-1 exit ticket is a daily routine in many US and UK classrooms: the teacher reads the muddiest points and starts the next lesson from them.',
      '3-2-1 निकास पर्ची अमेरिका और ब्रिटेन की कई कक्षाओं की दैनिक दिनचर्या है: शिक्षक उलझे बिंदु पढ़कर अगला पाठ वहीं से शुरू करते हैं।',
    ),
  );
}
