import './styles.css';
import { clear, h, mount } from './dom';
import { reportPanel } from './report-ui';
import { applyTheme, storedTheme, THEME_MODES, type ThemeMode } from './theme';
import { parseHash } from './router';
import { NAV, resolve, type Resolved, type RouteId } from './routes';
import { Machine } from '@accounting-universe/engine';
import { APP_BOOT, NETWORK } from '@accounting-universe/curriculum';
import { icon } from './icons';
import { HINDI_PAGES, hindiBanner, tr } from './i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';
import { holdDisposers, register, runDisposers } from './machine-dom';
import { state } from './state';
import { t } from '@accounting-universe/curriculum/i18n';
import { getProfile, ready, setProfile, storage, storageMode } from './store';
import { activeProfile, MAIN, profiles } from './profiles';
import { displayName } from './who-ui';
import { SOURCE, UNITS, CLAUSES } from '@accounting-universe/curriculum';
import { labById } from './labs';
import { mountGuide } from './coach/widget';
import { CONTRIBUTORS, DEVELOPER } from './credits';
import { hudElement, initRewards } from './rewards-ui';
import { animatePageEntrance, syncNavIndicator } from './motion';
import { CARDS } from '@accounting-universe/curriculum';
import { hiddenHeading, normaliseHeadings, promotePageHeading } from './headings';
import { ensureScrollRegions } from './scroll-regions';

const main = h('main', { id: 'main', tabindex: -1 });
const navPill = h('span', { class: 'nav-glide', 'aria-hidden': 'true' });
const nav = h('nav', { id: 'nav', 'aria-label': 'Main' });
const net = h('span', { class: 'net', role: 'status' });
const langBtn = h('button', {
  type: 'button',
  class: 'lang',
  'data-lang-toggle': '',
  onclick: () => {
    void setLang(state.lang === 'hi' ? 'en' : 'hi');
  },
});
function drawLang() {
  langBtn.textContent = t(state.lang, 'lang.toggle');
  langBtn.setAttribute('lang', state.lang === 'hi' ? 'en' : 'hi');
  langBtn.setAttribute('aria-label', t(state.lang, 'lang.toggle.aria'));
  root.setAttribute('data-lang', state.lang);
  root.setAttribute('lang', state.lang); // the page language, so screen readers and browsers pick the right voice and hyphenation
  draftBanner.hidden = state.lang !== 'hi' || draftBanner.getAttribute('data-hindi-draft') === 'reviewed';
  for (const f of relabel) f();
  drawNetText();
}
async function setLang(l: 'en' | 'hi') {
  state.lang = l;
  state.profile = { ...state.profile, lang: l };
  drawLang();
  render();
  await setProfile(state.profile);
}

// Everything in the header that has words in it registers a relabel function here; drawLang() runs them all when the language changes.
const relabel: (() => void)[] = [];
const draftBanner = hindiBanner();

function drawNav(active: string | null) {
  clear(nav);
  nav.appendChild(navPill);
  for (const n of NAV)
    nav.appendChild(h('a', { href: n.key === 'Learn' ? `#/class/${state.profile.cls}` : n.hash, ...(n.key === active ? { 'aria-current': 'page' } : {}) }, tr(`nav.${n.key}` as Key)));
  requestAnimationFrame(() => syncNavIndicator(nav, navPill));
}

