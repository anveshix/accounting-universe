/* Week 3: mystery voucher, chapter boss (machine-driven, win and lose paths), QR codes on Classroom TLM (checked against the QR spec). Build apps/web first. Optional SHOTS=<dir> saves screenshots + sample A4 PDFs. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4185,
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
  // Home's four groups start folded except Simulate; the voucher card lives in Practise, so open the groups first
  const openHomeFolds = () => page.evaluate(() => [...document.querySelectorAll('.home-acc-btn[aria-expanded="false"]')].forEach(b => b.click()));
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
  const hudXp = async () => Number(await xp());
  const waitXpAbove = async n => page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) > x, n, { timeout: 8000 }).catch(() => {});
  const fields = () => page.$$('.run-q select, .run-q input[type=text]');
  // answer the visible question with values that are (almost always) wrong, then read the correct answers it reveals
  const scoutAnswers = async () => {
    const vals = [];
    for (const f of await fields()) {
      if ((await f.evaluate(e => e.tagName)) === 'SELECT') await f.selectOption({ index: 1 });
      else await f.fill('0.123');
      vals.push(await f.inputValue());
    }
    await page.click('.run-q button[type=submit]');
    await page.waitForSelector('.run-q[data-state]');
    for (const [i, a] of await page.$$eval('.run-q [data-answer]', l => l.map(e => [Number(e.dataset.part), e.dataset.answer]))) vals[i] = a;
    return { skill: await page.getAttribute('.run-q', 'data-skill'), vals };
  };
  const answerWith = async vals => {
    const fs = await fields();
    for (let k = 0; k < fs.length; k++) {
      if ((await fs[k].evaluate(e => e.tagName)) === 'SELECT') await fs[k].selectOption(vals[k]);
      else await fs[k].fill(vals[k]);
    }
    await page.click('.run-q button[type=submit]');
    await page.waitForSelector('.run-q[data-state]');
    return page.getAttribute('.run-q', 'data-state');
  };
  const unlockVoucher = async () => {
    await go('#/tlm/XI.2.rules-s7-play');
    await page.waitForSelector('.hud[data-xp]');
    const before = await hudXp();
    await page.selectOption('#tdr', 'cash');
    await page.selectOption('#tcr', 'capital');
    await page.click('button[type=submit]');
    await waitXpAbove(before);
  };
  const vState = () => page.getAttribute('[data-machine="mystery-voucher"]', 'data-state');
  const bState = () => page.getAttribute('[data-machine="chapter-boss"]', 'data-state');
  try {
    // ── scout in a separate learner (own storage): lose paths, and learn today's answers ──
    const main = page;
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    page = await ctx2.newPage();
    page.on('pageerror', e => errors.push('scout pageerror: ' + e.message));
    await unlockVoucher();
    await go('#/voucher');
    await page.waitForSelector('[data-machine="mystery-voucher"][data-state="SEALED"]');
    await page.click('[data-voucher-open]');
    await page.waitForSelector('[data-voucher-prize]');
    const prize = Number(await page.getAttribute('[data-voucher-prize]', 'data-voucher-prize'));
    ok([5, 10, 15, 20].includes(prize), `voucher prize is one of 5/10/15/20 XP (got ${prize})`);
    const vAns = await scoutAnswers();
    ok((await page.getAttribute('[data-voucher-won]', 'data-voucher-won')) === '0' && (await vState()) === 'DONE', 'voucher lose path: wrong first answer wins nothing, machine DONE');
    await page.waitForSelector('html[data-saving="0"]'); // the answer must be on the device before the page is opened again
    await go('#/voucher');
    await page.waitForSelector('[data-machine="mystery-voucher"][data-state="DONE"]', { timeout: 6000 }).catch(() => {});
    ok((await vState()) === 'DONE' && (await page.$('[data-voucher-open]')) === null, 'voucher: revisiting after the answer shows the result, no second try');
    await go('#/');
    await openHomeFolds();
    await page.waitForSelector('[data-voucher-card]');
    ok((await page.getAttribute('[data-voucher-card]', 'data-voucher-card')) === 'used', 'home: voucher card says it is used for today');
    await go('#/boss/XI.2');
    await page.click('[data-boss-start]');
    const bAns = [];
    for (let k = 0; k < 3; k++) {
      await page.waitForSelector(`[data-boss-q="${k + 1}"]`);
      bAns.push(await scoutAnswers());
      await page.click('[data-boss-next]');
    }
    await page.waitForSelector('[data-boss-result]');
    ok((await page.getAttribute('[data-boss-result]', 'data-boss-result')) === 'FAILED' && (await bState()) === 'RESULT', 'boss lose path: wrong answers → not stamped, machine RESULT');
    await page.click('[data-boss-retry]');
    await page.waitForSelector('[data-boss-q="1"]');
    ok((await bState()) === 'FIGHT' && (await page.getAttribute('.run-q', 'data-seed')) !== null, 'boss retry starts a fresh fight at question 1');
    const retrySeed = await page.getAttribute('.run-q', 'data-seed');
    await go('#/boss');
    await page.waitForSelector('[data-boss-unit="XI.2"]');
    ok(/Best so far/.test(await page.textContent('[data-boss-unit="XI.2"]')), 'boss list shows the best score so far');
    await ctx2.close();
    page = main;

    // ── main learner: locked voucher, refusal, unlock, WIN; boss WIN with stamp; QR ──
    await go('#/');
    await openHomeFolds();
    await page.waitForSelector('[data-voucher-card]');
    ok((await page.getAttribute('[data-voucher-card]', 'data-voucher-card')) === 'locked', 'home: a new learner’s voucher is locked');
    await go('#/voucher');
    await page.waitForSelector('[data-machine="mystery-voucher"][data-state="SEALED"]');
    ok(
      /unavailable/.test(await page.getAttribute('[data-voucher-open]', 'class')) && /fully right today/.test(await page.getAttribute('[data-voucher-open]', 'data-why')),
      'locked voucher: Open is marked unavailable with the reason',
    );
    await page.click('[data-voucher-open]');
    ok(/fully right today first/.test(await page.textContent('.voucher-stage')) && (await vState()) === 'SEALED', 'locked voucher: clicking Open explains why');
    await shot('voucher-locked');
    await axe('voucher locked');
    await unlockVoucher();
    ok((await page.locator('.toast', { hasText: 'Mystery voucher unlocked' }).count()) >= 1, 'a fully-right answer shows “Mystery voucher unlocked”');
    await go('#/');
    await openHomeFolds();
    await page.waitForSelector('[data-voucher-card]');
    ok((await page.getAttribute('[data-voucher-card]', 'data-voucher-card')) === 'ready', 'home: voucher card is ready after a fully-right answer');
    await shot('voucher-home-ready');
    await page.click('[data-voucher-link]');
    await page.click('[data-voucher-open]');
    await page.waitForSelector('[data-voucher-prize]');
    ok(Number(await page.getAttribute('[data-voucher-prize]', 'data-voucher-prize')) === prize, 'same prize for every student today');
    ok((await page.getAttribute('.run-q', 'data-skill')) === vAns.skill, 'same bonus question for every student today');
    await shot('voucher-open');
    await axe('voucher open');
    const xpV = await hudXp();
    ok(
      (await answerWith(vAns.vals)) === 'RIGHT' && (await page.getAttribute('[data-voucher-won]', 'data-voucher-won')) === String(prize),
      `voucher win path: fully right first answer wins +${prize} XP`,
    );
    await waitXpAbove(xpV + prize);
    ok((await hudXp()) > xpV + prize, 'HUD XP rises by the answer XP plus the prize');
    ok((await page.locator('.toast', { hasText: 'Voucher prize' }).count()) >= 1, 'a “Voucher prize” toast appears');

    // boss
    await go('#/boss');
    await page.waitForSelector('.boss-list');
    ok(JSON.stringify(await page.$$eval('[data-boss-unit]', l => l.map(e => e.dataset.bossUnit))) === '["XI.1","XI.2","XI.3"]', 'Class XI bosses: XI.1, XI.2, XI.3 (no project unit)');
    await go('#/boss/XI.P');
    ok(/No boss here/.test(await page.textContent('main')), 'project unit: a clear “no boss” message');
    await go('#/class/XI');
    ok((await page.$$('[data-unit-boss]')).length === 3, 'class page: a Chapter boss link on each of the three units');
    await go('#/boss/XI.2');
    await page.waitForSelector('[data-machine="chapter-boss"][data-state="READY"]');
    await shot('boss-ready');
    await axe('boss ready');
    await page.click('[data-boss-start]');
    await page.waitForSelector('[data-boss-q="1"]');
    await page.click('[data-boss-next]');
    ok(/Answer this question first/.test(await page.textContent('.boss-stage')) && (await bState()) === 'FIGHT', 'Next before answering is refused with a sentence');
    const xpB = await hudXp();
    for (let k = 0; k < 3; k++) {
      await page.waitForSelector(`[data-boss-q="${k + 1}"]`);
      ok((await page.getAttribute('.run-q', 'data-skill')) === bAns[k].skill, `boss question ${k + 1} is the same set (try 0) as for every student`);
      ok((await answerWith(bAns[k].vals)) === 'RIGHT', `boss question ${k + 1} answered fully right`);
      if (k === 1) await shot('boss-fight');
      await page.click('[data-boss-next]');
    }
    await page.waitForSelector('[data-boss-result]');
    ok((await page.getAttribute('[data-boss-result]', 'data-boss-result')) === 'PASSED' && /stamped/.test(await page.textContent('[data-boss-result]')), 'boss win path: unit stamped');
    ok((await page.locator('.toast', { hasText: 'Chapter boss beaten' }).count()) >= 1, 'a “Chapter boss beaten” toast appears');
    await waitXpAbove(xpB + 25);
    ok((await hudXp()) > xpB + 25, 'HUD XP includes the +25 stamp');
    await shot('boss-won');
    await axe('boss result');
    await page.click('[data-boss-retry]');
    await page.waitForSelector('[data-boss-q="1"]');
    ok((await page.getAttribute('.run-q', 'data-seed')) === retrySeed, 'retry = try 1, the same fresh set for every student');
    await go('#/boss');
    await page.waitForSelector('[data-boss-unit="XI.2"]');
    ok((await page.getAttribute('[data-boss-unit="XI.2"]', 'data-stamped')) === 'true', 'boss list: XI.2 stamped');

    // QR: structure checked against ISO/IEC 18004 (finder patterns, timing, BCH-valid format info at level M, both copies)
    await go('#/tlm/XI.2.rules-s7');
    await page.waitForSelector('[data-tlm-qr] svg.qr');
    const qr = await page.evaluate(() => {
      const s = document.querySelector('[data-tlm-qr] svg.qr');
      const size = Number(s.getAttribute('viewBox').split(' ')[2]),
        n = size - 8;
      const g = Array.from({ length: n }, () => Array(n).fill(false));
      for (const m of s
        .querySelector('path')
        .getAttribute('d')
        .matchAll(/M(\d+),(\d+)/g))
        g[Number(m[2]) - 4][Number(m[1]) - 4] = true;
      const at = (x, y) => g[y][x];
      const finder = (x0, y0) => {
        for (let y = 0; y < 7; y++)
          for (let x = 0; x < 7; x++) {
            const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
            if (at(x0 + x, y0 + y) !== (ring !== 2)) return false;
          }
        return true;
      };
      let timing = true;
      for (let i = 8; i < n - 8; i++) if (at(i, 6) !== (i % 2 === 0) || at(6, i) !== (i % 2 === 0)) timing = false;
      let a = 0,
        b = 0;
      const bitA = i => (i < 6 ? at(8, i) : i === 6 ? at(8, 7) : i === 7 ? at(8, 8) : i === 8 ? at(7, 8) : at(14 - i, 8));
      const bitB = i => (i < 8 ? at(n - 1 - i, 8) : at(8, n - 15 + i));
      for (let i = 0; i < 15; i++) {
        a |= (bitA(i) ? 1 : 0) << i;
        b |= (bitB(i) ? 1 : 0) << i;
      }
      const raw = a ^ 0x5412,
        data = raw >> 10;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
      return {
        n,
        text: s.getAttribute('data-qr'),
        version: (n - 17) / 4,
        finders: finder(0, 0) && finder(n - 7, 0) && finder(0, n - 7),
        timing,
        copiesAgree: a === b,
        bchOk: ((data << 10) | (rem & 0x3ff)) === raw,
        ecl: data >> 3,
        dark: at(8, n - 8),
      };
    });
    ok(Number.isInteger(qr.version) && qr.version >= 1 && qr.version <= 40, `QR: valid size ${qr.n} (version ${qr.version})`);
    ok(qr.finders && qr.timing && qr.dark, 'QR: three finder patterns, timing patterns and the dark module are correct');
    // level bits: L=01, M=00, Q=11, H=10; the encoder asks for M and raises it when that fits in the same size
    ok(qr.copiesAgree && qr.bchOk && qr.ecl !== 1, 'QR: both format-info copies agree, BCH check passes, error correction M or higher ' + JSON.stringify(qr));
    ok(/#\/tlm\/XI\.2\.rules-s7-play$/.test(qr.text), 'QR encodes the student activity link');
    ok(
      (await page.$$('[data-sheet="worksheet"] .sheet-qr svg.qr')).length >= 1 && (await page.$$('[data-sheet="key"] .sheet-qr')).length === 0,
      'QR is printed on the worksheet, not on the answer key',
    );
    await page.locator('[data-tlm-qr]').scrollIntoViewIfNeeded();
    if (OUT) await page.locator('[data-tlm-qr]').screenshot({ path: `${OUT}/tlm-qr.png` });
    await axe('TLM page with QR');

    await page.setViewportSize({ width: 390, height: 800 });
    for (const r of ['#/boss', '#/boss/XI.2', '#/voucher', '#/']) {
      await go(r);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `mobile: ${r} has no horizontal scroll`);
    }
    await shot('home-mobile-voucher');
    await page.setViewportSize({ width: 1280, height: 900 });
    // Hindi (draft): boss list, a fight and the voucher result
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await go('#/boss');
    await page.waitForSelector('[data-boss-unit="XI.2"]');
    ok(
      /अध्याय बॉस/.test(await page.textContent('main h1')) &&
        /लेखांकन प्रक्रिया/.test(await page.textContent('[data-boss-unit="XI.2"]')) &&
        /मुहर लगी/.test(await page.textContent('[data-boss-unit="XI.2"]')),
      'Hindi: boss list, unit title and stamp in Hindi',
    );
    await go('#/boss/XI.1');
    await page.waitForSelector('[data-boss-start]');
    ok(/बॉस: सैद्धांतिक ढाँचा/.test(await page.textContent('main h1')) && /लड़ाई/.test(await page.textContent('[data-boss-start]')), 'Hindi: boss fight title and start button');
    await page.click('[data-boss-start]');
    await page.waitForSelector('[data-boss-q]');
    ok(/प्रश्न 1 \/ 3 · /.test(await page.textContent('[data-boss-q]')), 'Hindi: question counter and CBSE type in Hindi');
    await page.click('[data-boss-next]');
    ok(/पहले इस प्रश्न का उत्तर दीजिए/.test(await page.textContent('.boss-stage')), 'Hindi: skipping a boss question is refused in Hindi');
    await axe('boss fight (Hindi)');
    await go('#/voucher');
    await page.waitForSelector('[data-machine="mystery-voucher"]');
    ok(/रहस्य वाउचर/.test(await page.textContent('main h1')) && /जीते|इस बार नहीं/.test(await page.textContent('.voucher-stage')), 'Hindi: voucher title and result in Hindi');
    await shot('voucher-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-bonus: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
