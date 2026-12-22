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
