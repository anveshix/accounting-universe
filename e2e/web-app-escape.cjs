/* Accounting Escape Room: five locks opened with hand-worked codes for room 7, refusals, hints, summary, shareable rooms. Build apps/web first. Optional SHOTS=<dir> saves screenshots + sample A4 PDFs. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4187,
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
    const st = () => page.getAttribute('[data-machine="escape-room"]', 'data-state');
    const tryCode = async c => {
      await page.fill('#escape-code', c);
      await page.click('[data-escape-try]');
    };
    await go('#/');
    ok((await page.$('[data-home-escape]')) !== null, 'home: the Escape Room has a button next to the Error Detective');
    await go('#/escape/7');
    await page.waitForSelector('[data-machine="escape-room"][data-state="LOCK1"]');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'escape room lives under Challenge');
    ok((await page.$$('[data-escape-case] tbody tr')).length === 10, 'case file: ten transactions');
    ok((await page.$$('.escape-pads li')).length === 5 && (await page.getAttribute('.escape-pads li.now', 'data-lock')) === 'journal', 'five locks shown, the journal lock is current');
    // wrong code: refused with the machine's sentence, stays on lock 1
    await tryCode('4,00,000');
    ok(/does not open this lock/.test(await page.textContent('[data-escape-refused]')) && (await st()) === 'LOCK1', 'a wrong code is refused with a sentence and the lock stays shut');
    await page.click('[data-escape-hint]');
    ok(await page.isVisible('[data-escape-hint-text]'), 'the hint opens on request');
    await shot('escape-lock1');
    await axe('escape lock 1');
    const xp0 = Number(await xp());
    // hand-worked codes for room 7 (see packages/curriculum/test/escape.test.ts)
    await tryCode('4,40,000');
    await page.waitForSelector('[data-machine="escape-room"][data-state="LOCK2"]');
    ok((await page.getAttribute('[data-lock="journal"]', 'data-lock-state')) === 'open', 'lock 1 opens with 4,40,000 (Indian digit grouping accepted)');
    await tryCode('75000');
    await page.waitForSelector('[data-machine="escape-room"][data-state="LOCK3"]');
    ok(true, 'lock 2 (Bank balance) opens with 75000');
    await tryCode('₹5,05,000.00');
    await page.waitForSelector('[data-machine="escape-room"][data-state="LOCK4"]');
    ok(/never posted to the customer’s \(debtor’s\) account/.test(await page.textContent('#escape-task')), 'lock 4 states the posting error');
    await shot('escape-lock4');
    await tryCode('35000');
    await page.waitForSelector('[data-machine="escape-room"][data-state="LOCK5"]');
    ok(/Closing stock at the end of the month is ₹5,000\.00/.test(await page.textContent('#escape-task')), 'lock 5 gives the closing stock');
    await tryCode('26500');
    await page.waitForSelector('[data-machine="escape-room"][data-state="ESCAPED"]');
    ok((await page.getAttribute('[data-escaped]', 'data-escaped')) === '4', 'summary: 4 of 5 locks opened on the first try (lock 1 needed a retry)');
    ok((await page.inputValue('[data-escape-link]')).endsWith('#/escape/7'), 'summary: a shareable link to the same room');
    await page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) > x, xp0, { timeout: 6000 }).catch(() => {});
    ok(Number(await xp()) > xp0, 'opening locks first time earns XP (recorded as practice attempts)');
    await shot('escape-escaped');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    ok(/बाहर निकल आए/.test(await page.textContent('[data-escaped]')), 'Hindi: the escape summary switches to Hindi');
    await shot('escape-escaped-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await axe('escape summary');
    // a new room gets a number in the address bar
    await go('#/escape');
    await page.waitForSelector('[data-machine="escape-room"]');
    ok(/#\/escape\/\d+$/.test(page.url()), 'a new room shows its number in the address, so it can be shared');
    await go('#/escape/0');
    ok((await page.getAttribute('main', 'data-route')) === 'notfound', 'room 0 is not a room');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/escape/7');
    await page.waitForSelector('[data-machine="escape-room"]');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: escape room has no horizontal scroll');
    await shot('escape-mobile');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-escape: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
