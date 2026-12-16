// Accountant's Desk: a source document becomes a voucher (refused while incomplete, then marked with the worked voucher shown), the bank
// statement desk matches rows and shows the reconciliation, Hindi mode keeps both languages, and the footer and About page credit the
// developer and the student reviewer. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4241;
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
    // ── documents desk
    await page.goto(U + '#/desk');
    await page.waitForSelector('[data-desk="docs"] [data-desk-task]');
    ok(await page.isVisible('.desk-paper'), 'a source document is shown');
    await broken('desk docs');
    ok(DEV.test(await page.textContent('main')), 'English mode still shows Hindi beside English terms');

    // Submitting empty is refused with a reason, and nothing is marked.
    await page.click('form.desk-form button[type="submit"]');
    ok(await page.isVisible('[data-result] [role="alert"]'), 'an empty voucher is refused with a reason');
    ok((await page.getAttribute('form.desk-form', 'data-state')) === null, 'refused voucher is not marked');

    // Fill every part with the first choice: a complete answer gets marks, mistakes and the worked voucher.
    for (const id of ['#desk-doc', '#desk-voucher']) {
      const v = await page.$eval(id, s => [...s.options].map(o => o.value).filter(Boolean)[0]);
      await page.selectOption(id, v);
    }
    const lines = await page.$$eval('[data-line-side]', s => s.length);
    for (let i = 0; i < lines - 1; i++) {
      await page.selectOption(`[data-line-side="${i}"]`, i === 0 ? 'DR' : 'CR');
      const acc = await page.$eval(`[data-line-account="${i}"]`, s => [...s.options].map(o => o.value).filter(Boolean)[0]);
      await page.selectOption(`[data-line-account="${i}"]`, acc);
      await page.fill(`[data-line-amount="${i}"]`, '100');
    }
    if (await page.$('[data-words="0"]')) await page.check('[data-words="0"]');
    await page.click('form.desk-form button[type="submit"]');
    await page.waitForSelector('form.desk-form[data-state]');
    const state = await page.getAttribute('form.desk-form', 'data-state');
    ok(state === 'SOLVED' || state === 'REVIEW', 'a complete voucher is marked');
    ok(/^\d+\/[34]$/.test(await page.getAttribute('[data-marks]', 'data-marks')), 'marks are out of 3 or 4 parts');
    ok(await page.isVisible('[data-voucher-kind]'), 'the worked voucher is shown after checking');
    const tot = await page.$$eval('[data-voucher-kind] tfoot td.num', t => t.map(x => x.textContent));
    ok(tot.length === 2 && tot[0] === tot[1] && /\d/.test(tot[0]), 'the worked voucher balances');
    ok(/Rupees .* Only/.test(await page.textContent('[data-voucher-kind]')), 'the worked voucher gives the amount in words');
    ok(await page.isDisabled('form.desk-form button[type="submit"]'), 'a checked voucher cannot be resubmitted');
    await broken('desk docs result');
    await page.click('[data-desk-next]');
    await page.waitForSelector('form.desk-form:not([data-state])');
    ok(!(await page.isVisible('[data-voucher-kind]')), 'next document starts fresh');

    // ── bank desk
    await page.click('[data-desk-tab="bank"]');
    await page.waitForSelector('[data-desk="bank"] [data-bank-row]');
    ok(/#\/desk\/bank$/.test(page.url()), 'bank tab has its own address');
    await page.click('[data-desk="bank"] form button[type="submit"]');
    ok(await page.isVisible('[data-result] [role="alert"]'), 'an empty bank check is refused with a reason');
    for (const sel of await page.$$('[data-bank-row]')) {
      const v = await sel.evaluate(s => [...s.options].map(o => o.value).filter(Boolean)[0]);
      await sel.selectOption(v);
    }
    await page.fill('[data-bank-add]', '0');
    await page.fill('[data-bank-less]', '0');
    await page.click('[data-desk="bank"] form button[type="submit"]');
    await page.waitForSelector('[data-desk="bank"] form[data-state]');
    ok((await page.$$('tr[data-verdict]')).length === (await page.$$('[data-bank-row]')).length, 'every statement row gets a verdict');
    ok(await page.isVisible('[data-brs-end]'), 'the bank reconciliation statement is shown');
    await broken('desk bank result');

    // ── Hindi mode
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[data-lang="hi"]');
    await page.goto(U + '#/desk');
    await page.waitForSelector('[data-desk="docs"] [data-desk-task]');
    const lbl = await page.textContent('label[for="desk-doc"]');
    ok(DEV.test(lbl) && /document/.test(lbl), 'Hindi mode: label in Hindi with the English term beside it');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[data-lang="en"]');

    // ── credits
    await page.goto(U + '#/');
    await page.waitForSelector('[data-foot-contributors]');
    const foot = await page.textContent('footer');
    ok(/Paras Pranav/.test(foot), 'footer names the developer');
    ok(foot.indexOf('Paras Pranav') < foot.indexOf('Shristi Kumari'), 'student reviewer is credited after the developer');
    ok(/Shristi Kumari, Class XI, CM SoE Girls['’], Dumka/.test(foot), 'footer credits Shristi Kumari with class and school');
    await page.click('[data-home-acc="home-simulate"]');
    ok(await page.isVisible('[data-home-desk]'), 'home links to the desk');
    ok(
      ['Chahat Parween', 'Chaitanya Anand', 'Shristi Kumari', 'Sidhi Keshari', 'Suhani Kesari'].every((n, i, a) => foot.includes(n) && (!i || foot.indexOf(a[i - 1]) < foot.indexOf(n))),
      'footer credits the five students in alphabetical order',
    );
    await page.goto(U + '#/about');
    await page.waitForSelector('[data-credits]');
    ok(/Shristi Kumari/.test(await page.textContent('[data-credits] [data-contributor="Shristi Kumari"]')), 'About credits the student reviewer');
  } catch (e) {
    fails++;
    console.log('FAIL exception ' + e.message);
  }
  await b.close();
  console.log(`desk: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
