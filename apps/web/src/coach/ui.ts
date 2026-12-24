/**
 * The guide's chat (used inline on #/tutor and inside the floating Luca Pacioli widget).
 * Answers from the app's own notes at the student's level, in English or Hindi; finds pages ("where is…", "… kahan hai");
 * checks the level with real marked questions; suggests what to do next. Works offline. Figures in questions are always
 * worked out by the accounting engine, never by the guide.
 */
import { Machine } from '@accounting-universe/engine';
import { TUTOR_MIC, UNSURE_MESSAGE, askTutor, makeQuestion, quickCheckSet, reportLink, topicStats, type BotReply, type PracticeItem } from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { topicTitle } from '../i18n';
import { onDispose, track, unregister } from '../machine-dom';
import { questionCard } from '../pages/run';
import { state } from '../state';
import { attempts } from '../store';
import { CoachIndex, intentOf, levelFrom, nextSteps, shape, type Lang, type Level, type LevelInfo } from './engine';
import { GUIDE_NAME, WHO } from './persona';
import { findPlaces, PLACES, type Place } from './sitemap';
import { speechApi, type Recognition } from './speech';

/** Where "report this to the developer" mail goes; set at build time (repository variable DEVELOPER_EMAIL). */
const DEVELOPER_EMAIL: string = (import.meta.env.VITE_DEVELOPER_EMAIL as string | undefined) ?? '';

export const LANG_KEY = 'au-guide-lang';
export const storedGuideLang = (): Lang => {
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === 'en' || v === 'hi') return v;
  } catch {
    /* storage blocked */
  }
  return state.lang;
};

const LEVEL_TEXT: Record<Level, { name: string; hi: string; line: { en: string; hi: string } }> = {
  starter: { name: 'Starter', hi: 'शुरुआती', line: { en: 'I will explain in plain words with a worked example.', hi: 'मैं सरल शब्दों और उदाहरण से समझाऊँगा।' } },
  building: { name: 'Building', hi: 'बनता हुआ', line: { en: 'I will give the rule and the method, then a question.', hi: 'मैं नियम और तरीका बताऊँगा, फिर एक प्रश्न दूँगा।' } },
  confident: { name: 'Confident', hi: 'आत्मविश्वासी', line: { en: 'I will keep it short and point out where marks are lost.', hi: 'मैं संक्षेप में बताऊँगा कि अंक कहाँ कटते हैं।' } },
};
const CHIPS: readonly { en: string; hi: string }[] = [
  { en: 'Traditional rules of debit and credit', hi: 'नाम-जमा के पारंपरिक नियम' },
  { en: 'Modern rules of debit and credit', hi: 'नाम-जमा के आधुनिक नियम' },
  { en: 'Where is the trial balance?', hi: 'तलपट कहाँ है?' },
  { en: 'Quiz me', hi: 'Quiz me (प्रश्न पूछो)' },
  { en: 'What should I study next?', hi: 'आगे क्या पढ़ूँ?' },
  { en: 'Who are you?', hi: 'आप कौन हैं?' },
];

export interface GuideOptions {
  /** unique prefix for element ids (two guides can live on one page) */
  readonly idp?: string;
  /** compact mode inside the floating window: no heading, no intro text */
  readonly compact?: boolean;
  /** language; the widget owns the toggle and calls `setLang` */
  readonly lang?: Lang;
}
export interface Guide {
  readonly el: HTMLElement;
  setLang(l: Lang): void;
  focus(): void;
}

