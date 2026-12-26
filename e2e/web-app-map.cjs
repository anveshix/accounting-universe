// #/map: tree mind map and 15 Bloom flash cards per topic. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(__dirname, '../apps/web'), path.join(__dirname, '..')] }), 'utf8');
const srv = spawn('npx', ['vite', 'preview', '--port', '4196', '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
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
  await page.goto('http://localhost:4196/#/map');
  await page.waitForSelector('.tm-topics a');
  ok((await page.$$('.tm-topics a')).length > 15, 'index lists the topics of the class');
  await page.goto('http://localhost:4196/#/study/XI.2.depreciation');
  await page.click('[data-study-map]');
  await page.waitForSelector('[data-flash]');
  ok((await page.$$('[data-mindtree] .tm-branches > li')).length >= 4, 'tree has branches');
  const side = () => page.getAttribute('[data-flash]', 'data-side');
  const focused = () => page.evaluate(() => Object.keys(document.activeElement.dataset)[0]);
  for (const [hook, key] of [
    ['data-flash-next', 'flashNext'],
    ['data-flash-prev', 'flashPrev'],
  ]) {
    await page.focus(`[${hook}]`);
    await page.keyboard.press('Enter');
    ok((await focused()) === key, `keyboard focus stays on ${hook}`);
  }
  ok((await page.getAttribute('[data-flash-know]', 'aria-disabled')) === 'true', 'marking is announced as unavailable on the front');
  await page.click('[data-flash-flip]');
  ok((await page.textContent('[data-flash-spoken]')).length > 10 && (await page.getAttribute('[data-flash-know]', 'aria-disabled')) === null, 'the answer goes to the live region');
  await page.click('[data-flash-flip]');
  await page.click('[data-flash-next]');
  ok((await page.$$('.fc-options li')).length === 4, 'a bank card shows its four choices');
  await page.click('[data-flash-prev]');
  await page.click('[data-flash-know]', { force: true }); // aria-disabled, yet clickable to show the reason
  ok((await page.textContent('.mappage')).includes('Turn the card over'), 'cannot mark before turning');
  const levels = [];
  for (let i = 0; i < 15; i++) {
    levels.push(await page.getAttribute('[data-flash]', 'data-level'));
    await page.click('[data-flash-flip]');
    ok((await side()) === 'back', `card ${i + 1} turns`);
    await page.click('[data-flash-know]');
  }
  ok(levels[0] === 'REMEMBER' && levels[14] === 'CREATE', 'Bloom order');
  ok((await page.textContent('[data-flash-score]')).includes('15 of 15'), 'known cards counted');
  await page.reload();
  await page.waitForSelector('[data-flash-score]');
  ok((await page.textContent('[data-flash-score]')).includes('15 of 15'), 'kept on this device');
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    await page.waitForTimeout(600);
    await page.evaluate(AXE);
    const bad = await page.evaluate(async () => (await window.axe.run(document)).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes[0].target}`));
    ok(bad.length === 0, `axe ${theme}: ${bad.join('; ')}`);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at 320 px');
  if (process.env.SHOT) {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.setViewportSize({ width: 900, height: 1300 });
    await page.screenshot({ path: process.env.SHOT });
  }
  console.log(`web-app-map: ${passes} passed, ${fails} failed`);
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
