import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'node', environment: 'node', globals: true, include: ['tests/{comun,web}/**/*.test.ts'] } },
      {
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: './wrangler.jsonc' },
            miniflare: { bindings: { MIGRACIONES: await readD1Migrations('./migrations'), GOOGLE_ID: 'mapacheck-prueba', GOOGLE_SECRETO: 'secreto-de-prueba' } },
          })),
        ],
        test: { name: 'worker', globals: true, include: ['tests/worker/**/*.test.ts'] },
      },
    ],
  },
})
