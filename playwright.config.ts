import { defineConfig } from '@playwright/test'

// Con COMPILADA=1 se prueba lo que se publica, con sus cabeceras de seguridad.
const compilada = Boolean(process.env.COMPILADA)
const PUERTO = compilada ? 5198 : 5199

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 6,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: 'line',
  use: { baseURL: `http://localhost:${PUERTO}`, locale: 'es-ES', trace: 'retain-on-failure' },
  projects: [
    { name: 'ordenador', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'movil', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: compilada
      ? `npm run build && npm run bd:local && npm run preview -- --port ${PUERTO} --strictPort`
      : `npm run dev -- --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
