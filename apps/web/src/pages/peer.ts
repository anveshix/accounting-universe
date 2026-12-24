/**
 * Explain in 60 seconds (#/explain): record or choose a short clip, pass the automatic filter, hand it to a classmate, get it
 * scored on a fixed rubric. Everything stays on the device unless the learner saves a file and gives it to someone.
 * There is no feed, no chat and no comment box. Rules: packages/curriculum/src/peer.ts.
 */
import { Machine } from '@accounting-universe/engine';
import {
  CLAUSES,
  CLIP_MAX_BYTES,
  CLIP_MAX_SECONDS,
  NAME_MAX,
  PEER_BADGES,
  PEER_RECORDER,
  PEER_REVIEW,
  RUBRIC,
  aiBlock,
  approved,
  clauseById,
  clipFile,
  parseClipFile,
  parseReviewFile,
  peerRewards,
  reviewFile,
  sameName,
  screenClip,
  totalOf,
  type AiVerdict,
  type Review,
  type Scores,
} from '@accounting-universe/curriculum';
import { h, mount } from '../dom';
import { onDispose, stamp, track } from '../machine-dom';
import { state } from '../state';
import { clips, removeClip, saveClip, type StoredClip } from '../store';
import { announce } from '../ui';

const TUTOR_URL: string = (import.meta.env.VITE_TUTOR_URL as string | undefined) ?? '';
const MODERATE_URL = TUTOR_URL ? TUTOR_URL.replace(/tutor\/?$/, 'moderate') : '';

async function aiCheck(script: string, clause: string): Promise<AiVerdict> {
  try {
    const ctl = new AbortController(),
      t = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(MODERATE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: ctl.signal,
      body: JSON.stringify({ script, topic: clauseById(clause)?.title ?? clause }),
    });
    clearTimeout(t);
    const v = ((await r.json()) as { verdict?: AiVerdict }).verdict;
    return r.ok && v ? v : 'NOT_CHECKED';
  } catch {
    return 'NOT_CHECKED';
  }
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const toBase64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    // the MIME type may hold commas ("codecs=vp9,opus"), so cut after the base64 marker, not at the first comma
    r.onload = () => res(String(r.result).split(';base64,')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
const fromBase64 = (s: string, type: string) => new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type });

