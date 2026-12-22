import { expect, test } from './ayudas'

test('un archivo que no existe da 404 y no se queda guardado', async ({ request }) => {
  test.skip(!process.env.COMPILADA, 'solo con lo que se publica')
  for (const ruta of ['/archivos/index-viejo.css', '/archivos/mapa-viejo.js', '/no-existe.json']) {
    const r = await request.get(ruta)
    expect(r.status(), ruta).toBe(404)
    expect(r.headers()['cache-control'], ruta).toBe('no-store')
  }
})

test('las páginas y los archivos llevan sus cabeceras', async ({ request }) => {
  test.skip(!process.env.COMPILADA, 'solo con lo que se publica')
  for (const ruta of ['/', '/v/AAAAAAAAAAAAAAAAAAAAAA']) {
    const r = await request.get(ruta)
    expect(r.status(), ruta).toBe(200)
    expect(r.headers()['content-security-policy'], ruta).toContain("default-src 'none'")
    expect(r.headers()['cache-control'], ruta).not.toContain('immutable')
  }
  const hoja = /\/archivos\/[^"]+\.css/.exec(await (await request.get('/')).text())![0]
  const r = await request.get(hoja)
  expect(r.headers()['content-type']).toContain('text/css')
  expect(r.headers()['cache-control']).toContain('immutable')
})

test('el enlace para enseñar se puede previsualizar', async ({ request }) => {
  expect((await request.head('/v/AAAAAAAAAAAAAAAAAAAAAA')).status()).toBe(200)
})

test('una dirección que no existe lleva al mapa', async ({ page }) => {
  await page.goto('/lo-que-sea')
  await expect(page.getByRole('combobox', { name: 'Buscar país' })).toBeVisible()
})
