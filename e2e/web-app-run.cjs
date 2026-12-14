/* Daily Ledger Run: warm-up, speed round, boss, reward and stop cue, machine-driven. Build apps/web first. Optional SHOTS=<dir> saves screenshots + sample A4 PDFs. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4184,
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
  const xp = () => page.getAttribute('.hud', 'data-xp');
  try {
    const state = () => page.getAttribute('[data-machine="daily-run"]', 'data-state');
    const answerAll = async scope => {
      for (const sel of await page.$$(`${scope} select:not([disabled])`)) await sel.selectOption({ index: 1 });
      for (const inp of await page.$$(`${scope} input[type=text]:not([disabled])`)) await inp.fill('100');
    };
    // Home: the run is the first thing on the Today strip
    await go('#/');
    await page.waitForSelector('[data-run-card]', { state: 'attached' });
    await page.evaluate(() => document.querySelectorAll('details.home-acc').forEach(d => (d.open = true)));
    await page.waitForSelector('[data-run-card]');
    ok((await page.getAttribute('[data-run-card]', 'data-run-card')) === 'todo', 'home: today’s run card is shown, not yet done');
    await shot('run-home-card');
    await page.click('[data-run-start]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="WARMUP"]');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'run lives under Challenge');
    ok((await page.$$eval('.run-steps li', l => l.length)) === 4 && (await page.getAttribute('.run-steps li.now', 'aria-current')) === 'step', 'four-step progress with the current step marked');
    // refusal: cannot skip
    await page.click('[data-run-next]');
    ok(/Answer this step first/.test(await page.textContent('.run-stage')) && (await state()) === 'WARMUP', 'Next before answering is refused with a sentence');
    await shot('run-warmup');
    await axe('run warm-up');
    // 1 warm-up
    await answerAll('.run-q');
    await page.click('.run-q button[type=submit]');
    await page.waitForSelector('.run-q[data-state]');
    ok((await page.$$eval('.run-q .walk li', l => l.length)) > 0, 'warm-up shows the full working after checking');
    await page.click('[data-run-next]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="SPEED"]');
    // 2 speed round: five cards
    for (let k = 0; k < 5; k++) {
      ok((await page.textContent('[data-speed] .eyebrow')).startsWith(`Card ${k + 1} of 5`), `speed: card ${k + 1} of 5`);
      await page.selectOption('#sdr', { index: 1 });
      await page.selectOption('#scr', { index: 2 });
      await page.click('[data-speed] button[type=submit]');
      await page.click('[data-speed-next]');
    }
    ok((await page.$('[data-speed-done]')) !== null, 'speed round reports its score');
    await page.click('[data-run-next]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="BOSS"]');
    // 3 boss (Class XI: Error Detective case)
    ok((await page.$('[data-detective-case]')) !== null, 'Class XI boss is an Error Detective case');
    await shot('run-boss');
    await axe('run boss');
    await answerAll('.detective-card');
    await page.click('.detective-card button[type=submit]');
    await page.waitForSelector('.detective-card form[data-state]');
    await page.click('[data-run-next]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="REWARD"]');
    // 4 reward + stop cue
    await page.waitForSelector('[data-run-xp]');
    const gained = Number(await page.getAttribute('[data-run-xp]', 'data-run-xp'));
    ok(gained >= 15 && /daily-run bonus/.test(await page.textContent('[data-run-reward]')), `reward: XP gained includes the +15 daily-run bonus (got +${gained})`);
    const stop = await page.textContent('[data-run-stop]');
    ok(/That is enough for today/.test(stop) && /Tomorrow’s focus/.test(stop), 'reward: clear stop cue and tomorrow’s focus');
    ok((await page.$('[data-run-reward] [data-quests]')) !== null, 'reward: quests panel shows progress');
    await page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) === x, gained, { timeout: 6000 }).catch(() => {});
    ok(Number(await xp()) === gained, 'HUD total equals the XP the run reports (fresh learner)');
    await shot('run-reward');
    await axe('run reward');
    // one more round: allowed, no second bonus
    await page.click('[data-run-again]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="WARMUP"]');
    ok(/Extra round 1/.test(await page.textContent('.labhead')), 'one more round starts an extra round');
    // home now shows the run as done
    await go('#/');
    await page.waitForSelector('[data-run-card]', { state: 'attached' });
    await page.evaluate(() => document.querySelectorAll('details.home-acc').forEach(d => (d.open = true)));
    await page.waitForSelector('[data-run-card]');
    ok((await page.getAttribute('[data-run-card]', 'data-run-card')) === 'done', 'home: run card says today’s run is done');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/run');
    await page.waitForSelector('[data-machine="daily-run"]');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: run page has no horizontal scroll');
    await shot('run-mobile');
    await page.setViewportSize({ width: 1280, height: 900 });
    // Hindi (draft): the whole loop in Hindi; English left only where a question has no Hindi yet, and then marked lang="en"
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="WARMUP"]');
    ok(/दैनिक खाता रन/.test(await page.textContent('main h2')) && /वार्म-अप/.test(await page.textContent('.run-steps')), 'Hindi: title and steps in Hindi');
    await page.click('[data-run-next]');
    ok(/पहले इस चरण का उत्तर दीजिए/.test(await page.textContent('.run-stage')), 'Hindi: skipping is refused in Hindi');
    const stemHi = await page.$eval('.run-q .stem', el => ({ t: el.textContent, en: !!el.querySelector('[lang="en"]') }));
    ok(/[\u0900-\u097F]/.test(stemHi.t) || (stemHi.en && (await page.$('.run-q [data-run-english]')) !== null), 'Hindi: warm-up question is Hindi, or marked English with a notice');
    await answerAll('.run-q');
    await page.click('.run-q button[type=submit]');
    await page.waitForSelector('.run-q[data-state]');
    await page.click('[data-run-next]');
    await page.waitForSelector('[data-machine="daily-run"][data-state="SPEED"]');
    const card = await page.textContent('[data-speed] .stem');
    ok(/[\u0900-\u097F]/.test(card) && !/[A-Za-z]/.test(card), `Hindi: speed card fully Hindi (“${card}”)`);
    const names = await page.$$eval('#sdr option', o => o.map(x => x.textContent));
    ok(names.includes('रोकड़') && names.filter(n => /[A-Za-z]/.test(n)).length === 0, `Hindi: every account name in Hindi (English left: ${names.filter(n => /[A-Za-z]/.test(n)).join(', ')})`);
    ok(/कार्ड 1 \/ 5/.test(await page.textContent('[data-speed] .eyebrow')), 'Hindi: card counter');
    await page.selectOption('#sdr', { index: 1 });
    await page.selectOption('#scr', { index: 1 });
    await page.click('[data-speed] button[type=submit]');
    const fb = await page.textContent('[data-speed] [role=status]');
    ok(/सही/.test(fb) && !/[A-Za-z]{3,}/.test(fb.replace(/Dr\.|Cr\./g, '')), `Hindi: feedback in Hindi (“${fb}”)`);
    await shot('run-speed-hi');
    await axe('run speed (Hindi)');
    // the rest of the daily loop in Hindi: progress and rescue
    await go('#/progress');
    await page.waitForSelector('.progress table');
    const prog = await page.textContent('main');
    ok(
      /मेरी प्रगति/.test(prog) && /कक्षा XI/.test(prog) && /अगला सबसे अच्छा कदम/.test(prog) && /स्वतंत्र दक्षता/.test(prog) && /लेखांकन के नियम|लेखांकन/.test(prog),
      'Hindi: progress page, levels and topic titles in Hindi',
    );
    // earned badges fade in (opacity 0 → 1); judge contrast on the settled page, not mid-animation
    await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), null, { timeout: 3000 }).catch(() => {});
    await axe('progress (Hindi)');
    const qb = await page.textContent('[data-quest]');
    ok(/क्वेस्ट बोर्ड/.test(qb) && /आज का लक्ष्य/.test(qb) && /दक्षता मानचित्र · कक्षा XI/.test(qb) && /बैज · /.test(qb), 'Hindi: quest board headings and stats in Hindi');
    const kg = await page.textContent('[data-kingdom]');
    ok(/खाता साम्राज्य · कक्षा XI/.test(kg) && /लेखांकन प्रक्रिया/.test(kg) && /अध्याय बॉस|बॉस से फिर लड़ें/.test(kg), 'Hindi: kingdom panel, unit titles and boss links in Hindi');
    const fog = await page.$$eval('.island-fog', e => e.map(x => x.textContent));
    ok(
      fog.every(f => /इसे रोशन कीजिए/.test(f) && !/[A-Za-z]{3,}/.test(f)),
      `Hindi: fog sentences in Hindi (${fog.length})`,
    );
    const chrome = await page.$$eval('[data-quest] h3, [data-quest] h4, [data-kingdom] h3, [data-kingdom] .chip, [data-kingdom] .hint', e => e.map(x => x.textContent).join(' '));
    ok(!/[A-Za-z]{4,}/.test(chrome.replace(/\bXP\b|\bLv\b|\bXII?\b/g, '')), 'Hindi: no English left in the panel chrome');
    await go('#/rescue');
    await page.waitForSelector('.rescue .labhead');
    ok(/कहाँ से शुरू करें/.test(await page.textContent('main h2')), 'Hindi: rescue index');
    await go('#/rescue/XI.2.journal');
    await page.waitForSelector('.rescue-steps');
    const steps = await page.textContent('.rescue-steps');
    ok(/स्तर 1 · समझें/.test(steps) && /स्तर 5 · स्वतंत्र दक्षता/.test(steps) && !/[A-Za-z]{4,}/.test(steps), `Hindi: rescue steps fully Hindi`);
    await axe('rescue plan (Hindi)');
    await shot('rescue-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-run: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
