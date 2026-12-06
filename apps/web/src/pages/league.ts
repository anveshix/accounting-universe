/**
 * League (#/league): race your own last week; optionally make a league card (code + QR) with a nickname and hand it to the
 * teacher, who pastes the class's cards into the board on their own device. Nothing is uploaded. The board ranks by
 * improvement over each student's own last week. The LEAGUE_BOARD machine decides whether pasted cards go on the board.
 */
import { LEAGUE_BOARD, cleanNick, dayKey, makeCard, nickProblem, parseCard, rankBoard, selfLeague, weekIndex, type LeagueCard, type SelfLeague } from '../../../../packages/curriculum/src';
import { Machine } from '../../../../packages/engine/src';
import { h, mount } from '../dom';
import { onDispose, track, unregister } from '../machine-dom';
import { getProject, setProject } from '../store';
import { announce } from '../ui';
import { icon } from '../icons';
import { tr } from '../i18n';
import { state } from '../state';
import { currentRewards } from '../rewards-ui';
import { qrSvg } from '../qr';

const KEY = 'league';
const isHi = () => state.lang === 'hi';
const lang = () => (isHi() ? 'hi' : 'en');
const tz = () => -new Date().getTimezoneOffset();
const ANIMALS = ['OWL', 'FOX', 'TIGER', 'PANDA', 'EAGLE', 'DOLPHIN', 'LION', 'KOALA', 'HAWK', 'OTTER'];
const randomNick = () => ANIMALS[Math.floor(Math.random() * ANIMALS.length)]! + String(10 + Math.floor(Math.random() * 90));
interface Saved {
  nick: string;
  board: LeagueCard[];
}
const isSaved = (v: unknown): v is Saved => !!v && typeof v === 'object' && typeof (v as Saved).nick === 'string' && Array.isArray((v as Saved).board);
const fmt = (day: string) => new Date(day + 'T00:00:00Z').toLocaleDateString(isHi() ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Camera scan with the browser's own BarcodeDetector (no library). Only offered where the browser has it; otherwise the
 *  teacher scans with any phone scanner and pastes the text. Each code read is added to the paste box. */
type Detector = { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> };
function scanButton(box: HTMLTextAreaElement): HTMLElement | null {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (!BD || !navigator.mediaDevices?.getUserMedia) return null;
  const btn = h('button', { type: 'button', 'data-lg-scan': '' }, tr('lg.scan'));
  btn.addEventListener('click', async () => {
    let stream: MediaStream | null = null;
    const video = h('video', { class: 'lg-video', playsinline: true, muted: true, 'aria-label': tr('lg.scanAria') });
    const stop = () => {
      stream?.getTracks().forEach(t => t.stop());
      video.remove();
      done.remove();
    };
    const done = h('button', { type: 'button', onclick: stop }, tr('lg.scanStop'));
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch {
      return announce(tr('lg.scanDenied'));
    }
    video.srcObject = stream;
    btn.after(video, done);
    void video.play().catch(() => {});
    const det = new BD({ formats: ['qr_code'] });
    const seen = new Set(box.value.split(/\s+/));
    const tick = async () => {
      if (!video.isConnected) return;
      try {
        for (const c of await det.detect(video))
          if (c.rawValue.startsWith('L1-') && !seen.has(c.rawValue)) {
            seen.add(c.rawValue);
            box.value = (box.value.trim() + '\n' + c.rawValue).trim();
            announce(tr('lg.scanned'));
          }
      } catch {
        /* a frame that cannot be read is skipped */
      }
      setTimeout(() => void tick(), 400);
    };
    void tick();
  });
  return btn;
}

export function leaguePage(): HTMLElement {
  const today = dayKey(Date.now(), tz()),
    week = weekIndex(today);
  const saved: Saved = { nick: '', board: [] };
  let self: SelfLeague | null = null;
  const m = new Machine(LEAGUE_BOARD, { problem: null as string | null });
  const root = h('div', { class: 'league' });
  const selfBox = h('section', { class: 'panel', 'aria-labelledby': 'lg-self-h', 'data-lg-self': '' });
  const cardBox = h('section', { class: 'panel', 'aria-labelledby': 'lg-card-h' });
  const boardBox = h('section', { class: 'panel lg-board', 'aria-labelledby': 'lg-board-h' });
  const unsub = track(boardBox, m);
  onDispose(() => {
    unsub();
    unregister(m);
  });
  let saves = 0;
  const save = () => {
    const n = ++saves;
    void setProject(KEY, { nick: saved.nick, board: saved.board })
      .catch(() => {})
      .finally(() => root.setAttribute('data-lg-saved', `${n}:${saved.board.length}`));
  };

  function drawSelf() {
    if (!self) return mount(selfBox, h('h3', { id: 'lg-self-h', class: 'flush-top' }, tr('lg.selfTitle')), h('p', { class: 'hint' }, tr('lg.loading')));
    const s = self,
      top = Math.max(s.thisWeek.xp, s.lastWeek.xp, 1);
    const bar = (label: string, xp: number, cls: string, attr: string) =>
      h(
        'div',
        { class: 'lg-row' },
        h('span', {}, label),
        h('div', { class: 'meter', role: 'img', 'aria-label': `${label}: ${xp} XP` }, h('div', { class: `meterfill ${cls}`, style: `width:${Math.round((xp * 100) / top)}%` })),
        h('b', { [attr]: String(xp) }, `${xp} XP`),
      );
    const say = s.status === 'FIRST' ? tr('lg.first') : s.status === 'AHEAD' ? tr('lg.ahead', { n: s.thisWeek.xp - s.lastWeek.xp }) : tr('lg.behind', { n: s.need });
    mount(
      selfBox,
      h('h3', { id: 'lg-self-h', class: 'flush-top' }, tr('lg.selfTitle')),
      bar(tr('lg.thisWeek', { date: fmt(s.thisWeek.start) }), s.thisWeek.xp, 'lg-this', 'data-lg-this'),
      bar(tr('lg.lastWeek', { date: fmt(s.lastWeek.start) }), s.lastWeek.xp, 'lg-last', 'data-lg-last'),
      h('p', { class: `note ${s.status === 'AHEAD' ? 'good' : 'info'}`, 'data-lg-status': s.status }, icon(s.status === 'AHEAD' ? 'medal' : 'target', 20), ' ', say),
      s.status === 'FIRST' ? null : h('p', { class: 'hint' }, tr('lg.pace', { n: s.lastWeekSoFar, days: s.thisWeek.active, last: s.lastWeek.active })),
    );
  }

  function drawCard() {
    const nick = h('input', { id: 'lg-nick', type: 'text', autocomplete: 'off', maxlength: 16, value: saved.nick, 'aria-describedby': 'lg-nick-hint' });
    const msg = h('div', { 'aria-live': 'polite' });
    const out = h('div', { 'data-lg-out': '' });
    const show = () => {
      if (!saved.nick || nickProblem(saved.nick) !== null || !self) return mount(out);
      const code = makeCard({ week, nick: saved.nick, xp: self.thisWeek.xp, last: self.lastWeek.xp });
      mount(
        out,
        h('p', {}, tr('lg.cardIs')),
        h('input', { class: 'tlm-link', type: 'text', readonly: true, value: code, 'aria-label': tr('lg.cardAria'), 'data-lg-code': code }),
        h('figure', { class: 'sheet-qr lg-qr' }, qrSvg(code, tr('lg.qrAria')), h('figcaption', {}, tr('lg.qrCap'))),
        h('p', { class: 'hint' }, tr('lg.cardHonest')),
      );
    };
    mount(
      cardBox,
      h('h3', { id: 'lg-card-h', class: 'flush-top' }, tr('lg.cardTitle')),
      h('p', {}, tr('lg.cardLead')),
      h(
        'form',
        {
          class: 'escape-form',
          onsubmit: (e: Event) => {
            e.preventDefault();
            const n = cleanNick(nick.value);
            const p = nickProblem(n, lang());
            if (p) return mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-lg-refused': '' }, p));
            mount(msg);
            saved.nick = n;
            nick.value = n;
            save();
            show();
            announce(tr('lg.cardMade'));
          },
        },
        h('label', { for: 'lg-nick' }, tr('lg.nick')),
        nick,
        h('p', { id: 'lg-nick-hint', class: 'hint' }, tr('lg.nickHint')),
        h(
          'div',
          { class: 'actions' },
          h('button', { type: 'submit', class: 'primary', 'data-lg-make': '' }, tr('lg.make')),
          h('button', { type: 'button', 'data-lg-random': '', onclick: () => (nick.value = randomNick()) }, tr('lg.random')),
        ),
      ),
      msg,
      out,
    );
    show();
  }

  function drawBoard() {
    const box = h('textarea', { id: 'lg-paste', rows: 4, spellcheck: false, placeholder: 'L1-…' });
    const msg = h('div', { 'aria-live': 'polite' });
    const rows = rankBoard(saved.board);
    mount(
      boardBox,
      h('h3', { id: 'lg-board-h', class: 'flush-top' }, tr('lg.boardTitle')),
      h('p', {}, tr('lg.boardLead')),
      h(
        'form',
        {
          class: 'escape-form',
          onsubmit: (e: Event) => {
            e.preventDefault();
            const codes = box.value.split(/[\s,;]+/).filter(Boolean);
            const res = codes.map(c => parseCard(c, week, lang()));
            const good = res.flatMap(r => (r.ok ? [r.card] : []));
            const bad = res.flatMap(r => (r.ok ? [] : [r.problem]));
            m.ctx = { problem: codes.length === 0 ? tr('lg.pasteFirst') : good.length === 0 ? bad[0]! : null };
            const r = m.send('ADD');
            if (!r.ok) return mount(msg, h('p', { class: 'note bad', role: 'alert', 'data-lg-refused': '' }, m.ctx.problem ?? r.reason ?? ''));
            saved.board = [...saved.board, ...good];
            save();
            drawBoard();
            announce(tr('lg.added', { n: good.length }));
            if (bad.length)
              mount(
                boardBox.querySelector('[data-lg-msg]')!,
                h('div', { class: 'note warn', role: 'alert', 'data-lg-skipped': String(bad.length) }, h('p', {}, tr('lg.skipped', { n: bad.length })), h('ul', {}, ...bad.map(b => h('li', {}, b)))),
              );
          },
        },
        h('label', { for: 'lg-paste' }, tr('lg.paste')),
        box,
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary', 'data-lg-add': '' }, tr('lg.add')), scanButton(box)),
      ),
      h('div', { 'data-lg-msg': '' }, msg),
      rows.length
        ? h(
            'table',
            { class: 'sheet-table', 'data-lg-board': '' },
            h('caption', {}, tr('lg.boardCaption', { n: rows.length })),
            h(
              'thead',
              {},
              h('tr', {}, h('th', { scope: 'col' }, '#'), h('th', { scope: 'col' }, tr('lg.nickCol')), h('th', { scope: 'col' }, tr('lg.gain')), h('th', { scope: 'col' }, tr('lg.xpCol'))),
            ),
            h(
              'tbody',
              {},
              ...rows.map(r =>
                h(
                  'tr',
                  { 'data-lg-rank': String(r.rank) },
                  h('td', {}, String(r.rank)),
                  h('th', { scope: 'row' }, r.nick),
                  h('td', {}, (r.gain > 0 ? '+' : '') + String(r.gain)),
                  h('td', {}, `${r.xp} (${tr('lg.was', { n: r.last })})`),
                ),
              ),
            ),
          )
        : null,
      rows.length
        ? h(
            'button',
            {
              type: 'button',
              'data-lg-clear': '',
              onclick: () => {
                if (!m.send('CLEAR').ok) return;
                saved.board = [];
                save();
                drawBoard();
              },
            },
            tr('lg.clear'),
          )
        : null,
      h('p', { class: 'hint' }, tr('lg.private')),
    );
  }

  mount(
    root,
    h('header', { class: 'labhead' }, h('p', { class: 'eyebrow' }, tr('lg.eyebrow')), h('h2', {}, tr('lg.title')), h('p', { class: 'lead' }, tr('lg.lead'))),
    selfBox,
    cardBox,
    h('details', { class: 'lg-teacher', 'data-lg-teacher': '' }, h('summary', {}, h('b', {}, tr('lg.teacher'))), boardBox),
  );
  drawSelf();
  drawCard();
  drawBoard();
  void Promise.all([getProject(KEY).catch(() => null), currentRewards().catch(() => null)])
    .then(([v, rw]) => {
      if (isSaved(v)) {
        saved.nick = v.nick;
        saved.board = v.board.filter(c => c.week === week);
        if (saved.board.length) {
          m.ctx = { problem: null };
          m.send('ADD');
        }
      }
      self = selfLeague(rw?.r.days ?? [], today);
    })
    .finally(() => {
      drawSelf();
      drawCard();
      drawBoard();
      root.setAttribute('data-lg-ready', '');
    });
  return root;
}
