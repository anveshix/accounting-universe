/**
 * The accounting cycle as a live, movable ring (Home hero). Eight steps sit on a ring; the ring turns to bring the
 * chosen step to the top. It can be dragged, turned with the arrow keys, or stepped by picking a step. While nobody is
 * touching it, it advances one step every few seconds (paused on hover, focus and drag; off under reduced motion).
 * Positions are computed in JavaScript each frame, so labels stay upright and wrap normally.
 */
import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { tr } from '../i18n';
import type { Key } from '@accounting-universe/curriculum/i18n';

const N = 8;
const STEP_DEG = 360 / N;
const RING_R = 40; // % of the stage: the middle of the coloured band
const AUTO_MS = 3800;
const ICONS: IconName[] = ['wallet', 'pencil', 'ledger', 'scale', 'layers', 'steps', 'bar-chart', 'lock'];
/** One colour per step: the ring, the step buttons, the chosen step's card and the hub all take it. */
const COLORS = ['#38bdf8', '#2dd4bf', '#a78bfa', '#f472b6', '#fbbf24', '#fb923c', '#4ade80', '#f87171'];

const polar = (deg: number, r: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${(50 + r * Math.sin(a)).toFixed(3)} ${(50 - r * Math.cos(a)).toFixed(3)}`;
};

function wedgePath(i: number): string {
  const a0 = i * STEP_DEG + 1.5,
    a1 = (i + 1) * STEP_DEG - 1.5,
    ro = 49,
    ri = 31;
  return `M ${polar(a0, ro)} A ${ro} ${ro} 0 0 1 ${polar(a1, ro)} L ${polar(a1, ri)} A ${ri} ${ri} 0 0 0 ${polar(a0, ri)} Z`;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function accountingCycle(): HTMLElement {
  const stepLabel = (i: number) => tr(`cycle.s${i + 1}` as Key);
  const detail = (i: number) => tr(`cycle.d${i + 1}` as Key);

  // ── the ring of wedges (rotates as one group)
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'cycle-svg');
  svg.setAttribute('aria-hidden', 'true');
  const group = document.createElementNS(SVG_NS, 'g');
  const wedges: SVGPathElement[] = [];
  for (let i = 0; i < N; i++) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', wedgePath(i));
    p.setAttribute('class', 'cycle-wedge');
    p.setAttribute('style', `--c:${COLORS[i]}`);
    group.appendChild(p);
    wedges.push(p);
  }
  svg.appendChild(group);

  // ── the step buttons (positioned by script; labels never rotate)
  const buttons: HTMLButtonElement[] = [];
  const hubNum = h('b', {}, '1');
  const hubName = h('span', {}, '');
  const hub = h('div', { class: 'cycle-hub', 'aria-hidden': 'true' }, hubNum, hubName);
  const infoNum = h('b', { class: 'cycle-info-num', 'aria-hidden': 'true' }, '1');
  const infoTitle = h('h5', { class: 'cycle-info-title' }, '');
  const say = h('p', { class: 'cycle-detail' });
  const info = h(
    'div',
    { class: 'cycle-info', 'aria-live': 'polite', 'aria-atomic': 'true' },
    h('span', { class: 'cycle-info-step' }, ''),
    infoNum,
    infoTitle,
    say,
    h('p', { class: 'cycle-hint' }, tr('cycle.hint')),
  );
  const stepTag = info.querySelector('.cycle-info-step') as HTMLElement;
  const stage = h('div', { class: 'cycle-stage', 'data-cycle': '' }, svg, hub);
  for (let i = 0; i < N; i++) {
    const b = h(
      'button',
      {
        type: 'button',
        class: 'cycle-step',
        'data-step': String(i + 1),
        style: `--c:${COLORS[i]}`,
        'aria-pressed': 'false',
        onclick: () => {
          if (!moved) goTo(i);
        },
      },
      h('span', { class: 'cycle-ico', 'aria-hidden': 'true' }, icon(ICONS[i] ?? 'ledger', 18)),
      h('span', { class: 'cycle-lab' }, stepLabel(i)),
    );
    buttons.push(b);
    stage.appendChild(b);
  }

  // ── state
  let theta = 0; // current rotation of the ring, degrees (clockwise)
  let target = 0; // where the ring is heading
  let active = 0;
  let raf = 0;
  let dragging = false;
  let moved = false;
  let hold = false; // pointer over, focus inside, or dragging: pause the live advance
  let startX = 0,
    startAng = 0,
    startTheta = 0;

  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function render(): void {
    group.setAttribute('transform', `rotate(${theta.toFixed(3)} 50 50)`);
    for (let i = 0; i < N; i++) {
      const phi = i * STEP_DEG + theta;
      const [x, y] = polar(phi, RING_R).split(' ');
      const b = buttons[i];
      if (!b) continue;
      b.style.left = `${x}%`;
      b.style.top = `${y}%`;
    }
  }

  function setActive(i: number): void {
    active = ((i % N) + N) % N;
    wedges.forEach((w, k) => w.classList.toggle('on', k === active));
    buttons.forEach((b, k) => {
      b.classList.toggle('on', k === active);
      b.setAttribute('aria-pressed', String(k === active));
    });
    const c = COLORS[active] ?? '#38bdf8';
    stage.style.setProperty('--c', c);
    info.style.setProperty('--c', c);
    hubNum.textContent = String(active + 1);
    hubName.textContent = stepLabel(active);
    infoNum.textContent = String(active + 1);
    infoTitle.textContent = stepLabel(active);
    stepTag.textContent = tr('cycle.step', { n: active + 1 });
    say.textContent = detail(active);
  }

  function frame(): void {
    raf = 0;
    if (!dragging) {
      theta += (target - theta) * 0.16;
      if (Math.abs(target - theta) < 0.05) theta = target;
    }
    render();
    if (dragging || theta !== target) raf = requestAnimationFrame(frame);
  }
  const animate = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  /** Turn the ring so step i is at the top, by the shorter way round (keeps the turn continuous). */
  function goTo(i: number): void {
    const k = ((i % N) + N) % N;
    let t = -k * STEP_DEG;
    while (t - theta > 180) t -= 360;
    while (t - theta < -180) t += 360;
    target = t;
    setActive(k);
    animate();
  }

  const angleOf = (x: number, y: number): number => {
    const r = stage.getBoundingClientRect();
    return (Math.atan2(x - (r.left + r.width / 2), -(y - (r.top + r.height / 2))) * 180) / Math.PI;
  };

  stage.addEventListener('pointerdown', e => {
    dragging = true;
    moved = false;
    hold = true;
    startX = e.clientX;
    startAng = angleOf(e.clientX, e.clientY);
    startTheta = theta;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    animate();
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (Math.abs(e.clientX - startX) > 6) moved = true;
    let d = angleOf(e.clientX, e.clientY) - startAng;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    theta = startTheta + d;
    const nearest = Math.round(-theta / STEP_DEG);
    if (((nearest % N) + N) % N !== active) setActive(nearest);
    animate();
  });
  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    goTo(Math.round(-theta / STEP_DEG));
    setTimeout(() => (moved = false), 0);
    hold = stage.matches(':hover') || stage.contains(document.activeElement);
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerenter', () => (hold = true));
  stage.addEventListener('pointerleave', () => (hold = dragging || stage.contains(document.activeElement)));
  stage.addEventListener('focusin', () => (hold = true));
  stage.addEventListener('focusout', () => (hold = dragging));

  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      goTo(active + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      goTo(active - 1);
    }
  });

  // live: advance on its own while it is on screen and nobody is using it. It runs on animation frames (not timers),
  // and only while visible, so leaving the page or scrolling past it stops it at once.
  let visible = false;
  let autoRaf = 0;
  let lastT = 0;
  const autoTick = (t: number): void => {
    autoRaf = 0;
    if (!visible || !stage.isConnected) return;
    if (hold || dragging || reduced()) {
      lastT = t;
    } else if (!lastT) {
      lastT = t;
    } else if (t - lastT >= AUTO_MS) {
      lastT = t;
      goTo(active + 1);
    }
    autoRaf = requestAnimationFrame(autoTick);
  };
  const watch =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => {
          visible = entries[entries.length - 1]?.isIntersecting ?? false;
          if (visible && !autoRaf) {
            lastT = 0;
            autoRaf = requestAnimationFrame(autoTick);
          } else if (!visible && autoRaf) {
            cancelAnimationFrame(autoRaf);
            autoRaf = 0;
          }
        })
      : null;
  watch?.observe(stage);

  setActive(0);
  render();

  return h('section', { class: 'hero-cycle', 'aria-label': tr('cycle.aria') }, h('h4', { class: 'hero-cycle-title' }, tr('cycle.t')), h('div', { class: 'cycle-body' }, stage, info));
}
