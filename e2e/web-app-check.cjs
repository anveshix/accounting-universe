// अपना सवाल (Bring your own question): the worked example is marked as worked by hand (19 of 22 halves, the two planted
// mistakes pointed out), the ledger and the trial-balance step render, the tally finder names a balance on the wrong side,
// Hindi mode keeps both languages, nothing overflows a phone, and Home links to the checker. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4242;
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
// npx starts vite as a child: stop the whole group, or vite keeps the port and breaks later suites.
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
const DEV = /[ऀ-ॿ]/;

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch(),
    page = await b.newPage(),
    U = `http://localhost:${PORT}/`;
  const broken = async label => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label}: no broken text`);
  try {
    await page.goto(U + '#/');
    // the checker link lives inside Home's Practise group, which starts folded
    await page.waitForSelector('main[data-route="home"] .home-acc-btn');
    await page.evaluate(() => [...document.querySelectorAll('.home-acc-btn[aria-expanded="false"]')].forEach(b => b.click()));
    await page.waitForSelector('[data-home-check]');
    ok((await page.getAttribute('[data-home-check]', 'href')) === '#/check', 'home links to the checker');

    await page.goto(U + '#/check');
    await page.waitForSelector('[data-check="txns"] .hw-txn');
    ok(DEV.test(await page.textContent('main')), 'English mode still shows Hindi beside English terms');
    await page.click('[data-example]');
    ok((await page.$$('.hw-txn')).length === 11, 'the example fills 11 transactions');
    await page.click('[data-check-journal]');
    await page.waitForSelector('[data-score]');
    ok((await page.getAttribute('[data-score]', 'data-score')) === '19/22', 'example: 9½ of 11 marks');
    ok((await page.getAttribute('[data-entry="5"]', 'data-status')) === 'PARTLY', 'furniture written as Purchases is half right');
    ok(/resale/.test(await page.textContent('[data-entry="5"]')), 'and the reason names resale');
    ok((await page.getAttribute('[data-entry="8"]', 'data-status')) === 'WRONG', 'payment without the discount is wrong');
    await page.click('[data-ledger] summary');
    ok((await page.$$('.hw-ledger')).length === 13, 'thirteen ledger accounts are shown');
    await page.click('[data-check-tb]');
    await page.waitForSelector('[data-tb-score]');
    await broken('check journal');

    // reloading keeps the work (this device only)
    await page.reload();
    await page.waitForSelector('[data-check="txns"] .hw-txn');
    ok((await page.$$('.hw-txn')).length === 11, 'work is kept after a reload');

    // phone: no sideways scroll on the page itself
    await page.setViewportSize({ width: 390, height: 844 });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 1, `phone: the page does not scroll sideways (${over} px)`);
    await page.setViewportSize({ width: 1280, height: 900 });

    // the tally finder
    await page.goto(U + '#/check/tb');
    await page.waitForSelector('[data-check="tb"] table.hw-tb');
    const rows = [
      ['Capital', '', '40000'],
      ['Cash', '30000', ''],
      ['Purchases', '20000', ''],
      ['Drawings', '', '5000'],
    ];
    for (let i = 0; i < rows.length; i++) {
      const inputs = await page.$$(`table.hw-tb tbody tr:nth-child(${i + 1}) input`);
      await inputs[0].fill(rows[i][0]);
      await inputs[1].fill(rows[i][1]);
      await inputs[2].fill(rows[i][2]);
    }
    await page.click('[data-find]');
    await page.waitForSelector('[data-tally]');
    ok((await page.getAttribute('[data-finding]', 'data-finding')) === 'WRONG_SIDE', 'tally: Drawings on the credit side comes first');
    await broken('check tally');

    // Hindi mode
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[data-lang="hi"]');
    await page.goto(U + '#/check');
    await page.waitForSelector('[data-check="txns"] .hw-txn');
    const h2 = await page.textContent('.labhead h2');
    ok(/अपना सवाल/.test(h2) && /Bring your own question/.test(h2), 'Hindi mode: heading in Hindi with the English beside it');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[data-lang="en"]');
  } catch (e) {
    fails++;
    console.log('FAIL exception ' + e.message);
  }
  await b.close();
  console.log(`check: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
