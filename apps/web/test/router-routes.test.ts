import { describe, expect, it } from 'vitest';
import { parseHash } from '../src/router';
import { hashFor, NAV, resolve } from '../src/routes';

/** Routing is pure data (routes.ts) plus a thin hash reader (router.ts). These lock the contract the UI depends on. */
describe('routes.resolve', () => {
  it('empty path is the home route', () => {
    const r = resolve([]);
    expect(r.id).toBe('home');
    expect(r.nav).toBe('Home');
    expect(r.rest).toEqual([]);
  });

  it('known routes resolve to their nav section and rest', () => {
    const classXI = resolve(['class', 'XI']);
    expect(classXI.id).toBe('class');
    expect(classXI.nav).toBe('Learn');
    expect(classXI.rest).toEqual(['XI']);

    const lab = resolve(['lab', 'depreciation']);
    expect(lab.id).toBe('lab');
    expect(lab.nav).toBe('Explore');
    expect(lab.rest).toEqual(['depreciation']);

    const progress = resolve(['progress']);
    expect(progress.id).toBe('progress');
    expect(progress.nav).toBe('My progress');
  });

  it('structurally invalid paths become notfound (but keep the header highlight where it applies)', () => {
    expect(resolve(['class', 'X']).id).toBe('notfound'); // only XI / XII
    expect(resolve(['lab']).id).toBe('notfound'); // lab needs an id
    expect(resolve(['paper', 'XII', 'I']).id).toBe('notfound'); // paper needs a seed
    expect(resolve(['paper', 'XII', 'I', '123']).id).toBe('paper');
    expect(resolve(['study', 'not a topic']).id).toBe('notfound');
    expect(resolve(['unknown']).id).toBe('notfound');
    expect(resolve(['unknown']).nav).toBeNull();
  });

  it('weak-topic practice resolves under Challenge, alone or focused on one topic', () => {
    expect(resolve(['weak'])).toEqual({ id: 'weak', nav: 'Challenge', rest: [] });
    expect(resolve(['weak', 'XI.2.depreciation']).rest).toEqual(['XI.2.depreciation']);
    expect(resolve(['weak', 'not a topic']).id).toBe('notfound');
    expect(resolve(['weak', 'XI.2.depreciation', 'extra']).id).toBe('notfound');
  });

  it('the homework checker resolves under Challenge, with its trial-balance tab', () => {
    expect(resolve(['check'])).toEqual({ id: 'check', nav: 'Challenge', rest: [] });
    expect(resolve(['check', 'tb']).rest).toEqual(['tb']);
    expect(resolve(['check', 'other']).id).toBe('notfound');
    expect(resolve(['check', 'tb', 'extra']).id).toBe('notfound');
  });

  it('the chapter studio resolves under Learn: list, class switch, map, quiz and exit ticket', () => {
    expect(resolve(['chapter'])).toEqual({ id: 'chapter', nav: 'Learn', rest: [] });
    expect(resolve(['chapter', 'XII']).rest).toEqual(['XII']);
    expect(resolve(['chapter', 'xii04']).rest).toEqual(['xii04']);
    expect(resolve(['chapter', 'xi01', 'quiz']).rest).toEqual(['xi01', 'quiz']);
    expect(resolve(['chapter', 'xi01', 'ticket']).id).toBe('chapter');
    expect(resolve(['chapter', 'xi01', 'other']).id).toBe('notfound');
    expect(resolve(['chapter', 'XII', 'quiz']).id).toBe('notfound');
    expect(resolve(['chapter', 'bad']).id).toBe('notfound');
    expect(resolve(['chapter', 'xi01', 'quiz', 'x']).id).toBe('notfound');
  });

  it('the past adjustments simulator resolves under Explore, with its board-practice tab', () => {
    expect(resolve(['adjust'])).toEqual({ id: 'adjust', nav: 'Explore', rest: [] });
    expect(resolve(['adjust', 'practice']).rest).toEqual(['practice']);
    expect(resolve(['adjust', 'other']).id).toBe('notfound');
    expect(resolve(['adjust', 'practice', 'extra']).id).toBe('notfound');
  });

  it('NAV is non-empty and every entry has a hash', () => {
    expect(NAV.length).toBeGreaterThan(0);
    for (const n of NAV) expect(n.hash.startsWith('#/')).toBe(true);
  });
});

describe('hashFor', () => {
  it('joins and encodes segments', () => {
    expect(hashFor('class', 'XI')).toBe('#/class/XI');
    expect(hashFor('lab', 'a b')).toBe('#/lab/a%20b');
  });
});

describe('router.parseHash', () => {
  // parseHash reads location.hash; stub it so the pure function can be tested without a browser.
  const stub = (hash: string) => {
    (globalThis as { location?: unknown }).location = { hash };
  };

  it('splits and decodes the hash into path segments', () => {
    stub('#/class/XI');
    expect(parseHash().path).toEqual(['class', 'XI']);
    stub('#/lab/depreciation');
    expect(parseHash().path).toEqual(['lab', 'depreciation']);
    stub('#/paper/XII/I/12345');
    expect(parseHash().path).toEqual(['paper', 'XII', 'I', '12345']);
    stub('#/');
    expect(parseHash().path).toEqual([]);
    stub('#/study/XI.2.journal');
    expect(parseHash().path).toEqual(['study', 'XI.2.journal']);
  });
});
