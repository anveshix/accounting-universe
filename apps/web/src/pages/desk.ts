/**
 * Accountant's Desk (#/desk, #/desk/bank): practice with the papers of a real office.
 *   #/desk       — a source document arrives (tax invoice, cash memo, receipt, debit note, credit note, cheque); name it,
 *                  choose the voucher, prepare it, and for cheques and receipts pick the amount in words.
 *   #/desk/bank  — the cash book's bank column beside a bank statement in the printed format; tick what matches, give
 *                  the reason for each difference and the totals of the bank reconciliation statement.
 * Logic and every figure: packages/curriculum/src/desk.ts (engine-computed). Text is English with Hindi in brackets
 * (or Hindi with English in brackets when the page language is Hindi); the Hindi is a DRAFT.
 */
import {
  BANK_REASONS,
  DESK_FIRM,
  DOC_KINDS,
  VOUCHER_KINDS,
  amountInWords,
  bankIncomplete,
  bankTask,
  checkBank,
  checkDesk,
  deskIncomplete,
  deskTask,
  type BankAnswer,
  type BankRow,
  type BankTask,
  type DeskDoc,
  type DeskMark,
  type DeskTask,
  type DocKind,
  type VoucherKind,
} from '@accounting-universe/curriculum';
import { Money } from '@accounting-universe/engine';
import { h, mount } from '../dom';
import { state } from '../state';
import { recordAttempt, recordSeen } from '../store';
import { announce } from '../ui';

const hiOn = () => state.lang === 'hi';
/** English with Hindi in brackets beside it (or the other way round on a Hindi page). */
const bi = (en: string, hi: string): (HTMLElement | string)[] =>
  hiOn() ? [h('span', { lang: 'hi' }, hi), ' ', h('span', { class: 'bi-alt', lang: 'en' }, `(${en})`)] : [en, ' ', h('span', { class: 'bi-alt', lang: 'hi' }, `(${hi})`)];
const pick = (en: string, hi: string) => (hiOn() ? hi : en);
const newSeed = () => 1 + Math.floor(Math.random() * 999_999);
const fmt = (m: Money) => m.format();

export function deskPage(sub?: string): HTMLElement {
  const root = h('div', { class: 'desk', 'data-desk': sub === 'bank' ? 'bank' : 'docs' });
  const tab = (id: 'docs' | 'bank', en: string, hi: string) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        'aria-selected': String((sub === 'bank' ? 'bank' : 'docs') === id),
        'data-desk-tab': id,
        onclick: () => {
          location.hash = id === 'bank' ? '#/desk/bank' : '#/desk';
        },
      },
      ...bi(en, hi),
    );
  const body = h('div', {});
  mount(
    root,
    h(
      'header',
      { class: 'labhead' },
      h('p', { class: 'eyebrow' }, ...bi('Class XI · Real-world practice', 'कक्षा XI · व्यावहारिक अभ्यास')),
      h('h2', {}, ...bi('Accountant’s Desk', 'एकाउंटेंट की मेज़')),
      h(
        'p',
        { class: 'lead' },
        ...bi(
          'The papers an accountant handles every day: bills, receipts, cheques and the bank statement. Read each one, record it as you would at work, and see why.',
          'एकाउंटेंट रोज़ जिन काग़ज़ों से काम करता है: बिल, रसीद, चेक और बैंक विवरण। हर एक पढ़ें, काम की तरह दर्ज करें, और कारण समझें।',
        ),
      ),
    ),
    h(
      'div',
      { class: 'tabs', role: 'tablist', 'aria-label': pick('Desk sections', 'मेज़ के भाग') },
      tab('docs', 'Source documents → vouchers', 'स्रोत प्रलेख → प्रमाणक'),
      tab('bank', 'Bank statement → BRS', 'बैंक विवरण → BRS'),
    ),
    body,
  );
  if (sub === 'bank') bankDesk(body);
  else docDesk(body);
  void recordSeen({ lab: sub === 'bank' ? 'xi-desk-bank' : 'xi-desk-docs', tab: 'try', t: Date.now() });
  return root;
}

// ─────────────────────────── documents ───────────────────────────

