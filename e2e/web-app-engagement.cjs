/* Week 1 engagement: combo meter, daily quests, streak-freeze display. Build apps/web first. Optional SHOTS=<dir> saves screenshots + sample A4 PDFs. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4183,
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
  // Home's four groups start folded except Simulate, so anything read inside them is opened first
  const openHomeFolds = () => page.evaluate(() => [...document.querySelectorAll('.home-acc-btn[aria-expanded="false"]')].forEach(b => b.click()));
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
    // fresh learner: three quests, none done, no combo
    await go('#/');
    await openHomeFolds();
    await page.waitForSelector('[data-quests]');
    ok((await page.$$eval('[data-quest]', q => q.length)) === 3 && (await page.getAttribute('[data-quests]', 'data-quests')) === '0', 'home: three quests, none done yet');
    ok(/Rules of debit and credit/.test(await page.textContent('[data-quest="weak"]')), 'home: a new learner is pointed at Rules of debit and credit');
    await shot('quests-home-fresh');
    await axe('home with quests');

    // three right answers in a row (TLM student set 7 has hand-checked answers)
    await go('#/tlm/XI.2.rules-s7-play');
    const answer = async (dr, cr, last) => {
      await page.selectOption('#tdr', dr);
      await page.selectOption('#tcr', cr);
      await page.click('button[type=submit]');
      if (!last) await page.click('button.primary:not([type=submit])');
    };
    await answer('cash', 'capital');
    await answer('bank', 'cash');
    await answer('furniture', 'bank', true);
    // hand-worked: 3 x (20 + 5 perfect) = 75; combo +0 +1 +2 = 3; quest "Rules x2" +10 (2nd answer); quest "3 clean" +10 (3rd) → 98
    await page.waitForFunction(() => document.querySelector('.hud')?.getAttribute('data-xp') === '98', null, { timeout: 6000 }).catch(() => {});
    ok((await xp()) === '98', 'XP after three right answers = 75 + 3 combo + 20 quests = 98 (got ' + (await xp()) + ')');
    ok((await page.getAttribute('.hud', 'data-combo')) === '3' && /×3/.test(await page.textContent('.hud')), 'HUD shows combo ×3');
    ok((await page.locator('.toast', { hasText: 'Quest complete' }).count()) >= 1, 'a quest-complete toast appears');
    await shot('combo-hud');

    // wrong answer resets combo, takes nothing away
    await page.click('button.primary:not([type=submit])');
    await page.selectOption('#tdr', 'cash');
    await page.selectOption('#tcr', 'cash');
    await page.click('button[type=submit]');
    await page.waitForFunction(() => document.querySelector('.hud')?.getAttribute('data-combo') === '0', null, { timeout: 6000 }).catch(() => {});
    ok((await page.getAttribute('.hud', 'data-combo')) === '0' && (await xp()) === '98', 'a wrong answer resets the combo and keeps XP');

    // progress page: quests 2 of 3, freeze line, best combo
    await go('#/progress');
    await page.waitForSelector('[data-quests]');
    ok((await page.getAttribute('[data-quests]', 'data-quests')) === '2', 'progress: 2 of 3 quests done');
    ok(/best combo ×3/.test(await page.textContent('.quest')) && (await page.getAttribute('[data-freezes]', 'data-freezes')) === '0', 'progress: best combo ×3, 0 freezes (needs 7 days)');
    await shot('quests-progress');
    await axe('progress with quests');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: home with quests has no horizontal scroll');
    await shot('quests-home-mobile');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-engagement: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
