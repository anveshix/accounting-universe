/* Run Your Own Business: six months of a shop played with hand-worked entries, refusals, saving on the device, year-end stock and final accounts. Build apps/web first. Optional SHOTS=<dir> saves screenshots. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4188,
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
    const st = () => page.getAttribute('[data-machine="business-story"]', 'data-state');
    const post = async (dr, cr) => {
      await page.selectOption('#biz-dr', dr);
      await page.selectOption('#biz-cr', cr);
      await page.click('[data-biz-post]');
    };
    // the careful shop: every decision is option 0 (hand-worked in packages/curriculum/test/business.test.ts)
    const months = [
      [
        ['cash', 'capital'],
        ['bank', 'cash'],
        ['furniture', 'bank'],
      ],
      [['purchases', 'cash']],
      [
        ['cash', 'sales'],
        ['debtors', 'sales'],
      ],
      [
        ['rent', 'cash'],
        ['drawings', 'cash'],
      ],
      [['bank', 'debtors']],
    ];
    const playMonth = async k => {
      await page.waitForSelector('[data-machine="business-story"][data-state="DECIDE"]');
      await page.click('[data-biz-choice="0"]');
      for (const [dr, cr] of months[k]) {
        const before = await page.getAttribute('[data-biz-txn]', 'data-biz-txn');
        await post(dr, cr);
        await page.waitForFunction(b => document.querySelector('[data-biz-txn]')?.getAttribute('data-biz-txn') !== b, before);
      }
      await page.waitForSelector('[data-biz-next]');
    };
    await go('#/');
    ok((await page.$('[data-home-business]')) !== null, 'home: "Run your own shop" button');
    await go('#/business');
    await page.waitForSelector('[data-machine="business-story"][data-state="DECIDE"]');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'the business lives under Challenge');
    ok((await page.$$('.biz-months li')).length === 6 && (await page.getAttribute('.biz-months li.now', 'data-month')) === '1', 'six months shown, April is current');
    await page.click('[data-biz-choice="0"]');
    await page.waitForSelector('[data-machine="business-story"][data-state="BOOK"]');
    // wrong entry: accounts swapped
    await post('capital', 'cash');
    ok(
      /wrong sides/.test(await page.textContent('[data-biz-refused]')) && (await st()) === 'BOOK' && (await page.getAttribute('[data-biz-txn]', 'data-biz-txn')) === '1.1',
      'a swapped entry is refused with a sentence; the same transaction stays',
    );
    await post('cash', 'sales');
    ok(/Cash is right to debit/.test(await page.textContent('[data-biz-refused]')), 'half-right entry: the note says which side is right');
    await shot('business-book');
    await axe('business journal');
    const xp0 = Number(await xp());
    await post('cash', 'capital');
    await page.waitForSelector('[data-biz-txn="1.2"]');
    await post('bank', 'cash');
    await page.waitForSelector('[data-biz-txn="1.3"]');
    await post('furniture', 'bank');
    await page.waitForSelector('[data-biz-next]');
    ok((await page.getAttribute('[data-biz-month-done]', 'data-biz-month-done')) === '2', 'April closed: 2 of 3 entries right first time');
    ok((await page.textContent('[data-biz-cash]')) === '₹25,000.00' && (await page.textContent('[data-biz-bank]')) === '₹20,000.00', 'shop panel: cash 25,000 and bank 20,000 after April');
    ok((await page.$$('[data-biz-journal] tbody tr')).length === 6, 'the month’s journal shows three entries (two lines each)');
    await page.click('[data-biz-next]');
    await playMonth(1);
    ok((await page.textContent('[data-biz-stock]')) === '500', 'shop panel: 500 notebooks on the shelf after May');
    await page.click('[data-biz-next]');
    // the story is saved on the device: reload and carry on from June
    await page.waitForSelector('[data-biz-saved="2:decide:0"]');
    await page.reload();
    await page.waitForSelector('[data-machine="business-story"][data-state="DECIDE"]');
    ok((await page.getAttribute('.biz-months li.now', 'data-month')) === '3', 'reload: the story resumes at June');
    for (const k of [2, 3]) {
      await playMonth(k);
      await page.click('[data-biz-next]');
    }
    await playMonth(4);
    ok(/year end/i.test(await page.textContent('[data-biz-next]')), 'after August the button leads to the year end');
    ok((await page.textContent('[data-biz-bank]')) === '₹26,000.00', 'August: the school paid all ₹6,000, so bank is 20,000 + 6,000 = 26,000');
    await page.click('[data-biz-next]');
    await page.waitForSelector('[data-machine="business-story"][data-state="COUNT"]');
    ok(/bought 500 notebooks and sold 300/.test(await page.textContent('.biz-stage')), 'year end: bought 500, sold 300');
    await page.fill('#biz-stock-value', '20000');
    await page.click('[data-biz-count]');
    ok(/Notebooks left/.test(await page.textContent('[data-biz-refused]')) && (await st()) === 'COUNT', 'a wrong stock value is refused with a sentence');
    await page.fill('#biz-stock-value', '8,000');
    await page.click('[data-biz-count]');
    await page.waitForSelector('[data-machine="business-story"][data-state="CLOSED"]');
    ok((await page.getAttribute('[data-biz-profit]', 'data-biz-profit')) === '4000.00', 'final accounts from the student’s own ledger: net profit ₹4,000 (hand-worked)');
    ok((await page.textContent('[data-biz-gp]')) === '₹6,000.00', 'gross profit ₹6,000');
    await page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) > x, xp0, { timeout: 6000 }).catch(() => {});
    ok(Number(await xp()) > xp0, 'months booked earn XP (recorded as practice attempts)');
    await shot('business-closed');
    await axe('business final accounts');
    // each side of the Trading and P&L accounts adds up to its total (gross and net profit are the balancing rows)
    ok(
      await page.$$eval('.biz-fa', ts =>
        ts.slice(0, 4).every(t => {
          const n = x => Number(x.replace(/[₹,]/g, ''));
          const rows = [...t.querySelectorAll('tbody td.num')].reduce((a, td) => a + n(td.textContent), 0);
          return Math.abs(rows - n(t.querySelector('tfoot th.num').textContent)) < 0.001;
        }),
      ),
      'Trading and P&L: every side adds up to its total',
    );
    // the same final accounts in Hindi
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.waitForSelector('[data-machine="business-story"][data-state="CLOSED"]');
    const left = await page.evaluate(() => {
      const out = [];
      const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode())
        if (!n.parentElement.closest('[lang="en"]')) for (const m of n.textContent.matchAll(/[A-Za-z]{3,}/g)) if (!['CBSE', 'XI'].includes(m[0])) out.push(m[0]);
      return out;
    });
    ok(left.length === 0, 'Hindi: final accounts page has no English left — ' + left.slice(0, 6).join(', '));
    ok((await page.getAttribute('[data-biz-profit]', 'data-biz-profit')) === '4000.00' && /शुद्ध लाभ/.test(await page.textContent('.biz-results')), 'Hindi: same net profit, Hindi labels');
    await shot('business-closed-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await page.click('.biz-stage [data-biz-restart]');
    await page.waitForSelector('[data-machine="business-story"][data-state="DECIDE"]');
    ok((await page.getAttribute('.biz-months li.now', 'data-month')) === '1' && (await page.textContent('[data-biz-cash]')) === '₹0.00', 'start a new business: back to April with an empty shop');
    await page.reload();
    await page.waitForSelector('[data-machine="business-story"][data-state="DECIDE"]');
    ok((await page.getAttribute('.biz-months li.now', 'data-month')) === '1', 'the restart is saved too');
    await go('#/business/x');
    ok((await page.getAttribute('main', 'data-route')) === 'notfound', '#/business/x is not a page');
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/business');
    await page.waitForSelector('[data-machine="business-story"]');
    await page.click('[data-biz-choice="1"]');
    await page.waitForSelector('#biz-dr');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: no horizontal scroll');
    await shot('business-mobile');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-business: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