const HEAD: Record<DocKind, [string, string]> = {
  TAX_INVOICE: ['TAX INVOICE', 'कर बीजक'],
  CASH_MEMO: ['CASH MEMO', 'नकद पर्ची'],
  RECEIPT: ['RECEIPT', 'रसीद'],
  DEBIT_NOTE: ['DEBIT NOTE', 'नाम पत्र'],
  CREDIT_NOTE: ['CREDIT NOTE', 'जमा पत्र'],
  CHEQUE: ['CHEQUE', 'चेक'],
};

function partyBlock(label: string, labelHi: string, p: DeskDoc['from']) {
  return h(
    'div',
    { class: 'desk-party' },
    h('p', { class: 'eyebrow' }, ...bi(label, labelHi)),
    h('p', {}, h('b', {}, p.name)),
    h('p', { class: 'muted' }, p.place),
    p.gstin ? h('p', { class: 'mono' }, 'GSTIN: ', p.gstin) : null,
  );
}

/** The document as it would look on paper. `reveal` shows the bill's computed figures and the printed heading. */
function docPaper(doc: DeskDoc, reveal: boolean): HTMLElement {
  const head = reveal
    ? h('p', { class: 'desk-doc-title', 'data-doc-title': doc.kind }, ...bi(HEAD[doc.kind][0], HEAD[doc.kind][1]))
    : h('p', { class: 'desk-doc-title torn' }, ...bi('(heading torn off: tell what it is from the details)', '(शीर्षक फटा है: विवरण देखकर पहचानें)'));
  const hidden = (m: Money) => (reveal ? fmt(m) : h('span', { class: 'desk-blank', 'aria-label': pick('to be worked out', 'गणना करें') }, '₹ ……'));
  if (doc.kind === 'CHEQUE') {
    return h(
      'article',
      { class: 'desk-paper desk-cheque', 'aria-label': pick('Document', 'प्रलेख') },
      head,
      h('div', { class: 'desk-cheque-top' }, h('b', {}, doc.bank ?? ''), h('span', { class: 'mono' }, ...bi('Date', 'दिनांक'), ': ', doc.date)),
      h('p', { class: 'desk-crossing' }, 'A/c Payee'),
      h('p', {}, h('span', { class: 'muted' }, 'Pay '), h('b', {}, doc.to.name), h('span', { class: 'muted' }, ' or order')),
      h('p', {}, h('span', { class: 'muted' }, ...bi('Rupees', 'रुपये'), ' '), reveal ? h('b', {}, amountInWords(doc.amount)) : h('span', { class: 'desk-blank' }, '______________________________')),
      h('p', { class: 'desk-amount-box mono' }, fmt(doc.amount)),
      h(
        'div',
        { class: 'desk-cheque-foot' },
        h('span', { class: 'mono' }, `⑈${doc.no}⑈ 834002004⑆ 10`),
        h('span', {}, ...bi(`For ${doc.from.name}`, `${doc.from.name} की ओर से`), h('br'), h('span', { class: 'muted' }, ...bi('Proprietor', 'स्वामी'))),
      ),
      h('p', { class: 'hint' }, ...bi(doc.memo, doc.memoHi)),
    );
  }
  if (doc.kind === 'RECEIPT') {
    return h(
      'article',
      { class: 'desk-paper desk-receipt', 'aria-label': pick('Document', 'प्रलेख') },
      head,
      h('div', { class: 'desk-row' }, h('b', {}, doc.from.name), h('span', { class: 'mono' }, `No. ${doc.no} · ${doc.date}`)),
      h('p', { class: 'muted' }, doc.from.place),
      h('p', {}, ...bi(doc.memo, doc.memoHi)),
      h(
        'p',
        {},
        h('span', { class: 'muted' }, ...bi('The sum of', 'राशि'), ' '),
        reveal ? h('b', {}, amountInWords(doc.amount)) : h('span', { class: 'desk-blank' }, '______________________________'),
      ),
      h('div', { class: 'desk-row' }, h('p', { class: 'desk-amount-box mono' }, fmt(doc.amount)), h('p', { class: 'desk-sign' }, ...bi('Signature', 'हस्ताक्षर'), h('br'), h('i', {}, doc.from.name))),
    );
  }
  const bill = doc.bill!;
  const half = doc.gstPercent / 2;
  const lines: [string, string, HTMLElement | string][] = [[`Total`, 'योग', fmt(bill.listPrice)]];
  if (doc.tradeDiscountPercent)
    lines.push([`Less: trade discount @ ${doc.tradeDiscountPercent}%`, `घटाएँ: व्यापारिक छूट @ ${doc.tradeDiscountPercent}%`, h('span', {}, '− ', hidden(bill.tradeDiscount))]);
  if (!bill.freight.isZero()) lines.push(['Add: freight and cartage', 'जोड़ें: भाड़ा व ढुलाई', fmt(bill.freight)]);
  lines.push(['Taxable value', 'कर योग्य मूल्य', hidden(bill.taxable)]);
  if (doc.interState) lines.push([`IGST @ ${doc.gstPercent}%`, `IGST @ ${doc.gstPercent}%`, hidden(bill.igst)]);
  else lines.push([`CGST @ ${half}%`, `CGST @ ${half}%`, hidden(bill.cgst)], [`SGST @ ${half}%`, `SGST @ ${half}%`, hidden(bill.sgst)]);
  lines.push(['Grand total', 'कुल राशि', h('b', {}, hidden(bill.total))]);
  const toLabel: Record<string, [string, string]> = {
    TAX_INVOICE: ['Bill to', 'बिल पाने वाला'],
    CASH_MEMO: ['Sold to', 'ग्राहक'],
    DEBIT_NOTE: ['To (supplier)', 'प्रति (आपूर्तिकर्ता)'],
    CREDIT_NOTE: ['To (customer)', 'प्रति (ग्राहक)'],
  };
  return h(
    'article',
    { class: 'desk-paper desk-bill', 'aria-label': pick('Document', 'प्रलेख') },
    head,
    h(
      'div',
      { class: 'desk-parties' },
      partyBlock('From', 'प्रेषक', doc.from),
      partyBlock(toLabel[doc.kind]![0], toLabel[doc.kind]![1], doc.to),
      h(
        'div',
        { class: 'desk-party mono' },
        h('p', {}, `No. ${doc.no}`),
        h('p', {}, doc.date),
        h('p', { class: 'muted' }, doc.interState ? pick('Inter-state supply', 'अंतर-राज्यीय आपूर्ति') : pick('Intra-state supply', 'राज्य के भीतर आपूर्ति')),
      ),
    ),
    h(
      'div',
      { class: 'tablewrap' },
      h(
        'table',
        { class: 'data desk-items' },
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            ...[
              ['S.No.', 'क्र.'],
              ['Description of goods', 'माल का विवरण'],
              ['Qty', 'मात्रा'],
              ['Rate (₹)', 'दर (₹)'],
              ['Amount (₹)', 'राशि (₹)'],
            ].map(([e, hi], i) => h('th', { scope: 'col', class: i >= 2 ? 'num' : '' }, ...bi(e!, hi!))),
          ),
        ),
        h(
          'tbody',
          {},
          ...doc.items.map((it, i) =>
            h(
              'tr',
              {},
              h('td', {}, String(i + 1)),
              h('td', {}, ...bi(it.en, it.hi)),
              h('td', { class: 'num' }, String(it.qty)),
              h('td', { class: 'num' }, fmt(it.rate)),
              h('td', { class: 'num' }, fmt(it.amount)),
            ),
          ),
        ),
        h('tfoot', {}, ...lines.map(([e, hi, v]) => h('tr', {}, h('td', { colspan: '4' }, ...bi(e, hi)), h('td', { class: 'num' }, v)))),
      ),
    ),
    h('p', { class: 'hint' }, ...bi(doc.memo, doc.memoHi)),
  );
}

