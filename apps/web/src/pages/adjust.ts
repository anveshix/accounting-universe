/**
 * Past Adjustments (#/adjust, #/adjust/practice): Class XII, clause XII.1.past-adjustments.
 *   #/adjust          — the simulator: change what was done and what should have been done (ratio, interest on capital
 *                       and drawings, salary, commission) and watch the adjustment table, each partner's net effect and
 *                       the single adjusting entry update at once. Five presets load the board-exam patterns.
 *   #/adjust/practice — a board-style question: fill the adjustment table, the net effect and choose the accounts for the
 *                       entry; marked step by step like the marking scheme, with the reason for every lost mark.
 * Logic and every figure: packages/curriculum/src/past-adjust.ts (engine-computed). Hindi is a DRAFT.
 */
import {
  PA_ROW_LABEL,
  PA_TEMPLATES,
  PaInputError,
  checkPa,
  paCell,
  paEntryFrom,
  paHints,
  paIncomplete,
  paQuestion,
  paRs,
  parsePaAmount,
  parsePaRatio,
  solvePa,
  type PaAnswer,
  type PaCase,
  type PaQuestion,
  type PaRowKind,
  type PaSide,
  type PaSolution,
  type PaTemplate,
  type PaTerms,
} from '@accounting-universe/curriculum';
import { Money } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { state } from '../state';
import { recordAttempt, recordSeen } from '../store';
import { announce } from '../ui';

const hiOn = () => state.lang === 'hi';
/** English with Hindi in brackets beside it (or the other way round on a Hindi page). */
const bi = (en: string, hi: string): (HTMLElement | string)[] =>
  hiOn() ? [h('span', { lang: 'hi' }, hi), ' ', h('span', { class: 'bi-alt', lang: 'en' }, `(${en})`)] : [en, ' ', h('span', { class: 'bi-alt', lang: 'hi' }, `(${hi})`)];
const pick = (en: string, hi: string) => (hiOn() ? hi : en);
const newSeed = () => 1 + Math.floor(Math.random() * 999_999);
const rowLabel = (k: PaRowKind) => bi(PA_ROW_LABEL[k][0], PA_ROW_LABEL[k][1]);
/** A signed cell: "Cr ₹12,000" / "Dr ₹4,000", or जमा / नाम on a Hindi page. */
const cell = (m: Money) => (hiOn() && !m.isZero() ? `${m.isNegative() ? 'नाम' : 'जमा'} ${paRs(m.abs())}` : paCell(m));

/** Seeds for the presets: each loads a clean case of that board pattern. */
const PRESET_SEED: Readonly<Record<PaTemplate, number>> = { OMITTED: 7, RATIO: 11, RATE: 23, NO_DEED: 31, COMMISSION: 41 };

export function adjustPage(sub?: string): HTMLElement {
  const practice = sub === 'practice';
  const root = h('div', { class: 'adjust', 'data-adjust': practice ? 'practice' : 'sim' });
  const tab = (id: 'sim' | 'practice', en: string, hi: string) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        'aria-selected': String((practice ? 'practice' : 'sim') === id),
        'data-adjust-tab': id,
        onclick: () => {
          location.hash = id === 'practice' ? '#/adjust/practice' : '#/adjust';
        },
      },
      ...bi(en, hi),
    );
  const body = h('div', {});
  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, ...bi('Class XII · Partnership · Board favourite', 'कक्षा XII · साझेदारी · बोर्ड का प्रिय प्रश्न')),
      h('h2', {}, ...bi('Past Adjustments', 'पिछली अवधि के समायोजन')),
      h(
        'p',
        { class: 'lead' },
        ...bi(
          'The year is closed, then a mistake is found: interest, salary, commission or the ratio was wrong. The books are not reopened. One entry between the partners puts it right. Change the terms and watch who gains and who loses.',
          'वर्ष बंद हो चुका है, फिर ग़लती मिलती है: ब्याज, वेतन, कमीशन या अनुपात ग़लत था। खाते दोबारा नहीं खोले जाते। साझेदारों के बीच एक प्रविष्टि से सुधार होता है। शर्तें बदलिए और देखिए किसे लाभ हुआ और किसे हानि।',
        ),
      ),
    ),
    h(
      'div',
      { class: 'tabs', role: 'tablist', 'aria-label': pick('Past adjustments sections', 'पिछले समायोजन के भाग') },
      tab('sim', 'Simulator', 'सिम्युलेटर'),
      tab('practice', 'Board practice', 'बोर्ड अभ्यास'),
    ),
    body,
  );
  if (practice) practiceDesk(body);
  else simulator(body);
  void recordSeen({ lab: 'xii-past-adjust', tab: 'try', t: Date.now() });
  return root;
}