// --- Display menu: projector mode (high contrast, larger type) lives here, out of the way of the main header ---
function initDisplayMenu(): HTMLElement {
  const saved = (() => {
    try {
      return localStorage.getItem('au-projector') === '1';
    } catch {
      return false;
    }
  })();
  const panelId = 'display-panel';
  const projTitle = h('b', {}),
    projSub = h('small', {});
  const toggle = h(
    'button',
    { type: 'button', class: 'projector-toggle', role: 'switch', 'aria-checked': String(saved) },
    h('span', { class: 'switch-track', 'aria-hidden': 'true' }, h('span', { class: 'switch-knob' })),
    h('span', {}, projTitle, projSub),
  );
  // Light / Dark / Auto for THIS screen (the stylesheet also follows the operating system on its own).
  let theme: ThemeMode = applyTheme(storedTheme());
  const themeName: Record<ThemeMode, Key> = { auto: 'ui.theme.auto', light: 'ui.theme.light', dark: 'ui.theme.dark' };
  const themeBtns = THEME_MODES.map(mode =>
    h(
      'button',
      {
        type: 'button',
        class: 'theme-seg-btn',
        'data-theme-mode': mode,
        'aria-pressed': String(theme === mode),
        onclick: () => {
          theme = applyTheme(mode);
          for (const b of themeBtns) b.setAttribute('aria-pressed', String(b.dataset.themeMode === theme));
        },
      },
      '',
    ),
  );
  const themeTitle = h('b', {}),
    themeSub = h('small', {});
  const themeRow = h('div', { class: 'theme-row' }, h('div', { class: 'theme-copy' }, themeTitle, themeSub), h('div', { class: 'theme-seg', role: 'group' }, ...themeBtns));
  relabel.push(() => {
    themeTitle.textContent = tr('ui.theme');
    themeSub.textContent = tr('ui.theme.sub');
    for (const b of themeBtns) {
      b.textContent = tr(themeName[b.dataset.themeMode as ThemeMode] as Key);
      b.setAttribute('aria-label', tr(themeName[b.dataset.themeMode as ThemeMode] as Key));
    }
  });
  const panel = h('div', { id: panelId, class: 'display-panel', role: 'group', hidden: true }, themeRow, toggle);
  const btnText = h('span', {});
  const btn = h('button', { type: 'button', class: 'display-btn', 'aria-expanded': 'false', 'aria-controls': panelId }, icon('display', 16), btnText);
  relabel.push(() => {
    btnText.textContent = tr('ui.display');
    btn.setAttribute('aria-label', tr('ui.display.aria'));
    panel.setAttribute('aria-label', tr('ui.display.aria'));
    projTitle.textContent = tr('ui.projector');
    projSub.textContent = tr('ui.projector.sub');
  });
  const wrap = h('div', { class: 'display-menu' }, btn, panel);
  const apply = (on: boolean) => {
    document.documentElement.classList.toggle('projector', on);
    toggle.setAttribute('aria-checked', String(on));
    try {
      localStorage.setItem('au-projector', on ? '1' : '0');
    } catch {
      /* storage may be blocked */
    }
  };
  const isOpen = () => !panel.hasAttribute('hidden');
  const setOpen = (open: boolean) => {
    panel.toggleAttribute('hidden', !open);
    btn.setAttribute('aria-expanded', String(open));
  };
  if (saved) document.documentElement.classList.add('projector');
  toggle.onclick = () => apply(!document.documentElement.classList.contains('projector'));
  btn.onclick = () => setOpen(!isOpen());
  document.addEventListener('click', e => {
    if (isOpen() && !wrap.contains(e.target as Node)) setOpen(false);
  });
  wrap.addEventListener('keydown', e => {
    if ((e as KeyboardEvent).key === 'Escape' && isOpen()) {
      setOpen(false);
      btn.focus();
    }
  });
  return wrap;
}
const boot_ = new Machine(APP_BOOT),
  network = new Machine(NETWORK);
register(boot_);
register(network);
const root = document.documentElement;
root.setAttribute('data-app', boot_.state.toLowerCase());
root.setAttribute('data-net', network.state.toLowerCase());
boot_.subscribe(m => root.setAttribute('data-app', m.state.toLowerCase()));
network.subscribe(m => root.setAttribute('data-net', m.state.toLowerCase()));
const banner = h('div', { class: 'banner', role: 'alert', hidden: true });
function drawBanner() {
  const memory = storage.is('MEMORY'),
    degraded = storage.is('DEGRADED');
  banner.hidden = !(memory || degraded);
  if (banner.hidden) return;
  banner.replaceChildren(
    h('b', {}, memory ? 'Progress cannot be saved on this device right now. ' : 'Saving to this device just failed. '),
    memory ? 'Your browser is blocking storage (private mode?). Everything still works, but your progress will be lost when you close this tab. ' : 'Recent progress is only held in memory. ',
    h('a', { href: '#/progress' }, 'Export a copy on My Progress'),
    '.',
  );
}
function drawNetText() {
  const online = navigator.onLine;
  net.textContent = online ? tr('ui.online') : tr('ui.offline');
  net.className = 'net ' + (online ? 'on' : 'off');
}
function drawNet() {
  network.send(navigator.onLine ? 'WENT_ONLINE' : 'WENT_OFFLINE');
  drawNetText();
}

let headingWatch: MutationObserver | null = null;

