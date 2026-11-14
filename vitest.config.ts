import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Kept apart from vite.config.ts so the dev proxy to the admin API can never
// apply to tests: tests answer every /api request from fixtures (tests/setup.ts).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    testTimeout: 15_000,
    // Cloudscape + jsdom workers are expensive on the Windows development
    // environment, and thread workers can stall before test collection. A
    // single fork is deterministic here; production builds remain unaffected.
    pool: 'forks',
    maxWorkers: 1,
    fileParallelism: false,
  },
})
