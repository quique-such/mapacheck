import type { Page } from '@playwright/test'
import { expect, fila, guardado, lista, marcar, test, titulo } from './ayudas'

const boton = (page: Page, name: string) => page.getByRole('button', { name })

async function enlacePrivado(page: Page): Promise<string> {
  await boton(page, 'Seguir en otro dispositivo').click()
  const enlace = await page.getByLabel('Enlace privado').inputValue()
  await expect(page.getByRole('dialog').getByRole('img', { name: 'Código QR' })).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText(
    'Quien tenga este enlace puede cambiar tu mapa. Guárdalo: es la única forma de recuperarlo',
  )
  await boton(page, 'Cerrar').click()
  return enlace
}

/** Abre el enlace en un dispositivo sin mapa y acepta. */
async function abrir(page: Page, enlace: string) {
  await page.goto(enlace)
  await boton(page, 'Abrir este mapa').click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

const volver = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

test('el enlace privado lleva el mapa a otro dispositivo y los dos se mantienen al día', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await expect(boton(page, 'Seguir en otro dispositivo')).toBeHidden()
  await marcar(page, 'Italia', 'He estado', [2019])
  await guardado(page)
  const enlace = await enlacePrivado(page)
  expect(enlace).toMatch(/\/#clave=[\w-]{22}$/)

  const otro = await otroDispositivo()
  await abrir(otro, enlace)
  await expect(fila(otro, 'Italia')).toContainText('2019')
  expect(otro.url()).not.toContain('clave')
  await marcar(otro, 'Portugal')
  await guardado(otro)
  await volver(page)
  await expect(fila(page, 'Portugal')).toBeVisible()

  await otro.goto(enlace)
  await expect(fila(otro, 'Portugal')).toBeVisible()
  await expect(otro.getByRole('dialog')).toBeHidden()
})

for (const [eleccion, quedan] of [
  ['Juntar los dos', true],
  ['Usar el del enlace', false],
] as const)
  test(`con otro mapa en este dispositivo: ${eleccion}`, async ({ page, otroDispositivo }) => {
    await page.goto('/')
    await marcar(page, 'Italia')
    await guardado(page)
    const enlace = await enlacePrivado(page)

    const otro = await otroDispositivo()
    await otro.goto('/')
    await marcar(otro, 'Japón')
    await guardado(otro)
    const anterior = await enlacePrivado(otro)
    await otro.goto(enlace)
    const pregunta = otro.getByRole('dialog', { name: 'Ya tienes un mapa aquí' })
    await expect(pregunta.getByLabel('Enlace privado')).toHaveValue(anterior)
    await boton(otro, eleccion).click()
    await expect(fila(otro, 'Italia')).toBeVisible()
    await expect(fila(otro, 'Japón')).toBeVisible({ visible: quedan })

    // El mapa anterior sigue existiendo.
    const tercero = await otroDispositivo()
    await abrir(tercero, anterior)
    await expect(fila(tercero, 'Japón')).toBeVisible()
    await expect(fila(tercero, 'Italia')).toBeHidden()
  })

test('cancelar deja el mapa como estaba', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  const enlace = await enlacePrivado(page)
  const otro = await otroDispositivo()
  await otro.goto('/')
  await marcar(otro, 'Japón')
  await guardado(otro)
  await otro.goto(enlace)
  await boton(otro, 'Dejarlo como está').click()
  await expect(fila(otro, 'Japón')).toBeVisible()
  await expect(fila(otro, 'Italia')).toBeHidden()
})

test('un enlace cortado avisa y no toca el mapa', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Japón')
  await guardado(page)
  for (const clave of ['abc', 'A'.repeat(22)]) {
    await page.goto(`/#clave=${clave}`)
    await expect(page.getByRole('dialog')).toContainText('Este enlace no es válido')
    await boton(page, 'Cerrar').click()
    await expect(fila(page, 'Japón')).toBeVisible()
  }
  await page.reload()
  await expect(fila(page, 'Japón')).toBeVisible()
})