// ─────────────────────────── shared rendering ───────────────────────────

/** The adjustment table in the textbook layout: one column per partner, + Cr / − Dr. */
function adjustTable(c: PaCase, s: PaSolution, caption: string): HTMLElement {
  const ids = c.partners.map(p => p.id);
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data adjust-table', 'data-adjust-table': '' },
      h('caption', {}, caption),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ...bi('Particulars', 'विवरण')), ...c.partners.map(p => h('th', { scope: 'col', class: 'num' }, p.name)))),
      h(
        'tbody',
        {},
        ...s.rows.map(r =>
          h('tr', { 'data-row': r.kind }, h('th', { scope: 'row' }, ...rowLabel(r.kind)), ...ids.map(i => h('td', { class: 'num', 'data-sign': sign(r.amount[i]!) }, cell(r.amount[i]!)))),
        ),
        h(
          'tr',
          { class: 'adjust-net', 'data-row': 'NET' },
          h('th', { scope: 'row' }, ...bi('Net effect', 'शुद्ध प्रभाव')),
          ...ids.map(i => h('td', { class: 'num', 'data-sign': sign(s.net[i]!) }, cell(s.net[i]!))),
        ),
      ),
    ),
  );
}
const sign = (m: Money) => (m.isZero() ? 'nil' : m.isNegative() ? 'dr' : 'cr');

/** The single adjusting journal entry. */
function entryBox(c: PaCase, s: PaSolution): HTMLElement {
  const name = (i: string) => c.partners.find(p => p.id === i)!.name;
  const accEn = s.account === 'Current' ? 'Current A/c' : 'Capital A/c';
  const accHi = s.account === 'Current' ? 'चालू खाता' : 'पूँजी खाता';
  const total = Money.sum(s.debit.map(l => l.amount));
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data adjust-entry', 'data-adjust-entry': '' },
      h('caption', {}, ...bi('Adjusting journal entry', 'समायोजन जर्नल प्रविष्टि')),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ...bi('Particulars', 'विवरण')), h('th', { scope: 'col', class: 'num' }, 'Dr (₹)'), h('th', { scope: 'col', class: 'num' }, 'Cr (₹)'))),
      h(
        'tbody',
        {},
        ...s.debit.map((l, k) => h('tr', {}, h('td', {}, `${name(l.id)}’s ${pick(accEn, accHi)}`, k === s.debit.length - 1 ? ' Dr.' : ''), h('td', { class: 'num' }, paRs(l.amount)), h('td', {}))),
        ...s.credit.map(l => h('tr', {}, h('td', { class: 'adjust-to' }, `${pick('To', 'को')} ${name(l.id)}’s ${pick(accEn, accHi)}`), h('td', {}), h('td', { class: 'num' }, paRs(l.amount)))),
        h(
          'tr',
          {},
          h(
            'td',
            { class: 'muted', colspan: 3 },
            pick(
              `(Being past adjustment of profit for the year ended 31st March 2026 made${s.account === 'Current' ? ', capitals being fixed' : ''})`,
              `(31 मार्च 2026 को समाप्त वर्ष के लाभ का पिछला समायोजन किया गया${s.account === 'Current' ? ', पूँजियाँ स्थायी होने के कारण' : ''})`,
            ),
          ),
        ),
        h('tr', { class: 'adjust-total' }, h('th', { scope: 'row' }, pick('Total', 'योग')), h('td', { class: 'num' }, paRs(total)), h('td', { class: 'num' }, paRs(total))),
      ),
    ),
  );
}

// ─────────────────────────── simulator ───────────────────────────

interface SimState {
  names: string[];
  capitals: string[];
  drawings: string[];
  three: boolean;
  fixed: boolean;
  profit: string;
  done: { ratio: string; ioc: string; iod: string; salary: string[]; commission: string[] };
  should: { ratio: string; ioc: string; iod: string; salary: string[]; commission: string[] };
}

