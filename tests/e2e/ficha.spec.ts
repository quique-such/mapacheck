import { abrirFicha, expect, fila, marcar, test } from './ayudas'

test('un año que llega de otra pestaña con la ficha abierta no se pierde', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2019])
  await fila(page, 'Italia').click()
  await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem('mapacheck')!)
    datos.marcas.IT = { ...datos.marcas.IT, anos: [2019, 2022], cambiado: datos.marcas.IT.cambiado + 1 }
    datos.pendientes = ['IT']
    localStorage.setItem('mapacheck', JSON.stringify(datos))
    window.dispatchEvent(new StorageEvent('storage'))
  })
  await expect(page.getByRole('button', { name: 'Quitar 2022' })).toBeVisible()
  await page.getByLabel('Añadir año').selectOption('2024')
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(fila(page, 'Italia')).toContainText('2019, 2022, 2024')
})

test('pasar por «Quiero ir» y volver no borra los años', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Francia', 'He estado', [2018, 2021])
  await abrirFicha(page, 'Francia')
  await page.getByRole('radio', { name: 'He estado' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Quiero ir' })).toBeChecked()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(fila(page, 'Francia')).toContainText('2018, 2021')
})

test('recorrer los años con el teclado solo guarda el último', async ({ page }) => {
  await page.goto('/')
  await abrirFicha(page, 'Italia')
  // En Windows, un selector cerrado cambia con cada tecla. Aquí se imita.
  await page.getByLabel('Añadir año').evaluate((nodo: HTMLSelectElement) => {
    nodo.focus()
    for (const ano of ['2026', '1999', '2019']) {
      nodo.dispatchEvent(new KeyboardEvent('keydown', { key: ano.at(-1)!, bubbles: true }))
      nodo.value = ano
      nodo.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await expect(page.getByRole('button', { name: /^Quitar \d/ })).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: /^Quitar \d/ })).toHaveCount(1)
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(fila(page, 'Italia')).toContainText('2019')
})

test('donde se ha vivido se dice desde cuándo y hasta cuándo, no los años uno a uno', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'España', 'He vivido')
  await expect(fila(page, 'España')).toContainText('He vivido')
  await abrirFicha(page, 'España')
  await page.getByLabel('Desde').selectOption({ label: 'Toda la vida' })
  await expect(page.getByRole('dialog')).toContainText('He vivido toda la vida')
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(fila(page, 'España')).toContainText('He vivido toda la vida')

  await marcar(page, 'Italia', 'He vivido')
  await abrirFicha(page, 'Italia')
  await page.getByLabel('Desde').selectOption('2019')
  await page.getByLabel('Hasta').selectOption('2022')
  await expect(page.getByLabel('Hasta').locator('option[value="2018"]')).toHaveCount(0)
  await page.getByLabel('Añadir año').selectOption('2015')
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(fila(page, 'Italia')).toContainText('He vivido 2019–2022, 3 años. Viajes: 2015')
  await expect(page.getByRole('region', { name: 'Tu pasaporte' }).getByRole('listitem')).toHaveText(['Italia 2019–2022', 'Italia 2015'])
  await page.reload()
  await expect(fila(page, 'Italia')).toContainText('2019–2022')

  // Pasar por otro estado y volver no lo pierde.
  await fila(page, 'Italia').click()
  await page.getByRole('radio', { name: 'He estado' }).check({ force: true })
  await expect(page.getByLabel('Desde')).toBeHidden()
  await page.getByRole('radio', { name: 'He vivido' }).check({ force: true })
  await expect(page.getByLabel('Desde')).toHaveValue('2019')
})

test('los desplegables de la estancia no se rehacen al guardarse, y con teclado no se pierde «Hasta»', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Italia', 'He vivido')
  await abrirFicha(page, 'Italia')
  const [desde, hasta] = [page.getByLabel('Desde'), page.getByLabel('Hasta')]
  await hasta.selectOption('2022')
  for (const s of [desde, hasta]) await s.evaluate((nodo) => nodo.children[1]!.setAttribute('data-mismo', ''))
  // Al segundo se guarda en el servidor y la ficha recibe el aviso.
  await page.waitForTimeout(1500)
  for (const s of [desde, hasta]) await expect(s.locator('[data-mismo]')).toHaveCount(1)

  await desde.evaluate((nodo: HTMLSelectElement) => {
    nodo.focus()
    for (const ano of ['2026', '2025', '2019']) {
      nodo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      nodo.value = ano
      nodo.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await page.keyboard.press('Tab')
  await expect(page.getByRole('dialog')).toContainText('He vivido 2019–2022')
  await expect(hasta).toHaveValue('2022')
})