test('el enlace público enseña el mapa sin dejar cambiarlo', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2019])
  await guardado(page)
  await boton(page, 'Enseñar mi mapa').click()
  await boton(page, 'Crear enlace').click()
  const enlace = await page.getByLabel('Enlace para enseñar').inputValue()
  expect(enlace).toMatch(/\/v\/[\w-]{22}$/)

  const otro = await otroDispositivo()
  await otro.goto('/')
  await marcar(otro, 'Japón')
  await guardado(otro)
  await otro.goto(enlace)
  await expect(lista(otro).getByText('Italia')).toBeVisible()
  await expect(lista(otro).getByRole('button')).toHaveCount(0)
  await expect(otro.getByRole('combobox')).toHaveCount(0)
  await expect(otro.getByRole('heading', { name: 'Pasaporte', exact: true })).toBeVisible()
  await expect(otro.getByText(/tu pasaporte|mis países/i)).toHaveCount(0)
  await otro.getByRole('link', { name: 'Hacer mi mapa' }).click()
  await expect(fila(otro, 'Japón')).toBeVisible()
  await expect(fila(otro, 'Italia')).toBeHidden()

  await boton(page, 'Desactivar enlace').click()
  await expect(boton(page, 'Crear enlace')).toBeVisible()
  await otro.goto(enlace)
  await expect(otro.getByText('Este mapa ya no está disponible')).toBeVisible()
})

test('borrar pide confirmación, y el otro dispositivo se entera', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  const otro = await otroDispositivo()
  await abrir(otro, await enlacePrivado(page))
  await expect(fila(otro, 'Italia')).toBeVisible()

  await boton(page, 'Borrar mi mapa').click()
  await boton(page, 'Cancelar').click()
  await expect(fila(page, 'Italia')).toBeVisible()
  await boton(page, 'Borrar mi mapa').click()
  await boton(page, 'Borrar para siempre').click()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
  await page.reload()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')

  await volver(otro)
  await expect(otro.getByRole('dialog', { name: 'Este mapa se borró' })).toBeVisible()
  await boton(otro, 'Empezar de cero').click()
  await expect(titulo(otro)).toHaveText('¿Dónde has estado?')
  await marcar(otro, 'Portugal')
  await guardado(otro)
})

test('un enlace ajeno no te mete en el mapa de otro sin avisar', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  const enlace = await enlacePrivado(page)
  const otro = await otroDispositivo()
  await otro.goto(enlace)
  await expect(otro.getByRole('dialog', { name: '¿Abrir este mapa?' })).toContainText('puede verlo y cambiarlo')
  expect(otro.url()).not.toContain('clave')
  await boton(otro, 'Hacer el mío').click()
  await marcar(otro, 'Portugal')
  await guardado(otro)
  await volver(page)
  await expect(fila(page, 'Italia')).toBeVisible()
  await expect(fila(page, 'Portugal')).toBeHidden()
})

test('si no se sabe si aquí había un mapa, no se sustituye', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  const enlace = await enlacePrivado(page)
  const otro = await otroDispositivo()
  await otro.goto('/')
  await marcar(otro, 'Japón')
  await guardado(otro)
  // Safari vacía lo guardado, pero la cookie sigue; y justo entonces falla la red.
  await otro.goto('about:blank')
  await otro.route('**/api/mapa', (r) => r.abort())
  await otro.addInitScript(() => sessionStorage.getItem('vaciado') ?? (localStorage.clear(), sessionStorage.setItem('vaciado', '1')))
  await otro.goto(enlace)
  await expect(otro.getByRole('dialog', { name: 'Sin conexión' })).toBeVisible()
  await otro.unroute('**/api/mapa')
  await boton(otro, 'Volver a intentar').click()
  await expect(otro.getByRole('dialog', { name: 'Ya tienes un mapa aquí' })).toBeVisible()
  await expect(fila(otro, 'Japón')).toBeVisible()
})

test('abrir otro enlace cuando el mapa de aquí se borró no deja el aviso encima', async ({ page, otroDispositivo }) => {
  await page.goto('/')
  await marcar(page, 'Italia')
  await guardado(page)
  const enlace = await enlacePrivado(page)
  const otro = await otroDispositivo()
  await otro.goto('/')
  await marcar(otro, 'Japón')
  await guardado(otro)
  const tercero = await otroDispositivo()
  await abrir(tercero, await enlacePrivado(otro))
  await boton(tercero, 'Borrar mi mapa').click()
  await boton(tercero, 'Borrar para siempre').click()
  await expect(titulo(tercero)).toHaveText('¿Dónde has estado?')

  await otro.goto('about:blank')
  await otro.goto(enlace)
  await boton(otro, 'Abrir este mapa').click()
  await expect(fila(otro, 'Italia')).toBeVisible()
  await expect(otro.getByRole('dialog')).toHaveCount(0)
  await expect(fila(otro, 'Japón')).toBeHidden()
})
