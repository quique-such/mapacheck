import { type BrowserContext, type Page, test as base, expect } from '@playwright/test'

/** Cada test va con su propia IP, para no compartir el límite de peticiones. */
const ipNueva = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join('.')}`

export const test = base.extend<{ otroDispositivo: () => Promise<Page> }>({
  extraHTTPHeaders: async ({}, usar) => usar({ 'CF-Connecting-IP': ipNueva() }),
  otroDispositivo: async ({ browser, contextOptions }, usar) => {
    const abiertos: BrowserContext[] = []
    await usar(async () => {
      const contexto = await browser.newContext({ ...contextOptions, extraHTTPHeaders: { 'CF-Connecting-IP': ipNueva() } })
      abiertos.push(contexto)
      return contexto.newPage()
    })
    await Promise.all(abiertos.map((c) => c.close()))
  },
})

export { expect }

export async function abrirFicha(page: Page, nombre: string) {
  await page.getByRole('combobox', { name: 'Buscar país' }).fill(nombre)
  await page.getByRole('option', { name: nombre }).first().click()
  await expect(page.getByRole('dialog', { name: nombre })).toBeVisible()
}

export async function marcar(page: Page, nombre: string, estado = 'He estado', anos: number[] = []) {
  await abrirFicha(page, nombre)
  await page.getByRole('radio', { name: estado }).check({ force: true })
  for (const ano of anos) await page.getByLabel('Añadir año').selectOption(String(ano))
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** El mapa plano, que no se prepara hasta que se pide. */
export async function verMapa(page: Page) {
  await page.getByRole('radio', { name: 'Mapa', exact: true }).check({ force: true })
  await expect(page.locator('.mapa-dibujo')).toBeVisible()
}

export const guardado = (page: Page) => expect(page.getByText('Guardado', { exact: true })).toBeVisible()
export const lista = (page: Page) => page.getByRole('region', { name: /^(Mis países|Países)$/ })
export const pais = (page: Page, codigo: string) => page.locator(`[data-codigo="${codigo}"]`).first()
export const titulo = (page: Page) => page.getByRole('heading', { level: 1 })
export const fila = (page: Page, nombre: string) => lista(page).getByRole('button', { name: new RegExp(nombre) })