/** Keep one `h1` and a contiguous outline on a page that may still be drawing; also keeps the document title true. */
function watchHeadings(page: HTMLElement, id: RouteId, nested: boolean): void {
  headingWatch?.disconnect();
  // Headings are fixed in the same microtask as the mutation that broke them, so a page that redraws itself (data
  // arriving, a choice re-rendering a panel) never shows a frame, or a screen reader a moment, without its h1. The
  // fixes are idempotent, so the mutations they cause settle on the next pass.
  const fixHeadings = () => {
    if (!page.isConnected) return;
    if (!page.querySelector('h1')) {
      // routes whose first heading is a filter ("Class XI") get their page name as the heading instead
      if (FORCED_TITLES.has(id) || !promotePageHeading(page)) page.prepend(hiddenHeading(routeName(id)));
    }
    normaliseHeadings(page);
  };
  // Scroll regions need layout (scrollWidth), so they wait for the next frame and are batched.
  let queued = false;
  const settle = () => {
    queued = false;
    if (!page.isConnected) return;
    ensureScrollRegions(page);
    document.title = pageTitle(page.querySelector('h1')?.textContent, id, nested);
  };
  fixHeadings();
  settle();
  headingWatch = new MutationObserver(() => {
    fixHeadings();
    if (queued) return;
    queued = true;
    requestAnimationFrame(settle);
  });
  headingWatch.observe(page, { childList: true, subtree: true });
}

/**
 * Pages are pulled in when they are opened (UX audit 2026-11, F10). The old build shipped every page — all 40 of them,
 * with the whole question bank — in one 840 KB (gzip) file before the first screen could paint; `#/` needs none of it
 * beyond the home page itself. Each page module is fetched on its first visit and reused after that (see `use` below).
 */
let simLabs: typeof import('./sim-labs') | undefined;

/**
 * A page module is fetched the first time its page opens and kept after that. Re-renders inside a page (a class
 * choice, a route switch, the language toggle) then mount in the same tick, as they did before pages were split: no
 * blank frame, and focus and scroll stay where the reader left them. Only a first visit to a page waits for the network.
 */
const PAGE_MODULES = {
  about: () => import('./pages/about'),
  adjust: () => import('./pages/adjust'),
  arcs: () => import('./pages/arcs'),
  assignment: () => import('./pages/assignment'),
  boss: () => import('./pages/boss'),
  build: () => import('./pages/build'),
  business: () => import('./pages/business'),
  cards: () => import('./pages/cards'),
  cas: () => import('./pages/cas'),
  chapters: () => import('./pages/chapters'),
  check: () => import('./pages/check'),
  classpage: () => import('./pages/classpage'),
  countdown: () => import('./pages/countdown'),
  crisis: () => import('./pages/crisis'),
  desk: () => import('./pages/desk'),
  detective: () => import('./pages/detective'),
  erp: () => import('./pages/erp'),
  escape: () => import('./pages/escape'),
  home: () => import('./pages/home'),
  lab: () => import('./pages/lab'),
  league: () => import('./pages/league'),
  ledger: () => import('./pages/ledger'),
  map: () => import('./pages/map'),
  materials: () => import('./pages/materials'),
  notes: () => import('./pages/notes'),
  paper: () => import('./pages/paper'),
  peer: () => import('./pages/peer'),
  practice: () => import('./pages/practice'),
  progress: () => import('./pages/progress'),
  project: () => import('./pages/project'),
  rescue: () => import('./pages/rescue'),
  run: () => import('./pages/run'),
  simLabs: () => import('./sim-labs'),
  simulators: () => import('./pages/simulators'),
  study: () => import('./pages/study'),
  teacher: () => import('./pages/teacher'),
  tlm: () => import('./pages/tlm'),
  trainer: () => import('./pages/trainer'),
  tutor: () => import('./pages/tutor'),
  voucher: () => import('./pages/voucher'),
  weak: () => import('./pages/weak'),
  worksheet: () => import('./pages/worksheet'),
};
type PageModules = typeof PAGE_MODULES;
type Sync<T> = T | Promise<T>;
const loaded = new Map<keyof PageModules, unknown>();
function use<K extends keyof PageModules, U>(key: K, draw: (m: Awaited<ReturnType<PageModules[K]>>) => U): Sync<U> {
  type M = Awaited<ReturnType<PageModules[K]>>;
  if (loaded.has(key)) return draw(loaded.get(key) as M);
  const token = renderToken;
  return (PAGE_MODULES[key]() as Promise<M>).then(m => {
    loaded.set(key, m);
    // A first visit draws when its module arrives. If the student has navigated again meanwhile, this page is never
    // mounted, so release what it registered instead of leaving its machines live until the next navigation.
    const built = holdDisposers(() => draw(m));
    if (token === renderToken) built.keep();
    else built.drop();
    return built.value;
  });
}

