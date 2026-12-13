// Gap fixes, batch 1: the practice topic list is chapter-wise with no internal codes, the practice paper has an exam clock
// (start, pause, resume, reset; kept across a reload; time up), and "Report an error" builds a report on the practice,
// paper, study and every other page. Checked at phone and laptop sizes. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4262;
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
const CODE = /\b(XI|XII)\.\d+\.[A-Za-z]/;

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp] of [
    ['phone', { width: 360, height: 780 }],
    ['laptop', { width: 1366, height: 768 }],
  ]) {
    const page = await b.newPage({ viewport: vp });
    const noSideScroll = async where => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label} ${where}: the page does not scroll sideways`);
    const broken = async where => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label} ${where}: no broken text`);
    try {
      // ── practice: chapter-wise topic list, no codes, a report that rebuilds the question
      await page.goto(U + '#/practice');
      await page.waitForSelector('#skillsel optgroup', { state: 'attached' }); // an optgroup inside a closed select has no box, so it never counts as visible
      const groups = await page.$$eval('#skillsel optgroup', g => g.map(x => ({ label: x.label, n: x.querySelectorAll('option').length })));
      ok(groups.length >= 10, `${label}: the topic list has a group per chapter (${groups.length})`);
      ok(
        groups.every(g => g.n > 0 && g.label && !/^(XI|XII)\./.test(g.label)),
        `${label}: every group has a chapter name and options`,
      );
      const opts = await page.$$eval('#skillsel option', o => o.map(x => x.textContent));
      ok(!opts.some(t => /^Bloom ·/.test(t)), `${label}: no option reads only "Bloom · …"`);
      ok(!CODE.test(await page.textContent('.question .eyebrow')), `${label}: the question shows its topic name, not a code`);
      ok(!/\b1 marks\b/.test(await page.textContent('main')), `${label}: never "1 marks"`);
      await page.click('.question .report-error > summary');
      await page.waitForSelector('.question [data-report-text]');
      const rep = await page.textContent('.question [data-report-text]');
      ok(/Question \(प्रश्न\): .+ — code [\w-]+, seed \d+/.test(rep) && rep.includes('#/practice'), `${label}: the practice report names the exact question`);
      await page.fill('.question .report-error textarea', 'Total should be 9,000');
      ok((await page.textContent('.question [data-report-text]')).includes('Details (विवरण): Total should be 9,000'), `${label}: the report updates as you type`);
      ok(await page.isVisible('.question [data-report-copy]'), `${label}: the report can be copied`);
      await noSideScroll('practice');
      await broken('practice');

      // ── paper clock
      await page.goto(U + '#/paper/XII/I/4242');
      await page.evaluate(() => localStorage.removeItem('au.paperClock.XII-I-4242'));
      await page.reload();
      await page.waitForSelector('.paper-clock[data-state="READY"]');
      ok((await page.textContent('[data-clock]')).startsWith('3:00:00'), `${label}: the clock starts at 3:00:00`);
      ok(/127/.test(await page.textContent('.paper-clock')) && /43/.test(await page.textContent('.paper-clock')), `${label}: the plan gives Part A 127 and Part B 43 minutes`);
      await page.click('[data-clock-pause]');
      ok(/not started/.test(await page.getAttribute('[data-clock-pause]', 'data-why')), `${label}: Pause before Start says why`);
      await page.click('[data-clock-start]');
      await page.waitForSelector('.paper-clock[data-state="RUNNING"]');
      await page.waitForTimeout(1300);
      ok(!(await page.textContent('[data-clock]')).startsWith('3:00:00'), `${label}: the clock counts down`);
      ok(/Part A/.test(await page.textContent('.clock-line')), `${label}: it says which part to be on`);
      await page.click('[data-clock-pause]');
      await page.waitForSelector('.paper-clock[data-state="PAUSED"]');
      const frozen = await page.textContent('[data-clock]');
      await page.waitForTimeout(1200);
      ok((await page.textContent('[data-clock]')) === frozen, `${label}: a paused clock stands still`);
      await page.reload();
      await page.waitForSelector('.paper-clock[data-state="PAUSED"]');
      ok((await page.textContent('[data-clock]')) === frozen, `${label}: the paused clock is kept across a reload`);
      await page.click('[data-clock-start]');
      await page.waitForSelector('.paper-clock[data-state="RUNNING"]');
      await page.click('[data-clock-reset]');
      await page.waitForSelector('.paper-clock[data-state="READY"]');
      ok((await page.textContent('[data-clock]')).startsWith('3:00:00'), `${label}: Reset goes back to 3:00:00`);
      await page.evaluate(() => localStorage.setItem('au.paperClock.XII-I-4242', JSON.stringify({ startedAt: Date.now() - 181 * 60000, pausedMs: 0, pausedAt: null })));
      await page.reload();
      await page.waitForSelector('.paper-clock[data-state="TIME_UP"]');
      ok(/Time is up/.test(await page.textContent('.clock-line')), `${label}: after 3 hours it says time is up`);
      await page.click('[data-clock-reset]');
      ok(await page.isVisible('.paperpage > .report-error'), `${label}: the paper page has Report an error`);
      await noSideScroll('paper');
      await broken('paper');

      // ── study page: not-yet-verified line and its own report
      await page.goto(U + '#/study/XII.2.issue');
      await page.waitForSelector('.study-status');
      ok((await page.getAttribute('.study-status >> nth=-1', 'data-verified')) === 'no', `${label}: an unchecked unit says so`);
      await page.click('main .report-error > summary');
      ok((await page.textContent('main [data-report-text]')).includes('#/study/XII.2.issue'), `${label}: the study report names the topic page`);
      await noSideScroll('study');

      // ── every page: the footer has it too
      await page.goto(U + '#/labs');
      await page.waitForSelector('.app-footer .report-error > summary');
      await page.click('.app-footer .report-error > summary');
      ok((await page.textContent('.app-footer [data-report-text]')).includes('#/labs'), `${label}: the footer report names the page you are on`);
      await noSideScroll('labs');
    } catch (e) {
      fails++;
      console.log(`FAIL ${label}: ${e.message.split('\n')[0]}`);
    }
    await page.close();
  }
  await b.close();
  console.log(`gaps batch 1: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