const blank3 = () => ['', '', ''];
function fromCase(c: PaCase): SimState {
  const ids = c.partners.map(p => p.id);
  const r = (m: Money | undefined) => (m && !m.isZero() ? (m.paise / 100n).toString() : '');
  const terms = (t: PaTerms) => ({
    ratio: t.ratio.join(':'),
    ioc: t.iocRate ? t.iocRate.toString() : '',
    iod: t.iodRate ? t.iodRate.toString() : '',
    // salary is entered a month, as questions print it
    salary: [0, 1, 2].map(k => (ids[k] && t.salary[ids[k]!] ? (t.salary[ids[k]!]!.paise / 1200n).toString() : '')),
    commission: [0, 1, 2].map(k => (ids[k] ? r(t.commission[ids[k]!]) : '')),
  });
  return {
    names: [0, 1, 2].map(k => c.partners[k]?.name ?? ['Asha', 'Bina', 'Chetan'][k]!),
    capitals: [0, 1, 2].map(k => (ids[k] ? r(c.capitals[ids[k]!]) : '100000')),
    drawings: [0, 1, 2].map(k => (ids[k] ? r(c.drawings[ids[k]!]) : '')),
    three: c.partners.length === 3,
    fixed: c.fixed,
    profit: r(c.profit),
    done: terms(c.done),
    should: terms(c.should),
  };
}

function toCase(s: SimState): PaCase {
  const n = s.three ? 3 : 2;
  const ids = ['A', 'B', 'C'].slice(0, n);
  const money = (text: string, what: string, whatHi: string) => {
    const m = parsePaAmount(text);
    if (m === null || m.isNegative()) throw new PaInputError(`${what}: type an amount in rupees, like 25000.`, `${whatHi}: रुपये में राशि लिखिए, जैसे 25000।`);
    return m;
  };
  const rate = (text: string, what: string, whatHi: string) => {
    const t = text.trim().replace('%', '');
    if (t === '') return 0n;
    if (!/^\d{1,2}$/.test(t)) throw new PaInputError(`${what}: type a whole-number rate, like 10.`, `${whatHi}: पूर्ण संख्या में दर लिखिए, जैसे 10।`);
    return BigInt(t);
  };
  const terms = (t: SimState['done'], en: string, hi: string): PaTerms => {
    const ratio = parsePaRatio(t.ratio);
    if (!ratio) throw new PaInputError(`${en}: type the ratio like ${n === 3 ? '3:2:1' : '3:2'}.`, `${hi}: अनुपात ऐसे लिखिए: ${n === 3 ? '3:2:1' : '3:2'}।`);
    return {
      ratio,
      iocRate: rate(t.ioc, `${en}, interest on capital`, `${hi}, पूँजी पर ब्याज`),
      iodRate: rate(t.iod, `${en}, interest on drawings`, `${hi}, आहरण पर ब्याज`),
      salary: Object.fromEntries(ids.map((i, k) => [i, money(t.salary[k]!, `${en}, salary of ${s.names[k]}`, `${hi}, ${s.names[k]} का वेतन`).mulRatio(12n, 1n, 'HALF_UP')])),
      commission: Object.fromEntries(ids.map((i, k) => [i, money(t.commission[k]!, `${en}, commission of ${s.names[k]}`, `${hi}, ${s.names[k]} का कमीशन`)])),
    };
  };
  return {
    partners: ids.map((id, k) => ({ id, name: s.names[k]!.trim() })),
    capitals: Object.fromEntries(ids.map((i, k) => [i, money(s.capitals[k]!, `Capital of ${s.names[k]}`, `${s.names[k]} की पूँजी`)])),
    drawings: Object.fromEntries(ids.map((i, k) => [i, money(s.drawings[k]!, `Drawings of ${s.names[k]}`, `${s.names[k]} का आहरण`)])),
    fixed: s.fixed,
    profit: money(s.profit, 'Net profit', 'शुद्ध लाभ'),
    done: terms(s.done, 'What was done', 'जो किया गया'),
    should: terms(s.should, 'What should have been done', 'जो होना चाहिए था'),
  };
}

