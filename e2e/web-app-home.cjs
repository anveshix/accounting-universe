// Home, grouped (Dec 2026): four named groups with a jump bar, a short first screen on a phone, the workbenches as one
// swipeable row on a phone, "continue where you left off" for a returning learner, no sideways scroll and no serious
// axe findings. Set SHOTS=<dir> to save phone and laptop screenshots. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(__dirname, '../apps/web'), path.join(__dirname, '..')] }), 'utf8');
const PORT = 4251;
const OUT = process.env.SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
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
const GROUPS = ['home-simulate', 'home-practise', 'home-learn', 'home-teach'];

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  const errors = [];
  const open = async (width, height) => {
    const ctx = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(U + '#/');
    await page.waitForSelector('html[data-app="ready"]');
    await page.waitForSelector('main[data-route="home"] .home-group');
    await page.waitForSelector('.today-hub > *', { state: 'attached' });
    return { ctx, page };
  };
  const axe = async (page, label) => {
    await page.evaluate(AXE);
    const r = await page.evaluate(async () =>
      (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes[0].target.join(' ')}`),
    );
    ok(r.length === 0, `axe ${label}: no serious/critical violations — ${r.join('; ')}`);
  };
  try {
    // ── phone, new learner
    let { ctx, page } = await open(390, 844);
    ok((await page.$$eval('.home-group', g => g.map(x => x.id))).join() === GROUPS.join(), 'four groups in order: Simulate, Practise, Learn, Teach');
    ok((await page.$('[data-home-continue]')) === null, 'a new learner sees no continue bar');
    const firstScreen = await page.evaluate(() => {
      const els = [...document.querySelectorAll('main a[href], main button, main input, main select')];
      return els.filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden';
      }).length;
    });
    ok(firstScreen <= 10, `phone: the first screen holds at most 10 controls (${firstScreen})`);
    ok((await page.$$eval('.hero-actions > *', e => e.length)) === 2, 'hero: two actions (start, practise)');
    ok((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'phone: no sideways page scroll');
    const rail = await page.$eval('.home-workbench-grid', g => ({ flow: getComputedStyle(g).gridAutoFlow, scrolls: g.scrollWidth > g.clientWidth + 10 }));
    ok(/column/.test(rail.flow) && rail.scrolls, 'phone: workbenches are one swipeable row');
    const jump = await page.$eval('.home-jump', j => ({ h: j.getBoundingClientRect().height, n: j.querySelectorAll('a').length }));
    ok(jump.n === 4 && jump.h < 70, `phone: the jump bar is one strip of four (${Math.round(jump.h)} px)`);
    await page.click('[data-home-jump="home-learn"]');
    await page.waitForTimeout(300);
    const learnTop = await page.$eval('#home-learn', e => e.getBoundingClientRect().top);
    ok(learnTop >= 0 && learnTop < 200, `jump bar: "Learn" scrolls its group to the top (${Math.round(learnTop)} px)`);
    ok((await page.evaluate(() => location.hash)) === '#/', 'jump bar: the address stays on Home');
    ok(await page.isVisible('[data-home-desk]'), "phone: the Accountant's Desk is visible on Home");
    const small = await page.$$eval('.launch-row, .home-jump-link, .tile', e => e.filter(x => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 44).length);
    ok(small === 0, `phone: every Home link row and tile is at least 44 px tall (${small} smaller)`);
    await axe(page, 'home (phone)');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-new.png`, fullPage: true });

    // ── phone, returning learner: open the ledger, come back, continue
    await page.goto(U + '#/ledger');
    await page.waitForSelector('main[data-route="ledger"]');
    await page.waitForTimeout(400);
    await page.goto(U + '#/');
    await page.waitForSelector('[data-home-continue]');
    ok(/Journal → Ledger → Trial Balance/.test(await page.textContent('[data-home-continue]')), 'returning learner: the bar names the last activity');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-returning.png` });
    await page.click('[data-home-continue-go]');
    await page.waitForSelector('main[data-route="ledger"]');
    ok(true, 'returning learner: Continue reopens the ledger');
    await ctx.close();

    // ── laptop
    ({ ctx, page } = await open(1280, 900));
    const split = await page.$eval('.home-split', g => ({
      cols: getComputedStyle(g).gridTemplateColumns.split(' ').map(parseFloat),
      l: g.querySelector('.home-main .hero').getBoundingClientRect(),
      r: g.querySelector('.home-side').getBoundingClientRect(),
    }));
    ok(
      split.cols.length === 2 && split.cols[0] / (split.cols[0] + split.cols[1]) > 0.6 && split.cols[0] / (split.cols[0] + split.cols[1]) < 0.72,
      `laptop: workbench + cycle take about two thirds (${split.cols.join(' / ')})`,
    );
    ok(split.r.left >= split.l.right - 1, 'laptop: the four groups sit to the right of the hero');
    ok((await page.$$eval('.home-side > details.home-acc, .home-side .home-foot-grid > details.home-acc', d => d.length)) === 4, 'laptop: four accordions in the side column');
    ok(await page.$eval('#home-simulate', d => d.open), 'laptop: Simulate starts open');
    ok(await page.$eval('#home-practise', d => d.open), "laptop: Practise (today's tasks) starts open");
    ok(!(await page.$eval('#home-learn', d => d.open)), 'laptop: Learn starts closed');
    ok(await page.isVisible('#home-practise .home-drill-panel'), 'laptop: Practise shows the drill');
    ok(!(await page.isVisible('.home-jump')), 'laptop: the jump bar is hidden (the accordion headings are the navigation)');
    await page.click('#home-teach > summary');
    ok(await page.isVisible('#home-teach [data-home-tlm]'), 'laptop: opening Teach shows its links');
    await page.click('#home-teach > summary');
    ok(!(await page.isVisible('#home-teach [data-home-tlm]')), 'laptop: clicking again closes it');
    // heights of each part, so a change that makes Home taller shows where (web-app-design.cjs keeps the whole page under 4,000 px)
    const parts = await page.evaluate(() =>
      [
        '.hero',
        '#home-simulate',
        '#home-simulate .home-group-head',
        '#home-simulate .tile-grid',
        '.home-workbench-grid',
        '#home-practise',
        '#home-practise .today-hub',
        '.home-practise-grid > :first-child',
        '.home-launch-panel',
        '.home-foot-grid',
        'footer',
      ]
        .map(s => s + ' ' + Math.round(document.querySelector(s)?.getBoundingClientRect().height ?? -1))
        .join(', '),
    );
    console.log('  laptop heights: ' + parts + ', page ' + (await page.evaluate(() => document.documentElement.scrollHeight)));
    ok((await page.evaluate(() => document.documentElement.scrollHeight)) < 4000, 'laptop: Home stays under 4,000 px');
    await axe(page, 'home (laptop)');
    if (OUT) await page.screenshot({ path: `${OUT}/home-laptop-new.png`, fullPage: true });
    await ctx.close();

    // ── Hindi on a phone: group names in Hindi, still no sideways scroll
    ({ ctx, page } = await open(1280, 900));
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.setViewportSize({ width: 360, height: 780 });
    await page.reload();
    await page.waitForSelector('main[data-route="home"] .home-group');
    ok(/[ऀ-ॿ]/.test(await page.textContent('.home-jump')) && /[ऀ-ॿ]/.test(await page.textContent('#home-simulate-h')), 'Hindi: jump bar and group headings in Hindi');
    ok((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'Hindi, 360 px: no sideways scroll');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-hindi.png`, fullPage: true });
    await ctx.close();
  } catch (e) {
    fails++;
    console.log('FAIL crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await b.close();
  console.log(`web-app-home: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
