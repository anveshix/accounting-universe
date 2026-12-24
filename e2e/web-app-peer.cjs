// Peer study (#/explain): the filter blocks bad scripts, a real recording is saved, a classmate reviews it, points appear, and a
// clip travels to a second device by file. Uses Chromium's fake camera and microphone. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const srv = spawn('npx', ['vite', 'preview', '--port', '4194', '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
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
const GOOD =
  'A trade discount is deducted from the list price on the invoice, so it is not recorded in the books. Cash discount is given for prompt payment and it is recorded as an expense for the seller and income for the buyer.';
(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const device = async () => {
    const ctx = await b.newContext({ permissions: ['camera', 'microphone'], acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => ok(false, 'page error: ' + e.message));
    page.on('dialog', d => d.accept());
    await page.goto('http://localhost:4194/#/explain');
    await page.waitForSelector('#peer-topic');
    return page;
  };
  const page = await device();
  const result = () => page.textContent('[data-peer-result]');
  const state = () => page.getAttribute('[data-machine="peer-recorder"]', 'data-state');
  ok(
    (await page.isVisible('button:has-text("Record")')) && !(await page.isVisible('button:has-text("Stop")')) && !(await page.isVisible('button:has-text("Check and save")')),
    'only Record is offered at the start',
  );

  await page.fill('#peer-name', 'Ravi');
  await page.selectOption('#peer-topic', 'XI.1.terms');
  await page.click('button:has-text("Record")');
  await page.waitForSelector('[data-machine="peer-recorder"][data-state="RECORDING"]');
  await page.waitForTimeout(6000);
  await page.click('button:has-text("Stop")');
  await page.waitForSelector('[data-machine="peer-recorder"][data-state="READY"]');

  await page.fill('#peer-script', GOOD + ' Call me on 98765 43210.');
  await page.click('button:has-text("Check and save")');
  ok(/phone numbers/.test(await result()), 'a phone number is blocked');
  await page.fill('#peer-script', 'Yesterday the cricket match was amazing and our team won easily so we all went out for pizza and watched a new movie together at night with friends');
  await page.click('button:has-text("Check and save")');
  ok(/chosen topic/.test(await result()), 'off-topic chat is blocked');
  await page.fill('#peer-script', GOOD + ' Trade discount is recorded in the books.');
  await page.click('button:has-text("Check and save")');
  ok(/not recorded in the books/.test(await result()), 'a listed wrong statement is blocked with the correct fact');
  ok((await state()) === 'READY' && (await page.$$('[data-clip]')).length === 0, 'nothing blocked was saved');

  await page.fill('#peer-script', GOOD);
  await page.click('button:has-text("Check and save")');
  await page.waitForSelector('[data-clip="XI.1.terms"]');
  ok((await state()) === 'SAVED', 'a good clip is saved');
  ok(/0 explainer points/.test(await page.textContent('[data-peer-score]')), 'no points before a review');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Save clip file")')]);
  const clipText = fs.readFileSync(await dl.path(), 'utf8');

  // the classmate's device: import, watch, score, send the review back
  const mate = await device();
  await mate.setInputFiles('#peer-import', { name: 'clip.json', mimeType: 'application/json', buffer: Buffer.from(clipText) });
  await mate.waitForSelector('[data-clip="XI.1.terms"]');
  await mate.click('summary:has-text("Review this clip")');
  const why = () => mate.textContent('.peer-rubric .hint');
  await mate.click('button:has-text("Submit review")');
  ok(/name/.test(await why()), 'review needs a name');
  await mate.fill('.peer-rubric input[id^="rv-"]', 'ravi');
  await mate.click('button:has-text("Submit review")');
  ok(/own/.test(await why()), 'the author cannot review their own clip');
  await mate.fill('.peer-rubric input[id^="rv-"]', 'Asha');
  await mate.click('button:has-text("Submit review")');
  ok(/whole clip/.test(await why()), 'the clip must be watched first');
  await mate.$eval('[data-clip] video', v => {
    v.muted = true;
    v.playbackRate = 4;
    return new Promise(res => {
      v.addEventListener('ended', res, { once: true });
      void v.play();
    });
  });
  await mate.click('button:has-text("Submit review")');
  ok(/every line/.test(await why()), 'every rubric line needs a score');
  for (const f of await mate.$$('.peer-rubric fieldset')) await (await f.$('input[value="2"]')).check();
  const [rv] = await Promise.all([mate.waitForEvent('download'), mate.click('button:has-text("Submit review")')]);
  await mate.waitForSelector('[data-peer-status="approved"]');
  const reviewText = fs.readFileSync(await rv.path(), 'utf8');
  ok(/0 explainer points/.test(await mate.textContent('[data-peer-score]')), 'the reviewer earns nothing for another pupil’s clip');

  await page.setInputFiles('#peer-import', { name: 'review.json', mimeType: 'application/json', buffer: Buffer.from(reviewText) });
  await page.waitForSelector('[data-peer-status="approved"]');
  ok(/30 explainer points/.test(await page.textContent('[data-peer-score]')), 'full marks: 20 + 10 bonus');
  ok(/Earned: First explainer/.test(await page.textContent('[data-peer-score]')), 'first badge earned');
  await page.reload();
  await page.waitForSelector('[data-peer-status="approved"]');
  ok(true, 'the clip and its review survive a reload');

  // a tampered file is filtered again on arrival
  const bad = JSON.parse(clipText);
  bad.id = 'tampered-0001';
  bad.script = GOOD + ' Follow me on instagram.';
  await mate.setInputFiles('#peer-import', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bad)) });
  await mate.waitForSelector('[data-peer-import] .warn');
  ok(/Blocked/.test(await mate.textContent('[data-peer-import]')) && (await mate.$$('[data-clip]')).length === 1, 'an imported clip is filtered again');

  await page.click('[data-clip] button:has-text("Delete")');
  await page.waitForSelector('text=No clips yet.');
  ok(true, 'the author can delete a clip');
  await page.setViewportSize({ width: 320, height: 700 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at 320 px');
  await page.goto('http://localhost:4194/#/');
  await page.waitForSelector('main[data-route="home"] .home-acc-btn');
  await page.evaluate(() => [...document.querySelectorAll('.home-acc-btn[aria-expanded="false"]')].forEach(b => b.click()));
  await page.click('[data-home-explain]');
  ok(!!(await page.waitForSelector('#peer-topic')), 'reachable from Home');

  console.log(`web-app-peer: ${passes} passed, ${fails} failed`);
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
