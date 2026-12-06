/* Practice accounting software: a whole guided year by keyboard (ledgers under groups, all six voucher types, closing stock), refusals with reasons, engine-drawn reports checked against the task texts, Hindi, mobile, own company. Build apps/web first. Optional SHOTS=<dir>. */
const { chromium } = require('playwright');
const { spawn, execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const PORT = 4192,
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
  page.on('dialog', d => d.accept());
  try {
    const st = () => page.getAttribute('[data-machine="erp-books"]', 'data-state');
    const ready = () => page.waitForSelector('[data-erp-ready]');
    const screen = s => page.waitForSelector(`[data-erp-screen="${s}"]`);
    const refusal = () => page.textContent('[data-erp-refused]');
    const blur = () => page.evaluate(() => document.activeElement && document.activeElement.blur());
    // the expected voucher for each practice task, written from the textbook rules (not from the app):
    const PLAN = {
      7: [
        'R',
        [
          ['DR', 'Cash'],
          ['CR', 'Capital'],
        ],
      ],
      8: [
        'C',
        [
          ['DR', 'Bank'],
          ['CR', 'Cash'],
        ],
      ],
      9: [
        'P',
        [
          ['DR', 'Furniture'],
          ['CR', 'Bank'],
        ],
      ],
      10: [
        'U',
        [
          ['DR', 'Purchases'],
          ['CR', 'Mohan'],
        ],
      ],
      11: [
        'S',
        [
          ['DR', 'Rita'],
          ['CR', 'Sales'],
        ],
      ],
      12: [
        'S',
        [
          ['DR', 'Cash'],
          ['CR', 'Sales'],
        ],
      ],
      13: [
        'P',
        [
          ['DR', 'Rent'],
          ['CR', 'Bank'],
        ],
      ],
      14: [
        'R',
        [
          ['DR', 'Bank'],
          ['CR', 'Rita'],
        ],
      ],
      15: [
        'P',
        [
          ['DR', 'Mohan'],
          ['CR', 'Cash'],
        ],
      ],
      16: [
        'P',
        [
          ['DR', 'Drawings'],
          ['CR', 'Cash'],
        ],
      ],
      17: [
        'J',
        [
          ['DR', 'Depreciation'],
          ['CR', 'Furniture'],
        ],
      ],
    };
    const GROUP = { Mohan: 'creditors', Rita: 'debtors', Furniture: 'fixed', Rent: 'indirectExp', Drawings: 'drawings', Depreciation: 'indirectExp' };
    const MONTH = { April: 4, May: 5, June: 6, July: 7, August: 8, March: 3 };
    const taskText = () => page.textContent('.erp-task-text');
    const taskNo = async () => Number(await page.getAttribute('[data-erp-task]', 'data-erp-task'));
    const rupees = t => Number(/₹([\d,]+)\.00/.exec(t)[1].replace(/,/g, ''));
    const dateOf = t => {
      const [, d, mo] = /^(\d+) (\w+):/.exec(t);
      const m = MONTH[mo];
      return `${m <= 3 ? 2027 : 2026}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    };
    const fillVoucher = async (date, lines, amount) => {
      await page.fill('#erp-vdate', date);
      for (let k = 0; k < lines.length; k++) {
        await page.selectOption(`[data-erp-side="${k + 1}"]`, lines[k][0]);
        await page.fill(`[data-erp-ledger="${k + 1}"]`, lines[k][1]);
        await page.fill(`[data-erp-amount="${k + 1}"]`, String(amount));
      }
      await page.click('[data-erp-accept]');
    };
    await go('#/');
    ok((await page.$('[data-home-erp]')) !== null, 'home: "Accounts office" button');
    await go('#/erp');
    await ready();
    ok((await st()) === 'NO_COMPANY', 'starts with no company');
    ok((await page.textContent('nav a[aria-current="page"]')) === 'Explore', 'the software lives under Explore');
    await page.fill('#erp-company', 'A');
    await page.click('[data-erp-create]');
    ok(/name/.test(await refusal()) && (await st()) === 'NO_COMPANY', 'a one-letter company name is refused with a sentence');
    await axe('erp start');
    await page.click('[data-erp-start-practice]');
    await page.waitForSelector('[data-machine="erp-books"][data-state="OPEN"]');
    ok((await page.getAttribute('[data-erp-mode]', 'data-erp-mode')) === 'practice', 'guided practice company opened');
    const xp0 = Number(await page.getAttribute('.hud', 'data-xp'));
    // ledgers, through the keyboard
    await blur();
    await page.keyboard.press('l');
    await screen('ledger');
    ok(true, 'key L opens Ledgers');
    await page.fill('#erp-lname', 'Mohan');
    await page.selectOption('#erp-lgroup', 'debtors');
    await page.click('[data-erp-ledger-save]');
    ok(/does not belong under Sundry Debtors/.test(await refusal()), 'a supplier put under Sundry Debtors is refused with the reason');
    for (const name of ['Mohan', 'Rita', 'Furniture', 'Rent', 'Drawings', 'Depreciation']) {
      await page.fill('#erp-lname', name);
      await page.selectOption('#erp-lgroup', GROUP[name]);
      await page.click('[data-erp-ledger-save]');
      await page.waitForFunction(n => [...document.querySelectorAll('[data-erp-ledgers] td')].some(td => td.textContent.split(', ').includes(n)), name);
    }
    ok((await taskNo()) === 7, 'six ledgers created; task 7 is next');
    // task 7: wrong voucher type first
    await blur();
    await page.keyboard.press('p');
    await screen('voucher');
    let t = await taskText();
    await fillVoucher(dateOf(t), PLAN[7][1], rupees(t));
    ok(/credit side is cash or bank/.test(await refusal()), 'starting capital entered as a payment is refused: the payment rule is explained');
    await axe('erp voucher');
    const amounts = {};
    for (let no = 7; no <= 17; no++) {
      t = await taskText();
      ok((await taskNo()) === no, `task ${no} shown`);
      amounts[no] = rupees(t);
      await blur();
      await page.keyboard.press(PLAN[no][0].toLowerCase());
      await screen('voucher');
      ok((await page.getAttribute('.erp-type.on', 'data-erp-type')) !== null, `key ${PLAN[no][0]} preselects the voucher type`);
      await fillVoucher(dateOf(t), PLAN[no][1], amounts[no]);
      await page.waitForFunction(n => Number(document.querySelector('[data-erp-task]')?.getAttribute('data-erp-task')) !== n, no, { timeout: 5000 }).catch(() => {});
      if ((await taskNo()) === no) ok(false, `task ${no} accepted (${await refusal().catch(() => '')})`);
    }
    ok(/voucher/i.test(await page.textContent('[data-erp-why]')), 'after a right voucher the reason is shown');
    ok((await page.$$('.toasts .toast')).length <= 3, 'quick vouchers never stack more than three reward toasts');
    // closing stock
    t = await taskText();
    const closing = rupees(t);
    await blur();
    await page.keyboard.press('k');
    await screen('stock');
    await page.fill('#erp-stock', String(closing));
    await page.click('[data-erp-stock-save]');
    await screen('final');
    ok((await page.getAttribute('[data-erp-task]', 'data-erp-task')) === 'done', 'all 18 tasks done');
    // the year, worked from the task texts
    const gp = amounts[11] + amounts[12] + closing - amounts[10];
    const np = gp - amounts[13] - amounts[17];
    ok(Number(await page.getAttribute('[data-erp-gp]', 'data-erp-gp')) === gp, `gross profit = credit sales + cash sales + closing stock − purchases = ${gp}`);
    ok(Number(await page.getAttribute('[data-erp-np]', 'data-erp-np')) === np, `net profit = gross profit − rent − depreciation = ${np}`);
    ok((await page.getAttribute('[data-erp-balanced]', 'data-erp-balanced')) === 'true', 'the balance sheet balances');
    const assets =
      amounts[7] - amounts[8] + amounts[12] - amounts[15] - amounts[16] + (amounts[8] - amounts[9] - amounts[13] + amounts[14]) + (amounts[11] - amounts[14]) + (amounts[9] - amounts[17]) + closing;
    ok(Number(await page.getAttribute('[data-erp-bs]', 'data-erp-bs')) === assets, `balance sheet total = cash + bank + Rita + furniture + stock = ${assets}`);
    await shot('erp-final');
    await axe('erp final accounts');
    await blur();
    await page.keyboard.press('t');
    await screen('tb');
    ok((await page.getAttribute('[data-erp-tb]', 'data-tallies')) === 'true', 'the trial balance tallies');
    await page.keyboard.press('d');
    await screen('daybook');
    ok((await page.$$('[data-erp-daybook] tbody tr')).length === 22, 'the day book lists 11 vouchers × 2 lines');
    await page.keyboard.press('a');
    await screen('account');
    await page.selectOption('#erp-acct', 'Cash');
    await page.waitForSelector('[data-erp-account="Cash"]');
    const cash = amounts[7] - amounts[8] + amounts[12] - amounts[15] - amounts[16];
    ok((await page.textContent('[data-erp-account="Cash"] tbody tr:last-child td:last-child')).replace(/[^\d]/g, '') === String(cash * 100), `the cash account runs to ${cash}`);
    await shot('erp-account');
    await page.waitForFunction(x => Number(document.querySelector('.hud')?.getAttribute('data-xp')) > x, xp0, { timeout: 6000 }).catch(() => {});
    ok(Number(await page.getAttribute('.hud', 'data-xp')) > xp0, 'finished tasks earn XP (recorded as practice attempts)');
    await page.waitForSelector('html[data-saving="0"]').catch(() => {});
    await page.waitForSelector('[data-erp-saved]');
    await page.reload();
    await ready();
    ok((await st()) === 'OPEN' && (await page.getAttribute('[data-erp-task]', 'data-erp-task')) === 'done', 'the company and the finished tasks survive a reload');
    // Hindi
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="hi"]');
    await ready();
    await blur();
    await page.keyboard.press('f');
    await screen('final');
    ok(/लेखा कार्यालय/.test(await page.textContent('main h2')) && /तुलन पत्र/.test(await page.textContent('[data-erp-final]')), 'Hindi: the software and its reports are in Hindi');
    await shot('erp-final-hi');
    await page.click('[data-lang-toggle]');
    await page.waitForSelector('html[lang="en"]');
    await ready();
    // mobile
    await page.setViewportSize({ width: 390, height: 800 });
    await go('#/erp');
    await ready();
    await page.click('[data-erp-go="voucher-P"]');
    await screen('voucher');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'mobile: no horizontal scroll on the voucher screen');
    await shot('erp-mobile');
    await page.setViewportSize({ width: 1280, height: 900 });
    // close, then an own company
    await page.click('[data-erp-go="gateway"]');
    await page.click('[data-erp-close]');
    await page.waitForSelector('[data-machine="erp-books"][data-state="NO_COMPANY"]');
    ok(true, 'the company can be closed');
    await page.fill('#erp-company', 'Kids Cafe');
    await page.click('[data-erp-create]');
    await page.waitForSelector('[data-machine="erp-books"][data-state="OPEN"]');
    ok((await page.getAttribute('[data-erp-mode]', 'data-erp-mode')) === 'own' && (await page.$('[data-erp-task]')) === null, 'own company: no tasks, free entry');
    await blur();
    await page.keyboard.press('c');
    await screen('voucher');
    await fillVoucher(
      '2026-04-02',
      [
        ['DR', 'Bank'],
        ['CR', 'Cash'],
      ],
      500,
    );
    ok(/no ledger called “Bank”/.test(await refusal()), 'a voucher with a ledger not yet created is refused');
    await page.fill('[data-erp-ledger="1"]', 'Capital');
    await page.click('[data-erp-accept]');
    await page.waitForFunction(() => /only cash and bank/.test(document.querySelector('[data-erp-refused]')?.textContent || ''));
    ok(true, 'a contra voucher with a capital ledger is refused: contra is cash and bank only');
  } catch (e) {
    fails.push('crash: ' + ((e && e.stack) || e));
  }
  ok(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  await browser.close();
  srv.kill();
  console.log(`web-app-erp: ${pass} passed, ${fails.length} failed`);
  if (fails.length) {
    for (const f of fails) console.log(' -', f);
    process.exit(1);
  }
})();
