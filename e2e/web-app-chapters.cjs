// Chapter studio: every chapter has a colourful mind map (a drawn map on wide screens, cards on phones), blank-map recall,
// 25 questions with confidence-based marking and a calibration chart, and a 3-2-1 exit ticket kept on this device.
// Checked at phone and laptop sizes. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4271;
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
process.on('exit', () => {
  try {
    process.kill(-srv.pid);
  } catch {
    /* already gone */
  }
});
let fails = 0,
  passes = 0;
const ok = (c, m) => {
  if (c) passes++;
  else {
    fails++;
    console.log('FAIL ' + m);
  }
};
const DEV = /[ऀ-ॿ]/;

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp] of [
    ['phone', { width: 360, height: 780 }],
    ['laptop', { width: 1366, height: 768 }],
  ]) {
    const page = await b.newPage({ viewport: vp });
    const broken = async where => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label} ${where}: no broken text`);
    const noSideScroll = async where => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label} ${where}: the page does not scroll sideways`);
    try {
      // ── list: Home links to it, cards for every chapter, class switch
      await page.goto(U + '#/');
      await page.waitForSelector('[data-home-chapters]', { state: 'attached' });
      ok(true, `${label}: Home links to the chapter studio`);
      await page.goto(U + '#/chapter/XII');
      await page.waitForSelector('[data-chapter-list="XII"]');
      const cards = await page.$$('[data-chapter-card]');
      ok(cards.length === 12, `${label}: Class XII lists its 12 chapters (got ${cards.length})`);
      ok(DEV.test(await page.textContent('[data-chapter-list]')), `${label}: chapter names carry Hindi beside English`);
      await broken('list');
      await noSideScroll('list');
      await page.click('[data-chapter-switch]');
      await page.waitForSelector('[data-chapter-list="XI"]');
      ok((await page.$$('[data-chapter-card]')).length === 10, `${label}: Class XI lists its 10 chapters`);

      // ── mind map: drawn map on a laptop, cards on a phone
      await page.click('[data-chapter-card="xi06"]');
      await page.waitForSelector('[data-chapter="xi06"][data-chapter-tab="map"]');
      const svgShown = await page.isVisible('[data-mindmap]');
      const cardsShown = await page.isVisible('.mm-phone-only .mm-card');
      ok(label === 'laptop' ? svgShown && !cardsShown : !svgShown && cardsShown, `${label}: the map shows as ${label === 'laptop' ? 'a drawing' : 'cards'}`);
      if (label === 'laptop') {
        const box = await page.$eval('[data-mindmap]', el => el.getBoundingClientRect().width);
        ok(box > 1000, `laptop: the drawn map uses the width (${Math.round(box)} px)`);
        const fills = await page.$$eval('.mm-node', ns => new Set(ns.map(n => getComputedStyle(n).fill)).size);
        ok(fills >= 4, `laptop: branches are in different colours (${fills})`);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/chapter-map-laptop.png` });
      } else if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/chapter-map-phone.png` });
      await broken('map');
      await noSideScroll('map');

      // ── blank-map recall
      await page.click('[data-recall-start]');
      const total = (await page.$$('[data-reveal]')).length;
      ok(total >= 8, `${label}: recall hides every point (${total})`);
      for (let i = 0; i < total; i++) {
        await page.click('[data-reveal]');
        await page.click(i === 0 ? '[data-missed]' : '[data-recalled]');
      }
      await page.waitForSelector('[data-recall-result]');
      ok(/Re-read these branches first/.test(await page.textContent('[data-recall-result]')), `${label}: recall names the branch to re-read`);
      await noSideScroll('recall');

      // ── quiz: refusal, 25 questions, results
      await page.click('[data-chapter-tabbtn="quiz"]');
      await page.waitForSelector('.quiz-stage[data-state="ANSWERING"]');
      await page.click('[data-conf="3"]');
      ok(/Pick an option first/.test(await page.textContent('[data-quiz-refusal]')), `${label}: checking without an option is refused with a reason`);
      await noSideScroll('quiz');
      for (let i = 0; i < 25; i++) {
        await page.click('.q-option >> nth=0');
        await page.click(`[data-conf="${(i % 3) + 1}"]`);
        await page.waitForSelector('.quiz-stage[data-state="CHECKED"]');
        if (i === 0) {
          ok(await page.isVisible('.q-option.is-right'), `${label}: the right option is shown after checking`);
          await broken('quiz feedback');
          await noSideScroll('quiz feedback');
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/chapter-quiz-${label}.png` });
        }
        await page.click(i === 24 ? '[data-quiz-finish]' : '[data-quiz-next]');
      }
      await page.waitForSelector('.quiz-stage[data-state="RESULTS"] [data-quiz-results]');
      ok((await page.$$('.calib-row')).length === 3, `${label}: the calibration chart has three bars`);
      ok(/\/75$/.test((await page.textContent('[data-cbm] b')).trim()), `${label}: confidence marks are out of 75`);
      await broken('results');
      await noSideScroll('results');

      // ── exit ticket
      await page.click('[data-chapter-tabbtn="ticket"]');
      await page.waitForSelector('[data-ticket-form]');
      await page.click('[data-ticket-save]');
      await page.waitForSelector('[data-ticket-refusal]');
      ok(true, `${label}: an empty exit ticket is refused with a reason`);
      for (const [k, v] of [
        ['l0', 'Depreciation is a charge against profit'],
        ['l1', 'SLM charges the same amount every year'],
        ['l2', 'Reserves are an appropriation of profit'],
        ['q0', 'When is WDV better than SLM?'],
        ['q1', 'Links to final accounts adjustments'],
        ['m', 'Provision for doubtful debts entries'],
      ])
        await page.fill(`[data-ticket="${k}"]`, v);
      await page.click('[data-ticket-save]');
      await page.waitForSelector('[data-ticket-saved]');
      await noSideScroll('ticket');
      await page.goto(U + '#/chapter/XI');
      await page.waitForSelector('[data-chapter-card="xi06"] [data-chip-ticket].done');
      ok(await page.isVisible('[data-chapter-card="xi06"] [data-chip-quiz].done'), `${label}: the chapter card shows quiz and ticket as done`);
    } catch (e) {
      fails++;
      console.log(`FAIL ${label} exception ` + e.message);
    }
    await page.close();
  }
  await b.close();
  console.log(`chapters: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
