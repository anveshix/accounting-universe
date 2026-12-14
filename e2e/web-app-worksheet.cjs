// Gap fixes, batch 4: printable worksheets with answer keys, and the teacher's own questions brought in from CSV.
// The Teacher page links to Worksheets; topics are picked, a sheet and its key appear, print mode shows only the sheet
// asked for, the set code reopens the same questions, a CSV comes in as drafts with its bad line reported, and only a
// question the teacher marks checked reaches the sheet. Checked at phone and laptop sizes with axe. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const PORT = 4265;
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
const CSV = Buffer.from(
  [
    'topic,question,answer,marks,type,options,explanation,author',
    'XII.2.issue,Our own: money received on application for 100 shares at ₹3?,300,1,money,,100 × 3,Dept',
    'XII.2.issue,Our own: shares issued above face value are issued at a,Premium,1,choice,Premium|Discount|Par,,',
    'XII.9.wrong,Bad topic,1,1,,,,',
    '',
  ].join('\n'),
);

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp] of [
    ['phone', { width: 360, height: 780 }],
    ['laptop', { width: 1366, height: 768 }],
  ]) {
    const ctx = await b.newContext({ viewport: vp, acceptDownloads: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    const noSideScroll = async where => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${label} ${where}: the page does not scroll sideways`);
    const axe = async where => {
      await page.waitForFunction(() => !document.querySelector('.toast') && document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 12000 }).catch(() => {});
      await page.evaluate(AXE);
      const r = await page.evaluate(async () =>
        (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .filter(v => v.impact === 'serious' || v.impact === 'critical')
          .map(v => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`),
      );
      ok(r.length === 0, `${label} ${where}: axe finds no serious problems: ${r.join('; ')}`);
    };
    try {
      // ── from the Teacher page to Worksheets
      await page.goto(`${U}#/teacher`);
      await page.click('[data-ws-link] a');
      await page.waitForSelector('[data-ws-form]');
      ok(page.url().endsWith('#/teacher/worksheet'), `${label}: the Teacher page links to Worksheets`);
      await noSideScroll('worksheet form');
      await axe('worksheet form');

      // ── pick two Class XII topics, two questions each, a fixed set number
      await page.check('[data-ws-topics] input[value="XII.2.issue"]');
      await page.check('[data-ws-topics] input[value="XII.1.admission"]');
      await page.fill('#wsper', '2');
      await page.fill('#wsseed', '4242');
      await page.fill('#wstitle', 'Class XII revision');
      await page.click('[data-ws-make]');
      await page.waitForSelector('[data-sheet="ws-key"]');
      ok((await page.locator('[data-sheet="ws-sheet"] [data-ws-q]').count()) === 4, `${label}: four questions on the sheet`);
      ok((await page.locator('[data-sheet="ws-key"] [data-ws-key]').count()) === 4, `${label}: four answers in the key`);
      const code = await page.textContent('[data-ws-code]');
      ok(/^W-4242-2-/.test(code), `${label}: the set code records the set number and count (${code})`);
      ok(/Class XII revision/.test(await page.textContent('[data-sheet="ws-sheet"] .sheet-head')), `${label}: the title is printed`);
      const firstStem = await page.textContent('[data-ws-q] .ws-stem');
      await noSideScroll('worksheet and key');
      await axe('worksheet and key');

      // ── print mode shows only what was asked for
      await page.emulateMedia({ media: 'print' });
      await page.evaluate(() => document.body.setAttribute('data-print', 'ws-sheet'));
      ok((await page.isVisible('[data-sheet="ws-sheet"]')) && !(await page.isVisible('[data-sheet="ws-key"]')), `${label}: printing the worksheet leaves out the key`);
      ok(!(await page.isVisible('[data-ws-form]')) && !(await page.isVisible('header.top')), `${label}: the form and the site header are not printed`);
      await page.evaluate(() => document.body.setAttribute('data-print', 'ws-key'));
      ok(!(await page.isVisible('[data-sheet="ws-sheet"]')) && (await page.isVisible('[data-sheet="ws-key"]')), `${label}: printing the key leaves out the worksheet`);
      await page.evaluate(() => document.body.setAttribute('data-print', 'ws-both'));
      ok((await page.isVisible('[data-sheet="ws-sheet"]')) && (await page.isVisible('[data-sheet="ws-key"]')), `${label}: "Print both" prints both`);
      await page.evaluate(() => document.body.removeAttribute('data-print'));
      await page.emulateMedia({ media: 'screen' });

      // ── the set code brings back the same questions
      await page.goto(`${U}#/teacher/worksheet/${code}`);
      await page.waitForSelector('[data-sheet="ws-sheet"] [data-ws-q]');
      ok((await page.textContent('[data-ws-q] .ws-stem')) === firstStem, `${label}: the set code reopens the same questions`);

      // ── own questions: template, import as drafts, the bad line reported
      const [tpl] = await Promise.all([page.waitForEvent('download'), page.click('[data-own-template]')]);
      ok(tpl.suggestedFilename() === 'accounting-universe-questions-template.csv', `${label}: the CSV template downloads`);
      await page.setInputFiles('#owncsv', { name: 'ours.csv', mimeType: 'text/csv', buffer: CSV });
      await page.waitForSelector('[data-own-added]');
      ok(/^2 new questions added as drafts/.test(await page.textContent('[data-own-added]')), `${label}: two questions come in as drafts`);
      ok(/Line 4: Unknown topic/.test(await page.textContent('[data-own-problems]')), `${label}: the bad line is reported by number`);
      ok((await page.locator('[data-own-status="draft"]').count()) === 2, `${label}: both wait as drafts`);
      await noSideScroll('own questions');
      await axe('own questions');

      // ── a draft never reaches the sheet; a checked one does
      await page.click('[data-ws-make]');
      await page.waitForSelector('[data-sheet="ws-sheet"]');
      ok(!/Our own/.test(await page.textContent('[data-sheet="ws-sheet"]')), `${label}: drafts are not put on a worksheet`);
      await page.click('[data-own-check] >> nth=0');
      ok((await page.locator('[data-own-status="checked"]').count()) === 1, `${label}: one question marked checked`);
      await page.click('[data-ws-make]');
      await page.waitForFunction(() => /Our own/.test(document.querySelector('[data-sheet="ws-sheet"]')?.textContent ?? ''));
      const sheet = await page.textContent('[data-sheet="ws-sheet"]');
      ok(/Our own: money received/.test(sheet) && !/Our own: shares issued/.test(sheet), `${label}: only the checked question is on the sheet`);
      ok(!/Dept/.test(sheet), `${label}: the author is not printed on the student's sheet`);
      ok(/₹300\.00/.test(await page.textContent('[data-sheet="ws-key"]')), `${label}: its answer is in the key`);

      // ── the list survives a reload (kept on this device)
      await page.reload();
      await page.waitForSelector('[data-own-list] .own-row');
      ok((await page.locator('[data-own-status="checked"]').count()) === 1, `${label}: the checked mark is kept after a reload`);
      ok(errors.length === 0, `${label}: no page errors (${errors.join('; ')})`);
    } catch (e) {
      fails++;
      console.log(`FAIL ${label}: ${e.message.split('\n')[0]}`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(`worksheets: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
