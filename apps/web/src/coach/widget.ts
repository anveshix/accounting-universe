/**
 * The floating "Luca Pacioli" guide: a draggable launcher button on every page that opens a draggable chat window.
 * Position is remembered on the device (never part of progress). Works with mouse, touch and keyboard (Shift + arrow keys
 * move the launcher). Closing keeps the conversation; Esc closes.
 */
import { h } from '../dom';
import { avatar } from './avatar';
import type { Lang } from './engine';
import { GUIDE_NAME, GUIDE_ROLE } from './persona';
import { createGuide, LANG_KEY, storedGuideLang, type Guide } from './ui';

const POS_KEY = 'au-guide-pos';
const SEEN_KEY = 'au-guide-seen';
interface Pt {
  x: number;
  y: number;
}
interface Saved {
  l?: Pt;
  w?: Pt;
}

const read = (): Saved => {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) ?? '{}') as Saved;
  } catch {
    return {};
  }
};
const write = (s: Saved) => {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: the position lasts for this visit only */
  }
};
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** Put `el` at (x, y) from the top-left, kept fully inside the viewport. */
function place(el: HTMLElement, p: Pt): Pt {
  const r = el.getBoundingClientRect();
  const q = { x: clamp(p.x, 4, innerWidth - r.width - 4), y: clamp(p.y, 4, innerHeight - r.height - 4) };
  el.style.left = `${Math.round(q.x)}px`;
  el.style.top = `${Math.round(q.y)}px`;
  el.style.right = 'auto';
  el.style.bottom = 'auto';
  return q;
}

/** Pointer-drag `handle` to move `target`. A press that moves less than 5 px is a click, not a drag. */
function draggable(handle: HTMLElement, target: HTMLElement, done: (p: Pt) => void, ignore?: (e: PointerEvent) => boolean): { wasDrag: () => boolean } {
  let start: { px: number; py: number; ox: number; oy: number } | null = null;
  let moved = false;
  handle.style.touchAction = 'none';
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || ignore?.(e)) return;
    const r = target.getBoundingClientRect();
    start = { px: e.clientX, py: e.clientY, ox: r.left, oy: r.top };
    moved = false;
    handle.setPointerCapture?.(e.pointerId);
  });
  handle.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.px,
      dy = e.clientY - start.py;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    target.classList.add('luca-dragging');
    place(target, { x: start.ox + dx, y: start.oy + dy });
  });
  const end = () => {
    if (!start) return;
    start = null;
    target.classList.remove('luca-dragging');
    if (moved) {
      const r = target.getBoundingClientRect();
      done({ x: r.left, y: r.top });
    }
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
  return { wasDrag: () => moved };
}

