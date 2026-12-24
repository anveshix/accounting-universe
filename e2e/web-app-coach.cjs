/* Accounting Coach (#/tutor): answers from the notes at the student's level, checks the level with real questions,
   suggests next steps, knows the traditional rules, works offline. Build apps/web first. */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4262;
let pass = 0;
const fails = [];
const ok = (c, m) => {
  if (c) pass++;
  else {
    fails.push(m);
    console.log('  ✗', m);
  }
};
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const errors = [];
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`http://localhost:${PORT}/#/tutor`);
    await page.waitForSelector('html[data-app="ready"]');
    await page.waitForSelector('[data-coach] .coach-msg');
    ok((await page.getAttribute('.coach-badge', 'data-level')) === 'starter', 'a new student starts at Starter level');
    const ask = async q => {
      await page.fill('#coachq', q);
      await page.click('[data-coach-send]');
    };
    await ask('personal real nominal golden rules');
    await page.waitForSelector('.coach-coach :is(h3, h4)');
    const txt = await page.textContent('.coach-log');
    ok(/Debit the receiver, Credit the giver/.test(txt) && /Debit what comes in, Credit what goes out/.test(txt), 'coach states the traditional rules');
    await ask('what should I study next?');
    await page.waitForSelector('.coach-steps');
    ok((await page.$$('.coach-steps a')).length >= 1, 'coach suggests a next step with a link');
    await ask('xyzzyplugh');
    ok(/could not find/.test(await page.textContent('.coach-log')), 'unknown question gets an honest "not found"');
    await ask('my level');
    await page.click('[data-coach-check]');
    await page.waitForSelector('.coach-stage .question');
    ok(true, 'level check shows a marked question card');
    ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, 'phone: no sideways scroll');
    await ctx.setOffline(true);
    await ask('goodwill');
    await page.waitForFunction(() => document.querySelectorAll('.coach-coach :is(h3, h4)').length >= 2);
    ok(true, 'coach answers while offline');
    await ctx.close();

    // ── the floating Luca Pacioli guide: draggable launcher + chat window, bilingual, finds pages
    const c2 = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const w = await c2.newPage();
    w.on('pageerror', e => errors.push(String(e)));
    await w.goto(`http://localhost:${PORT}/#/`);
    await w.waitForSelector('[data-luca-launcher]');
    ok(/Pacioli/.test(await w.getAttribute('[data-luca-launcher]', 'aria-label')), 'launcher is named Luca Pacioli');
    const box0 = await w.$eval('[data-luca-launcher]', e => e.getBoundingClientRect().toJSON());
    await w.mouse.move(box0.x + 32, box0.y + 32);
    await w.mouse.down();
    await w.mouse.move(box0.x + 32 - 300, box0.y + 32 - 200, { steps: 6 });
    await w.mouse.up();
    const box1 = await w.$eval('[data-luca-launcher]', e => e.getBoundingClientRect().toJSON());
    ok(
      Math.abs(box1.x - (box0.x - 300)) < 6 && Math.abs(box1.y - (box0.y - 200)) < 6,
      `launcher can be dragged anywhere (${Math.round(box0.x)},${Math.round(box0.y)} -> ${Math.round(box1.x)},${Math.round(box1.y)})`,
    );
    ok((await w.getAttribute('[data-luca-launcher]', 'aria-expanded')) === 'false', 'a drag does not open the window');
    await w.reload();
    await w.waitForSelector('[data-luca-launcher]');
    const box2 = await w.$eval('[data-luca-launcher]', e => e.getBoundingClientRect().toJSON());
    ok(Math.abs(box2.x - box1.x) < 3 && Math.abs(box2.y - box1.y) < 3, 'the dragged position is remembered');
    await w.click('[data-luca-launcher]');
    await w.waitForSelector('.luca-window .coach-msg');
    const winBox0 = await w.$eval('[data-luca-window]', e => e.getBoundingClientRect().toJSON());
    ok(winBox0.left >= 0 && winBox0.top >= 0 && winBox0.right <= 1280 && winBox0.bottom <= 800, 'chat window opens fully on screen');
    await w.mouse.move(winBox0.x + 120, winBox0.y + 25);
    await w.mouse.down();
    await w.mouse.move(winBox0.x + 120 - 100, winBox0.y + 25 + 60, { steps: 5 });
    await w.mouse.up();
    const winBox1 = await w.$eval('[data-luca-window]', e => e.getBoundingClientRect().toJSON());
    ok(Math.abs(winBox1.x - (winBox0.x - 100)) < 8 && Math.abs(winBox1.y - (winBox0.y + 60)) < 8, 'chat window can be dragged by its header');
    await w.fill('#lucaq', 'Who is Luca Pacioli?');
    await w.click('.luca-window [data-coach-send]');
    ok(/1494/.test(await w.textContent('.luca-window .coach-log')) && /not the historical person/.test(await w.textContent('.luca-window .coach-log')), 'guide introduces Luca Pacioli honestly');
    await w.click('[data-luca-lang="hi"]');
    await w.fill('#lucaq', 'तलपट कहाँ है');
    await w.click('.luca-window [data-coach-send]');
    await w.waitForSelector('[data-coach-place="#/ledger"]');
    ok(true, 'Hindi: "तलपट कहाँ है" finds the ledger / trial balance page');
    await w.fill('#lucaq', 'नाम जमा के पारंपरिक नियम');
    await w.click('.luca-window [data-coach-send]');
    ok(/पाने वाले को नाम/.test(await w.textContent('.luca-window .coach-log')), 'Hindi: traditional rules answered in Hindi');
    await w.click('[data-luca-lang="en"]');
    await w.fill('#lucaq', 'where is practice');
    await w.click('.luca-window [data-coach-send]');
    await w.waitForSelector('[data-coach-place="#/practice"]');
    ok(true, 'English: "where is practice" links to Practice');
    await w.click('[data-coach-place="#/practice"]');
    await w.waitForSelector('main[data-route="practice"]');
    ok(await w.isVisible('[data-luca-launcher]'), 'the guide stays available on the page it sent you to');
    await w.keyboard.press('Escape');
    await c2.close();
    // phone: the window fits the screen
    const c3 = await b.newContext({ viewport: { width: 360, height: 640 } });
    const ph = await c3.newPage();
    await ph.goto(`http://localhost:${PORT}/#/`);
    await ph.waitForSelector('[data-luca-launcher]');
    await ph.click('[data-luca-launcher]');
    await ph.waitForSelector('.luca-window .coach-msg');
    const pb = await ph.$eval('[data-luca-window]', e => e.getBoundingClientRect().toJSON());
    ok(
      pb.left >= 0 && pb.right <= 360 && pb.top >= 0 && pb.bottom <= 640,
      `phone: chat window fits a 360 x 640 screen (${Math.round(pb.left)},${Math.round(pb.top)} to ${Math.round(pb.right)},${Math.round(pb.bottom)})`,
    );
    await ph.keyboard.press('Escape');
    ok(!(await ph.isVisible('[data-luca-window]')), 'Esc closes the window');
    await c3.close();
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await b.close();
  try {
    process.kill(-srv.pid);
  } catch {
    /* already stopped */
  }
  console.log(`web-app-coach: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    console.log(fails.map(f => ' - ' + f).join('\n'));
    process.exit(1);
  }
})();