export function createGuide(opts: GuideOptions = {}): Guide {
  const idp = opts.idp ?? 'coach';
  const index = new CoachIndex();
  let lang: Lang = opts.lang ?? storedGuideLang();
  const t = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  let info: LevelInfo = { level: 'starter', tested: 0, total: 0, mean: null };
  let lastClause: string | undefined;
  let stats = topicStats([], state.profile.cls, state.profile.route);
  let quizSeed = (Date.now() % 9973) + 1;

  const log = h('div', { class: 'coach-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Conversation' });
  const levelBox = h('div', { class: 'coach-level', 'data-coach-level': '' });
  const stage = h('div', { class: 'coach-stage' });
  const chipsBox = h('div', { class: 'coach-chips', role: 'group', 'aria-label': 'Suggested questions' });
  const input = h('input', { type: 'text', id: `${idp}q`, maxlength: 200, autocomplete: 'off', enterkeyhint: 'send' });
  const sendBtn = h('button', { type: 'submit', class: 'primary', 'data-coach-send': '' });
  const inputLabel = h('label', { for: `${idp}q`, class: 'sr-only' });
  const mic = new Machine(TUTOR_MIC);
  let rec: Recognition | null = null;
  const micNote = h('p', { class: 'hint', 'aria-live': 'polite', 'data-mic-note': '' });
  const speak = h('button', { type: 'button', 'data-coach-speak': '', onclick: () => listen() });
  const listen = () => {
    const Api = speechApi();
    if (!Api) {
      micNote.textContent = t('This browser cannot turn speech into text. Please type your question.', 'यह browser बोली को text में नहीं बदल सकता। कृपया प्रश्न लिखें।');
      return;
    }
    if (!mic.send('SPEAK').ok) return;
    micNote.textContent = t('Your browser may send the audio to its maker (Google or Apple) to turn it into text.', 'आपका browser आवाज़ को text बनाने के लिए अपनी कंपनी (Google/Apple) को भेज सकता है।');
    rec = new Api();
    rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = e => {
      input.value = e.results[0]![0]!.transcript.slice(0, input.maxLength);
      micNote.textContent = t('Check the words, then press Ask.', 'शब्द जाँचें, फिर पूछें दबाएँ।');
    };
    rec.onerror = () => (micNote.textContent = t('Could not hear you. Check the microphone permission, or type your question.', 'सुनाई नहीं दिया। microphone की अनुमति जाँचें या प्रश्न लिखें।'));
    rec.onend = () => mic.send('END');
    rec.start();
  };

  const bubble = (who: 'me' | 'coach', ...kids: (Node | string | null)[]) => {
    const b = h('div', { class: `coach-msg coach-${who}` }, ...kids.filter((k): k is Node | string => k !== null));
    log.append(b);
    b.scrollIntoView?.({ block: 'nearest' });
    return b;
  };
  const say = (text: string) => bubble('coach', h('p', {}, text));
  const placeLinks = (places: readonly Place[]) =>
    h(
      'ul',
      { class: 'coach-places' },
      ...places.map(p => h('li', {}, h('a', { href: p.href, 'data-coach-place': p.href }, lang === 'hi' ? p.hi : p.title), h('span', { class: 'hint' }, ' — ', lang === 'hi' ? p.aboutHi : p.about))),
    );
  const stepLinks = (steps: ReturnType<typeof nextSteps>) => h('ol', { class: 'coach-steps' }, ...steps.map(s => h('li', {}, h('a', { href: s.href }, s.label), ' — ', s.why)));

  const drawLevel = () => {
    const lt = LEVEL_TEXT[info.level];
    mount(
      levelBox,
      h('span', { class: `coach-badge coach-${info.level}`, 'data-level': info.level }, lang === 'hi' ? `स्तर: ${lt.hi} (${lt.name})` : `Level: ${lt.name} (${lt.hi})`),
      h(
        'span',
        { class: 'hint' },
        info.tested
          ? ` ${t(`${info.tested} of ${info.total} topics tried.`, `${info.tested}/${info.total} टॉपिक आज़माए।`)} ${lt.line[lang]}`
          : ` ${t('No answers recorded yet.', 'अभी कोई उत्तर दर्ज नहीं।')} ${lt.line[lang]}`,
      ),
    );
  };
  const drawChrome = () => {
    sendBtn.textContent = t('Ask', 'पूछें');
    speak.textContent = mic.is('LISTENING') ? t('Listening…', 'सुन रहा हूँ…') : t('🎤 Speak', '🎤 बोलें');
    inputLabel.textContent = t('Ask Luca Pacioli', 'लूका पैसियोली से पूछें');
    input.placeholder = t('Ask a rule or “where is…” e.g. debit credit, goodwill, तलपट कहाँ है', 'नियम पूछें या “कहाँ है…” जैसे: नाम जमा, साख, तलपट कहाँ है');
    mount(chipsBox, ...CHIPS.map(c => h('button', { type: 'button', class: 'chip-btn', onclick: () => ask(c.en === 'Quiz me' || lang === 'en' ? c.en : c.hi) }, c[lang])));
    drawLevel();
  };
  const refresh = async () => {
    stats = topicStats(await attempts(), state.profile.cls, state.profile.route);
    info = levelFrom(stats);
    drawLevel();
  };

  const runQuiz = (n: number) => {
    const set = quickCheckSet(state.profile.cls, state.profile.route, quizSeed++);
    const step = Math.max(1, Math.floor(set.length / n));
    const one = lastClause ? set.find(i => i.clause === lastClause) : undefined;
    const items: PracticeItem[] = n === 1 && one ? [one] : Array.from({ length: Math.min(n, set.length) }, (_, i) => set[i * step]!);
    let k = 0;
    const next = () => {
      if (k >= items.length) {
        mount(stage, null);
        void refresh().then(() => {
          say(t(`Done. Your level now reads ${LEVEL_TEXT[info.level].name}. Here is what I suggest next:`, `हो गया। अब आपका स्तर: ${LEVEL_TEXT[info.level].hi}। आगे मेरा सुझाव:`));
          bubble('coach', stepLinks(nextSteps(stats, topicTitle)));
        });
        return;
      }
      const it = items[k++]!;
      lastClause = it.clause;
      mount(
        stage,
        h('p', { class: 'eyebrow' }, `${t('Question', 'प्रश्न')} ${k}/${items.length} · ${topicTitle(it.clause)}`),
        questionCard(makeQuestion(it.skill, it.seed), 'PRACTICE', () => {
          stage.append(
            h(
              'div',
              { class: 'actions' },
              h('button', { type: 'button', class: 'primary', 'data-coach-next': '', onclick: next }, k < items.length ? t('Next question', 'अगला प्रश्न') : t('See my level', 'मेरा स्तर देखें')),
            ),
          );
        }),
      );
      stage.scrollIntoView?.({ block: 'nearest' });
    };
    say(
      n === 1
        ? t('One question on this topic. Take your time.', 'इस टॉपिक पर एक प्रश्न। आराम से हल करें।')
        : t(`Let me check your level with ${items.length} questions across the syllabus. Trying costs nothing.`, `मैं ${items.length} प्रश्नों से आपका स्तर जाँचता हूँ। कोशिश करने में कोई नुकसान नहीं।`),
    );
    next();
  };

  // Bloom order: definition, then a practical example, then one question that checks understanding.
  const bloom = (r: Extract<BotReply, { kind: 'ANSWER' }>) => {
    const feedback = h('p', { 'aria-live': 'polite', 'data-bot-feedback': '' });
    const options = r.check.options.map(o =>
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            const right = o === r.check.answer;
            options.forEach(b => (b.disabled = true));
            feedback.className = 'note ' + (right ? 'ok' : 'warn');
            feedback.textContent = `${right ? t('Right.', 'सही।') : `${t('Not quite. The answer is:', 'अभी नहीं। सही उत्तर है:')} ${r.check.answer}.`} ${r.check.why}`;
          },
        },
        o,
      ),
    );
    bubble(
      'coach',
      h('h4', {}, r.title),
      h('h5', {}, t('Definition', 'परिभाषा')),
      ...r.definition.map(d => h('p', {}, d)),
      r.example ? h('div', {}, h('h5', {}, t('Example', 'उदाहरण')), h('p', {}, r.example.q), h('p', {}, r.example.a)) : null,
      h('div', { 'data-bot-check': '' }, h('h5', {}, t('Check yourself', 'अपनी समझ जाँचें')), h('p', {}, r.check.question), h('div', { class: 'bot-options' }, ...options), feedback),
      h('p', { class: 'hint' }, h('a', { href: `#/study/${r.clause}` }, t('Open the note', 'नोट खोलें'))),
    );
  };
  const unsure = (question: string, r: Extract<BotReply, { kind: 'UNSURE' }>) => {
    const own = r.reason === 'OWN_FIGURES';
    return bubble(
      'coach',
      h('p', { 'data-bot-unsure': r.reason }, UNSURE_MESSAGE[lang]),
      own ? h('p', { class: 'hint' }, t('Own figures are worked out in the labs, step by step: ', 'अपने आँकड़ों का हल labs में चरण-दर-चरण देखें: '), h('a', { href: '#/labs' }, 'Labs')) : null,
      h(
        'p',
        {},
        h(
          'a',
          { 'data-bot-report': '', href: reportLink(DEVELOPER_EMAIL, { question, reason: r.reason, confidence: r.confidence, clause: r.clause, lang, at: new Date(), page: location.hash }) },
          t('Email the developer about this', 'Developer को email करें'),
        ),
      ),
      h('p', { class: 'hint' }, t('This opens your email app with the details filled in. Nothing is sent until you press send.', 'इससे आपका email app खुलता है; send दबाने तक कुछ नहीं भेजा जाता।')),
    );
  };

  const reply = (q: string) => {
    const intent = intentOf(q);
    if (intent === 'who') return bubble('coach', ...WHO[lang].map(p => h('p', {}, p)));
    if (intent === 'hello')
      return say(
        t(
          'Namaste! I am Luca Pacioli. Ask me any accounting rule (traditional or modern), ask where something is in the app, or say “quiz me”.',
          'नमस्ते! मैं लूका पैसियोली हूँ। कोई भी लेखांकन नियम (पारंपरिक या आधुनिक) पूछिए, ऐप में कुछ कहाँ है पूछिए, या “quiz me” बोलिए।',
        ),
      );
    if (intent === 'level') {
      say(
        t(
          `You are at ${LEVEL_TEXT[info.level].name} level${info.mean === null ? ' (no answers yet, so this is a starting guess)' : ` (about ${Math.round(info.mean * 100)}% across ${info.tested} topics)`}.`,
          `आप ${LEVEL_TEXT[info.level].hi} स्तर पर हैं${info.mean === null ? ' (अभी उत्तर नहीं हैं, यह शुरुआती अनुमान है)' : ` (${info.tested} टॉपिक में लगभग ${Math.round(info.mean * 100)}%)`}।`,
        ),
      );
      return bubble('coach', h('button', { type: 'button', class: 'primary', 'data-coach-check': '', onclick: () => runQuiz(5) }, t('Check my level (5 questions)', 'मेरा स्तर जाँचें (5 प्रश्न)')));
    }
    if (intent === 'quiz') return runQuiz(lastClause ? 1 : 5);
    if (intent === 'plan') {
      say(t('Based on your answers so far:', 'अब तक के आपके उत्तरों के आधार पर:'));
      return bubble('coach', stepLinks(nextSteps(stats, topicTitle)));
    }
    if (intent === 'find') {
      const places = findPlaces(q, 3);
      if (places.length) {
        say(t('Here is where to go:', 'आप यहाँ जा सकते हैं:'));
        return bubble('coach', placeLinks(places));
      }
    }
    const hits = index.search(q, 3);
    const places = intent === 'ask' ? [] : findPlaces(q, 3);
    // The golden rules keep their own answer; other questions go to the syllabus tutor, which refuses rather than guesses.
    if (intent === 'ask' && !hits[0]?.entry.id.startsWith('rules.') && !/golden rules?|rules? of (debit|credit)|नियम/i.test(q)) {
      const r = askTutor(q, lang, quizSeed++);
      if (r.kind === 'ANSWER') {
        lastClause = r.clause;
        return bloom(r);
      }
      if (r.reason !== 'EMPTY') {
        const near = findPlaces(q, 3);
        if (near.length) bubble('coach', placeLinks(near));
        else say(t('I could not find that in the course.', 'यह कोर्स में नहीं मिला।'));
        return unsure(q, r);
      }
    }
    if (!hits.length) {
      const fallback = findPlaces(q, 3);
      if (fallback.length) {
        say(t('I did not find a note on that, but these pages may help:', 'इस पर नोट नहीं मिला, पर ये पेज काम आ सकते हैं:'));
        return bubble('coach', placeLinks(fallback));
      }
      say(
        t(
          'I could not find that in the course. Try a syllabus word such as “goodwill”, “depreciation” or “journal”, ask “where is practice?”, or ask for “what should I study next”.',
          'यह कोर्स में नहीं मिला। “goodwill”, “depreciation” या “journal” जैसा शब्द आज़माएँ, “अभ्यास कहाँ है?” पूछें, या “आगे क्या पढ़ूँ” पूछें।',
        ),
      );
      return bubble('coach', placeLinks(PLACES.filter(p => ['#/', '#/practice', '#/study'].includes(p.href))));
    }
    const top = hits[0]!.entry;
    lastClause = top.clause ?? lastClause;
    const a = shape(top, info.level, lang);
    bubble(
      'coach',
      h('h4', {}, a.title),
      ...a.lines.map(l => h('p', {}, l)),
      a.note ? h('p', { class: 'hint', lang: 'hi' }, a.note) : null,
      h('p', { class: 'hint' }, a.tip, ' ', h('a', { href: a.href }, t('Open the note', 'नोट खोलें'))),
      places.length ? placeLinks(places) : null,
      hits.length > 1
        ? h(
            'p',
            { class: 'hint' },
            t('Also see: ', 'यह भी देखें: '),
            ...hits.slice(1).flatMap((x, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'linklike', onclick: () => ask(x.entry.title) }, x.entry.title)]),
          )
        : null,
    );
  };
  const ask = (q: string) => {
    const text = q.trim();
    if (!text) return;
    bubble('me', h('p', {}, text));
    reply(text);
  };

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
    inputLabel,
    input,
    speak,
    sendBtn,
  );
  const intro = opts.compact
    ? null
    : h(
        'div',
        {},
        h('h3', {}, `${GUIDE_NAME} · ${t('Accounting guide', 'लेखांकन गाइड')}`),
        h(
          'p',
          { class: 'hint' },
          t('Answers come from this app’s own notes, shaped to your level, in English or Hindi. Works offline.', 'उत्तर इस ऐप के अपने नोट्स से, आपके स्तर के अनुसार, हिंदी या अंग्रेज़ी में। ऑफ़लाइन भी चलता है।'),
        ),
      );
  const el = h('section', { class: 'panel coach' + (opts.compact ? ' coach-compact' : ''), 'data-coach': '' }, intro, levelBox, log, stage, chipsBox, form, micNote);
  mic.subscribe(() => drawChrome());
  // The floating guide outlives pages; only the inline one is torn down (and reported) with its page.
  if (!opts.compact) {
    track(el, mic);
    onDispose(() => {
      rec?.abort();
      unregister(mic);
    });
  }
  drawChrome();
  void refresh().then(() => {
    say(
      info.tested
        ? t(`Welcome back. You are at ${LEVEL_TEXT[info.level].name} level. What shall we work on?`, `वापसी पर स्वागत है। आप ${LEVEL_TEXT[info.level].hi} स्तर पर हैं। आज क्या करें?`)
        : t(
            'Namaste! I am Luca Pacioli, your accounting guide. Ask me a rule, ask where something is in the app, or say “quiz me” so I can see what you already know.',
            'नमस्ते! मैं लूका पैसियोली, आपका लेखांकन गाइड। कोई नियम पूछिए, ऐप में कुछ कहाँ है पूछिए, या “quiz me” बोलिए ताकि मैं आपका स्तर देख सकूँ।',
          ),
    );
  });
  return {
    el,
    setLang(l) {
      lang = l;
      drawChrome();
    },
    focus: () => input.focus(),
  };
}

/** Inline panel for the Help page (#/tutor). */
export const coachPanel = (): HTMLElement => createGuide().el;