function pageFor(r: Resolved): Sync<HTMLElement> {
  const [a, b, c] = r.rest;
  switch (r.id) {
    case 'home':
      return use('home', m => m.homePage(render));
    case 'class':
      return use('classpage', m => m.classPage(a === 'XII' ? 'XII' : 'XI'));
    case 'labs':
      return use('classpage', m => m.labsIndex());
    case 'sims':
      return use('simulators', m => m.simsIndex());
    case 'sim':
      return a ? use('simulators', m => m.simPage(a)) : notFound();
    case 'sim-lab':
      return use('simLabs', m => {
        simLabs = m;
        const box = h('div');
        if (a) m.simLabPage(box, a);
        else box.appendChild(notFound());
        return box;
      });
    case 'lab': {
      const lab = a ? labById(a) : undefined;
      return lab ? use('lab', m => m.labPage(lab, 'learn', b)) : notFound();
    }
    case 'ledger':
      return use('ledger', m => m.ledgerPage());
    case 'practice':
      return use('practice', m => m.practicePage(a, b, c));
    case 'cards':
      return use('cards', m => {
        const card = a ? CARDS.find(x => x.id === a) : undefined;
        return card ? m.cardPage(card) : m.cardsIndex();
      });
    case 'trainer':
      return use('trainer', m => m.trainerPage());
    case 'build':
      return use('build', m => m.buildPage());
    case 'crisis':
      return use('crisis', m => m.crisisPage(a));
    case 'study':
      return use('study', m => m.studyPage(a));
    case 'about':
      return use('about', m => m.aboutPage());
    case 'paper':
      return use('paper', m => m.paperPage(r.rest));
    case 'cas':
      return use('cas', m => m.casPage());
    case 'project':
      return use('project', m => m.projectPage(a === 'XII' ? 'XII' : 'XI', state.profile.route));
    case 'rescue':
      return use('rescue', m => m.rescuePage(a));
    case 'weak':
      return use('weak', m => m.weakPage(a));
    case 'desk':
      return use('desk', m => m.deskPage(a));
    case 'adjust':
      return use('adjust', m => m.adjustPage(a));
    case 'chapter':
      return use('chapters', m => m.chaptersPage(r.rest));
    case 'check':
      return use('check', m => m.checkPage(a));
    case 'assignment':
      return use('assignment', m => m.assignmentPage(a!));
    case 'tlm':
      return use('tlm', m => m.tlmPage(a));
    case 'detective':
      return use('detective', m => m.detectivePage(a));
    case 'run':
      return use('run', m => m.runPage());
    case 'voucher':
      return use('voucher', m => m.voucherPage());
    case 'boss':
      return use('boss', m => m.bossPage(a));
    case 'escape':
      return use('escape', m => m.escapePage(a));
    case 'business':
      return use('business', m => m.businessPage());
    case 'arc':
      return use('arcs', m => m.arcsPage(r.rest));
    case 'countdown':
      return use('countdown', m => m.countdownPage());
    case 'league':
      return use('league', m => m.leaguePage());
    case 'erp':
      return use('erp', m => m.erpPage());
    case 'map':
      return use('map', m => m.mapPage(a));
    case 'explain':
      return use('peer', m => m.explainPage());
    case 'tutor':
      return use('tutor', m => m.tutorPage());
    case 'progress':
      return use('progress', m => m.progressPage());
    case 'teacher':
      return r.rest[0] === 'worksheet' ? use('worksheet', m => m.worksheetPage(r.rest.slice(1))) : use('teacher', m => m.teacherPage());
    case 'notes':
      return use('notes', m => m.notesPage(a));
    case 'materials':
      return use('materials', m => m.materialsPage(a));
    default:
      return notFound();
  }
}

let renderToken = 0;

function render(): void | Promise<void> {
  const token = ++renderToken;
  runDisposers(); // stop timers / ignore late results of the page we are leaving
  simLabs?.disposeActiveSimLab();
  const { path } = parseHash(),
    r = resolve(path);
  drawNav(r.nav);
  clear(main);
  main.setAttribute('data-route', r.id);
  const failed = (e: unknown): HTMLElement => {
    console.error(e);
    return h(
      'div',
      { class: 'panel' },
      h('h2', {}, 'Something went wrong'),
      h('p', { class: 'note bad', role: 'alert' }, e instanceof Error ? e.message : String(e)),
      h('a', { href: '#/' }, 'Go home'),
    );
  };
  let next: Sync<HTMLElement>;
  try {
    next = pageFor(r);
  } catch (e) {
    next = failed(e);
  }
  // A page whose module is already loaded mounts now; a first visit mounts when its module arrives, unless a newer
  // navigation has started meanwhile.
  if (next instanceof Promise)
    return next.catch(failed).then(page => {
      if (token === renderToken) mountPage(page, r.id, path.length > 0);
    });
  mountPage(next, r.id, path.length > 0);
}

