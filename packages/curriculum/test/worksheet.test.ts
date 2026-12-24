import { describe, expect, it } from 'vitest';
import { CLAUSES, makeQuestion, makeWorksheet, ownTemplateCsv, parseCsv, parseOwnQuestions, parseWorksheetCode, sanitizeOwn, SKILLS, toCsv, worksheetCode, type OwnQuestion } from '../src';

/** Gap fixes, batch 4: printable worksheets with answer keys, and a teacher's own questions brought in from CSV and checked before use. */
describe('CSV reading', () => {
  it('reads quotes, doubled quotes, commas and line breaks inside quotes, CRLF and a BOM', () => {
    const { rows, lines } = parseCsv('\uFEFFa,b,c\r\n"x, y","say ""hi""","two\nlines"\r\nlast,,\n');
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'say "hi"', 'two\nlines'],
      ['last', '', ''],
    ]);
    expect(lines).toEqual([1, 2, 4]);
  });
  it('writes CSV that reads back the same', () => {
    const rows = [
      ['topic', 'question'],
      ['XI.1.terms', 'He said "yes", then left\nnew line'],
      ['हिंदी', 'राशि ₹1,200'],
    ];
    expect(parseCsv(toCsv(rows)).rows).toEqual(rows);
  });
});

const head = 'topic,question,answer,marks,type,options,explanation,author\n';
describe('own questions from CSV', () => {
  it('accepts money, text and choice rows and normalises the answer', () => {
    const r = parseOwnQuestions(
      head +
        'XII.2.forfeiture,Amount credited to Share Forfeiture A/c?,"₹1,200",1,money,,200 × 6,Dept\n' +
        'XI.1.terms,Name the amount withdrawn by the owner.,Drawings,1,text,,,\n' +
        'XII.1.fundamentals,Interest on partner’s loan without a deed,6% p.a.,1,choice,6% p.a.|8% p.a.|Not allowed,,\n' +
        'XII.1.goodwill,गुडविल का मूल्यांकन कितनी विधियों से?,3,1,,,,\n',
    );
    expect(r.problems).toEqual([]);
    expect(r.questions.map(q => [q.kind, q.answer, q.checked])).toEqual([
      ['MONEY', '1200.00', false],
      ['TEXT', 'Drawings', false],
      ['CHOICE', '6% p.a.', false],
      ['MONEY', '3.00', false],
    ]);
    expect(r.questions[0]!.author).toBe('Dept');
    expect(r.questions[2]!.options).toEqual(['6% p.a.', '8% p.a.', 'Not allowed']);
  });
  it('reports every bad row by its line number and keeps the good ones', () => {
    const r = parseOwnQuestions(
      head +
        'XII.9.nothing,Q,1,1,,,,\n' + // 2 unknown topic
        'XII.2.issue,,1,1,,,,\n' + // 3 empty question
        'XII.2.issue,Q3,,1,,,,\n' + // 4 empty answer
        'XII.2.issue,Q4,5,0,,,,\n' + // 5 marks 0
        'XII.2.issue,Q5,5,9,,,,\n' + // 6 marks above 8
        'XII.2.issue,Q6,5,2.5,,,,\n' + // 7 marks not whole
        'XII.2.issue,Q7,five hundred,2,money,,,\n' + // 8 not an amount
        'XII.2.issue,Q8,C,1,choice,A|B,,\n' + // 9 answer not an option
        'XII.2.issue,Q9,A,1,choice,A,,\n' + // 10 one option
        'XII.2.issue,Q10,A,1,essay,,,\n' + // 11 unknown type
        'XII.2.issue,Good one,500,2,money,,,\n' + // 12 fine
        'XII.2.issue,Good one,500,2,money,,,\n', // 13 repeats 12
    );
    expect(r.problems.map(p => p.line)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13]);
    expect(r.problems.at(-1)!.message).toMatch(/line 12/);
    expect(r.questions).toHaveLength(1);
  });
  it('asks for the header, and says so for an empty file', () => {
    expect(parseOwnQuestions('').problems[0]!.message).toMatch(/empty/);
    expect(parseOwnQuestions('a,b\n1,2\n').problems[0]!.message).toMatch(/Missing: topic, question, answer, marks/);
  });
  it('a second import of the same file adds nothing and counts the repeats', () => {
    const csv = head + 'XI.1.terms,Name the amount withdrawn by the owner.,Drawings,1,,,,\n';
    const first = parseOwnQuestions(csv).questions;
    const again = parseOwnQuestions(csv.replace('Drawings', '  drawings '), first);
    expect(again.questions).toEqual([]);
    expect(again.repeats).toBe(1);
  });
  it('the template imports cleanly: three examples, the topic list skipped as notes', () => {
    const t = ownTemplateCsv(CLAUSES);
    const r = parseOwnQuestions(t);
    expect(r.problems).toEqual([]);
    expect(r.questions.map(q => q.kind)).toEqual(['MONEY', 'CHOICE', 'TEXT']);
    for (const c of CLAUSES) expect(t).toContain(`# ${c.id}`);
  });
  it('drops hand-edited saved questions that no longer make sense', () => {
    const ok = parseOwnQuestions(head + 'XI.1.terms,Q,Drawings,1,,,,\n').questions[0]!;
    const bad = [{ ...ok, marks: 0 }, { ...ok, clause: 'XX' }, { ...ok, kind: 'CHOICE', options: ['A'] }, { ...ok, kind: 'MONEY', answer: 'abc' }, null, 'x'];
    expect(sanitizeOwn([ok, ...bad])).toEqual([ok]);
    expect(sanitizeOwn('nope')).toEqual([]);
  });
});

