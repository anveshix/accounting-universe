// Past Adjustments (Class XII): the simulator recalculates the adjustment table, net effect and the one adjusting entry as the
// terms change (presets, two or three partners, fixed or fluctuating capitals), refuses bad input with a sentence, and board
// practice refuses an incomplete answer, then marks it step by step with the worked solution. Checked at phone and laptop
// sizes, in English and Hindi. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4261;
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
const DEV = /[ऀ-ॿ]/;
// "Cr ₹19,800" → 19800, "Dr ₹12,000" → -12000, "—" → 0
const val = t => {
  const m = /(Dr|Cr|नाम|जमा)?\s*₹([\d,]+(?:\.\d\d)?)/.exec(t || '');
  if (!m) return 0;
  const n = Number(m[2].replace(/,/g, ''));
  return m[1] === 'Dr' || m[1] === 'नाम' ? -n : n;
};

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp] of [
    ['phone', { width: 360, height: 780 }],
    ['laptop', { width: 1366, height: 768 }],
  ]) {
    const page = await b.newPage({ viewport: vp });
    const broken = async where => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label} ${where}: no broken text`);
    const noSideScroll = async where => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label} ${where}: the page does not scroll sideways`);
    const netSum = async () => (await page.$$eval('[data-adjust-table] tr[data-row="NET"] td', t => t.map(x => x.textContent))).map(val).reduce((a, b) => a + b, 0);
    try {
      // ── simulator
      await page.goto(U + '#/adjust');
      await page.waitForSelector('[data-adjust="sim"] .adjust-out[data-state="READY"]');
      await broken('simulator');
      await noSideScroll('simulator');
      ok(DEV.test(await page.textContent('main')), `${label}: English mode keeps Hindi beside English terms`);
      ok(await page.isVisible('[data-adjust-entry]'), `${label}: the adjusting entry is shown`);
      ok((await netSum()) === 0, `${label}: net effects add up to zero`);
      const tot = await page.$$eval('[data-adjust-entry] .adjust-total td', t => t.map(x => x.textContent));
      ok(tot.length === 2 && tot[0] === tot[1] && /\d/.test(tot[0]), `${label}: the entry balances`);
      ok(/Current A\/c/.test(await page.textContent('[data-adjust-entry]')) === (await page.isChecked('[data-fixed]')), `${label}: fixed capitals use current accounts`);
      ok((await page.$$('.adjust-bar')).length === 3, `${label}: one bar per partner`);

      // Items left out: the net effect does not depend on the profit (every item comes out of profit in the same ratio).
      const before = await page.textContent('[data-adjust-table]');
      await page.fill('[data-profit]', '360000');
      await page.waitForSelector('.adjust-out[data-state="READY"]');
      ok((await page.textContent('[data-adjust-table]')) === before, `${label}: with items left out, a bigger profit leaves the adjustment unchanged`);
      // A new correct ratio changes the table, and it still adds to zero.
      const ratio = (await page.inputValue('[data-should-ratio]')).trim() === '5:3:2' ? '1:2:3' : '5:3:2';
      await page.fill('[data-should-ratio]', ratio);
      await page.waitForFunction(b => document.querySelector('[data-adjust-table]')?.textContent !== b, before);
      ok((await netSum()) === 0, `${label}: still adds to zero after the ratio changes`);
      await page.fill('[data-profit]', 'abc');
      await page.waitForSelector('.adjust-out[data-state="INVALID"] [role="alert"]');
      ok(/amount in rupees/.test(await page.textContent('[data-adjust-error]')), `${label}: a bad profit is refused with a sentence`);
      await page.fill('[data-profit]', '300000');
      await page.waitForSelector('.adjust-out[data-state="READY"]');

      // Every preset loads, balances and adds to zero.
      for (const id of ['OMITTED', 'RATIO', 'RATE', 'NO_DEED', 'COMMISSION']) {
        await page.click(`[data-preset="${id}"]`);
        await page.waitForSelector('.adjust-out[data-state="READY"]');
        ok((await netSum()) === 0, `${label}: preset ${id} adds to zero`);
        ok(await page.isVisible('[data-adjust-pays]'), `${label}: preset ${id} says who pays whom`);
      }
      await broken('presets');

      // Two partners: the ratio follows, the table has two columns; fluctuating capitals switch to capital accounts.
      await page.click('[data-preset="RATIO"]');
      await page.uncheck('[data-three]');
      await page.waitForSelector('.adjust-out[data-state="READY"]');
      ok((await page.$$eval('[data-adjust-table] thead th', t => t.length)) === 3, `${label}: two partners give two columns`);
      ok(!/:\d+:/.test(await page.inputValue('[data-should-ratio]')), `${label}: the ratio has two parts`);
      if (await page.isChecked('[data-fixed]')) await page.uncheck('[data-fixed]');
      await page.waitForSelector('.adjust-out[data-state="READY"]');
      ok(/Capital A\/c/.test(await page.textContent('[data-adjust-entry]')), `${label}: fluctuating capitals use capital accounts`);
      // the same terms both sides: nothing to adjust
      await page.fill('[data-done-ratio]', await page.inputValue('[data-should-ratio]'));
      await page.fill('[data-done-ioc]', await page.inputValue('[data-should-ioc]'));
      await page.waitForSelector('[data-adjust-nil]');
      ok(!(await page.isVisible('[data-adjust-entry]')), `${label}: no entry when nothing is wrong`);
      await noSideScroll('simulator after edits');

      // ── board practice
      await page.click('[data-adjust-tab="practice"]');
      await page.waitForSelector('[data-adjust="practice"] .adjust-question');
      ok(/#\/adjust\/practice$/.test(page.url()), `${label}: practice has its own address`);
      ok(/31st March 2026/.test(await page.textContent('.adjust-qtext')), `${label}: a dated board question is shown`);
      await broken('practice');
      await noSideScroll('practice');
      await page.click('form.adjust-form button[type="submit"]');
      ok(await page.isVisible('.adjust-mark [role="alert"]'), `${label}: an empty answer is refused with reasons`);
      ok((await page.getAttribute('form.adjust-form', 'data-state')) === null, `${label}: a refused answer is not marked`);
      await page.click('[data-hint]');
      ok(/Hint 1/.test(await page.textContent('.adjust-hints')), `${label}: the first hint shows`);
      // A complete (but wrong) answer: zero everywhere, Dr on every side, current accounts.
      for (const sel of await page.$$('form.adjust-form [data-amt]')) await sel.fill('0');
      for (const sel of await page.$$('form.adjust-form select[data-side]')) await sel.selectOption('DR');
      await page.selectOption('[data-account]', 'CURRENT');
      await page.click('form.adjust-form button[type="submit"]');
      await page.waitForSelector('form.adjust-form[data-state]');
      ok((await page.getAttribute('form.adjust-form', 'data-state')) === 'REVIEW', `${label}: a wrong answer is marked for review`);
      ok(/^\d+\/\d+$/.test(await page.getAttribute('[data-score]', 'data-score')), `${label}: a score is given`);
      ok((await page.$$('.adjust-parts li[data-ok="false"] p')).length > 0, `${label}: every lost mark has a reason`);
      ok(await page.isVisible('.adjust-mark [data-adjust-entry]'), `${label}: the worked entry is shown`);
      ok(await page.isDisabled('form.adjust-form button[type="submit"]'), `${label}: a marked answer cannot be resubmitted`);
      await broken('practice result');
      await noSideScroll('practice result');
      await page.click('[data-next]');
      await page.waitForSelector('form.adjust-form:not([data-state])');
      ok(!(await page.isVisible('.adjust-parts')), `${label}: next question starts fresh`);

      // ── Hindi
      if (label === 'laptop') {
        await page.goto(U + '#/adjust');
        await page.waitForSelector('[data-lang-toggle]');
        await page.click('[data-lang-toggle]');
        await page.waitForSelector('html[data-lang="hi"]');
        await page.waitForSelector('.adjust-out[data-state="READY"]');
        const h2 = await page.textContent('.labhead h1');
        ok(DEV.test(h2) && /Past Adjustments/.test(h2), 'Hindi mode: heading in Hindi with the English term beside it');
        ok(
          (await page.$$eval('[data-adjust-table] tr[data-row="NET"] td', t => t.map(x => x.textContent))).every(c => /^(नाम|जमा) ₹/.test(c)),
          'Hindi mode: Dr and Cr read नाम and जमा',
        );
        await broken('Hindi');
        await page.click('[data-lang-toggle]');
        await page.waitForSelector('html[data-lang="en"]');
        // the page is listed among the Class XII labs
        await page.goto(U + '#/labs');
        await page.click('[data-filter="ALL"]');
        await page.waitForSelector('a[href="#/adjust"]', { state: 'attached' });
        ok(true, 'the labs index (both classes) links to the simulator');
      }
    } catch (e) {
      fails++;
      console.log(`FAIL ${label} exception ` + e.message);
    }
    await page.close();
  }
  await b.close();
  console.log(`adjust: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
