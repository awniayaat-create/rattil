import { defineConfig } from 'vitest/config';

// Unit tests cover the framework-free domain layer (src/core) and data mappers.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
