// Home, folded (Dec 2026): the hero workbench and the accounting-cycle picture stay at the top; the four doors below it
// (Simulate, Practise, Learn, Teach) are accordions — folded by default except Simulate, opened from the jump bar, and
// remembered per device. Folding hides, never removes: the links, the drill and the progress panels stay in the DOM.
// Also: a short first screen on a phone, the workbenches as one swipeable row, "continue where you left off" for a
// returning learner, no sideways scroll and no serious axe findings. Set SHOTS=<dir> to save screenshots. Build first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [path.join(__dirname, '../apps/web'), path.join(__dirname, '..')] }), 'utf8');
const PORT = 4251;
const OUT = process.env.SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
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
const GROUPS = ['home-simulate', 'home-practise', 'home-learn', 'home-teach'];

(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const b = await chromium.launch();
  const U = `http://localhost:${PORT}/`;
  const errors = [];
  const open = async (width, height) => {
    const ctx = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await page.goto(U + '#/');
    await page.waitForSelector('html[data-app="ready"]');
    await page.waitForSelector('main[data-route="home"] .home-group');
    await page.waitForSelector('.today-hub > *', { state: 'attached' }); // Practise starts folded
    return { ctx, page };
  };
  const axe = async (page, label) => {
    await page.evaluate(AXE);
    const r = await page.evaluate(async () =>
      (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes[0].target.join(' ')}`),
    );
    ok(r.length === 0, `axe ${label}: no serious/critical violations — ${r.join('; ')}`);
  };
  try {
    // ── phone, new learner
    let { ctx, page } = await open(390, 844);
    ok((await page.$$eval('.home-group', g => g.map(x => x.id))).join() === GROUPS.join(), 'four groups in order: Simulate, Practise, Learn, Teach');
    ok(
      (await page.$$eval('.home-acc-btn', b => b.filter(x => x.getAttribute('aria-expanded') === 'true').map(x => x.dataset.homeAcc))).join() === '',
      'a new learner starts with all four groups folded (short page)',
    );
    ok((await page.$$eval('.home-acc-body[hidden]', b => b.length)) === 4, 'phone: four folded bodies stay in the page (hidden, never removed)');
    const heroTop = await page.evaluate(() => {
      const wrap = document.querySelector('main .home') || document.querySelector('main');
      const hero = wrap && wrap.querySelector(':scope > .hero');
      const firstFold = document.querySelector('.home-group');
      return {
        first: !!hero && (hero.previousElementSibling === null || hero.previousElementSibling.hasAttribute('data-home-quicknav')),
        beforeFolds: !!hero && !!firstFold && (hero.compareDocumentPosition(firstFold) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
        top: Math.round(hero ? hero.getBoundingClientRect().top : -1),
        cycle: !!document.querySelector('.hero svg'),
        workbench: !!document.querySelector('.hero .hero-ledger-table'),
      };
    });
    ok(heroTop.first && heroTop.beforeFolds && heroTop.top < 220 && heroTop.cycle && heroTop.workbench, `hero workbench and accounting cycle stay first and outside the folds (top ${heroTop.top} px)`);
    const band = await page.evaluate(() => {
      const cf = document.querySelector('[data-cashflow]');
      const cyc = document.querySelector('.hero-copy .hero-cycle');
      if (!cf || !cyc) return null;
      const r = cf.getBoundingClientRect();
      return {
        stops: [...cf.querySelectorAll('[data-cashflow-stop]')].map(s => s.getAttribute('data-cashflow-stop')),
        tags: cf.querySelectorAll('.cashflow-tag').length,
        underCycle: Math.round(r.top) >= Math.round(cyc.getBoundingClientRect().bottom) - 1 && cf.previousElementSibling === cyc,
        inCopy: !!cf.closest('.hero-copy'),
        label: cf.getAttribute('aria-label') ?? '',
        pictures: cf.querySelectorAll('img, canvas').length,
        scenes: cf.querySelectorAll('.cashflow-stop .cashflow-art svg').length,
        tubes: cf.querySelectorAll('.cashflow-pipes .cashflow-tube').length,
        hosesIn: cf.querySelectorAll('.cashflow-pipes .cashflow-hose.in').length,
        hosesOut: cf.querySelectorAll('.cashflow-pipes .cashflow-hose.out').length,
        tips: cf.querySelectorAll('.cashflow-pipes .cashflow-tip').length,
        railLanes: cf.querySelectorAll('.cashflow-pipes .cashflow-jet.rail').length,
        socket: cf.querySelectorAll('.cashflow-pipes .cashflow-socket').length,
        riser: Math.round(cf.querySelector('.cashflow-drop')?.getBoundingClientRect().height ?? 0),
        bank: !!cf.querySelector('.cashflow-bank .cashflow-bank-art svg'),
        coins: cf.querySelectorAll('.cashflow-bank .cashflow-coin').length,
        rupees: /₹\s?[\d,]/.test(cf.textContent ?? ''),
        visible: r.width > 0 && r.height > 0,
      };
    });
    ok(band !== null && band.stops.join() === 'op,inv,fin', 'phone: the cash-flow band shows Operating, Investing and Financing in statement order');
    ok(band !== null && band.inCopy && band.underCycle && band.visible, 'phone: it sits in the hero, directly under the accounting cycle');
    ok(band !== null && band.tags === 6 && band.label.length > 10, 'phone: each activity says what cash comes in and goes out, and the picture is named for screen readers');
    ok(band !== null && band.pictures === 0 && !band.rupees, 'phone: it is drawn in the page (no image) and invents no rupee figure');
    ok(band !== null && band.scenes === 3, `phone: each activity is an illustrated scene (${band && band.scenes})`);
    ok(band !== null && band.tubes === 1 && band.railLanes === 2, `phone: one pipe, and the cash inside it runs one way only (${band && band.tubes} pipe)`);
    ok(
      band !== null && band.hosesIn === 3 && band.hosesOut === 3 && band.tips === 6,
      `phone: every activity has its own cash-in hose and cash-out hose, each with one arrow (${band && band.hosesIn} in, ${band && band.hosesOut} out, ${band && band.tips} arrows)`,
    );
    ok(band !== null && band.socket === 1, 'phone: the pipe plugs into the bank through one socket');
    ok(band !== null && band.riser === 0, 'phone: no riser — the two short hoses already reach the bank');
    ok(band !== null && band.bank && band.coins === 3, 'phone: every flow settles in one drawn bank account');
    ok((await page.$$eval('#home-practise-body [data-home-check]', e => e.length)) === 1, 'phone: folded Practise still holds its links and drill in the DOM');
    await page.click('[data-home-acc="home-practise"]');
    ok(await page.isVisible('#home-practise-body [data-home-check]'), 'phone: tapping Practise folds it open');
    ok((await page.getAttribute('[data-home-acc="home-practise"]', 'aria-expanded')) === 'true', 'phone: the header button reports aria-expanded=true');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('au-home-open') || '[]').includes('home-practise')), 'phone: the open group is remembered on the device');
    await page.reload();
    await page.waitForSelector('html[data-app="ready"]');
    ok(await page.isVisible('#home-practise-body [data-home-check]'), 'phone: the open group survives a reload');
    await page.click('[data-home-acc="home-practise"]');
    ok(!(await page.isVisible('#home-practise-body [data-home-check]')), 'phone: tapping again folds it shut');
    ok((await page.$$eval('#home-practise-body [data-home-check]', e => e.length)) === 1, 'phone: folding leaves the DOM and its listeners alone, so saved progress is untouched');
    ok((await page.$('[data-home-continue]')) === null, 'a new learner sees no continue bar');
    const firstScreen = await page.evaluate(() => {
      const els = [...document.querySelectorAll('main a[href], main button, main input, main select')];
      return els.filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden';
      }).length;
    });
    ok(firstScreen <= 10, `phone: the first screen holds at most 10 controls (${firstScreen})`);
    ok((await page.$$eval('.hero-actions > *', e => e.length)) === 2, 'hero: two actions (start, practise)');
    ok((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'phone: no sideways page scroll');
    await page.click('[data-home-acc="home-simulate"]');
    const rail = await page.$eval('.home-workbench-grid', g => ({ flow: getComputedStyle(g).gridAutoFlow, scrolls: g.scrollWidth > g.clientWidth + 10 }));
    ok(/column/.test(rail.flow) && rail.scrolls, 'phone: workbenches are one swipeable row');
    await page.evaluate(() => document.querySelector('[data-home-jump="home-learn"]').click());
    await page.waitForTimeout(300);
    const learnTop = await page.$eval('#home-learn', e => e.getBoundingClientRect().top);
    ok(learnTop >= 0 && learnTop < 200, `jump bar: "Learn" opens its group and scrolls it to the top (${Math.round(learnTop)} px)`);
    ok(await page.isVisible('#home-learn-body .home-cover-line'), 'jump bar: jumping to a folded group unfolds it');
    ok((await page.evaluate(() => location.hash)) === '#/', 'jump bar: the address stays on Home');
    ok(await page.isVisible('[data-home-desk]'), "phone: the Accountant's Desk is visible on Home");
    const small = await page.$$eval(
      '.launch-row, .home-jump-link, .tile, .home-acc-btn',
      e =>
        e.filter(x => {
          const r = x.getBoundingClientRect();
          return r.height > 0 && r.height < 44; // folded rows are 0 px tall, not small rows
        }).length,
    );
    ok(small === 0, `phone: every Home link row and tile is at least 44 px tall (${small} smaller)`);
    await axe(page, 'home (phone)');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-new.png`, fullPage: true });

    // ── phone, returning learner: open the ledger, come back, continue
    await page.goto(U + '#/ledger');
    await page.waitForSelector('main[data-route="ledger"]');
    await page.waitForTimeout(400);
    await page.goto(U + '#/');
    await page.waitForSelector('[data-home-continue]');
    ok(/Journal → Ledger → Trial Balance/.test(await page.textContent('[data-home-continue]')), 'returning learner: the bar names the last activity');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-returning.png` });
    await page.click('[data-home-continue-go]');
    await page.waitForSelector('main[data-route="ledger"]');
    ok(true, 'returning learner: Continue reopens the ledger');
    await ctx.close();

    // ── laptop
    ({ ctx, page } = await open(1280, 900));
    // ── traditional rules sit beside the voucher
    ok(await page.isVisible('[data-hero-traditional]'), 'hero: traditional Personal / Real / Nominal rules are shown');
    ok(/Debit the receiver/.test(await page.textContent('[data-hero-traditional]')), 'hero: the personal-account rule is written out');
    const foldedH = await page.evaluate(() => document.documentElement.scrollHeight);
    ok(foldedH < 2300, `laptop: with all four groups folded, Home is short (${foldedH} px < 2,300)`);
    const geo = await page.evaluate(() => {
      const r = q => document.querySelector(q).getBoundingClientRect();
      return { cycle: r('.hero-copy .cycle-info'), ledger: r('.hero-preview'), side: r('.home-side'), hero: r('.hero') };
    });
    ok(geo.side.top >= geo.ledger.bottom - 1 && geo.side.left > geo.cycle.left, 'laptop: the four groups sit under the ledger workbench, beside the accounting cycle');
    ok(geo.side.bottom <= geo.hero.bottom + 1, 'laptop: the accordions fit inside the hero (no extra height)');
    const cfFit = await page.evaluate(() => {
      const cf = document.querySelector('[data-cashflow]').getBoundingClientRect();
      const hero = document.querySelector('.hero').getBoundingClientRect();
      return { bottom: Math.round(cf.bottom), heroBottom: Math.round(hero.bottom) };
    });
    ok(cfFit.bottom <= cfFit.heroBottom + 1, `laptop: the cash-flow band fits inside the hero, so Home grows no taller (${cfFit.bottom} <= ${cfFit.heroBottom})`);
    const riserFit = await page.evaluate(() => {
      const d = document.querySelector('.cashflow-drop').getBoundingClientRect();
      const bank = document.querySelector('.cashflow-bank').getBoundingClientRect();
      const pipes = document.querySelector('.cashflow-pipes').getBoundingClientRect();
      const cycle = document.querySelector('.hero-copy .hero-cycle').getBoundingClientRect();
      const band = document.querySelector('[data-cashflow]').getBoundingClientRect();
      return { riserH: Math.round(d.height), gapTop: Math.round(pipes.top - d.top), gapBottom: Math.round(bank.top - d.bottom), gapAbove: Math.round(band.top - cycle.bottom) };
    });
    ok(riserFit.gapTop <= 0 && Math.abs(riserFit.gapBottom) <= 1, `laptop: the riser runs from the pipe's socket straight into the bank, with no break (${riserFit.gapTop}, ${riserFit.gapBottom})`);
    ok(riserFit.riserH > 40, `laptop: the riser takes up the height under the cycle, so the band fills its column (${riserFit.riserH} px)`);
    ok(riserFit.gapAbove >= 24, `laptop: the band is not glued to the accounting cycle — a clear gap above it (${riserFit.gapAbove} px)`);
    const btnH = await page.$$eval('.home-acc-btn', b => Math.min(...b.map(x => Math.round(x.getBoundingClientRect().height))));
    ok(btnH >= 44, `laptop: every accordion header is at least 44 px tall (${btnH} px)`);
    await page.click('[data-home-acc="home-practise"]');
    ok(await page.isVisible('#home-practise .home-drill-panel'), 'laptop: opened, Practise shows the drill and the practice list');
    ok((await page.$$eval('[data-home-quicknav] a', a => a.length)) === 6 && (await page.isVisible('[data-home-quicknav]')), 'laptop: a quick navigation bar with six links tops the first page');
    await page.click('[data-home-quicknav] [data-home-jump="home-teach"]');
    ok(await page.isVisible('#home-teach [data-home-tlm]'), 'quick nav: Teach opens in place');
    await page.click('[data-home-quicknav] [data-home-coach]');
    await page.waitForSelector('[data-coach]');
    ok(true, 'quick nav: Ask the Coach opens the coach');
    await page.goBack();
    await page.waitForSelector('main[data-route="home"] .home-group');
    // heights of each part, so a change that makes Home taller shows where (web-app-design.cjs keeps the whole page under 4,000 px)
    const parts = await page.evaluate(() =>
      [
        '.hero',
        '[data-cashflow]',
        '.home-jump',
        '#home-simulate',
        '#home-simulate .home-group-head',
        '#home-simulate .tile-grid',
        '.home-workbench-grid',
        '#home-practise',
        '#home-practise .today-hub',
        '.home-practise-grid > :first-child',
        '.home-launch-panel',
        '.home-foot-grid',
        'footer',
      ]
        .map(s => s + ' ' + Math.round(document.querySelector(s)?.getBoundingClientRect().height ?? -1))
        .join(', '),
    );
    console.log('  laptop heights: ' + parts + ', page ' + (await page.evaluate(() => document.documentElement.scrollHeight)));
    await axe(page, 'home (laptop)');
    if (OUT) await page.screenshot({ path: `${OUT}/home-laptop-new.png`, fullPage: true });
    await ctx.close();

    // ── motion: the cash moves only when the visitor allows animation
    {
      const still = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
      const sp = await still.newPage();
      await sp.goto(U + '#/');
      await sp.waitForSelector('html[data-app="ready"]');
      const rail = '.cashflow-pipes .cashflow-jet.rail.coins';
      const hoseIn = '.cashflow-pipes .cashflow-hose-flow.in';
      const hoseOut = '.cashflow-pipes .cashflow-hose-flow.out';
      const dash = (p, sel) => p.evaluate(s => parseFloat(getComputedStyle(document.querySelector(s)).strokeDashoffset), sel);
      const track = async (p, sel) => {
        const xs = [];
        for (let i = 0; i < 8; i += 1) {
          xs.push(await dash(p, sel));
          await p.waitForTimeout(220);
        }
        return xs;
      };
      const moves = xs => Math.max(...xs) - Math.min(...xs) > 1;
      const keys = (p, sel) =>
        p.evaluate(s => {
          const a = document.querySelector(s).getAnimations()[0];
          return a ? a.effect.getKeyframes().map(k => String(k.strokeDashoffset ?? '')) : null;
        }, sel);
      const off = await sp.evaluate(() =>
        [...document.querySelectorAll('.cashflow-pipes .cashflow-jet, .cashflow-pipes .cashflow-hose-flow, .cashflow-pipes .cashflow-sheen')].map(j => getComputedStyle(j).animationName),
      );
      ok(off.length === 9 && off.every(n => n === 'none'), `reduced motion: nothing runs through the pipes (${off.filter(n => n === 'none').length}/9 flows stopped)`);
      const stillA = await dash(sp, rail);
      await sp.waitForTimeout(700);
      const stillB = await dash(sp, rail);
      ok(stillA === stillB, `reduced motion: the cash in the pipe holds its place (${stillA} → ${stillB})`);
      await still.close();

      const live = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
      const lp = await live.newPage();
      await lp.goto(U + '#/');
      await lp.waitForSelector('html[data-app="ready"]');
      const liveAnim = await lp.evaluate(sels => sels.map(s => getComputedStyle(document.querySelector(s)).animationName), [rail, hoseIn, hoseOut]);
      ok(
        liveAnim.every(n => n !== 'none'),
        'motion: the pipe and both hoses carry moving cash',
      );
      const railRun = await track(lp, rail);
      const inRun = await track(lp, hoseIn);
      const outRun = await track(lp, hoseOut);
      ok(
        moves(railRun) && moves(inRun) && moves(outRun),
        `motion: the cash is actually moving (pipe ${railRun[0]}→${railRun[railRun.length - 1]}, in ${inRun[0]}→${inRun[inRun.length - 1]}, out ${outRun[0]}→${outRun[outRun.length - 1]})`,
      );
      const [railKeys, inKeys, outKeys] = [await keys(lp, rail), await keys(lp, hoseIn), await keys(lp, hoseOut)];
      const ends = k => (k ? [parseFloat(k[0]), parseFloat(k[k.length - 1])] : [NaN, NaN]);
      const [r0, r1] = ends(railKeys);
      const [i0, i1] = ends(inKeys);
      const [o0, o1] = ends(outKeys);
      ok(r1 < r0, `motion: the pipe's run is one way, towards the bank (${r0} → ${r1})`);
      ok(i1 < i0, `motion: the cash-in hose runs down into the pipe (${i0} → ${i1})`);
      ok(o1 > o0, `motion: the cash-out hose runs up and out of the pipe (${o0} → ${o1})`);
      await live.close();
    }

    // ── Hindi on a phone: group names in Hindi, still no sideways scroll
    ({ ctx, page } = await open(1280, 900));
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await page.setViewportSize({ width: 360, height: 780 });
    await page.reload();
    await page.waitForSelector('main[data-route="home"] .home-group');
    ok(/[ऀ-ॿ]/.test(await page.textContent('.home-jump')) && /[ऀ-ॿ]/.test(await page.textContent('#home-simulate-h')), 'Hindi: jump bar and group headings in Hindi');
    ok((await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 1, 'Hindi, 360 px: no sideways scroll');
    ok(/[ऀ-ॿ]/.test(await page.textContent('[data-cashflow]')), 'Hindi: the cash-flow activities speak Hindi too');
    if (OUT) await page.screenshot({ path: `${OUT}/home-phone-hindi.png`, fullPage: true });
    await ctx.close();
  } catch (e) {
    fails++;
    console.log('FAIL crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await b.close();
  console.log(`web-app-home: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
