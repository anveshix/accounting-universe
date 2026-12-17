import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/skills';
import { ALL_GENERATORS } from '../src/questions';

describe('the skill index', () => {
  it('matches the generators it was written from, in order', () => {
    // `src/skills.ts` is a build-time copy of what the generators publish; if a generator is added, renamed or retyped,
    // this fails and the copy is regenerated (`npx vite-node genskills`) instead of drifting.
    expect(SKILLS).toEqual(ALL_GENERATORS.map(g => ({ skill: g.skill, clause: g.clause, title: g.title, typology: g.typology })));
  });
});