function mountPage(page: HTMLElement, id: RouteId, nested: boolean): void {
  // In Hindi mode, pages whose text is not translated yet stay English: say so, and mark the language so screen readers read them correctly.
  const englishOnly = state.lang === 'hi' && !HINDI_PAGES.has(id);
  if (englishOnly) main.setAttribute('lang', 'en');
  else main.removeAttribute('lang');
  // #/tlm is a primary nav item, so it gets a specific note instead of the generic one (UX audit 2026-11, F11).
  if (englishOnly) main.appendChild(h('p', { class: 'note warn english-only-note', lang: 'hi', 'data-english-only': '' }, tr(id === 'tlm' ? 'ui.tlmEnglish' : 'ui.englishOnly')));
  main.appendChild(page);
  // One page heading, and no skipped levels (UX audit 2026-11, F4): the first h2 becomes the h1 (identical type
  // treatment), and any jump of more than one level is closed up. Pages draw asynchronously, so keep watching the
  // mounted page instead of fixing the first frame and hoping.
  watchHeadings(page, id, nested);
  animatePageEntrance(page);
  window.scrollTo(0, 0);
}
/** Human name for a route that renders no heading of its own. */
const ROUTE_NAMES: Partial<Record<RouteId, string>> = {
  home: 'Home',
  progress: 'My progress',
  teacher: 'Teacher dashboard',
  tlm: 'Classroom TLM',
  notes: 'Notes',
  materials: 'Chapter materials',
  about: 'About',
  tutor: 'Ask the Coach',
};

/** Routes whose first heading is a control label rather than the page's name. */
const FORCED_TITLES = new Set<RouteId>(['progress']);

function routeName(id: RouteId): string {
  return ROUTE_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
}

/** `Page name · Accounting Universe`, never doubling the brand and never leaving the home page undescribed. */
function pageTitle(raw: string | null | undefined, id: RouteId, nested: boolean): string {
  const brand = 'Accounting Universe';
  const text = (raw ?? '').replace(/\s+/g, ' ').trim();
  const name = text && text !== brand ? text : routeName(id);
  if (!nested && id === 'home') return `${brand} — learn CBSE Accountancy by doing it`;
  return name === brand ? brand : `${name} · ${brand}`;
}

const notFound = () => h('div', { class: 'panel' }, h('h2', {}, 'Page not found'), h('p', {}, 'That address does not exist. '), h('a', { href: '#/' }, 'Go home'));

function siteFooter(): HTMLElement {
  const syl = h('span', {}),
    counts = h('span', {}),
    saved = h('span', {});
  const more: [string, string][] = [
    ['#/notes', 'foot.notes'],
    ['#/materials', 'foot.materials'],
    ['#/tutor', 'foot.help'],
    ['#/about', 'foot.about'],
  ];
  const moreNav = h('div', { class: 'foot-more', role: 'group', 'aria-label': tr('foot.more') });
  const drawMore = () => {
    moreNav.setAttribute('aria-label', tr('foot.more'));
    mount(moreNav, ...more.map(([href, k]) => h('a', { href }, tr(k as Key))));
  };
  relabel.push(drawMore);
  const link = h('a', { href: SOURCE.url, rel: 'noopener', target: '_blank', lang: 'en' }, SOURCE.document);
  relabel.push(() => {
    syl.textContent = tr('home.foot.syllabus');
    counts.textContent = tr('home.foot.counts', { units: UNITS.length, topics: CLAUSES.length });
    saved.textContent = tr(storageMode === 'indexeddb' ? 'home.foot.saved' : 'home.foot.limited');
  });
  // "Report an error" on every page (the practice, paper and study pages also have their own, with more detail)
  const report = reportPanel(() => ({ page: location.hash.slice(1) || '/' }), { compact: true });
  relabel.push(() => {
    const s = report.querySelector('summary');
    if (s) s.textContent = tr('err.btn');
  });
  return h(
    'footer',
    { class: 'app-footer' },
    h(
      'div',
      { class: 'foot-inner' },
      moreNav,
      report,
      h('p', { class: 'foot-note' }, syl, link, counts, ' ', saved, ' ', h('a', { href: 'learn/' }, 'All chapters (सभी अध्याय)')),
      h(
        'p',
        { class: 'foot-credit', lang: 'en' },
        '© ',
        String(new Date().getFullYear()),
        ' ',
        h('b', {}, DEVELOPER.brand),
        ' - ',
        DEVELOPER.name,
        ' ',
        h('span', { class: 'foot-role' }, '(Developer ', h('span', { lang: 'hi' }, 'विकासकर्ता'), ')'),
      ),
      h(
        'p',
        { class: 'foot-thanks', lang: 'en', 'data-foot-contributors': '' },
        'Acknowledgement ',
        h('span', { lang: 'hi' }, '(आभार)'),
        ': ',
        ...CONTRIBUTORS.flatMap((c, i) => [
          i ? '; ' : '',
          h('b', {}, c.name),
          c.detail ? `, ${c.detail} ` : ' ',
          h('span', { class: 'foot-role' }, `(${c.role}, `, h('span', { lang: 'hi' }, c.roleHi), ')'),
        ]),
        ' · ',
        h('a', { href: '#/about' }, 'Credits'),
      ),
    ),
  );
}

