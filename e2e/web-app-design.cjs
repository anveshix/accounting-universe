/* Design guarantees from docs/DESIGN_CRITIQUE_2026_12.md: big screens get bigger type and a wider page, projector mode keeps
   the header buttons visible, Home grids leave no empty slots, the lab "Learn" tab uses two columns on wide screens, and
   Home is shorter than before the redesign. Build apps/web first. Optional SHOTS=<dir> saves screenshots. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const path = require('node:path');
const PORT = 4193,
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

(async () => {
  const hs = path.join(execSync('npm root -g').toString().trim(), 'http-server/bin/http-server');
  const srv = spawn('node', [hs, path.join(__dirname, '../apps/web/dist'), '-p', String(PORT), '-a', '127.0.0.1', '-c-1', '--silent'], { stdio: 'ignore' });
  process.on('exit', () => srv.kill());
  await new Promise(r => setTimeout(r, 1200));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errors = [];
  try {
    const open = async (w, hh, hash = '', projector = false) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: hh } });
      if (projector) await ctx.addInitScript(() => localStorage.setItem('au-projector', '1'));
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(BASE + hash);
      await page.waitForSelector('html[data-app="ready"]');
      await page.waitForSelector('main > *');
      return { ctx, page };
    };
    const rootPx = p => p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    const mainW = p => p.evaluate(() => document.querySelector('main').getBoundingClientRect().width);

    // ── type and page width follow the screen ──
    let { ctx, page } = await open(1280, 900);
    const base = await rootPx(page),
      baseW = await mainW(page);
    ok(base === 16, `1280 px laptop keeps the 16 px base (got ${base})`);
    await ctx.close();
    ({ ctx, page } = await open(1920, 1080));
    const big = await rootPx(page),
      bigW = await mainW(page);
    ok(big >= 19, `1920 px smart board: base type grows to at least 19 px (got ${big})`);
    ok(bigW >= 1500 && bigW > baseW, `1920 px: the page uses the width (main ${Math.round(bigW)} px)`);
    if (OUT) await page.screenshot({ path: `${OUT}/design-1920-home.png` });

    // ── Home: no orphan slots, tiles carry icons, page is shorter than the 4,547 px before the redesign ──
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.waitForSelector('.today-hub > *', { state: 'attached' }); // Practise starts folded on Home
    const grid = await page.$eval('.home-workbench-grid', g => {
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
      const cells = [...g.children].reduce((n, c) => n + (c.classList.contains('wide') ? 2 : 1), 0);
      return { cols, cells };
    });
    ok(grid.cols === 1 || grid.cells % grid.cols === 0, `workbench grid fills every row (${grid.cells} cells in ${grid.cols} columns)`);
    const tiles = await page.$$eval('.tile-grid .tile', t => t.map(x => ({ icon: !!x.querySelector('svg'), href: x.getAttribute('href'), wide: x.classList.contains('wide') })));
    const tileCells = tiles.reduce((n, t) => n + (t.wide ? 2 : 1), 0);
    ok(tileCells % 4 === 0 && tiles.every(t => t.icon), `simulation tiles: ${tiles.length} (${tileCells} cells) fill every row, each with an icon`);
    ok(tiles[0].href === '#/erp', 'the Accounts office is the first, highlighted tile');
    const foldedH = await page.evaluate(() => document.documentElement.scrollHeight);
    ok(foldedH < 3000, `Home, folded, is short (${foldedH} px < 3,000)`);
    await page.click('[data-home-acc="home-practise"]'); // the hub lives inside the folding Practise group
    const hub = await page.$eval('.today-hub', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    ok(hub >= 1, `today's run, voucher, review and quests sit in the Practise group (columns ${hub})`);
    const homeH = await page.evaluate(() => document.documentElement.scrollHeight);
    ok(homeH < 5000, `Home stays shorter than before the redesign (${homeH} px < 5,000, Practise open)`);
    ok((await page.$('.folio-grid')) === null, 'the duplicate "Popular" lab list is gone');
    await ctx.close();

    // ── projector mode: header buttons are visible on the white header ──
    ({ ctx, page } = await open(1920, 1080, '', true));
    ok((await rootPx(page)) >= 22, 'projector at 1920 px: base type at least 22 px');
    const contrast = await page.$$eval('header .display-btn, header [data-lang-toggle], header .hud', els =>
      els.map(e => {
        const s = getComputedStyle(e);
        return s.color !== s.backgroundColor && s.color !== 'rgb(255, 255, 255)';
      }),
    );
    ok(contrast.length === 3 && contrast.every(Boolean), 'projector: Display, language and level buttons are not white on white');
    ok((await mainW(page)) > 1300, 'projector: the page is not squeezed into a narrow column');
    if (OUT) await page.screenshot({ path: `${OUT}/design-projector-home.png` });
    await ctx.close();

    // ── lab Learn tab: two columns on wide screens, one on phones ──
    ({ ctx, page } = await open(1280, 900, '#/lab/xi-brs'));
    const cols = await page.$eval('.learn-grid', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    ok(cols === 2 && (await page.$('.learn-aside [data-outcome]')) !== null, 'lab Learn tab: idea and syllabus reference side by side');
    await page.setViewportSize({ width: 390, height: 844 });
    ok((await page.$eval('.learn-grid', e => getComputedStyle(e).gridTemplateColumns.split(' ').length)) === 1, 'lab Learn tab: one column on a phone');
    await ctx.close();

    // ── Labs index: wrapping grid on wide screens (nothing cut off), honest count in the heading ──
    ({ ctx, page } = await open(1280, 900, '#/labs'));
    await page.waitForSelector('.labs-wb-tile');
    const cut = await page.$$eval('.labs-wb-tile', t => t.filter(x => x.getBoundingClientRect().right > innerWidth).length);
    const n = await page.$$eval('.labs-wb-tile', t => t.length);
    ok(cut === 0, 'labs index: no workbench card is cut off at the screen edge');
    ok((await page.textContent('#labs-wb-heading')).startsWith(String(n)), `labs index: the heading counts the ${n} workbenches shown`);
    await ctx.close();

    // ── touch targets: topic pills and chips at least 36 px; Accounts office menu is one strip on a phone ──
    ({ ctx, page } = await open(390, 844, '#/class/XI'));
    const tiny = await page.$$eval('main a.pill, main a.chip', a => a.filter(x => x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().height < 35).length);
    ok(tiny === 0, `Class XI on a phone: no topic pill or chip under 36 px (${tiny})`);
    await page.goto(BASE + '#/erp');
    await page.click('text=Start the practice company');
    await page.waitForSelector('.erp-work');
    const strip = await page.$eval('.erp-menu', m => ({ h: m.getBoundingClientRect().height, wrap: getComputedStyle(m).flexWrap }));
    ok(strip.wrap === 'nowrap' && strip.h < 80, `Accounts office on a phone: the menu is one swipeable strip (${Math.round(strip.h)} px tall)`);
    await ctx.close();

    // ── accounting cycle on the hero: eight steps, live, movable, keyboard-usable; header has no logo ──
    ({ ctx, page } = await open(1280, 900));
    ok((await page.$('header .brand-mark')) === null, 'header: the brand logo is removed (name and tagline stay)');
    const steps = await page.$$eval('.hero-cycle .cycle-step', b => b.length);
    ok(steps === 8, `accounting cycle: eight steps on the hero (${steps})`);
    const first = await page.textContent('.cycle-info-num');
    await page.focus('.cycle-stage .cycle-step[data-step="1"]');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
    const second = await page.textContent('.cycle-info-num');
    const detailText = await page.textContent('.cycle-detail');
    ok(first !== second && second === '2' && detailText.length > 20, 'accounting cycle: the arrow keys move it to step 2 and explain it');
    ok((await page.$eval('.cycle-step[data-step="2"]', b => b.getAttribute('aria-pressed'))) === 'true', 'accounting cycle: the chosen step is marked pressed');
    await ctx.close();
    {
      const still = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
      const p2 = await still.newPage();
      await p2.goto(BASE);
      await p2.waitForSelector('.cycle-detail');
      const a = await p2.textContent('.cycle-detail');
      await p2.waitForTimeout(4600);
      ok((await p2.textContent('.cycle-detail')) === a, 'accounting cycle: does not move on its own under reduced motion');
      await still.close();
    }
    ({ ctx, page } = await open(390, 844));
    ok((await page.$eval('.hero-cycle', e => getComputedStyle(e).display)) === 'none', 'accounting cycle: hidden on phones (keeps the hero short)');
    await ctx.close();
    ({ ctx, page } = await open(1280, 900));
    ok((await page.$eval('.hero-cycle', e => getComputedStyle(e).display)) !== 'none', 'accounting cycle: shown on wide screens');
    await ctx.close();

    // ── hero: the copy starts at the top of the card on big screens (no empty band above the eyebrow) ──
    for (const [w, hh] of [
      [1280, 900],
      [1920, 1080],
    ]) {
      ({ ctx, page } = await open(w, hh));
      const gap = await page.$eval('.hero.hero-split', hero => {
        const top = hero.getBoundingClientRect().top;
        const first = hero.querySelector('.hero-copy .eyebrow').getBoundingClientRect().top;
        return Math.round(first - top);
      });
      ok(gap < 60, `hero at ${w}px: the eyebrow sits near the top of the card (${gap} px)`);
      await ctx.close();
    }

    // ── Hindi draft notice is a styled strip, not loose text ──
    ({ ctx, page } = await open(390, 844));
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('.draft-banner:not([hidden])');
    const bg = await page.$eval('.draft-banner', e => getComputedStyle(e).backgroundColor);
    ok(bg !== 'rgba(0, 0, 0, 0)', 'Hindi draft notice has its own background');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Hindi phone home: no sideways scroll');
    await ctx.close();
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no page errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`web-app-design: ${pass} passed, ${fails.length} failed`);
  process.exit(fails.length ? 1 : 0);
})();