export function mountGuide(host: HTMLElement = document.body): void {
  if (host.querySelector('[data-luca]')) return;
  const saved = read();
  let lang: Lang = storedGuideLang();
  let guide: Guide | null = null;
  let isOpen = false;

  const launcher = h(
    'button',
    { type: 'button', class: 'luca-launcher', 'data-luca-launcher': '', 'aria-expanded': 'false', 'aria-haspopup': 'dialog', 'aria-controls': 'luca-window' },
    avatar(56),
    h('span', { class: 'luca-dot', 'aria-hidden': 'true' }),
  );
  const tip = h('div', { class: 'luca-tip', role: 'status' });
  const body = h('div', { class: 'luca-body' });
  const langBtns = (['en', 'hi'] as const).map(l =>
    h('button', { type: 'button', role: 'radio', class: 'luca-lang', 'data-luca-lang': l, 'aria-checked': String(l === lang), onclick: () => setLang(l) }, l === 'en' ? 'EN' : 'हिं'),
  );
  const closeBtn = h('button', { type: 'button', class: 'luca-close', 'data-luca-close': '', onclick: () => toggle(false) }, '×');
  const title = h('b', {}, GUIDE_NAME);
  const role = h('small', {}, '');
  const head = h(
    'div',
    { class: 'luca-head' },
    h('span', { class: 'luca-head-av' }, avatar(40)),
    h('span', { class: 'luca-head-text' }, title, role),
    h('span', { class: 'luca-langs', role: 'radiogroup', 'aria-label': 'Language' }, ...langBtns),
    closeBtn,
  );
  const win = h('div', { class: 'luca-window', id: 'luca-window', role: 'dialog', 'aria-label': GUIDE_NAME, hidden: true, 'data-luca-window': '' }, head, body);
  const root = h('div', { class: 'luca', 'data-luca': '' }, tip, launcher, win);
  host.append(root);

  const words = () => ({
    open: lang === 'hi' ? 'लूका पैसियोली से पूछें' : 'Ask Luca Pacioli',
    close: lang === 'hi' ? 'बंद करें' : 'Close',
    tip: lang === 'hi' ? 'नमस्ते! मुझसे पूछिए' : 'Namaste! Ask me anything',
  });
  const drawWords = () => {
    const w = words();
    launcher.setAttribute('aria-label', `${w.open}. ${lang === 'hi' ? 'खींचकर कहीं भी रखें' : 'Drag to move'}`);
    launcher.title = w.open;
    closeBtn.setAttribute('aria-label', w.close);
    role.textContent = GUIDE_ROLE[lang];
    tip.textContent = w.tip;
    for (const b of langBtns) b.setAttribute('aria-checked', String(b.dataset['lucaLang'] === lang));
  };
  function setLang(l: Lang) {
    lang = l;
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* storage blocked */
    }
    drawWords();
    guide?.setLang(l);
  }

  const restore = () => {
    if (saved.l) saved.l = place(launcher, saved.l);
    if (saved.w && isOpen) saved.w = place(win, saved.w);
  };
  const lDrag = draggable(launcher, launcher, p => {
    saved.l = p;
    write(saved);
    hideTip();
  });
  draggable(
    head,
    win,
    p => {
      saved.w = p;
      write(saved);
    },
    e => (e.target as HTMLElement).closest('button') !== null,
  );
  launcher.addEventListener('click', () => {
    if (lDrag.wasDrag()) return; // the press was a drag, not a tap
    toggle(!isOpen);
  });
  launcher.addEventListener('keydown', e => {
    const d: Record<string, Pt> = { ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 }, ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 } };
    const v = d[e.key];
    if (!v || !e.shiftKey) return;
    e.preventDefault();
    const r = launcher.getBoundingClientRect();
    saved.l = place(launcher, { x: r.left + v.x, y: r.top + v.y });
    write(saved);
  });
  win.addEventListener('keydown', e => {
    if (e.key === 'Escape') toggle(false);
  });

  /** Open the window next to the launcher (or where the student last left it), kept inside the screen. */
  function openAt() {
    const small = innerWidth <= 640;
    win.style.width = small ? `${innerWidth - 16}px` : '';
    win.style.maxHeight = `${Math.min(innerHeight - 16, small ? Math.round(innerHeight * 0.78) : 640)}px`;
    if (saved.w && !small) {
      place(win, saved.w);
      return;
    }
    const lr = launcher.getBoundingClientRect(),
      wr = win.getBoundingClientRect();
    place(win, small ? { x: 8, y: innerHeight - wr.height - 8 } : { x: lr.right - wr.width, y: lr.top - wr.height - 10 > 4 ? lr.top - wr.height - 10 : lr.bottom + 10 });
  }
  function toggle(on: boolean) {
    hideTip();
    isOpen = on;
    win.hidden = !on;
    launcher.setAttribute('aria-expanded', String(on));
    root.classList.toggle('luca-open', on);
    if (on) {
      if (!guide) {
        guide = createGuide({ idp: 'luca', compact: true, lang });
        body.append(guide.el);
      }
      openAt();
      guide.focus();
    } else launcher.focus();
  }

  function hideTip() {
    tip.classList.remove('show');
  }
  drawWords();
  restore();
  addEventListener('resize', () => {
    restore();
    if (isOpen) openAt();
  });
  // a one-time greeting, so a new student notices the guide
  try {
    if (!localStorage.getItem(SEEN_KEY)) {
      localStorage.setItem(SEEN_KEY, '1');
      setTimeout(() => tip.classList.add('show'), 1200);
      setTimeout(hideTip, 10000);
    }
  } catch {
    /* storage blocked: no greeting */
  }
}
