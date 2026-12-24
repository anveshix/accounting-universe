// Offline tutor on #/tutor: a Bloom-ordered answer, the check question, the "not sure" report link and voice input (the speech
// engine is faked: headless Chromium has none). Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const srv = spawn('npx', ['vite', 'preview', '--port', '4195', '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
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
(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch(),
    page = await b.newPage();
  page.on('pageerror', e => ok(false, 'page error: ' + e.message));
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        window.__lang = this.lang;
        setTimeout(() => {
          this.onresult({ results: [[{ transcript: 'what is a ledger' }]] });
          this.onend();
        }, 50);
      }
      abort() {}
    };
  });
  await page.goto('http://localhost:4195/#/tutor');
  await page.waitForSelector('[data-coach] .coach-msg');
  const last = () => page.textContent('.coach-log .coach-coach:last-child');
  const ask = async q => {
    await page.fill('#coachq', q);
    await page.click('[data-coach] [data-coach-send]');
  };

  await ask('What is a trial balance?');
  const text = await last();
  ok(text.indexOf('Definition') >= 0 && text.indexOf('Definition') < text.indexOf('Example') && text.indexOf('Example') < text.indexOf('Check yourself'), 'definition, then example, then a question');
  ok((await page.$$('.bot-options button')).length === 4, 'four options');
  await page.click('.bot-options button >> nth=0');
  ok(/Right\.|Not quite/.test(await page.textContent('[data-bot-feedback]')), 'the check question gives feedback');
  ok((await page.$$('.bot-options button:not([disabled])')).length === 0, 'one attempt per question');

  await ask('who won the cricket match yesterday');
  ok((await page.getAttribute('[data-bot-unsure] >> nth=-1', 'data-bot-unsure')) === 'LOW_CONFIDENCE', 'an unknown question is not guessed');
  const href = await page.getAttribute('[data-bot-report] >> nth=-1', 'href');
  ok(href.startsWith('mailto:') && decodeURIComponent(href).includes('who won the cricket match yesterday'), 'mailto link carries the problem');
  await ask('Calculate depreciation on a machine of 100000 at 10 percent');
  ok((await page.getAttribute('[data-bot-unsure] >> nth=-1', 'data-bot-unsure')) === 'OWN_FIGURES', 'own figures go to the labs');

  await page.click('[data-coach] [data-coach-speak]');
  await page.waitForFunction(() => document.querySelector('#coachq').value === 'what is a ledger');
  ok((await page.evaluate(() => window.__lang)) === 'en-IN', 'speech is heard as Indian English');
  await page.waitForSelector('[data-machine="tutor-mic"][data-state="IDLE"]');
  ok(true, 'the microphone returns to idle');

  await page.setViewportSize({ width: 320, height: 700 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at 320 px');
  console.log(`web-app-bot: ${passes} passed, ${fails} failed`);
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
