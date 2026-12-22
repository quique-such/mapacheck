import { expect, fila, marcar, pais, test, titulo, verMapa } from './ayudas'


test('la línea de tiempo enseña los países hasta el año elegido', async ({ page }) => {
  await page.goto('/')
  const linea = page.getByRole('slider', { name: 'Línea de tiempo' })
  await marcar(page, 'Portugal')
  await expect(linea).toBeHidden()
  await marcar(page, 'Italia', 'He estado', [2019])
  await marcar(page, 'Japón', 'He estado', [2024])
  await expect(titulo(page)).toContainText('3 países')
  await expect(page.getByText('1 país sin año')).toBeVisible()
  await verMapa(page)

  await linea.fill('2020')
  await expect(titulo(page)).toContainText('1 país en')
  await expect(pais(page, 'IT')).toHaveAttribute('data-estado', 'visitado')
  await expect(pais(page, 'JP')).toHaveAttribute('data-estado', 'nada')
  await expect(fila(page, 'Japón')).toBeVisible()

  await page.getByRole('button', { name: 'Ver todo' }).click()
  await expect(titulo(page)).toContainText('3 países')
})

test('quitar el país del primer año no descuadra el mapa y la línea', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2015])
  await marcar(page, 'Japón', 'He estado', [2020])
  await verMapa(page)
  const linea = page.getByRole('slider', { name: 'Línea de tiempo' })
  await linea.fill('2016')
  await fila(page, 'Italia').click()
  await page.getByRole('button', { name: 'Quitar del mapa' }).click()
  await expect(linea).toHaveValue('2020')
  await expect(titulo(page)).toContainText('1 país en')
  await expect(pais(page, 'JP')).toHaveAttribute('data-estado', 'visitado')
})

test('reproducir va del primer año al actual, y se puede pausar', async ({ page }) => {
  const actual = new Date().getFullYear()
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [actual - 3])
  const linea = page.getByRole('slider', { name: 'Línea de tiempo' })
  await page.getByRole('button', { name: 'Reproducir año a año' }).click()
  await expect(linea).toHaveValue(String(actual - 3))
  await page.getByRole('button', { name: 'Pausar' }).click()
  const parado = await linea.inputValue()
  await page.waitForTimeout(900)
  await expect(linea).toHaveValue(parado)
  await page.getByRole('button', { name: 'Reproducir año a año' }).click()
  await expect(linea).toHaveValue(String(actual))
  await expect(page.getByRole('button', { name: 'Reproducir año a año' })).toBeVisible()
})

test('la vista de continentes colorea el continente entero', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Japón')
  await page.getByRole('radio', { name: 'Continentes' }).check({ force: true })
  await expect(pais(page, 'CN')).toHaveAttribute('data-estado', 'continente')
  await expect(pais(page, 'GL')).toHaveAttribute('data-estado', 'nada')
  await marcar(page, 'México')
  await expect(pais(page, 'GL')).toHaveAttribute('data-estado', 'continente')
})
