import { readFileSync } from 'node:fs'
import { expect, marcar, test } from './ayudas'

test('sin menú de compartir, la imagen se descarga', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2019])
  await page.getByRole('button', { name: 'Enseñar mi mapa' }).click()
  await expect(page.getByRole('img', { name: 'Tu mapa' })).toBeVisible()
  const descarga = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar imagen' }).click()
  const archivo = await descarga
  expect(archivo.suggestedFilename()).toBe('mapacheck.png')
  const png = readFileSync(await archivo.path())
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350])
})

test('cancelar el menú de compartir no enseña ningún error', async ({ page }) => {
  const errores: Error[] = []
  page.on('pageerror', (e) => errores.push(e))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', {
      value: async (datos: ShareData) => {
        ;(window as unknown as { compartido: string[] }).compartido = datos.files!.map((f) => `${f.name} ${f.type}`)
        throw new DOMException('Cancelado', 'AbortError')
      },
    })
  })
  await page.goto('/')
  await marcar(page, 'Italia')
  await page.getByRole('button', { name: 'Enseñar mi mapa' }).click()
  await page.getByRole('button', { name: 'Compartir imagen' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { compartido: string[] }).compartido)).toEqual(['mapacheck.png image/png'])
  await expect(page.getByRole('img', { name: 'Tu mapa' })).toBeVisible()
  await expect(page.getByText('No hay conexión')).toBeHidden()
  expect(errores).toEqual([])
})
