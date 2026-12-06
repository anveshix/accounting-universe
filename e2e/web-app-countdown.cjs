/* Exam countdown: no invented date, refusals, the shared weekly paper, the error-pattern report from real attempts, self-marked scores kept on the device, Hindi, mobile. Build apps/web first. Optional SHOTS=<dir>. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4190,
  BASE = `http://127.0.0.1:${PORT}/`,
  OUT = process.env.SHOTS || '';
let pass = 0;
const fails = [];
const ok = (c, m) => {
  if (c) pass++;
  else {
    fails.push(m);
    console.log('  ✗', m);
  }
};
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(__dirname, '../apps/web'), path.join(__dirname, '..')] }), 'utf8');

(async () => {
  const hs = path.join(execSync('npm root -g').toString().trim(), 'http-server/bin/http-server');
  const srv = spawn('node', [hs, path.join(__dirname, '../apps/web/dist'), '-p', String(PORT), '-a', '127.0.0.1', '-c-1', '--silent'], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  const go = async hash => {
    await page.goto(BASE + '#/');
    await page.goto(BASE + hash);
    await page.waitForSelector('html[data-app="ready"]');
    await page.waitForSelector('main[data-route]');
  };
  const axe = async label => {
    await page.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 12000 }).catch(() => {});
    await page.evaluate(AXE);
    const r = await page.evaluate(async () =>
      (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes[0].target.join(' ')}`),
    );
    ok(r.length === 0, `axe ${label}: no serious/critical violations — ${r.join('; ')}`);
  };
  const shot = async n => {
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true });
      await page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
    }
  };
  try {
    const st = () => page.getAttribute('[data-machine="exam-countdown"]', 'data-state');
    const DAY = 86400000;
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const dn = Math.floor(Date.parse(local + 'T00:00:00Z') / DAY);
    const plus = n => new Date((dn + n) * DAY).toISOString().slice(0, 10);
    const weekSeed = 700000000 + Math.floor((dn + 3) / 7);
    const saved = async () => {
      await page.waitForSelector('html[data-saving="0"]').catch(() => {});
      await page.waitForSelector('[data-cd-saved]');
    };
    await go('#/');
    ok((await page.$('[data-home-countdown]')) !== null, 'home: "Exam countdown" button');
    await go('#/countdown');
    await page.waitForSelector('[data-cd-ready]');
    ok((await st()) === 'NO_DATE', 'starts with no exam date: the app does not invent one');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'the countdown lives under Challenge');
    ok((await page.$('[data-cd-empty]')) !== null, 'an empty device shows an empty report, not zeros');
    await page.fill('#cd-date', '2020-01-01');
    await page.click('[data-cd-set]');
    ok(/after today/.test(await page.textContent('[data-cd-refused]')) && (await st()) === 'NO_DATE', 'a past date is refused with a sentence');
    await axe('countdown, no date');
    // switch to Class XII and leave some attempts: a story arc with one wrong answer
    await go('#/');
    await page.click('.classpick button:nth-child(2)');
    await page.waitForSelector('.classpick button:nth-child(2)[aria-checked="true"]');
    await page.waitForSelector('html[data-saving="0"]').catch(() => {});
    await go('#/arc/admission/1');
    await page.waitForSelector('[data-machine="story-arc"][data-state="STEP"]');
    for (const [k, v] of [
      ['1,00,000', 0],
      ['114000', 2],
      ['28500', 3],
      ['29000', 4],
      ['116500', 0],
    ]) {
      await page.fill('#arc-answer', k);
      await page.click('[data-arc-try]');
      if (v) await page.waitForSelector(`.escape-pads li[data-step="${v}"].now`);
    }
    await page.waitForSelector('[data-machine="story-arc"][data-state="SOLVED"]');
    await page.waitForSelector('html[data-saving="0"]').catch(() => {});
    await go('#/countdown');
    await page.waitForSelector('[data-cd-ready]');
    await page.fill('#cd-date', plus(60));
    await page.click('[data-cd-set]');
    await page.waitForSelector('[data-machine="exam-countdown"][data-state="COUNTING"]');
    ok((await page.getAttribute('[data-cd-days]', 'data-cd-days')) === '60', 'a date 60 days away shows 60 days');
    const href = await page.getAttribute('[data-cd-paper]', 'href');
    ok(href.startsWith('#/paper/XII') && href.endsWith(`/${weekSeed}`), `this week’s paper is the shared Class XII weekly paper (${href})`);
    ok((await page.getAttribute('[data-cd-stats]', 'data-cd-stats')) === '4', 'the report counts the four story steps');
    ok((await page.getAttribute('[data-cd-unit="XII.1"]', 'data-change')) === 'new', 'partnership shows up as new this month');
    ok(/step 1: 1 wrong answer/.test(await page.textContent('[data-cd-mistakes]')), 'the repeated-mistakes list names the wrong step');
    ok(/XII\.2/.test(await page.getAttribute('[data-cd-focus]', 'data-cd-focus')), 'focus suggests a unit not yet practised');
    await page.fill('#cd-score', '99');
    await page.click('[data-cd-log]');
    ok(/out of 80/.test(await page.textContent('[data-cd-refused]')), 'a score above the paper total is refused');
    await page.fill('#cd-score', '62');
    await page.click('[data-cd-log]');
    await page.waitForSelector('[data-cd-mine="62"]');
    ok((await page.$$('[data-cd-scores] tbody tr')).length === 1, 'the self-marked score is listed');
    await saved();
    await shot('countdown');
    await axe('countdown, counting');
    await page.reload();
    await page.waitForSelector('[data-cd-ready]');
    await page.waitForSelector('[data-machine="exam-countdown"][data-state="COUNTING"]');
    ok((await page.$('[data-cd-mine="62"]')) !== null, 'the date and the score survive a reload');
    // Hindi
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.waitForSelector('[data-cd-ready]');
    await page.waitForSelector('[data-machine="exam-countdown"][data-state="COUNTING"]');
    ok(/उलटी गिनती/.test(await page.textContent('main h2')) && /दिन बाकी/.test(await page.textContent('.cd-days')), 'Hindi: the countdown switches language and keeps its date');
    await page.fill('#cd-score', '999');
    await page.click('[data-cd-log]');
    ok(/80 अंकों/.test(await page.textContent('[data-cd-refused]')), 'Hindi: the refusal is in Hindi');
    await shot('countdown-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await page.waitForSelector('[data-cd-ready]');
    await page.click('.cd-change summary');
    await page.click('[data-cd-clear]');
    ok((await st()) === 'NO_DATE', 'the date can be removed');
    await saved();
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/countdown');
    await page.waitForSelector('[data-cd-ready]');
    ok((await st()) === 'NO_DATE', 'removing the date is saved');
    await page.fill('#cd-date', plus(1));
    await page.click('[data-cd-set]');
    await page.waitForSelector('[data-machine="exam-countdown"][data-state="COUNTING"]');
    ok(/day to your first/.test(await page.textContent('.cd-days')), 'one day left reads "day", not "days"');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: no horizontal scroll');
    await shot('countdown-mobile');
    await go('#/countdown/x');
    ok((await page.getAttribute('main', 'data-route')) === 'notfound', 'no sub-pages');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-countdown: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
