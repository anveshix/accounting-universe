import { describe, expect, it } from 'vitest';
import { holdDisposers, onDispose, runDisposers } from '../src/machine-dom';

/** A page that finished loading after the student moved on must not keep its cleanup (machines, timers) waiting. */
describe('holdDisposers', () => {
  it('drop() runs the held cleanup at once and keeps it away from the router', () => {
    runDisposers();
    const ran: string[] = [];
    const stale = holdDisposers(() => {
      onDispose(() => ran.push('stale'));
      return 'stale page';
    });
    expect(stale.value).toBe('stale page');
    expect(ran).toEqual([]);
    stale.drop();
    expect(ran).toEqual(['stale']);
    runDisposers();
    expect(ran).toEqual(['stale']);
  });

  it('keep() hands the cleanup to the router, which runs it on the next navigation', () => {
    runDisposers();
    const ran: string[] = [];
    const current = holdDisposers(() => {
      onDispose(() => ran.push('current'));
      return 1;
    });
    current.keep();
    expect(ran).toEqual([]);
    runDisposers();
    expect(ran).toEqual(['current']);
  });

  it('cleanup registered outside a held build still goes straight to the router', () => {
    runDisposers();
    const ran: string[] = [];
    holdDisposers(() => 0).drop();
    onDispose(() => ran.push('plain'));
    runDisposers();
    expect(ran).toEqual(['plain']);
  });
});
