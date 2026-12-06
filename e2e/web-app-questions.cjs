// New chapter-wise questions render in Practice: grouped topic list, concept MCQ and a numerical skill. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const srv = spawn('npx', ['vite', 'preview', '--port', '4180', '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
// npx starts vite as a child: kill the whole group, or vite keeps the port and breaks later suites.
process.on('exit', () => { try { process.kill(-srv.pid); } catch { /* already gone */ } });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch(), page = await b.newPage(), U = 'http://localhost:4180/';
  await page.goto(U + '#/practice/mcq-gst');
  await page.waitForSelector('#skillsel');
  ok((await page.locator('#skillsel optgroup').count()) >= 3, 'topics are grouped by unit');
  ok((await page.locator('#skillsel option').count()) >= 30, 'Class XI now lists 30+ practice topics');
  ok((await page.locator('main select:not(#skillsel) option').count()) >= 4, 'the concept question shows its options');
  await page.goto(U + '#/practice/gp-np');
  await page.waitForSelector('#skillsel');
  ok((await page.textContent('main')).includes('gross profit'), 'gross profit and net profit question renders');
  await page.goto(U + '#/practice/ar-concepts');
  await page.waitForSelector('#skillsel');
  ok((await page.textContent('main')).includes('Assertion (A)') && (await page.locator('main select:not(#skillsel) option').count()) >= 4, 'assertion-reason question shows A, R and four options');
  await page.goto(U + '#/practice/step-dep-sale');
  await page.waitForSelector('#skillsel');
  ok((await page.textContent('main')).includes('Step 4'), 'step-wise question shows its four steps');
  await page.goto(U + '#/practice/case-admission');
  await page.waitForSelector('#skillsel');
  ok((await page.locator('main select:not(#skillsel)').count()) === 4, 'case-based question shows four linked sub-questions');
  await b.close();
  srv.kill();
  process.exit(fails ? 1 : 0);
})();
