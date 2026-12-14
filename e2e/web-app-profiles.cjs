// Gap fixes, batch 3: several students on one device, "Send to my teacher" and the teacher's bulk import.
// On My Progress a second student is added and switched to; each keeps their own saved name (their own database), the header
// shows who is learning, "Send to my teacher" shares (phone) or downloads (laptop) a file named after the student, and the
// Teacher page loads several files at once and combines one student's two files. Checked at phone and laptop sizes with axe.
// Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const PORT = 4264;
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
const progressFile = (name, times) =>
  Buffer.from(
    JSON.stringify({
      app: 'accounting-universe',
      version: 1,
      exportedAt: Math.max(...times),
      profile: { cls: 'XII', route: 'OPTION_I_ANALYSIS', name },
      attempts: times.map(t => ({ t, skill: 'dep-wdv', clause: 'XI.2.depreciation', seed: 7, mode: 'PRACTICE', marks: 1, outOf: 2, hintsUsed: 0, mistakes: [], correctParts: 1, parts: 2 })),
      seen: [],
    }),
  );

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  for (const [label, vp, phone] of [
    ['phone', { width: 360, height: 780 }, true],
    ['laptop', { width: 1366, height: 768 }, false],
  ]) {
    const ctx = await b.newContext({ viewport: vp, acceptDownloads: true });
    if (phone)
      // a phone that can share files: record what would go to the share sheet
      await ctx.addInitScript(() => {
        navigator.canShare = () => true;
        navigator.share = async d => {
          window.__shared = d.files.map(f => f.name);
        };
      });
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
    const settled = () => page.waitForFunction(() => document.documentElement.getAttribute('data-saving') === '0');
    const openProgress = async () => {
      await page.goto(`${U}#/progress`);
      await page.waitForSelector('[data-who] .who-row');
      await page.waitForSelector('#pname');
    };
    try {
      // ── the first student saves a name; with one student there is no header chip
      await openProgress();
      ok((await page.locator('[data-who-chip]').count()) === 0, `${label}: no "who is learning" chip with one student`);
      await page.fill('#pname', 'Asha');
      await page.click('button:has-text("Save name")');
      await settled();
      await axe('My Progress with one student');

      // ── add Bina and switch: the page reloads into Bina's own data
      await page.fill('#whoname', 'Bina');
      await page.click('[data-add-profile]');
      ok(/Bina added/.test(await page.textContent('[data-who]')), `${label}: a second student is added`);
      const binaId = await page.getAttribute('[data-who] .who-row:not(.current)', 'data-profile');
      await Promise.all([page.waitForEvent('load'), page.click(`[data-switch="${binaId}"]`)]);
      await page.waitForSelector('#pname');
      ok((await page.inputValue('#pname')) === 'Bina', `${label}: the new student starts with their own name`);
      ok(/Bina/.test(await page.textContent('[data-who-chip]')), `${label}: the header shows who is learning`);
      ok(/0 practice attempts/.test(await page.textContent('.labhead .lead')), `${label}: the new student starts with no attempts`);
      await noSideScroll('two students');
      await axe('My Progress with two students');

      // ── send to my teacher
      if (phone) {
        await page.click('[data-send-teacher]');
        await page.waitForFunction(() => window.__shared);
        const shared = await page.evaluate(() => window.__shared);
        ok(/^accounting-universe-Bina-XI-\d{4}-\d\d-\d\d\.json$/.test(shared[0]), `${label}: the share sheet gets a file named after the student (${shared})`);
        await page.waitForFunction(() => /Sent\. Your teacher/.test(document.querySelector('main').textContent));
        ok(true, `${label}: the student is told it was sent`);
      } else {
        const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-send-teacher]')]);
        ok(/^accounting-universe-Bina-XI-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), `${label}: without a share sheet the file is downloaded (${dl.suggestedFilename()})`);
        await page.waitForFunction(() => /WhatsApp or email/.test(document.querySelector('main').textContent));
        ok(true, `${label}: the student is told to send the file`);
      }

      // ── switch back: Asha's name is still Asha, and Bina can be removed
      const ashaId = await page.getAttribute('[data-who] .who-row:not(.current)', 'data-profile');
      await Promise.all([page.waitForEvent('load'), page.click(`[data-switch="${ashaId}"]`)]);
      await page.waitForSelector('#pname');
      ok((await page.inputValue('#pname')) === 'Asha', `${label}: switching back finds the first student's own data`);
      await page.click(`[data-remove="${binaId}"]`);
      await page.waitForFunction(() => /Bina removed/.test(document.querySelector('[data-who]').textContent));
      ok((await page.locator('[data-who] .who-row').count()) === 1, `${label}: a removed student leaves the list`);

      // ── the teacher loads three files at once; Asha's two files become one row
      await page.goto(`${U}#/teacher`);
      await page.waitForSelector('#tfiles');
      await page.setInputFiles('#tfiles', [
        { name: 'asha-week1.json', mimeType: 'application/json', buffer: progressFile('Asha', [1, 2]) },
        { name: 'asha-week2.json', mimeType: 'application/json', buffer: progressFile('Asha', [2, 3]) },
        { name: 'chetan.json', mimeType: 'application/json', buffer: progressFile('Chetan', [4]) },
      ]);
      await page.waitForSelector('[data-loaded]');
      ok((await page.textContent('[data-loaded]')) === '3 files loaded, 2 students.', `${label}: three files load at once as two students`);
      ok(/Asha: asha-week1\.json, asha-week2\.json/.test(await page.textContent('[data-combined]')), `${label}: one student's two files are combined`);
      ok(await page.isVisible('[data-dropzone]'), `${label}: files can be dropped in`);
      await noSideScroll('teacher bulk import');
      await axe('teacher bulk import');
      ok(errors.length === 0, `${label}: no page errors (${errors.join('; ')})`);
    } catch (e) {
      fails++;
      console.log(`FAIL ${label}: ${e.message.split('\n')[0]}`);
    }
    await ctx.close();
  }
  await b.close();
  console.log(`profiles and sharing: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
