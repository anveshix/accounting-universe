/* Ledger Kingdom on My progress: islands, glowing tiles, fog that never blocks a link, a beaten boss lighting the next island. Build apps/web first. Optional SHOTS=<dir> saves screenshots + sample A4 PDFs. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4186,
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
  let page = await ctx.newPage();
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
  const isle = (id, attr) => page.getAttribute(`[data-island="${id}"]`, attr);
  try {
    await go('#/progress');
    await page.waitForSelector('[data-kingdom]');
    ok(JSON.stringify(await page.$$eval('[data-island]', l => l.map(e => e.dataset.island))) === '["XI.1","XI.2","XI.3"]', 'Class XI kingdom: three islands in syllabus order');
    ok((await isle('XI.1', 'data-lit')) === 'true' && (await isle('XI.2', 'data-lit')) === 'false' && (await isle('XI.3', 'data-lit')) === 'false', 'new learner: only the first island is lit');
    ok(/half the topics of “Theoretical Framework” \(3 of 6\)/.test(await page.textContent('[data-island="XI.2"] .island-fog')), 'a fogged island says exactly how to light it');
    ok((await page.$$('[data-island="XI.2"] a[data-tile][href^="#/study/"]')).length === 12, 'fog never hides content: all 12 topic tiles of unit 2 are live links');
    ok((await page.$$('[data-island-boss]')).length === 3, 'every island links to its chapter boss, fog or not');
    await shot('kingdom-fresh');
    await axe('progress with kingdom');
    await page.click('[data-island="XI.3"] a[data-tile]');
    await page.waitForSelector('main[data-route="study"]');
    ok(true, 'clicking a tile on a fogged island opens its study page');

    // learn the XI.1 boss questions in a scout learner, then restore them as fully-right answers on this device
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const main = page;
    page = await ctx2.newPage();
    await go('#/boss/XI.1');
    await page.click('[data-boss-start]');
    const items = [];
    for (let k = 0; k < 3; k++) {
      await page.waitForSelector(`[data-boss-q="${k + 1}"]`);
      const n = (await page.$$('.run-q select, .run-q input[type=text]')).length;
      for (const f of await page.$$('.run-q select')) await f.selectOption({ index: 1 });
      for (const f of await page.$$('.run-q input[type=text]')) await f.fill('0.123');
      await page.click('.run-q button[type=submit]');
      await page.waitForSelector('.run-q[data-marks]');
      const outOf = Number((await page.getAttribute('.run-q', 'data-marks')).split('/')[1]);
      items.push({ skill: await page.getAttribute('.run-q', 'data-skill'), seed: Number(await page.getAttribute('.run-q', 'data-seed')), outOf, parts: n });
      await page.click('[data-boss-next]');
    }
    await ctx2.close();
    page = main;
    const FILE = path.join(require('node:os').tmpdir(), `au-kingdom-${PORT}.json`);
    const now = Date.now();
    fs.writeFileSync(
      FILE,
      JSON.stringify({
        app: 'accounting-universe',
        version: 1,
        exportedAt: now,
        profile: { cls: 'XI', route: 'OPTION_I_ANALYSIS', name: '' },
        seen: [],
        attempts: items.map((it, k) => ({
          t: now - (3 - k) * 60000,
          skill: it.skill,
          clause: 'XI.1.intro',
          seed: it.seed,
          mode: 'BOARD',
          marks: it.outOf,
          outOf: it.outOf,
          hintsUsed: 0,
          mistakes: [],
          correctParts: it.parts,
          parts: it.parts,
        })),
      }),
    );
    await go('#/progress');
    await page.setInputFiles('input[aria-label="Import a progress file"]', FILE);
    await page.waitForTimeout(1800);
    await go('#/progress');
    await page.waitForSelector('[data-kingdom]');
    ok((await isle('XI.1', 'data-stamped')) === 'true' && /Boss beaten/.test(await page.textContent('[data-island="XI.1"]')), 'a beaten XI.1 boss stamps the first island');
    ok((await isle('XI.2', 'data-lit')) === 'true' && (await isle('XI.3', 'data-lit')) === 'false', 'the stamp lights island 2; island 3 waits for island 2');
    ok((await page.getAttribute('[data-kingdom]', 'data-kingdom')) === '2', 'kingdom reports 2 islands lit');
    await shot('kingdom-stamped');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/progress');
    await page.waitForSelector('[data-kingdom]');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: progress page with the kingdom has no horizontal scroll');
    await page.locator('[data-kingdom]').scrollIntoViewIfNeeded();
    if (OUT) await page.locator('[data-kingdom]').screenshot({ path: `${OUT}/kingdom-mobile.png` });
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-kingdom: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