function docDesk(body: HTMLElement) {
  let seed = newSeed(),
    done = 0;
  const draw = () => {
    const t = deskTask(seed);
    let hints = 0,
      checked = false;
    const paperBox = h('div', {}, docPaper(t.doc, false));
    const showBtn = t.doc.bill
      ? h(
          'button',
          {
            type: 'button',
            class: 'secondary',
            'data-desk-show': '',
            onclick: () => {
              hints = 1;
              mount(paperBox, docPaper(t.doc, true));
              showBtn!.disabled = true;
            },
          },
          ...bi('Show the bill’s worked figures (counts as a hint)', 'बिल के गणना किए आँकड़े दिखाएँ (संकेत माना जाएगा)'),
        )
      : null;
    const sel = (id: string, opts: readonly { id: string; en: string; hi: string }[]) =>
      h('select', { id }, h('option', { value: '' }, pick('— choose —', '— चुनें —')), ...opts.map(o => h('option', { value: o.id }, hiOn() ? `${o.hi} (${o.en})` : `${o.en} (${o.hi})`)));
    const docSel = sel('desk-doc', DOC_KINDS),
      vSel = sel('desk-voucher', VOUCHER_KINDS);
    const rows = [...Array(t.entry.lines.length + 1).keys()].map(i => {
      const side = h(
        'select',
        { 'aria-label': pick(`Line ${i + 1}: Dr or Cr`, `पंक्ति ${i + 1}: नाम या जमा`), 'data-line-side': String(i) },
        h('option', { value: '' }, '—'),
        h('option', { value: 'DR' }, pick('Dr', 'नाम (Dr)')),
        h('option', { value: 'CR' }, pick('Cr', 'जमा (Cr)')),
      );
      const acc = h(
        'select',
        { 'aria-label': pick(`Line ${i + 1}: account`, `पंक्ति ${i + 1}: खाता`), 'data-line-account': String(i) },
        h('option', { value: '' }, pick('— account —', '— खाता —')),
        ...t.accounts.map(a => h('option', { value: a }, a)),
      );
      const amt = h('input', {
        type: 'text',
        inputmode: 'decimal',
        autocomplete: 'off',
        'aria-label': pick(`Line ${i + 1}: amount in rupees`, `पंक्ति ${i + 1}: राशि (₹)`),
        'data-line-amount': String(i),
        placeholder: '₹',
      });
      return { side, acc, amt, tr: h('tr', {}, h('td', {}, side), h('td', {}, acc), h('td', {}, amt)) };
    });
    const wordsBox = t.words
      ? h(
          'fieldset',
          { class: 'field' },
          h('legend', {}, ...bi('4. The amount in words', '4. शब्दों में राशि')),
          ...t.wordsOptions.map((w, i) => h('label', { class: 'desk-choice' }, h('input', { type: 'radio', name: 'desk-words', value: w, 'data-words': String(i) }), ' ', w)),
        )
      : null;
    const out = h('div', { 'aria-live': 'polite', 'data-result': '' });
    const next = h(
      'button',
      {
        type: 'button',
        class: 'secondary',
        'data-desk-next': '',
        hidden: true,
        onclick: () => {
          seed = newSeed();
          draw();
        },
      },
      ...bi('Next document', 'अगला प्रलेख'),
    );
    const submit = h('button', { type: 'submit', class: 'primary' }, ...bi('Check my voucher', 'मेरा प्रमाणक जाँचें'));
    const form = h(
      'form',
      {
        class: 'desk-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (checked) return;
          const resp = {
            doc: docSel.value as DocKind | '',
            voucher: vSel.value as VoucherKind | '',
            lines: rows.map(r => ({ side: r.side.value as 'DR' | 'CR' | '', account: r.acc.value, amount: r.amt.value })),
            ...(t.words ? { words: (form.querySelector('input[name="desk-words"]:checked') as HTMLInputElement | null)?.value ?? '' } : {}),
          };
          const missing = deskIncomplete(t, resp);
          if (missing) {
            mount(out, h('p', { class: 'note warn', role: 'alert' }, pick(missing.en, missing.hi)));
            return;
          }
          checked = true;
          const mark = checkDesk(t, resp);
          void recordAttempt({
            t: Date.now(),
            skill: 'desk-documents',
            clause: 'XI.2.vouchers',
            seed,
            mode: 'PRACTICE',
            marks: mark.correct,
            outOf: mark.parts,
            hintsUsed: hints,
            mistakes: mark.mistakes,
            correctParts: mark.correct,
            parts: mark.parts,
          });
          if (mark.correct === mark.parts) done++;
          for (const el of form.querySelectorAll('select, input, button[type="submit"]')) (el as HTMLInputElement).disabled = true;
          if (showBtn) showBtn.disabled = true;
          mount(paperBox, docPaper(t.doc, true));
          form.setAttribute('data-state', mark.correct === mark.parts ? 'SOLVED' : 'REVIEW');
          mount(out, ...result(mark), voucherView(t));
          next.hidden = false;
          next.focus();
          announce(mark.correct === mark.parts ? pick('All correct', 'सब सही') : pick('Not quite', 'पूरा सही नहीं'));
        },
      },
      h('div', { class: 'field' }, h('label', { for: 'desk-doc' }, ...bi('1. What is this document?', '1. यह कौन-सा प्रलेख है?')), docSel),
      h('div', { class: 'field' }, h('label', { for: 'desk-voucher' }, ...bi('2. Which voucher will you prepare?', '2. आप कौन-सा प्रमाणक बनाएँगे?')), vSel),
      h(
        'fieldset',
        { class: 'field' },
        h('legend', {}, ...bi(`3. Prepare the voucher in the books of ${DESK_FIRM.name}`, `3. ${DESK_FIRM.name} की पुस्तकों में प्रमाणक बनाएँ`)),
        h('p', { class: 'hint' }, ...bi('One line per account. Leave a spare line blank. Amounts in rupees, paise allowed.', 'हर खाते की एक पंक्ति। अतिरिक्त पंक्ति ख़ाली छोड़ें। राशि रुपयों में, पैसे भी चलेंगे।')),
        h(
          'div',
          { class: 'tablewrap' },
          h(
            'table',
            { class: 'data desk-voucher-in' },
            h(
              'thead',
              {},
              h('tr', {}, h('th', { scope: 'col' }, ...bi('Dr / Cr', 'नाम / जमा')), h('th', { scope: 'col' }, ...bi('Account', 'खाता')), h('th', { scope: 'col' }, ...bi('Amount (₹)', 'राशि (₹)'))),
            ),
            h('tbody', {}, ...rows.map(r => r.tr)),
          ),
        ),
      ),
      wordsBox,
      h('div', { class: 'actions' }, submit, showBtn, next),
    );
    mount(
      body,
      h(
        'section',
        { class: 'panel', 'data-desk-task': t.id, 'data-seed': String(seed) },
        h('p', { class: 'eyebrow' }, ...bi(`Documents fully right so far: ${done}`, `अब तक पूरे सही प्रलेख: ${done}`)),
        h('p', { class: 'stem' }, ...bi(t.story, t.storyHi)),
        paperBox,
        form,
        out,
      ),
      h(
        'p',
        { class: 'hint' },
        ...bi('Related: ', 'संबंधित: '),
        h('a', { href: '#/lab/xi-gst' }, 'Invoice, Trade Discount & GST'),
        ' · ',
        h('a', { href: '#/erp' }, pick('Practice accounting software', 'अभ्यास लेखांकन सॉफ़्टवेयर')),
      ),
    );

    function voucherView(task: DeskTask): HTMLElement {
      const v = VOUCHER_KINDS.find(x => x.id === task.voucher)!;
      const total = task.entry.lines.filter(l => l.side === 'DR').reduce((s, l) => s.add(l.amount), Money.ZERO);
      return h(
        'div',
        { class: 'desk-paper desk-voucher', 'data-voucher-kind': task.voucher },
        h('p', { class: 'desk-doc-title' }, `${DESK_FIRM.name}`, h('br'), ...bi(v.en.replace(/ \(.*/, ''), v.hi.replace(/ \(.*/, ''))),
        h('div', { class: 'desk-row mono' }, h('span', {}, `Voucher No. V-${task.doc.no.replace(/\D/g, '').slice(-3) || '1'}`), h('span', {}, task.doc.date)),
        h(
          'div',
          { class: 'tablewrap' },
          h(
            'table',
            { class: 'data' },
            h(
              'thead',
              {},
              h(
                'tr',
                {},
                h('th', { scope: 'col' }, ...bi('Account', 'खाता')),
                h('th', { scope: 'col', class: 'num' }, ...bi('Debit (₹)', 'नाम (₹)')),
                h('th', { scope: 'col', class: 'num' }, ...bi('Credit (₹)', 'जमा (₹)')),
              ),
            ),
            h(
              'tbody',
              {},
              ...task.entry.lines.map(l =>
                h('tr', {}, h('td', {}, l.account), h('td', { class: 'num' }, l.side === 'DR' ? fmt(l.amount) : ''), h('td', { class: 'num' }, l.side === 'CR' ? fmt(l.amount) : '')),
              ),
            ),
            h('tfoot', {}, h('tr', {}, h('td', {}, ...bi('Total', 'योग')), h('td', { class: 'num' }, fmt(total)), h('td', { class: 'num' }, fmt(total)))),
          ),
        ),
        h('p', {}, h('b', {}, ...bi('Narration', 'विवरण'), ': '), `${task.entry.narration} (${task.doc.kind === 'CHEQUE' ? 'cheque' : 'document'} No. ${task.doc.no}).`),
        h('p', { class: 'muted' }, ...bi('In words', 'शब्दों में'), ': ', amountInWords(total)),
        h('div', { class: 'desk-row desk-sign' }, h('span', {}, ...bi('Prepared by', 'तैयारकर्ता')), h('span', {}, ...bi('Authorised by', 'अधिकृतकर्ता'))),
        h('p', { class: 'hint' }, ...bi(task.why, task.whyHi)),
      );
    }
  };
  draw();
}

function result(mark: DeskMark): HTMLElement[] {
  const ok = mark.correct === mark.parts;
  return [
    h(
      'p',
      { class: 'note ' + (ok ? 'good' : 'bad'), role: 'status', 'data-marks': `${mark.correct}/${mark.parts}` },
      ok ? pick('✓ All steps right.', '✓ सभी चरण सही।') : pick(`${mark.correct} of ${mark.parts} steps right.`, `${mark.parts} में से ${mark.correct} चरण सही।`),
    ),
    ...(mark.mistakes.length ? [h('ul', { class: 'desk-fix' }, ...mark.mistakes.map((m, i) => h('li', {}, ...(hiOn() ? [h('span', { lang: 'hi' }, mark.mistakesHi[i]!)] : [m]))))] : []),
  ];
}

// ─────────────────────────── bank statement ───────────────────────────

function bankDesk(body: HTMLElement) {
  let seed = newSeed();
  const draw = () => {
    const t: BankTask = bankTask(seed);
    let checked = false;
    const selects = new Map<string, HTMLSelectElement>();
    const reasonSel = (row: BankRow, side: 'CASH_BOOK' | 'STATEMENT') => {
      const s = h(
        'select',
        { 'aria-label': pick(`Row ${row.day} ${t.month}: matched or why not`, `पंक्ति ${row.day} ${t.month}: मिलान या कारण`), 'data-bank-row': row.id },
        h('option', { value: '' }, pick('— tick or reason —', '— मिलान या कारण —')),
        ...BANK_REASONS.filter(r => r.side === 'BOTH' || r.side === side).map(r => h('option', { value: r.id }, hiOn() ? `${r.hi} (${r.en})` : r.en)),
      );
      selects.set(row.id, s);
      return s;
    };
    const cbTable = h(
      'table',
      { class: 'data desk-bank' },
      h('caption', {}, ...bi(`Cash book (bank column) of ${DESK_FIRM.name}, ${t.month}`, `${DESK_FIRM.name} की रोकड़ बही (बैंक स्तंभ), ${t.month}`)),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          ...[
            ['Date', 'दिनांक'],
            ['Particulars', 'विवरण'],
            ['Chq No.', 'चेक सं.'],
            ['Dr: in (₹)', 'नाम: आया (₹)'],
            ['Cr: out (₹)', 'जमा: गया (₹)'],
            ['Your check', 'आपका मिलान'],
          ].map(([e, hi], i) => h('th', { scope: 'col', class: i === 3 || i === 4 ? 'num' : '' }, ...bi(e!, hi!))),
        ),
      ),
      h(
        'tbody',
        {},
        h('tr', {}, h('td', {}, '1'), h('td', {}, ...bi('Balance b/d', 'शेष आगे लाया')), h('td', {}, ''), h('td', { class: 'num' }, fmt(t.opening)), h('td', {}, ''), h('td', {}, '')),
        ...t.cashBook.map(r =>
          h(
            'tr',
            { 'data-row': r.id },
            h('td', {}, String(r.day)),
            h('td', {}, ...bi(r.text, r.textHi)),
            h('td', { class: 'mono' }, r.ref),
            h('td', { class: 'num' }, r.inAmt.isZero() ? '' : fmt(r.inAmt)),
            h('td', { class: 'num' }, r.outAmt.isZero() ? '' : fmt(r.outAmt)),
            h('td', {}, reasonSel(r, 'CASH_BOOK')),
          ),
        ),
      ),
      h(
        'tfoot',
        {},
        h(
          'tr',
          {},
          h('td', { colspan: '3' }, ...bi('Balance as per cash book', 'रोकड़ बही के अनुसार शेष')),
          h('td', { class: 'num', colspan: '2' }, h('b', { 'data-cb-balance': '' }, fmt(t.cashBookBalance))),
          h('td', {}, ''),
        ),
      ),
    );
    const sbTable = h(
      'table',
      { class: 'data desk-bank desk-statement' },
      h('caption', {}, ...bi(`Statement of account from the bank, ${t.month}`, `बैंक का खाता विवरण, ${t.month}`)),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          ...[
            ['Date', 'दिनांक'],
            ['Narration', 'विवरण'],
            ['Chq/Ref No.', 'चेक/संदर्भ सं.'],
            ['Withdrawal (₹)', 'निकासी (₹)'],
            ['Deposit (₹)', 'जमा (₹)'],
            ['Balance (₹)', 'शेष (₹)'],
            ['Your check', 'आपका मिलान'],
          ].map(([e, hi], i) => h('th', { scope: 'col', class: i >= 3 && i <= 5 ? 'num' : '' }, ...bi(e!, hi!))),
        ),
      ),
      h(
        'tbody',
        {},
        h('tr', {}, h('td', {}, '1'), h('td', { class: 'mono' }, 'OPENING BALANCE'), h('td', {}, ''), h('td', {}, ''), h('td', {}, ''), h('td', { class: 'num' }, fmt(t.opening)), h('td', {}, '')),
        ...t.statement.map(r =>
          h(
            'tr',
            { 'data-row': r.id },
            h('td', {}, String(r.day)),
            h('td', {}, h('span', { class: 'mono' }, r.text), h('br'), h('span', { class: 'bi-alt', lang: 'hi' }, r.textHi)),
            h('td', { class: 'mono' }, r.ref),
            h('td', { class: 'num' }, r.outAmt.isZero() ? '' : fmt(r.outAmt)),
            h('td', { class: 'num' }, r.inAmt.isZero() ? '' : fmt(r.inAmt)),
            h('td', { class: 'num' }, fmt(r.balance!)),
            h('td', {}, reasonSel(r, 'STATEMENT')),
          ),
        ),
      ),
    );
    const add = h('input', { id: 'desk-add', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-bank-add': '' });
    const less = h('input', { id: 'desk-less', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-bank-less': '' });
    const out = h('div', { 'aria-live': 'polite', 'data-result': '' });
    const next = h(
      'button',
      {
        type: 'button',
        class: 'secondary',
        hidden: true,
        'data-desk-next': '',
        onclick: () => {
          seed = newSeed();
          draw();
        },
      },
      ...bi('Next month', 'अगला महीना'),
    );
    const form = h(
      'form',
      {
        class: 'desk-form',
        onsubmit: (e: Event) => {
          e.preventDefault();
          if (checked) return;
          const resp = { rows: Object.fromEntries([...selects].map(([id, s]) => [id, s.value as BankAnswer | ''])), add: add.value, less: less.value };
          const missing = bankIncomplete(t, resp);
          if (missing) {
            mount(out, h('p', { class: 'note warn', role: 'alert' }, pick(missing.en, missing.hi)));
            return;
          }
          checked = true;
          const mark = checkBank(t, resp);
          void recordAttempt({
            t: Date.now(),
            skill: 'desk-bank',
            clause: 'XI.2.brs',
            seed,
            mode: 'PRACTICE',
            marks: mark.correct,
            outOf: mark.parts,
            hintsUsed: 0,
            mistakes: mark.mistakes,
            correctParts: mark.correct,
            parts: mark.parts,
          });
          for (const el of form.querySelectorAll('select, input, button[type="submit"]')) (el as HTMLInputElement).disabled = true;
          for (const [id, s] of selects) {
            const row = [...t.cashBook, ...t.statement].find(r => r.id === id)!;
            s.closest('tr')!.setAttribute('data-verdict', s.value === row.answer ? 'right' : 'wrong');
          }
          form.setAttribute('data-state', mark.correct === mark.parts ? 'SOLVED' : 'REVIEW');
          mount(out, ...result(mark), brsView(t));
          next.hidden = false;
          next.focus();
          announce(mark.correct === mark.parts ? pick('All correct', 'सब सही') : pick('Not quite', 'पूरा सही नहीं'));
        },
      },
      h('div', { class: 'tablewrap' }, cbTable),
      h('div', { class: 'tablewrap' }, sbTable),
      h(
        'fieldset',
        { class: 'field' },
        h('legend', {}, ...bi(`Bank reconciliation statement: start from the cash book balance ${fmt(t.cashBookBalance)}`, `बैंक समाधान विवरण: रोकड़ बही शेष ${fmt(t.cashBookBalance)} से शुरू करें`)),
        h('div', { class: 'field' }, h('label', { for: 'desk-add' }, ...bi('Total to ADD (₹)', 'कुल जोड़ें (₹)')), add),
        h('div', { class: 'field' }, h('label', { for: 'desk-less' }, ...bi('Total to DEDUCT (₹)', 'कुल घटाएँ (₹)')), less),
        h(
          'p',
          { class: 'hint' },
          ...bi('Type 0 if there is nothing on one side. The result must equal the bank’s closing balance.', 'किसी ओर कुछ न हो तो 0 लिखें। परिणाम बैंक के अंतिम शेष के बराबर होना चाहिए।'),
        ),
      ),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'primary' }, ...bi('Check my reconciliation', 'मेरा समाधान जाँचें')), next),
    );
    mount(
      body,
      h(
        'section',
        { class: 'panel', 'data-bank-seed': String(seed) },
        h(
          'p',
          { class: 'stem' },
          ...bi(
            `On 1 ${t.month} the cash book and the bank agreed at ${fmt(t.opening)}. At the month end they do not. Tick every row found in both records; for each row found in only one, choose why.`,
            `1 ${t.month} को रोकड़ बही और बैंक ${fmt(t.opening)} पर मिलते थे। महीने के अंत में नहीं मिलते। दोनों में मिली हर पंक्ति पर मिलान चुनें; केवल एक में मिली पंक्ति का कारण चुनें।`,
          ),
        ),
        form,
        out,
      ),
      h(
        'p',
        { class: 'hint' },
        ...bi('Related: ', 'संबंधित: '),
        h('a', { href: '#/lab/xi-brs' }, 'Bank Reconciliation Lab'),
        ' · ',
        h('a', { href: '#/sim-lab/cashbook-brs-lab' }, pick('Cash book and BRS simulator', 'रोकड़ बही और BRS सिम्युलेटर')),
      ),
    );
  };
  draw();
}

