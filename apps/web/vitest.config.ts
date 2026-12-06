import { defineConfig } from 'vitest/config';

// Unit tests for the web app's pure logic. The browser e2e suites (e2e/*.cjs) cover
// rendering and interaction; these cover the DOM-free modules fast: input parsing (money
// correctness), routing, the fact builder, lab input gating, and the persistence layer.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
