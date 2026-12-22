import type { Page } from '@playwright/test'
import { expect, fila, guardado, marcar, test, titulo } from './ayudas'

const boton = (page: Page, name: string) => page.getByRole('button', { name })

/** Pone una página que hace de Google y contesta que quien entra es esa persona. */
async function google(page: Page, persona: string, respuesta: 'si' | 'no' = 'si') {
  // Playwright no intercepta las redirecciones: la ida se convierte en una página que salta a Google.
  await page.route('**/api/google/entrar', async (ruta) => {
    const respuesta = await ruta.fetch({ maxRedirects: 0 })
    const { location, ...headers } = respuesta.headers()
    await ruta.fulfill({ status: 200, headers: { ...headers, 'content-type': 'text/html' }, body: `<script>location.href = ${JSON.stringify(location)}</script>` })
  })
  await page.route('https://accounts.google.com/**', async (ruta) => {
    const ida = new URL(ruta.request().url()).searchParams
    const vuelta = new URL(ida.get('redirect_uri')!)
    vuelta.searchParams.set('state', ida.get('state')!)
    if (respuesta === 'si') vuelta.searchParams.set('code', `${persona}|${ida.get('nonce')}`)
    else vuelta.searchParams.set('error', 'access_denied')
    await ruta.fulfill({ contentType: 'text/html', body: `<script>location.href = ${JSON.stringify(vuelta.href)}</script>` })
  })
}
const nueva = () => crypto.randomUUID()

test('guardar con Google y ver el mapa en otro dispositivo sin enlace ni QR', async ({ page, otroDispositivo }) => {
  const yo = nueva()
  await google(page, yo)
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2019])
  await page.getByRole('link', { name: 'Guardar con Google' }).click()
  await expect(page.getByRole('dialog', { name: 'Tu mapa está a salvo' })).toBeVisible()
  expect(page.url()).not.toContain('google')
  await boton(page, 'Cerrar').click()
  await expect(fila(page, 'Italia')).toBeVisible()
  await expect(boton(page, 'Tu cuenta')).toBeVisible()

  const otro = await otroDispositivo()
  await google(otro, yo)
  await otro.goto('/')
  await otro.getByRole('link', { name: 'Entrar con Google' }).click()
  await expect(fila(otro, 'Italia')).toContainText('2019')
  await expect(otro.getByRole('dialog')).toHaveCount(0)
  await marcar(otro, 'Portugal')
  await guardado(otro)
  await page.reload()
  await expect(fila(page, 'Portugal')).toBeVisible()
  await expect(boton(page, 'Tu cuenta')).toBeVisible()
})

test('entrar primero y marcar después también queda en la cuenta', async ({ page, otroDispositivo }) => {
  const yo = nueva()
  await google(page, yo)
  await page.goto('/')
  await page.getByRole('link', { name: 'Entrar con Google' }).click()
  await expect(boton(page, 'Tu cuenta')).toBeVisible()
  await marcar(page, 'Japón')
  await guardado(page)
  const otro = await otroDispositivo()
  await google(otro, yo)
  await otro.goto('/')
  await otro.getByRole('link', { name: 'Entrar con Google' }).click()
  await expect(fila(otro, 'Japón')).toBeVisible()
})

for (const [eleccion, quedan] of [
  ['Juntar los dos', true],
  ['Usar el de mi cuenta', false],
] as const)
  test(`con otro mapa aquí y otro en la cuenta: ${eleccion}`, async ({ page, otroDispositivo }) => {
    const yo = nueva()
    await google(page, yo)
    await page.goto('/')
    await marcar(page, 'Italia')
    await page.getByRole('link', { name: 'Guardar con Google' }).click()
    await expect(page.getByRole('dialog', { name: 'Tu mapa está a salvo' })).toBeVisible()

    const otro = await otroDispositivo()
    await google(otro, yo)
    await otro.goto('/')
    await marcar(otro, 'Japón')
    await otro.getByRole('link', { name: 'Guardar con Google' }).click()
    await expect(otro.getByRole('dialog', { name: 'Ya tienes un mapa aquí' })).toBeVisible()
    await boton(otro, eleccion).click()
    await expect(fila(otro, 'Italia')).toBeVisible()
    await expect(fila(otro, 'Japón')).toBeVisible({ visible: quedan })
    await expect(boton(otro, 'Tu cuenta')).toBeVisible()
  })

test('salir deja este navegador en blanco y el mapa sigue en la cuenta', async ({ page }) => {
  await google(page, nueva())
  await page.goto('/')
  await marcar(page, 'Italia')
  await page.getByRole('link', { name: 'Guardar con Google' }).click()
  await boton(page, 'Cerrar').click()
  await boton(page, 'Tu cuenta').click()
  await boton(page, 'Salir en este navegador').click()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
  await page.reload()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
  await page.getByRole('link', { name: 'Entrar con Google' }).click()
  await expect(fila(page, 'Italia')).toBeVisible()
})

test('con cuenta y sin países se puede borrar todo', async ({ page }) => {
  await google(page, nueva())
  await page.goto('/')
  await expect(boton(page, 'Borrar mi mapa')).toBeHidden()
  await page.getByRole('link', { name: 'Entrar con Google' }).click()
  await boton(page, 'Borrar mi mapa').click()
  await boton(page, 'Borrar para siempre').click()
  await expect(page.getByRole('link', { name: 'Entrar con Google' })).toBeVisible()
})

test('abrir mi propio enlace en un dispositivo con mi cuenta no pregunta nada', async ({ page, otroDispositivo }) => {
  const yo = nueva()
  await google(page, yo)
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  await boton(page, 'Seguir en otro dispositivo').click()
  const enlace = await page.getByLabel('Enlace privado').inputValue()
  await boton(page, 'Cerrar').click()
  await page.getByRole('link', { name: 'Guardar con Google' }).click()
  await boton(page, 'Cerrar').click()
  const otro = await otroDispositivo()
  await google(otro, yo)
  await otro.goto('/')
  await otro.getByRole('link', { name: 'Entrar con Google' }).click()
  await expect(fila(otro, 'Italia')).toBeVisible()
  const mirado = otro.waitForResponse('**/api/abrir')
  await otro.goto(enlace)
  await mirado
  await otro.waitForTimeout(300)
  await expect(otro.getByRole('dialog')).toHaveCount(0)
  await expect(fila(otro, 'Italia')).toBeVisible()
})

test('decir que no en Google no cambia nada', async ({ page }) => {
  await google(page, nueva(), 'no')
  await page.goto('/')
  await marcar(page, 'Italia')
  await page.getByRole('link', { name: 'Guardar con Google' }).click()
  await expect(fila(page, 'Italia')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Guardar con Google' })).toBeVisible()
})

test('si Google falla, se dice y el mapa sigue', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await page.goto('/api/google/vuelta?state=x&code=y')
  await expect(page.getByRole('dialog', { name: 'No se ha podido entrar con Google' })).toBeVisible()
  await boton(page, 'Cerrar').click()
  await expect(fila(page, 'Italia')).toBeVisible()
})

test('la página de privacidad se puede leer', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Privacidad' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacidad')
  await page.getByRole('link', { name: 'Volver al mapa' }).click()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
})