function brsView(t: BankTask): HTMLElement {
  const reason = (k: string) => BANK_REASONS.find(r => r.id === k)!;
  return h(
    'div',
    { class: 'tablewrap' },
    h(
      'table',
      { class: 'data desk-brs', 'data-brs-end': t.brs.end.toString() },
      h('caption', {}, ...bi(`Bank reconciliation statement of ${DESK_FIRM.name} as on 30 ${t.month}`, `${DESK_FIRM.name} का बैंक समाधान विवरण, 30 ${t.month}`)),
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          h('th', { scope: 'col' }, ...bi('Particulars', 'विवरण')),
          h('th', { scope: 'col', class: 'num' }, ...bi('Add (₹)', 'जोड़ें (₹)')),
          h('th', { scope: 'col', class: 'num' }, ...bi('Less (₹)', 'घटाएँ (₹)')),
        ),
      ),
      h(
        'tbody',
        {},
        h('tr', {}, h('td', {}, ...bi('Balance as per cash book', 'रोकड़ बही के अनुसार शेष')), h('td', { class: 'num' }, fmt(t.cashBookBalance)), h('td', {}, '')),
        ...t.brs.rows.map(r =>
          h(
            'tr',
            {},
            h('td', {}, ...bi(reason(r.kind).en, reason(r.kind).hi)),
            h('td', { class: 'num' }, r.effect === 'ADD' ? fmt(r.amount) : ''),
            h('td', { class: 'num' }, r.effect === 'LESS' ? fmt(r.amount) : ''),
          ),
        ),
      ),
      h(
        'tfoot',
        {},
        h('tr', {}, h('td', {}, ...bi('Totals', 'योग')), h('td', { class: 'num' }, fmt(t.addTotal)), h('td', { class: 'num' }, fmt(t.lessTotal))),
        h('tr', {}, h('td', {}, h('b', {}, ...bi('Balance as per bank statement (pass book)', 'बैंक विवरण (पास बुक) के अनुसार शेष'))), h('td', { class: 'num', colspan: '2' }, h('b', {}, fmt(t.brs.end)))),
      ),
    ),
  );
}
