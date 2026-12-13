// Gap fixes, batch 2: journal and ledger answers with step marks. On the practice page a Class XII journal topic shows answer
// rows (Dr/Cr, account, amount), a half-right entry earns step marks with a line-by-line reason and the model entry, a full
// ledger account earns full marks, and the page passes axe with no serious problems. Checked at phone and laptop sizes.
// Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const PORT = 4263;
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(__dirname, '../apps/web')] }), 'utf8');
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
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
/** "Dr Cash A/c ₹5,000; Cr Premium for Goodwill A/c ₹5,000" → rows. */
const rowsOf = text => [...text.matchAll(/(Dr|Cr) (.+?) ₹([\d,]+)/g)].map(m => ({ side: m[1].toUpperCase(), account: m[2], amount: m[3].replace(/,/g, '') }));

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp] of [
    ['phone', { width: 360, height: 780 }],
    ['laptop', { width: 1366, height: 768 }],
  ]) {
    const page = await b.newPage({ viewport: vp });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const noSideScroll = async where => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label} ${where}: the page does not scroll sideways`);
    const broken = async where => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label} ${where}: no broken text`);
    const axe = async where => {
      await page.evaluate(AXE);
      const r = await page.evaluate(async () =>
        (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .filter(v => v.impact === 'serious' || v.impact === 'critical')
          .map(v => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`),
      );
      ok(r.length === 0, `${label} ${where}: axe finds no serious problems: ${r.join('; ')}`);
    };
    /** Show every step of the working, then read the entry lines from the steps that start with the given prefix. */
    const workingRows = async prefix => {
      for (let i = 0; i < 12; i++) {
        const btn = page.locator('.question button', { hasText: 'Show next step' });
        if (!(await btn.isEnabled())) break;
        await btn.click();
      }
      const steps = await page.$$eval('.question .walk li', li => li.map(x => x.textContent));
      return steps.filter(s => s.startsWith(prefix)).map(rowsOf);
    };
    const fill = async (i, rows) => {
      const box = `#ans-${i}`;
      while ((await page.locator(`${box} .entry-row`).count()) < rows.length) await page.click(`${box} [data-entry-add]`);
      for (let k = 0; k < rows.length; k++) {
        const row = page.locator(`${box} .entry-row`).nth(k);
        await row.locator('select').selectOption(rows[k].side);
        await row.locator('[data-entry-account]').fill(rows[k].account);
        await row.locator('[data-entry-amount]').fill(rows[k].amount);
      }
    };
    try {
      await page.goto(U + '#/practice');
      await page.waitForSelector('#skillsel option', { state: 'attached' });

      // ── a journal topic: part (i) with the sides swapped, part (ii) right ⇒ 0.5 + 2 = 2.5 of 3
      await page.selectOption('#skillsel', 'je-adm-premium');
      await page.waitForSelector('#ans-0.entry-input');
      ok((await page.locator('#ans-0 .entry-row').count()) === 2, `${label}: a journal answer starts with two rows`);
      ok(await page.isVisible('#ans-0 [data-entry-add]'), `${label}: a line can be added`);
      const [e1, e2] = await workingRows('(');
      ok(e1?.length === 2 && e2?.length >= 3, `${label}: the working lists both entries`);
      await fill(
        0,
        e1.map(r => ({ ...r, side: r.side === 'DR' ? 'CR' : 'DR' })),
      );
      await fill(1, e2);
      await page.click('.question button[type="submit"]');
      await page.waitForSelector('[data-entry-feedback]');
      ok(/You scored 2\.5 \/ 3/.test(await page.textContent('.question .feedback')), `${label}: swapped sides earn the amount marks only (2.5 of 3)`);
      ok(await page.isVisible('[data-verdict="WRONG_SIDE"]'), `${label}: the wrong side is named line by line`);
      ok(await page.isVisible('[data-entry-model]'), `${label}: the model entry is shown as a table`);
      ok(await page.locator('#ans-0 input').first().isDisabled(), `${label}: the rows are locked after a final answer`);
      await noSideScroll('journal feedback');
      await broken('journal feedback');
      await axe('journal feedback');

      // ── a ledger topic: the whole Revaluation account right ⇒ full marks
      await page.selectOption('#skillsel', 'je-revaluation-ledger');
      await page.waitForSelector('#ans-0[data-entry-kind="LEDGER"]');
      const rev = (await workingRows('Dr ')).sort((x, y) => y.length - x.length)[0];
      ok(rev?.length >= 5, `${label}: the working lists the Revaluation account`);
      await fill(0, rev);
      await axe('ledger rows filled');
      await page.click('.question button[type="submit"]');
      await page.waitForSelector('.question .feedback .note');
      ok(/Correct/.test(await page.textContent('.question .feedback')), `${label}: a correct ledger account earns full marks`);
      await noSideScroll('ledger');
      ok(errors.length === 0, `${label}: no page errors (${errors.join('; ')})`);
    } catch (e) {
      fails++;
      console.log(`FAIL ${label}: ${e.message.split('\n')[0]}`);
    }
    await page.close();
  }
  await b.close();
  console.log(`journal answers: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