export function explainPage(): HTMLElement {
  const urls: string[] = [];
  let stream: MediaStream | null = null;
  const stopStream = () => {
    stream?.getTracks().forEach(t => t.stop());
    stream = null;
  };
  onDispose(() => {
    stopStream();
    urls.splice(0).forEach(u => URL.revokeObjectURL(u));
  });
  const player = (blob: Blob): HTMLMediaElement => {
    const url = URL.createObjectURL(blob);
    urls.push(url);
    return h((blob.type.startsWith('audio') ? 'audio' : 'video') as 'video', { src: url, controls: true, playsinline: true, preload: 'metadata' });
  };

  const scoreLine = h('div', { class: 'panel', 'data-peer-score': '' });
  const list = h('ul', { class: 'peer-list', 'data-peer-list': '' });

  // ── record ──
  const rec = new Machine(PEER_RECORDER, { blocks: 0 });
  let media: Blob | null = null,
    seconds = 0,
    stopRecording: (() => void) | null = null;
  const name = h('input', { id: 'peer-name', maxlength: NAME_MAX, autocomplete: 'off' });
  const topic = h('select', { id: 'peer-topic' }, ...CLAUSES.filter(c => c.unit !== 'XI.P' && c.unit !== 'XII.P').map(c => h('option', { value: c.id }, `${c.id} · ${c.title}`)));
  const script = h('textarea', { id: 'peer-script', maxlength: 2000 });
  const picture = h('input', { type: 'checkbox', id: 'peer-video', checked: true });
  const useAi = h('input', { type: 'checkbox', id: 'peer-ai' });
  const stage = h('div', {});
  const result = h('div', { 'aria-live': 'polite', 'data-peer-result': '' });
  const record = h('button', { type: 'button', class: 'primary', onclick: () => void start() }, 'Record');
  const stop = h('button', { type: 'button', onclick: () => stopRecording?.() }, 'Stop');
  const save = h('button', { type: 'button', class: 'primary', onclick: () => void submit() }, 'Check and save');
  const discard = h('button', { type: 'button', onclick: () => reset() }, 'Discard');
  const chooser = h('input', { type: 'file', id: 'peer-choose', accept: 'video/*,audio/*', onchange: () => void choose() });

  const warn = (...lines: string[]) => mount(result, h('div', { class: 'note warn', role: 'alert' }, h('ul', {}, ...lines.map(l => h('li', {}, l)))));
  const sync = () => {
    stop.hidden = !rec.is('RECORDING');
    record.hidden = rec.is('RECORDING');
    save.hidden = discard.hidden = !rec.is('READY');
  };
  function reset() {
    if (rec.is('RECORDING')) stopRecording?.();
    rec.send(rec.is('SAVED') ? 'AGAIN' : 'DISCARD');
    media = null;
    stage.textContent = '';
    chooser.value = '';
    sync();
  }
  function ready(blob: Blob, secs: number) {
    media = blob;
    seconds = secs;
    mount(stage, player(blob), h('p', { class: 'muted-line' }, `${Math.round(secs)} seconds`));
    sync();
  }
  async function start() {
    if (rec.is('SAVED') || rec.is('READY')) reset();
    mount(result);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return warn('This browser cannot record. Choose a clip file instead.');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: picture.checked ? { width: 480, height: 360, facingMode: 'environment' } : false });
    } catch {
      return warn('The camera or microphone was not allowed. Allow it in the browser, or choose a clip file.');
    }
    const parts: Blob[] = [],
      recorder = new MediaRecorder(stream, { videoBitsPerSecond: 300_000, audioBitsPerSecond: 48_000 });
    const began = performance.now();
    const limit = setTimeout(() => stopRecording?.(), CLIP_MAX_SECONDS * 1000);
    recorder.ondataavailable = e => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onstop = () => {
      clearTimeout(limit);
      stopStream();
      stopRecording = null;
      if (rec.send('STOP').ok) ready(new Blob(parts, { type: recorder.mimeType }), Math.min(CLIP_MAX_SECONDS, (performance.now() - began) / 1000));
    };
    stopRecording = () => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    rec.send('START');
    const live = h('video', { muted: true, autoplay: true, playsinline: true });
    live.muted = true;
    live.srcObject = stream;
    mount(stage, live, h('p', { class: 'note info', role: 'status' }, `Recording. It stops by itself at ${CLIP_MAX_SECONDS} seconds.`));
    recorder.start(1000);
    sync();
  }
  async function choose() {
    const file = chooser.files?.[0];
    if (!file) return;
    mount(result);
    if (!/^(video|audio)\//.test(file.type) || file.size > CLIP_MAX_BYTES) return warn('Choose a video or audio file smaller than 12 MB.');
    const probe = player(file);
    const secs = await new Promise<number>(res => {
      probe.onloadedmetadata = () => res(probe.duration);
      probe.onerror = () => res(NaN);
    });
    if (!Number.isFinite(secs)) return warn('The length of this file cannot be read. Record the clip here instead.');
    if (rec.is('SAVED')) rec.send('AGAIN');
    rec.send('CHOOSE');
    ready(file, secs);
  }
  async function submit() {
    if (!media || !rec.is('READY')) return;
    if (!name.value.trim()) return warn('Type your name or roll nickname first.');
    const reasons = screenClip({ clause: topic.value, script: script.value, seconds, bytes: media.size }).map(b => b.message);
    let ai: AiVerdict = 'NOT_CHECKED';
    if (!reasons.length && useAi.checked) {
      save.disabled = true;
      ai = await aiCheck(script.value, topic.value);
      save.disabled = false;
      const why = aiBlock(ai);
      if (why) reasons.push(why);
    }
    rec.ctx = { blocks: reasons.length };
    if (!rec.send('SAVE').ok) return warn(...reasons);
    await saveClip({
      id: crypto.randomUUID(),
      clause: topic.value,
      author: name.value.trim(),
      script: script.value.trim(),
      seconds: Math.round(seconds),
      createdAt: Date.now(),
      mime: media.type,
      mine: true,
      media,
      ai,
    });
    mount(result, h('p', { class: 'note ok', role: 'status' }, 'Saved on this device. Now ask a classmate to review it below, or save the clip file and give it to them.'));
    announce('Clip saved, waiting for a classmate to review it.');
    sync();
    await refresh();
  }

  // ── import a classmate's clip, or the review of yours ──
  const imported = h('div', { 'aria-live': 'polite', 'data-peer-import': '' });
  const importer = h('input', { type: 'file', id: 'peer-import', accept: '.json,application/json', onchange: () => void importFile() });
  async function importFile() {
    const file = importer.files?.[0];
    if (!file) return;
    const say = (cls: string, text: string) => mount(imported, h('p', { class: `note ${cls}`, role: 'status' }, text));
    if (file.size > CLIP_MAX_BYTES * 1.5) return say('warn', 'That file is too large.');
    const text = await file.text();
    importer.value = '';
    const all = await clips();
    const rv = parseReviewFile(text);
    if (rv.ok) {
      const mine = all.find(c => c.mine && c.id === rv.value.clipId);
      if (!mine) return say('warn', 'This review is for a clip that is not on this device.');
      if (mine.review) return say('warn', 'This clip already has a review.');
      if (sameName(mine.author, rv.value.review.reviewer)) return say('warn', 'You cannot review your own explanation.');
      await saveClip({ ...mine, review: rv.value.review });
      say('ok', 'Review added.');
      return refresh();
    }
    const cl = parseClipFile(text);
    if (!cl.ok) return say('warn', cl.why);
    if (all.some(c => c.id === cl.value.meta.id)) return say('warn', 'This clip is already on this device.');
    const { meta } = cl.value,
      blob = fromBase64(cl.value.media, meta.mime);
    // never trust the sender's device: the filter runs again here
    const reasons = screenClip({ clause: meta.clause, script: meta.script, seconds: meta.seconds, bytes: blob.size });
    if (reasons.length) return say('warn', `Blocked: ${reasons.map(r => r.message).join(' ')}`);
    await saveClip({ ...meta, mine: false, media: blob, ai: 'NOT_CHECKED' });
    say('ok', `Clip from ${meta.author} added. Watch it and score it below.`);
    await refresh();
  }

  // ── review and list ──
  function reviewForm(c: StoredClip, media: HTMLMediaElement): HTMLElement {
    const m = new Machine(PEER_REVIEW, { watched: false, complete: false, own: false, named: false });
    const who = h('input', { id: `rv-${c.id}`, maxlength: NAME_MAX, autocomplete: 'off' });
    const flag = h('input', { type: 'checkbox' });
    const why = h('p', { class: 'hint', 'aria-live': 'polite' });
    let watched = false;
    media.addEventListener('ended', () => (watched = true));
    // a clip that runs past the limit is flagged whatever the file claimed
    media.addEventListener('timeupdate', () => {
      if (media.currentTime > CLIP_MAX_SECONDS + 1) flag.checked = true;
    });
    const rows = RUBRIC.map(r =>
      h('fieldset', {}, h('legend', {}, r.label), ...r.levels.map((label, i) => h('label', {}, h('input', { type: 'radio', name: `${c.id}-${r.id}`, value: i }), `${i} · ${label}`))),
    );
    const form = h(
      'form',
      {
        class: 'peer-rubric',
        onsubmit: (e: Event) => {
          e.preventDefault();
          void send();
        },
      },
      h('div', { class: 'field' }, h('label', { for: `rv-${c.id}` }, 'Your name (the reviewer)'), who),
      ...rows,
      h('label', { class: 'peer-check' }, flag, 'Something in the recording is unsafe or not about studies'),
      h('button', { type: 'submit', class: 'primary' }, 'Submit review'),
      why,
    );
    track(form, m);
    async function send() {
      const picked = RUBRIC.map(r => form.querySelector<HTMLInputElement>(`input[name="${c.id}-${r.id}"]:checked`)?.value);
      m.ctx = { watched, complete: picked.every(v => v !== undefined), own: sameName(who.value, c.author), named: !!who.value.trim() };
      const r = m.send('SUBMIT');
      if (!r.ok) {
        why.textContent = r.reason ?? '';
        return;
      }
      stamp(form, m);
      const scores = Object.fromEntries(RUBRIC.map((x, i) => [x.id, Number(picked[i])])) as Scores;
      const review: Review = { reviewer: who.value.trim(), scores, flagged: flag.checked, at: Date.now() };
      // a flagged clip from a classmate is removed from this device; the review file still tells the author
      if (!c.mine) download(`review-for-${c.author}.json`, reviewFile(c.id, review));
      if (!c.mine && review.flagged) await removeClip(c.id);
      else await saveClip({ ...c, review });
      announce(approved(review) ? 'Approved.' : 'Sent back.');
      await refresh();
    }
    return h('details', {}, h('summary', {}, 'Review this clip'), form);
  }
  function item(c: StoredClip): HTMLElement {
    const m = player(c.media);
    const r = c.review;
    const status = !r
      ? 'Waiting for a classmate'
      : approved(r)
        ? `Approved by ${r.reviewer} · ${totalOf(r.scores)}/8`
        : r.flagged
          ? `Removed by ${r.reviewer} as unsafe or off-topic`
          : `Sent back by ${r.reviewer} · ${totalOf(r.scores)}/8`;
    const body: HTMLElement[] = [
      h('h4', {}, `${c.clause} · ${clauseById(c.clause)?.title ?? ''}`),
      h('p', { class: 'muted-line' }, `${c.mine ? 'My clip' : `From ${c.author}`} · ${c.seconds} s · AI check: ${c.ai === 'OK' ? 'passed' : 'not done'}`),
      h('p', { 'data-peer-status': r ? (approved(r) ? 'approved' : 'returned') : 'waiting' }, h('b', {}, status)),
    ];
    // a flagged clip is not played again
    if (!r?.flagged) body.push(m, h('details', {}, h('summary', {}, 'Script'), h('p', {}, c.script)));
    const actions = h('div', { class: 'actions' });
    if (c.mine && !r)
      actions.append(
        h(
          'button',
          {
            type: 'button',
            onclick: async () =>
              download(
                `clip-${c.author}.json`,
                clipFile({ id: c.id, clause: c.clause, author: c.author, script: c.script, seconds: c.seconds, createdAt: c.createdAt, mime: c.mime }, await toBase64(c.media)),
              ),
          },
          'Save clip file for a classmate',
        ),
      );
    actions.append(
      h(
        'button',
        {
          type: 'button',
          class: 'danger',
          onclick: async () => {
            if (!confirm('Delete this clip from this device?')) return;
            await removeClip(c.id);
            await refresh();
          },
        },
        'Delete',
      ),
    );
    return h('li', { 'data-clip': c.clause }, ...body, !r ? reviewForm(c, m) : null, actions);
  }
  async function refresh() {
    const all = (await clips()).sort((a, b) => b.createdAt - a.createdAt);
    const w = peerRewards(all);
    mount(
      scoreLine,
      h('p', {}, h('b', {}, `${w.points} explainer points`), ` · ${w.topics} topic${w.topics === 1 ? '' : 's'} approved`),
      h(
        'ul',
        {},
        ...PEER_BADGES.map(b => h('li', { 'data-peer-badge': b.id, class: w.badges.includes(b.id) ? '' : 'muted-line' }, `${w.badges.includes(b.id) ? 'Earned' : 'Not yet'}: ${b.title} (${b.how})`)),
      ),
    );
    mount(list, ...(all.length ? all.map(item) : [h('li', { class: 'muted-line' }, 'No clips yet.')]));
  }

  const current = CLAUSES.find(c => c.id.startsWith(`${state.profile.cls}.1.`));
  if (current) topic.value = current.id;
  const root = h(
    'div',
    { class: 'peer' },
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, 'Peer study'),
      h('h2', {}, 'Explain in 60 seconds'),
      h(
        'p',
        { class: 'note info' },
        'Teach one idea. Your clip stays on this device unless you save the file and give it to a classmate. Point the camera at your notebook, not your face, and never say your surname, school, phone number or address.',
      ),
      h('p', { class: 'muted-line' }, 'The automatic check reads your written script, not the sound or picture, and catches only common mistakes. Your classmate checks the recording itself.'),
    ),
    scoreLine,
    h(
      'section',
      { class: 'panel', 'aria-labelledby': 'peer-new' },
      h('h3', { id: 'peer-new' }, '1. Record your explanation'),
      h('div', { class: 'field' }, h('label', { for: 'peer-name' }, 'Your name or roll nickname'), name),
      h('div', { class: 'field' }, h('label', { for: 'peer-topic' }, 'Topic'), topic),
      h('div', { class: 'field' }, h('label', { for: 'peer-script' }, 'What you say in the clip (20 to 170 words)'), script),
      h('label', { class: 'peer-check' }, picture, 'Record picture as well as sound'),
      MODERATE_URL ? h('label', { class: 'peer-check' }, useAi, 'Also run the AI check (sends only the written script to the school server)') : null,
      h('div', { class: 'actions' }, record, stop, save, discard),
      h('div', { class: 'field' }, h('label', { for: 'peer-choose' }, 'Or choose a clip you already have'), chooser),
      stage,
      result,
    ),
    h(
      'section',
      { class: 'panel', 'aria-labelledby': 'peer-rv' },
      h('h3', { id: 'peer-rv' }, '2. Review and share'),
      h('div', { class: 'field' }, h('label', { for: 'peer-import' }, 'Open a classmate’s clip file, or a review of your clip'), importer),
      imported,
      list,
    ),
  );
  track(root, rec);
  sync();
  void refresh();
  return root;
}
