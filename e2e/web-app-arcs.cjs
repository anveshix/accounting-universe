/* Class XII story arcs: admission, share issue and ratio stories played with hand-worked answers; refusals, hints, Hindi, sharing. Build apps/web first. Optional SHOTS=<dir> saves screenshots. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4189,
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
    const st = () => page.getAttribute('[data-machine="story-arc"]', 'data-state');
    const answer = async (v, step) => {
      await page.fill('#arc-answer', v);
      await page.click('[data-arc-try]');
      if (step) await page.waitForSelector(`.escape-pads li[data-step="${step}"].now`);
    };
    const play = async (hash, codes) => {
      await go(hash);
      await page.waitForSelector('[data-machine="story-arc"][data-state="STEP"]');
      for (let k = 0; k < codes.length; k++) await answer(codes[k], k < codes.length - 1 ? k + 2 : 0);
      await page.waitForSelector('[data-machine="story-arc"][data-state="SOLVED"]');
    };
    await go('#/');
    ok((await page.$('[data-home-arcs]')) !== null, 'home: "Class XII stories" button');
    await go('#/arc');
    ok((await page.$$('[data-arc-card]')).length === 6, 'six story arcs listed');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'the arcs live under Challenge');
    await axe('arc list');
    // admission, story 1 (hand-worked in packages/curriculum/test/arcs.test.ts)
    await go('#/arc/admission/1');
    await page.waitForSelector('[data-machine="story-arc"][data-state="STEP"]');
    ok((await page.$$('[data-arc-facts] tr')).length === 11, 'admission: eleven facts in the case');
    await answer('1,00,000');
    ok(
      /not the answer/.test(await page.textContent('[data-arc-refused]')) && (await st()) === 'STEP' && (await page.getAttribute('.escape-pads li.now', 'data-step')) === '1',
      'a wrong answer is refused with a sentence; the step stays',
    );
    await page.click('[data-arc-hint]');
    ok(/super profit/.test(await page.textContent('[data-arc-hint-text]')), 'the hint opens on request');
    await shot('arc-admission');
    await axe('arc step');
    const xp0 = Number(await xp());
    await answer('₹1,14,000', 2);
    await answer('28500', 3);
    await answer('29000', 4);
    ok(/Chetan/.test(await page.textContent('[data-arc-task]')), 'step 4 asks for Chetan’s capital');
    await answer('116500');
    await page.waitForSelector('[data-machine="story-arc"][data-state="SOLVED"]');
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '3', 'admission solved: 3 of 4 right on the first try');
    ok((await page.inputValue('[data-arc-link]')).endsWith('#/arc/admission/1'), 'a shareable link to the same story');
    await page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) > x, xp0, { timeout: 6000 }).catch(() => {});
    ok(Number(await xp()) > xp0, 'steps earn XP (recorded as practice attempts)');
    await play('#/arc/shares/1', ['300000', '3400', '3200', '4800']);
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '4', 'share issue rush solved with the hand-worked answers');
    await play('#/arc/ratios/1', ['2.25 : 1', '1', '.5', '40%']);
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '4', 'ratio detective solved; ratios accepted as "2.25 : 1", "1", ".5" and "40%"');
    await play('#/arc/exit/1', ['3,00,000', '30000', '81000', '244200']);
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '4', 'a partner retires: solved with the hand-worked answers');
    await play('#/arc/exit/2', ['120000', '15000', '54000', '162800']);
    ok(/executor/i.test(await page.textContent('.escape-stage')), 'story 2 is a death: the last step pays the executor');
    await play('#/arc/debentures/1', ['540000', '60000', '30000', '24000']);
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '4', 'debenture day solved with the hand-worked answers');
    await play('#/arc/cashflow/1', ['451000', '396000', '128000', '382000', '690000']);
    ok((await page.getAttribute('[data-arc-done]', 'data-arc-done')) === '5', 'cash flow (five steps) solved with the hand-worked answers');
    await shot('arc-solved');
    await axe('arc solved');
    // Hindi: the solved story stays solved and switches language
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.waitForSelector('[data-machine="story-arc"][data-state="SOLVED"]');
    ok(/हल हो गई/.test(await page.textContent('[data-arc-done]')) && /रोकड़ कहाँ गई/.test(await page.textContent('main h2')), 'Hindi: the solved story switches to Hindi without losing its place');
    await shot('arc-solved-hi');
    await go('#/arc/debentures/2');
    await page.waitForSelector('[data-machine="story-arc"][data-state="STEP"]');
    const rows = await page.$$eval('[data-arc-facts] td', t => t.map(x => x.textContent));
    const cnt = Number(/वाले ([\d,]+)/.exec(rows[0])[1].replace(/,/g, '')),
      price = Number(/प्रत्येक ₹(\d+)/.exec(rows[1])[1]);
    await page.fill('#arc-answer', String(cnt * price));
    await page.click('[data-arc-try]');
    await page.waitForSelector('.toast.xp', { timeout: 6000 }).catch(() => {});
    ok(/एकदम सही|लगे रहिए|लगातार सही|वापसी बोनस/.test((await page.textContent('.toasts').catch(() => '')) || ''), 'Hindi: reward toasts are in Hindi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await go('#/arc/ratios');
    await page.waitForSelector('[data-machine="story-arc"]');
    ok(/#\/arc\/ratios\/\d+$/.test(page.url()), 'a new story shows its number in the address');
    await go('#/arc/nope');
    ok((await page.getAttribute('main', 'data-route')) === 'notfound', 'an unknown arc is not a page');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/arc/shares/2');
    await page.waitForSelector('[data-machine="story-arc"]');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: no horizontal scroll');
    await shot('arc-mobile');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-arcs: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