function simulator(body: HTMLElement): void {
  let sim = fromCase(paQuestion(PRESET_SEED.OMITTED, 'OMITTED').case);
  const form = h('div', { class: 'adjust-sim-form' });
  const out = h('div', { class: 'adjust-out', 'aria-live': 'polite' });
  const presets = h(
    'div',
    { class: 'adjust-presets', role: 'group', 'aria-label': pick('Board patterns', 'बोर्ड के प्रश्न-प्रकार') },
    h('p', { class: 'muted' }, ...bi('Load a board pattern:', 'बोर्ड का प्रश्न-प्रकार चुनें:')),
    ...PA_TEMPLATES.map(t =>
      h(
        'button',
        {
          type: 'button',
          class: 'secondary',
          'data-preset': t.id,
          onclick: () => {
            sim = fromCase(paQuestion(PRESET_SEED[t.id], t.id).case);
            draw();
            recompute();
            announce(pick(`${t.en} loaded`, `${t.hi} लोड हुआ`));
          },
        },
        pick(t.en, t.hi),
      ),
    ),
  );
  mount(body, presets, form, out);

  const input = (value: string, label: string, on: (v: string) => void, attrs: Record<string, string> = {}) =>
    h('input', {
      type: 'text',
      inputmode: attrs.inputmode ?? 'numeric',
      value,
      'aria-label': label,
      autocomplete: 'off',
      ...attrs,
      oninput: (e: Event) => {
        on((e.target as HTMLInputElement).value);
        recompute();
      },
    });

  function draw(): void {
    const n = sim.three ? 3 : 2;
    const ks = [0, 1, 2].slice(0, n);
    const firm = h(
      'div',
      { class: 'tablewrap' },
      h(
        'table',
        { class: 'data inputs adjust-firm' },
        h('caption', {}, ...bi('The firm', 'फ़र्म')),
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { scope: 'col' }, ...bi('Partner', 'साझेदार')),
            h('th', { scope: 'col' }, ...bi('Capital (₹)', 'पूँजी (₹)')),
            h('th', { scope: 'col' }, ...bi('Drawings (₹)', 'आहरण (₹)')),
          ),
        ),
        h(
          'tbody',
          {},
          ...ks.map(k =>
            h(
              'tr',
              {},
              h(
                'td',
                {},
                input(sim.names[k]!, pick(`Name of partner ${k + 1}`, `साझेदार ${k + 1} का नाम`), v => (sim.names[k] = v), { inputmode: 'text', 'data-name': String(k) }),
              ),
              h(
                'td',
                {},
                input(sim.capitals[k]!, pick(`Capital of ${sim.names[k]}`, `${sim.names[k]} की पूँजी`), v => (sim.capitals[k] = v), { 'data-capital': String(k) }),
              ),
              h(
                'td',
                {},
                input(sim.drawings[k]!, pick(`Drawings of ${sim.names[k]}`, `${sim.names[k]} का आहरण`), v => (sim.drawings[k] = v), { 'data-drawings': String(k) }),
              ),
            ),
          ),
        ),
      ),
    );
    const check = (label: (HTMLElement | string)[], on: boolean, set: (v: boolean) => void, attr: string) =>
      h(
        'label',
        { class: 'adjust-check' },
        h('input', {
          type: 'checkbox',
          checked: on,
          [attr]: '',
          onchange: (e: Event) => {
            set((e.target as HTMLInputElement).checked);
            draw();
            recompute();
          },
        }),
        ' ',
        ...label,
      );
    const termRow = (en: string, hi: string, get: (t: SimState['done']) => string, set: (t: SimState['done'], v: string) => void, attr: string, mode = 'numeric') =>
      h(
        'tr',
        {},
        h('th', { scope: 'row' }, ...bi(en, hi)),
        h(
          'td',
          {},
          input(get(sim.done), pick(`${en}, what was done`, `${hi}, जो किया गया`), v => set(sim.done, v), { inputmode: mode, [`data-done-${attr}`]: '' }),
        ),
        h(
          'td',
          {},
          input(get(sim.should), pick(`${en}, what should have been done`, `${hi}, जो होना चाहिए था`), v => set(sim.should, v), { inputmode: mode, [`data-should-${attr}`]: '' }),
        ),
      );
    const terms = h(
      'div',
      { class: 'tablewrap' },
      h(
        'table',
        { class: 'data inputs adjust-terms' },
        h('caption', {}, ...bi('What was done, and what should have been done', 'जो किया गया, और जो होना चाहिए था')),
        h(
          'thead',
          {},
          h('tr', {}, h('th', { scope: 'col' }, ...bi('Item', 'मद')), h('th', { scope: 'col' }, ...bi('Was done', 'किया गया')), h('th', { scope: 'col' }, ...bi('Should have been', 'होना चाहिए था'))),
        ),
        h(
          'tbody',
          {},
          termRow(
            'Profit-sharing ratio',
            'लाभ-विभाजन अनुपात',
            t => t.ratio,
            (t, v) => (t.ratio = v),
            'ratio',
            'text',
          ),
          termRow(
            'Interest on capital (% p.a.)',
            'पूँजी पर ब्याज (% वार्षिक)',
            t => t.ioc,
            (t, v) => (t.ioc = v),
            'ioc',
          ),
          termRow(
            'Interest on drawings (% p.a., 6 months)',
            'आहरण पर ब्याज (% वार्षिक, 6 माह)',
            t => t.iod,
            (t, v) => (t.iod = v),
            'iod',
          ),
          ...ks.map(k =>
            termRow(
              `Salary a month: ${sim.names[k]} (₹)`,
              `मासिक वेतन: ${sim.names[k]} (₹)`,
              t => t.salary[k]!,
              (t, v) => (t.salary[k] = v),
              `salary-${k}`,
            ),
          ),
          ...ks.map(k =>
            termRow(
              `Commission: ${sim.names[k]} (₹)`,
              `कमीशन: ${sim.names[k]} (₹)`,
              t => t.commission[k]!,
              (t, v) => (t.commission[k] = v),
              `commission-${k}`,
            ),
          ),
        ),
      ),
    );
    mount(
      form,
      h(
        'div',
        { class: 'adjust-switches' },
        check(bi('Three partners', 'तीन साझेदार'), sim.three, v => (sim.three = v), 'data-three'),
        check(bi('Fixed capitals (current accounts)', 'स्थायी पूँजी (चालू खाते)'), sim.fixed, v => (sim.fixed = v), 'data-fixed'),
        h(
          'label',
          { class: 'adjust-profit' },
          ...bi('Net profit distributed (₹)', 'वितरित शुद्ध लाभ (₹)'),
          ' ',
          input(sim.profit, pick('Net profit distributed', 'वितरित शुद्ध लाभ'), v => (sim.profit = v), { 'data-profit': '' }),
        ),
      ),
      firm,
      terms,
      h(
        'p',
        { class: 'muted small' },
        ...bi(
          'Interest on drawings is for an average of 6 months when dates are not given. Leave a box blank for none.',
          'तिथियाँ न दी हों तो आहरण पर ब्याज औसतन 6 माह का होता है। न हो तो खाना ख़ाली छोड़ें।',
        ),
      ),
    );
    if (!sim.three) {
      // a two-partner ratio needs two numbers
      for (const t of [sim.done, sim.should]) {
        const r = t.ratio.split(':');
        if (r.length === 3) t.ratio = r.slice(0, 2).join(':');
      }
    } else
      for (const t of [sim.done, sim.should]) {
        const r = t.ratio.split(':');
        if (r.length === 2) t.ratio = `${t.ratio}:1`;
      }
    for (const el of form.querySelectorAll<HTMLInputElement>('[data-done-ratio]')) el.value = sim.done.ratio;
    for (const el of form.querySelectorAll<HTMLInputElement>('[data-should-ratio]')) el.value = sim.should.ratio;
  }

  function recompute(): void {
    let c: PaCase, s: PaSolution;
    try {
      c = toCase(sim);
      s = solvePa(c);
    } catch (e) {
      const err = e instanceof PaInputError ? e : null;
      out.setAttribute('data-state', 'INVALID');
      mount(out, h('p', { class: 'note warn', role: 'alert', 'data-adjust-error': '' }, err ? pick(err.message, err.hi) : pick('Check the figures you typed.', 'लिखे गए आँकड़े जाँचिए।')));
      return;
    }
    out.setAttribute('data-state', 'READY');
    const name = (i: string) => c.partners.find(p => p.id === i)!.name;
    const max = c.partners.reduce((m, p) => {
      const a = s.credited[p.id]!.abs(),
        b = s.due[p.id]!.abs();
      const big = a.cmp(b) > 0 ? a : b;
      return big.cmp(m) > 0 ? big : m;
    }, Money.fromPaise(1));
    // bar width in whole percent, computed with exact integers
    const pct = (m: Money) => Number((m.abs().paise * 100n) / max.paise);
    const bars = h(
      'div',
      { class: 'adjust-bars', 'aria-label': pick('Credited and due, per partner', 'हर साझेदार को जमा और देय') },
      ...c.partners.map(p =>
        h(
          'div',
          { class: 'adjust-bar', 'data-partner': p.id },
          h('p', { class: 'adjust-bar-name' }, p.name, ' ', h('strong', { 'data-sign': sign(s.net[p.id]!) }, cell(s.net[p.id]!))),
          h('div', { class: 'adjust-bar-track' }, h('span', { class: 'adjust-bar-was', style: `width:${pct(s.credited[p.id]!)}%` })),
          h('p', { class: 'small muted' }, pick(`Credited ${paRs(s.credited[p.id]!)}`, `जमा हुआ ${paRs(s.credited[p.id]!)}`)),
          h('div', { class: 'adjust-bar-track' }, h('span', { class: 'adjust-bar-due', style: `width:${pct(s.due[p.id]!)}%` })),
          h('p', { class: 'small muted' }, pick(`Should have been ${paRs(s.due[p.id]!)}`, `होना चाहिए था ${paRs(s.due[p.id]!)}`)),
        ),
      ),
    );
    const pays = s.debit.length && s.credit.length ? `${s.debit.map(l => `${name(l.id)} ${paRs(l.amount)}`).join(', ')} → ${s.credit.map(l => `${name(l.id)} ${paRs(l.amount)}`).join(', ')}` : '';
    mount(
      out,
      s.scaledDown
        ? h(
            'p',
            { class: 'note warn' },
            ...bi(
              'The profit is too small for all the interest, salary and commission, so they are paid in proportion (as the engine does in the appropriation account).',
              'लाभ सारे ब्याज, वेतन और कमीशन के लिए कम है, इसलिए वे अनुपात में दिए गए हैं।',
            ),
          )
        : null,
      s.debit.length === 0
        ? h('p', { class: 'note', 'data-adjust-nil': '' }, ...bi('Nothing to adjust: what was done is what should have been done.', 'कोई समायोजन नहीं: जो किया गया वही होना चाहिए था।'))
        : h('p', { class: 'adjust-pays', 'data-adjust-pays': '' }, ...bi(`Who pays whom: ${pays}`, `कौन किसे देता है: ${pays}`)),
      bars,
      adjustTable(c, s, pick('Statement showing the adjustment', 'समायोजन दर्शाने वाला विवरण')),
      s.debit.length ? entryBox(c, s) : null,
    );
  }

  draw();
  recompute();
}