describe('worksheets', () => {
  const pick = ['XII.2.issue', 'XII.1.admission'];
  it('is the same sheet for the same set, with topics in syllabus order and every answer from the engine', () => {
    const a = makeWorksheet({ title: 'Unit test', clauses: pick, perTopic: 3, seed: 4242 });
    const b = makeWorksheet({ title: 'Unit test', clauses: [...pick].reverse(), perTopic: 3, seed: 4242 });
    expect(a).toEqual(b);
    expect(a.items).toHaveLength(6);
    expect(a.items.map(i => i.clause)).toEqual(['XII.1.admission', 'XII.1.admission', 'XII.1.admission', 'XII.2.issue', 'XII.2.issue', 'XII.2.issue']);
    expect(a.items.map(i => i.no)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const it of a.items) {
      const [skill, seed] = it.ref.split('#');
      const q = makeQuestion(skill!, Number(seed));
      expect(it.stem).toBe(q.stem);
      expect(it.marks).toBe(q.marks);
      expect(SKILLS.find(s => s.skill === skill)!.clause).toBe(it.clause);
    }
    expect(a.marks).toBe(a.items.reduce((s, i) => s + i.marks, 0));
  });
  it('uses different question types in a topic before repeating one', () => {
    const types = SKILLS.filter(s => s.clause === 'XII.2.issue').length;
    const w = makeWorksheet({ clauses: ['XII.2.issue'], perTopic: Math.min(types, 10), seed: 9 });
    expect(new Set(w.items.map(i => i.ref.split('#')[0])).size).toBe(w.items.length);
  });
  it('prints money in Indian format and keeps the unit', () => {
    const w = makeWorksheet({ clauses: CLAUSES.map(c => c.id), perTopic: 2, seed: 77 });
    const parts = w.items.flatMap(i => i.parts);
    for (const p of parts.filter(p => p.kind === 'MONEY')) expect(p.answer).toMatch(/^-?₹[\d,]+\.\d\d$/);
    for (const p of parts.filter(p => p.unit === '%')) expect(p.answer).toMatch(/%$/);
    for (const p of parts.filter(p => p.kind === 'CHOICE')) expect(p.options).toContain(p.answer);
  });
  it('adds only the teacher’s CHECKED questions, on the chosen topics, after that topic’s bank questions', () => {
    const own: OwnQuestion[] = parseOwnQuestions(head + 'XII.2.issue,Own A,500,2,money,,Because,Me\nXII.2.issue,Own B,Yes,1,,,,\nXI.1.terms,Own C,Drawings,1,,,,\n').questions.map((q, i) => ({
      ...q,
      checked: i !== 1,
    }));
    const w = makeWorksheet({ clauses: pick, perTopic: 1, seed: 5, own });
    expect(w.own).toBe(1);
    expect(w.items.map(i => i.source)).toEqual(['bank', 'bank', 'own']);
    const o = w.items[2]!;
    expect([o.stem, o.parts[0]!.answer, o.marks, o.working]).toEqual(['Own A', '₹500.00', 2, ['Because']]);
    expect(JSON.stringify(w)).not.toContain('"Me"');
  });
  it('refuses an empty choice, a bad count, a bad set number and an oversized sheet', () => {
    expect(() => makeWorksheet({ clauses: [], perTopic: 1, seed: 1 })).toThrow(/at least one topic/);
    expect(() => makeWorksheet({ clauses: ['XII.9.x'], perTopic: 1, seed: 1 })).toThrow(/topic/);
    expect(() => makeWorksheet({ clauses: pick, perTopic: 11, seed: 1 })).toThrow(/1 to 10/);
    expect(() => makeWorksheet({ clauses: pick, perTopic: 1, seed: 0 })).toThrow(/set number/);
    expect(() => makeWorksheet({ clauses: CLAUSES.map(c => c.id), perTopic: 3, seed: 1 })).toThrow(/at most 120/);
  });
  it('the set code brings back the same topics, count and seed', () => {
    const w = makeWorksheet({ clauses: ['XI.1.terms', 'XII.2.issue'], perTopic: 4, seed: 123456789 });
    expect(w.code).toBe(worksheetCode(123456789, 4, w.clauses));
    expect(parseWorksheetCode(w.code)).toEqual({ seed: 123456789, perTopic: 4, clauses: [...w.clauses] });
    for (const bad of ['', 'W-0-1-0', 'W-5-0-0', 'W-5-11-0', 'W-5-1-zz', 'X-5-1-0', 'W-5-1-0;drop']) expect(parseWorksheetCode(bad)).toBeNull();
  });
});