async function boot() {
  const app = document.getElementById('app')!;
  const menu = h('button', {
    type: 'button',
    class: 'menu',
    'aria-expanded': 'false',
    'aria-controls': 'nav',
    onclick: () => {
      const open = nav.classList.toggle('open');
      menu.setAttribute('aria-expanded', String(open));
    },
  });
  const displayMenu = initDisplayMenu();
  const skip = h('a', {
    class: 'skip',
    href: '#main',
    onclick: (e: Event) => {
      e.preventDefault();
      main.focus();
    },
  });
  const tagline = h('span', {});
  relabel.push(() => {
    menu.replaceChildren(icon('menu', 16), document.createTextNode(' ' + tr('ui.menu')));
    skip.textContent = tr('ui.skip');
    tagline.textContent = tr('ui.tagline');
  });
  app.append(
    skip,
    h(
      'header',
      { class: 'top' },
      h('a', { class: 'brand', href: '#/' }, h('div', { class: 'brand-text' }, h('b', { lang: 'en' }, 'Accounting Universe'), tagline)),
      net,
      h('span', { class: 'hud-wrap', lang: 'en' }, hudElement()),
      displayMenu,
      langBtn,
      menu,
    ),
    draftBanner,
    banner,
    nav,
    main,
    siteFooter(),
  );
  for (const f of relabel) f(); // header words in the saved language before the first paint of the page
  await ready();
  drawBanner();
  storage.subscribe(drawBanner);
  const p = await getProfile();
  const who = activeProfile();
  if (p) {
    state.profile = p;
    state.lang = p.lang ?? 'en';
  } else {
    // a student just added on this device starts with the name they were added under, and the device's language
    if (who.id !== MAIN) state.profile = { ...state.profile, name: who.name, lang: state.lang };
    await setProfile(state.profile);
  }
  if (profiles().length > 1) {
    const chip = h('a', { class: 'who-chip', href: '#/progress', 'data-who-chip': '' }, '👤 ', h('span', {}, displayName({ ...who, name: state.profile.name || who.name })));
    relabel.push(() => chip.setAttribute('aria-label', tr('who.chip', { n: state.profile.name || displayName(who) })));
    app.querySelector('header.top .brand')?.after(chip);
  }
  drawLang();
  window.addEventListener('hashchange', () => {
    nav.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
    render();
  });
  window.addEventListener('resize', () => syncNavIndicator(nav, navPill), { passive: true });
  window.addEventListener('online', drawNet);
  window.addEventListener('offline', drawNet);
  drawNet();
  render();
  initRewards();
  mountGuide();
  boot_.send('BOOTED');
  if ('serviceWorker' in navigator && location.protocol !== 'file:')
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is optional */
    });
}
boot().catch(e => {
  boot_.send('CRASHED');
  main.replaceChildren(
    h(
      'div',
      { class: 'panel', role: 'alert' },
      h('h2', {}, 'The app could not start'),
      h('p', {}, e instanceof Error ? e.message : String(e)),
      h('button', { type: 'button', class: 'primary', onclick: () => location.reload() }, 'Reload'),
    ),
  );
});