// ─────────────────────────── board practice ───────────────────────────

function practiceDesk(body: HTMLElement): void {
  let q: PaQuestion = paQuestion(newSeed());
  let hints = 0;
  let checked = false;

  const render = () => {
    hints = 0;
    checked = false;
    const c = q.case,
      s = q.solution;
    const ids = c.partners.map(p => p.id);
    const out = h('div', { class: 'adjust-mark', 'aria-live': 'polite' });
    const hintBox = h('div', { class: 'adjust-hints' });
    const sideSel = (label: string, attr: Record<string, string>) =>
      h('select', { 'aria-label': label, ...attr }, h('option', { value: '' }, '—'), h('option', { value: 'DR' }, pick('Dr', 'नाम (Dr)')), h('option', { value: 'CR' }, pick('Cr', 'जमा (Cr)')));
    const amt = (label: string, attr: Record<string, string>) => h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': label, ...attr });

    const rows = s.rows.map(r =>
      h(
        'tr',
        { 'data-row': r.kind },
        h(
          'th',
          { scope: 'row' },
          ...rowLabel(r.kind),
          r.kind === 'PROFIT' ? null : h('div', {}, sideSel(pick(`${PA_ROW_LABEL[r.kind][0]}: Dr or Cr`, `${PA_ROW_LABEL[r.kind][1]}: नाम या जमा`), { 'data-side': r.kind })),
        ),
        ...c.partners.map(p =>
          h(
            'td',
            {},
            r.kind === 'PROFIT' ? sideSel(pick(`Profit row, ${p.name}: Dr or Cr`, `लाभ पंक्ति, ${p.name}: नाम या जमा`), { 'data-side': `PROFIT-${p.id}` }) : null,
            amt(pick(`${PA_ROW_LABEL[r.kind][0]}, ${p.name}`, `${PA_ROW_LABEL[r.kind][1]}, ${p.name}`), { 'data-amt': `${r.kind}-${p.id}` }),
          ),
        ),
      ),
    );
    const netRow = h(
      'tr',
      { class: 'adjust-net', 'data-row': 'NET' },
      h('th', { scope: 'row' }, ...bi('Net effect', 'शुद्ध प्रभाव')),
      ...c.partners.map(p =>
        h(
          'td',
          {},
          sideSel(pick(`Net effect, ${p.name}: Dr or Cr`, `शुद्ध प्रभाव, ${p.name}: नाम या जमा`), { 'data-side': `NET-${p.id}` }),
          amt(pick(`Net effect, ${p.name}`, `शुद्ध प्रभाव, ${p.name}`), { 'data-amt': `NET-${p.id}` }),
        ),
      ),
    );
    const accSel = h(
      'select',
      { id: 'adjust-account', 'data-account': '' },
      h('option', { value: '' }, '—'),
      h('option', { value: 'CAPITAL' }, pick('Partners’ Capital Accounts', 'साझेदारों के पूँजी खाते')),
      h('option', { value: 'CURRENT' }, pick('Partners’ Current Accounts', 'साझेदारों के चालू खाते')),
    );
    const preview = h('p', { class: 'muted small', 'data-entry-preview': '' });

    const read = (form: HTMLFormElement): PaAnswer => {
      const v = (sel: string) => (form.querySelector(sel) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
      const rowsAns: Record<string, unknown> = {};
      for (const r of s.rows) {
        const amounts = Object.fromEntries(ids.map(i => [i, v(`[data-amt="${r.kind}-${i}"]`)]));
        rowsAns[r.kind] =
          r.kind === 'PROFIT'
            ? { sides: Object.fromEntries(ids.map(i => [i, v(`[data-side="PROFIT-${i}"]`) as PaSide | ''])), amounts }
            : { side: v(`[data-side="${r.kind}"]`) as PaSide | '', amounts };
      }
      return {
        rows: rowsAns as PaAnswer['rows'],
        net: Object.fromEntries(ids.map(i => [i, { side: v(`[data-side="NET-${i}"]`) as PaSide | '', amount: v(`[data-amt="NET-${i}"]`) }])),
        account: v('[data-account]') as PaAnswer['account'],
      };
    };
    const updatePreview = (form: HTMLFormElement) => {
      const a = read(form);
      const e = paEntryFrom(c, a);
      const name = (i: string) => c.partners.find(p => p.id === i)!.name;
      const acc = a.account === 'CURRENT' ? pick('Current A/c', 'चालू खाता') : a.account === 'CAPITAL' ? pick('Capital A/c', 'पूँजी खाता') : '…';
      preview.textContent =
        e.debit.length || e.credit.length
          ? `${pick('Your entry', 'आपकी प्रविष्टि')}: ${e.debit.map(l => `${name(l.id)}’s ${acc} Dr. ${paRs(l.amount)}`).join('; ')} | ${e.credit.map(l => `${pick('To', 'को')} ${name(l.id)}’s ${acc} ${paRs(l.amount)}`).join('; ')}`
          : pick('Your entry appears here from the net effect row.', 'आपकी प्रविष्टि शुद्ध प्रभाव पंक्ति से यहाँ दिखेगी।');
    };

    const submit = h('button', { type: 'submit', class: 'primary' }, ...bi('Check my answer', 'मेरा उत्तर जाँचें'));
    const hintBtn = h(
      'button',
      {
        type: 'button',
        class: 'secondary',
        'data-hint': '',
        onclick: () => {
          const ladder = paHints(q);
          if (hints >= ladder.length || checked) return;
          hintBox.appendChild(h('p', { class: 'note' }, `${pick('Hint', 'संकेत')} ${hints + 1}: `, pick(ladder[hints]!.en, ladder[hints]!.hi)));
          hints++;
          if (hints >= ladder.length) hintBtn.disabled = true;
        },
      },
      ...bi('Hint', 'संकेत'),
    );
    const form = h(
      'form',
      {
        class: 'adjust-form',
        novalidate: true,
        oninput: () => updatePreview(form),
        onchange: () => updatePreview(form),
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (checked) return;
          const a = read(form);
          const missing = paIncomplete(q, a);
          if (missing.length) {
            mount(
              out,
              h(
                'div',
                { class: 'note warn', role: 'alert' },
                h('p', {}, pick('Before marking, fill these:', 'जाँच से पहले ये भरिए:')),
                h('ul', {}, ...missing.map(m => h('li', {}, pick(m.en, m.hi)))),
              ),
            );
            return;
          }
          checked = true;
          const mark = checkPa(q, a);
          void recordAttempt({
            t: Date.now(),
            skill: 'past-adjust',
            clause: 'XII.1.past-adjustments',
            seed: q.seed,
            mode: 'BOARD',
            marks: mark.marks,
            outOf: mark.outOf,
            hintsUsed: hints,
            mistakes: mark.mistakes,
            correctParts: mark.marks,
            parts: mark.outOf,
          });
          for (const el of form.querySelectorAll('select, input, button')) (el as HTMLInputElement).disabled = true;
          form.setAttribute('data-state', mark.marks === mark.outOf ? 'SOLVED' : 'REVIEW');
          mount(
            out,
            h(
              'p',
              { class: mark.marks === mark.outOf ? 'note good' : 'note', 'data-score': `${mark.marks}/${mark.outOf}` },
              ...bi(`${mark.marks} of ${mark.outOf} steps right`, `${mark.outOf} में से ${mark.marks} चरण सही`),
            ),
            h(
              'ul',
              { class: 'adjust-parts' },
              ...mark.parts.map(p => h('li', { 'data-part': p.id, 'data-ok': String(p.ok) }, h('strong', {}, p.ok ? '✓ ' : '✗ ', ...bi(p.en, p.hi)), p.ok ? null : h('p', {}, pick(p.why, p.whyHi)))),
            ),
            h('h3', {}, ...bi('Worked solution', 'हल')),
            adjustTable(c, s, pick('Statement showing the adjustment', 'समायोजन दर्शाने वाला विवरण')),
            entryBox(c, s),
            h('button', { type: 'button', class: 'primary', 'data-next': '', onclick: () => next() }, ...bi('Next question', 'अगला प्रश्न')),
          );
          announce(mark.marks === mark.outOf ? pick('All steps right', 'सभी चरण सही') : pick(`${mark.marks} of ${mark.outOf} right`, `${mark.outOf} में से ${mark.marks} सही`));
        },
      },
      h(
        'div',
        { class: 'tablewrap' },
        h(
          'table',
          { class: 'data inputs adjust-answer' },
          h('caption', {}, ...bi('Statement showing the adjustment (choose Dr or Cr, then the amount)', 'समायोजन दर्शाने वाला विवरण (नाम या जमा चुनें, फिर राशि)')),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ...bi('Particulars', 'विवरण')), ...c.partners.map(p => h('th', { scope: 'col' }, p.name)))),
          h('tbody', {}, ...rows, netRow),
        ),
      ),
      h('div', { class: 'field' }, h('label', { for: 'adjust-account' }, ...bi('The entry goes through:', 'प्रविष्टि किन खातों से होगी:')), accSel),
      preview,
      h('div', { class: 'actions' }, submit, hintBtn, h('button', { type: 'button', class: 'secondary', 'data-new': '', onclick: () => next() }, ...bi('New question', 'नया प्रश्न'))),
    );
    mount(
      body,
      h(
        'section',
        { class: 'adjust-question', 'data-template': q.template, 'data-seed': String(q.seed) },
        h('p', { class: 'eyebrow' }, ...bi(`Board question · ${PA_TEMPLATES.find(t => t.id === q.template)!.en}`, `बोर्ड प्रश्न · ${PA_TEMPLATES.find(t => t.id === q.template)!.hi}`)),
        h('p', { class: 'adjust-qtext', lang: hiOn() ? 'hi' : 'en' }, pick(q.text, q.textHi)),
        h('details', {}, h('summary', {}, pick('Read in Hindi', 'अंग्रेज़ी में पढ़ें')), h('p', { lang: hiOn() ? 'en' : 'hi' }, pick(q.textHi, q.text))),
      ),
      form,
      hintBox,
      out,
    );
    updatePreview(form);
  };
  const next = () => {
    q = paQuestion(newSeed());
    render();
    (body.querySelector('.adjust-qtext') as HTMLElement | null)?.focus?.();
  };
  render();
}
