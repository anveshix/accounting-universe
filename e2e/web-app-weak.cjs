// Weak-topic practice: refuses a set before any answers, runs the quick check, then builds 30- and 50-question sets
// from those answers, keeps an unfinished set across a reload, shows bilingual text and the results. Build apps/web first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = 4231;
const srv = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore', detached: true });
// npx starts vite as a child: kill the whole group, or vite keeps the port and breaks later suites.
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

/** Answer the question on screen (first real option, or 0 for a typed answer), check it, and press the next button. */
async function answerAndGo(page) {
  const form = page.locator('main form.run-q');
  await form.waitFor();
  for (const sel of await form.locator('select').all()) {
    const vals = await sel.evaluate(s => [...s.options].map(o => o.value).filter(Boolean));
    await sel.selectOption(vals[0]);
  }
  for (const inp of await form.locator('input[type="text"]').all()) await inp.fill('0');
  await form.locator('button[type="submit"]').click();
  await page.waitForSelector('main form.run-q[data-marks]');
  await page.click('[data-weak-next]');
}

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch(),
    page = await b.newPage(),
    U = `http://localhost:${PORT}/`;
  const broken = async label => ok(!(await page.textContent('main')).match(/undefined|NaN|\[object/), `${label}: no broken text`);
  try {
    await page.goto(U + '#/weak');
    await page.waitForSelector('[data-machine="weak-practice"]');
    ok((await page.getAttribute('[data-machine="weak-practice"]', 'data-state')) === 'CHOOSE', 'starts in CHOOSE');
    ok(await page.isVisible('[data-weak-empty]'), 'no answers yet: the page says to take the quick check');

    // A set needs answers to work from: the machine refuses and says why.
    await page.click('[data-weak-start="30"]');
    ok(await page.isVisible('main [role="alert"]'), 'a 30-question set before any answers is refused with a reason');
    ok((await page.getAttribute('[data-machine="weak-practice"]', 'data-state')) === 'CHOOSE', 'refused start stays in CHOOSE');

    // Quick check: one question per topic.
    await page.click('[data-weak-start="quick"]');
    await page.waitForSelector('[data-weak-q="1"]');
    const qOf = await page.textContent('[data-weak-q]');
    const n = Number(qOf.match(/of (\d+)/)[1]);
    ok(n >= 20, `quick check has one question per topic (${n})`);
    ok((await page.getAttribute('[data-machine="weak-practice"]', 'data-state')) === 'PRACTISE', 'quick check runs in PRACTISE');
    // Next before answering is refused.
    await page.click('[data-weak-next]');
    ok((await page.isVisible('main [role="alert"]')) && (await page.getAttribute('[data-weak-q]', 'data-weak-q')) === '1', 'cannot skip a question without answering');
    for (let i = 0; i < n; i++) await answerAndGo(page);
    await page.waitForSelector('[data-weak-result]');
    ok((await page.getAttribute('[data-machine="weak-practice"]', 'data-state')) === 'RESULTS', 'quick check ends in RESULTS');
    await page.waitForSelector('.weak-after li[data-weak-topic]');
    ok((await page.locator('.weak-after li[data-weak-topic]').count()) >= 20, 'results list every topic with before → after mastery');
    await broken('results');

    // Back: topics now carry a status, and the weak ones are listed first.
    await page.click('button[data-weak-again]');
    await page.waitForSelector('[data-weak-status]');
    ok((await page.locator('[data-weak-empty]').count()) === 0, 'after the quick check the empty notice is gone');
    ok((await page.locator('.weak-card[data-weak-status="weak"], .weak-card[data-weak-status="shaky"]').count()) >= 1, 'weak or shaky topics are shown as cards');

    // A 30-question set: bilingual, resumable.
    await page.click('[data-weak-start="30"]');
    await page.waitForSelector('[data-weak-q="1"]');
    ok((await page.textContent('[data-weak-q]')).includes('of 30'), 'the set has 30 questions');
    let bilingual = 0;
    const bands = [];
    for (let i = 0; i < 6; i++) {
      bands.push(await page.getAttribute('[data-weak-q]', 'data-weak-band'));
      if ((await page.locator('main [data-bilingual]').count()) > 0) bilingual++;
      await answerAndGo(page);
    }
    ok(bilingual >= 4, `most questions show the other language too (${bilingual}/6)`);
    const rank = { RU: 0, AP: 1, AEC: 2 };
    ok(bands[0] === 'RU' && bands.every((x, i) => i === 0 || rank[x] >= rank[bands[i - 1]]), `the set starts with fundamentals and climbs (${bands.join(',')})`);
    await page.reload();
    await page.waitForSelector('[data-weak-resume]');
    ok((await page.textContent('[data-weak-resume]')).includes('7 of 30'), 'an unfinished set is kept on this device and offered again');
    await page.click('[data-weak-resume] button.primary');
    await page.waitForSelector('[data-weak-q="7"]');
    ok(true, 'continuing resumes at question 7');
    await page.click('[data-weak-stop]');
    await page.waitForSelector('[data-weak-result]');
    ok((await page.getAttribute('[data-weak-result]', 'data-weak-result')).match(/^\d+\/\d+$/) !== null, 'ending early shows the score so far');
    await broken('early results');
    await page.click('button[data-weak-again]');

    // A 50-question set from the same answers.
    await page.waitForSelector('[data-weak-start="50"]');
    await page.click('[data-weak-start="50"]');
    await page.waitForSelector('[data-weak-q="1"]');
    ok((await page.textContent('[data-weak-q]')).includes('of 50'), 'the 50-question set has 50 questions');
    await page.click('[data-weak-stop]');
    await page.waitForSelector('[data-weak-result]');
    await page.click('button[data-weak-again]');

    // Focus on one topic.
    await page.waitForSelector('[data-weak-focus]');
    const topic = await page.getAttribute('[data-weak-focus]', 'data-weak-focus');
    await page.click('[data-weak-focus]');
    await page.waitForSelector('[data-weak-q="1"]');
    ok((await page.textContent('.weak-meta b')).length > 0, `a focus set for ${topic} opens`);
    await page.click('[data-weak-stop]');
    await page.waitForSelector('[data-weak-result]');
    await page.click('button[data-weak-again]');

    // Hindi.
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[data-lang="hi"]');
    await page.goto(U + '#/weak');
    await page.waitForSelector('[data-machine="weak-practice"]');
    ok(DEV.test(await page.textContent('main h1')) && DEV.test(await page.textContent('[data-weak-start="30"]')), 'Hindi: heading and buttons are Devanagari');
    ok((await page.$('[data-english-only]')) === null, 'Hindi: the page is translated (no English-only notice)');
    await page.click('[data-lang-toggle]');

    // Links in.
    await page.goto(U + '#/practice');
    await page.waitForSelector('main[data-route="practice"] > *'); // pages load on first visit since the lazy-page split
    ok((await page.locator('[data-prac-weak]').count()) === 1, 'practice page links to weak-topic practice');
    await page.goto(U + '#/rescue');
    await page.waitForSelector('.rescue a[href="#/weak"]');
    ok(true, 'rescue page links to weak-topic practice');
  } catch (e) {
    fails++;
    console.log('FAIL ' + e.message);
  }
  await b.close();
  srv.kill();
  console.log(`web-app-weak: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
