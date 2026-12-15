import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs work both locally and under the GitHub Pages sub-path.
  base: './',
  test: { include: ['tests/*.test.ts'] },
});
