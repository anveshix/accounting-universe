/* League: you against your last week, an anonymous league card (code + QR), the teacher board built from pasted cards (nothing uploaded), refusals, Hindi, mobile. Build apps/web first. Optional SHOTS=<dir>. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4191,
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
  try {
    const st = () => page.getAttribute('[data-machine="league-board"]', 'data-state');
    const DAY = 86400000;
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const week = Math.floor((Math.floor(Date.parse(local + 'T00:00:00Z') / DAY) + 3) / 7);
    // league card written out independently of the app: L1-week-nick-xp-last-check, check = Σ(k+1)·code mod 1296 in base 36
    const B = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const card = (w, nick, xp, last) => {
      const body = `L1-${w}-${nick}-${xp}-${last}`;
      let s = 0;
      for (let k = 0; k < body.length; k++) s = (s + (k + 1) * body.charCodeAt(k)) % 1296;
      return body + '-' + B[Math.floor(s / 36)] + B[s % 36];
    };
    const ready = () => page.waitForSelector('[data-lg-ready]');
    const paste = async v => {
      await page.fill('#lg-paste', v);
      await page.click('[data-lg-add]');
    };
    await go('#/');
    ok((await page.$('[data-home-league]')) !== null, 'home: "League" button');
    await go('#/league');
    await ready();
    ok((await page.getAttribute('[data-lg-status]', 'data-lg-status')) === 'FIRST' && (await page.getAttribute('[data-lg-this]', 'data-lg-this')) === '0', 'an empty device: first league week, 0 XP');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Challenge', 'the league lives under Challenge');
    await page.fill('#lg-nick', 'A');
    await page.click('[data-lg-make]');
    ok(/real name/.test(await page.textContent('[data-lg-refused]')), 'a too-short nickname is refused with a sentence');
    await page.click('[data-lg-random]');
    ok(/^[A-Z]+\d\d$/.test(await page.inputValue('#lg-nick')), 'a random nickname can be picked');
    await page.fill('#lg-nick', 'owl 42');
    await page.click('[data-lg-make]');
    await page.waitForSelector('[data-lg-code]');
    ok((await page.getAttribute('[data-lg-code]', 'data-lg-code')) === card(week, 'OWL42', 0, 0), 'the card code matches an independent calculation');
    ok((await page.$('.lg-qr svg')) !== null, 'the card has a QR code');
    await axe('league');
    // earn some XP this week, then come back
    await go('#/arc/shares/1');
    await page.waitForSelector('[data-machine="story-arc"][data-state="STEP"]');
    for (const [k, v] of [
      ['300000', 2],
      ['3400', 3],
      ['3200', 4],
      ['4800', 0],
    ]) {
      await page.fill('#arc-answer', k);
      await page.click('[data-arc-try]');
      if (v) await page.waitForSelector(`.escape-pads li[data-step="${v}"].now`);
    }
    await page.waitForSelector('[data-machine="story-arc"][data-state="SOLVED"]');
    await page.waitForSelector('html[data-saving="0"]').catch(() => {});
    await go('#/league');
    await ready();
    const xp = Number(await page.getAttribute('[data-lg-this]', 'data-lg-this'));
    ok(xp > 0, `XP earned this week shows on the bar (${xp})`);
    ok((await page.getAttribute('[data-lg-code]', 'data-lg-code')) === card(week, 'OWL42', xp, 0), 'the nickname is remembered and the card carries this week’s XP');
    // teacher board
    await page.click('[data-lg-teacher] summary');
    await paste('');
    ok(/Paste at least one/.test(await page.textContent('[data-lg-refused]')) && (await st()) === 'EMPTY', 'an empty paste is refused');
    await paste('hello');
    ok(/not a league card/.test(await page.textContent('[data-lg-refused]')) && (await st()) === 'EMPTY', 'a non-card is refused with a sentence');
    const slip = card(week, 'BEE', 70, 10).replace('-70-', '-79-');
    await paste([card(week, 'OWL42', xp, 0), card(week, 'FOX', 9000, 100), card(week, 'CAT', 50, 0), slip, card(week - 1, 'OLD', 5, 0)].join('\n'));
    await page.waitForSelector('[data-machine="league-board"][data-state="RANKED"]');
    ok((await page.$$('[data-lg-board] tbody tr')).length === 3, 'three good cards on the board');
    ok(
      (await page.getAttribute('[data-lg-skipped]', 'data-lg-skipped')) === '2' &&
        /typing mistake/.test(await page.textContent('[data-lg-skipped]')) &&
        /another week/.test(await page.textContent('[data-lg-skipped]')),
      'a mistyped card and last week’s card are left out, each with its reason',
    );
    ok((await page.textContent('[data-lg-board] tbody tr:first-child th')) === 'FOX', 'ranked by gain on own last week: FOX (+8900) first');
    await page.waitForSelector('[data-lg-saved]');
    await page.waitForSelector('html[data-saving="0"]').catch(() => {});
    await shot('league');
    await axe('league board');
    await page.reload();
    await ready();
    ok((await st()) === 'RANKED' && (await page.$$('[data-lg-board] tbody tr')).length === 3, 'the board survives a reload (on this device)');
    // Hindi
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await ready();
    ok(/पिछले हफ़्ते को हराइए/.test(await page.textContent('main h2')), 'Hindi: the league page is in Hindi');
    await page.click('[data-lg-teacher] summary');
    await paste('x');
    ok(/लीग कार्ड नहीं/.test(await page.textContent('[data-lg-refused]')), 'Hindi: the refusal is in Hindi');
    await shot('league-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await ready();
    await page.click('[data-lg-teacher] summary');
    await page.click('[data-lg-clear]');
    ok((await st()) === 'EMPTY' && (await page.$('[data-lg-board]')) === null, 'the board can be cleared');
    ok((await page.$('[data-lg-scan]')) === null || (await page.evaluate(() => 'BarcodeDetector' in window)), 'no camera button where the browser cannot read QR codes');
    // camera scan: a stand-in BarcodeDetector and a canvas stream play the camera; the page must add the card it "sees"
    const fakeCard = card(week, 'HAWK7', 40, 10);
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx2.addInitScript(code => {
      window.BarcodeDetector = class {
        async detect() {
          return [{ rawValue: code }];
        }
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement('canvas');
        c.width = c.height = 8;
        return c.captureStream();
      };
    }, fakeCard);
    const p2 = await ctx2.newPage();
    p2.on('pageerror', e => errors.push('pageerror: ' + e.message));
    await p2.goto(BASE + '#/league');
    await p2.waitForSelector('[data-lg-ready]');
    await p2.click('[data-lg-teacher] summary');
    await p2.click('[data-lg-scan]');
    await p2.waitForFunction(c => document.querySelector('#lg-paste').value.includes(c), fakeCard, { timeout: 6000 }).catch(() => {});
    ok((await p2.inputValue('#lg-paste')).trim() === fakeCard, 'camera scan: a read card is added to the box once');
    await p2.click('[data-lg-add]');
    await p2.waitForSelector('[data-lg-board]');
    ok((await p2.textContent('[data-lg-board] tbody')).includes('HAWK7'), 'the scanned card goes on the board');
    await ctx2.close();
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/league');
    await ready();
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: no horizontal scroll');
    await shot('league-mobile');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-league: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