describe('Hindi on worksheets (batch 5)', () => {
  it('a generated question with a Hindi version carries it, index-aligned with its parts', () => {
    const clauses = CLAUSES.map(c => c.id);
    const ws = makeWorksheet({ clauses, perTopic: 2, seed: 2026 });
    const withHi = ws.items.filter(i => i.hi);
    expect(withHi.length).toBeGreaterThan(50);
    for (const it of ws.items) {
      const [skill, seed] = it.ref.split('#');
      const q = makeQuestion(skill!, Number(seed));
      expect(Boolean(it.hi)).toBe(Boolean(q.hi));
      if (!it.hi) continue;
      expect(it.hi.stem).toBe(q.hi!.stem);
      expect(it.hi.labels).toHaveLength(it.parts.length);
      expect(it.hi.answers).toHaveLength(it.parts.length);
      it.parts.forEach((p, k) => {
        if (p.kind === 'CHOICE') {
          // the Hindi answer is the Hindi option at the same place as the English answer
          const at = p.options!.indexOf(p.answer);
          expect(at).toBeGreaterThanOrEqual(0);
          expect(it.hi!.answers[k]).toBe((it.hi!.options[k] ?? p.options!)[at]);
        } else expect(it.hi!.answers[k]).toBe(p.answer);
      });
    }
  });

  it("the teacher's own questions have no Hindi version (they print as written)", () => {
    const own = parseOwnQuestions('topic,question,answer,marks\nXII.2.issue,Own question?,300,1\n', []).questions.map(q => ({ ...q, checked: true }));
    const ws = makeWorksheet({ clauses: ['XII.2.issue'], perTopic: 1, seed: 5, own });
    expect(ws.items.find(i => i.source === 'own')!.hi).toBeUndefined();
  });
});
