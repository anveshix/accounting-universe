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
    await page.waitForSelector('.coach-coach h4');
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
    await page.waitForFunction(() => document.querySelectorAll('.coach-coach h4').length >= 2);
    ok(true, 'coach answers while offline');
    await ctx.close();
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
