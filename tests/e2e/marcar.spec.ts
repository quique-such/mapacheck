import { abrirFicha, expect, fila, guardado, lista, marcar, pais, test, titulo, verMapa } from './ayudas'

test('marcar un país, recargar y quitarlo', async ({ page }) => {
  await page.goto('/')
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
  await marcar(page, 'Italia', 'He estado', [2019])
  await expect(titulo(page)).toContainText('1 país')
  await expect(page.getByText('1 de 44')).toBeVisible()
  const suya = fila(page, 'Italia')
  await expect(suya).toContainText('2019')
  // Las banderas no se descargan hasta que se ven.
  await suya.scrollIntoViewIfNeeded()
  await expect.poll(() => suya.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await verMapa(page)
  await expect(pais(page, 'IT')).toHaveAttribute('data-estado', 'visitado')
  await guardado(page)

  await page.reload()
  await expect(titulo(page)).toContainText('1 país')
  await suya.click()
  await page.getByRole('button', { name: 'Quitar del mapa' }).click()
  await expect(suya).toBeHidden()
  await expect(titulo(page)).toHaveText('¿Dónde has estado?')
})

test('los tres estados se distinguen en el listado y «quiero ir» no suma', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Portugal', 'He vivido')
  await marcar(page, 'Japón', 'Quiero ir')
  await expect(fila(page, 'Portugal')).toContainText('He vivido')
  await expect(fila(page, 'Japón')).toContainText('Quiero ir')
  await expect(titulo(page)).toHaveText('1 país en 1 continente')
  await abrirFicha(page, 'Japón')
  await expect(page.getByLabel('Añadir año')).toBeHidden()
})

test('un territorio va en «Otros destinos» y no suma como país', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Groenlandia')
  await expect(lista(page).getByRole('heading', { name: 'Otros destinos' })).toBeVisible()
  await expect(titulo(page)).not.toContainText('país')
  await expect(page.getByText('0 de 23')).toBeVisible()
})

test('tocar un país en el mapa abre su ficha', async ({ page }) => {
  await page.goto('/')
  await verMapa(page)
  const caja = (await pais(page, 'BR').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Brasil' })).toBeVisible()
})

test('tocar el punto del Vaticano no abre Italia', async ({ page }) => {
  await page.goto('/')
  await verMapa(page)
  const caja = (await page.locator('circle[data-punto="VA"]').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Ciudad del Vaticano' })).toBeVisible()
})

test('se puede añadir y quitar un año', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Francia', 'He estado', [2021, 2018])
  const suya = fila(page, 'Francia')
  await expect(suya).toContainText('2018, 2021')
  await suya.click()
  await page.getByRole('button', { name: 'Quitar 2018' }).click()
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(suya).toContainText('2021')
  await expect(suya).not.toContainText('2018')
})

test('la página no se desborda a lo ancho', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'República Democrática del Congo', 'He estado', [2001, 2004, 2008, 2012, 2016, 2020])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('el globo gira hasta el país buscado, y al tocarlo se abre su ficha', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.globo')).toBeVisible()
  await marcar(page, 'Brasil')
  const caja = (await page.locator('.globo').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Brasil' })).toBeVisible()
})

test('el globo se gira arrastrando, sin abrir ninguna ficha', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Brasil')
  const caja = (await page.locator('.globo').boundingBox())!
  const [x, y] = [caja.x + caja.width / 2, caja.y + caja.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 120, y, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.mouse.click(x, y)
  await expect(page.getByRole('dialog', { name: 'Brasil' })).toBeHidden()
})

test('en el globo también se pueden tocar los países pequeños', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Malta')
  const caja = (await page.locator('.globo').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Malta' })).toBeVisible()
})

test('el pasaporte pone un sello por viaje', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Tu pasaporte' })).toBeHidden()
  await marcar(page, 'Italia', 'He estado', [2019, 2025])
  const pasaporte = page.getByRole('region', { name: 'Tu pasaporte' })
  await expect(pasaporte.getByRole('listitem')).toHaveText(['Italia 2025', 'Italia 2019'])
  await expect(pasaporte).toContainText('El último viaje, Italia en 2025')
})

test('no se pisa nada en ningún ancho', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Italia', 'He estado', [2019])
  for (const ancho of [360, 700, 900, 1000, 1180, 1210, 1440]) {
    await page.setViewportSize({ width: ancho, height: 800 })
    const pisados = await page.evaluate(() => {
      const cajas = ['.modos', '.tiempo', '.panel', '.zona', '.cabecera', '.pasaporte'].map((s) => [s, document.querySelector(s)!.getBoundingClientRect()] as const)
      return cajas.flatMap(([a, x], i) =>
        cajas.slice(i + 1).flatMap(([b, y]) => (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1 ? [`${a} y ${b}`] : [])),
      )
    })
    expect(pisados, `a ${ancho} px`).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `a ${ancho} px`).toBeLessThanOrEqual(0)
  }
})

test('tocar el globo con el dedo abre la ficha, y se queda abierta', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'solo en pantallas táctiles')
  await page.goto('/')
  await marcar(page, 'Brasil')
  const caja = (await page.locator('.globo').boundingBox())!
  await page.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await page.waitForTimeout(400)
  await expect(page.getByRole('dialog', { name: 'Brasil' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'He estado' })).toBeChecked()
})

test('con solo «Quiero ir» también se puede enseñar el mapa', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Japón', 'Quiero ir')
  await page.getByRole('button', { name: 'Enseñar mi mapa' }).click()
  await expect(page.getByRole('img', { name: 'Tu mapa' })).toBeVisible()
})

test('al pasar el ratón se ven el nombre y la bandera', async ({ page, isMobile }) => {
  test.skip(isMobile, 'solo con ratón')
  await page.goto('/')
  await marcar(page, 'Brasil')
  const rotulo = page.locator('.rotulo')
  await expect(rotulo).toBeHidden()
  for (const vista of ['Globo', 'Mapa']) {
    await page.getByRole('radio', { name: vista, exact: true }).check({ force: true })
    await expect(page.locator(vista === 'Globo' ? '.globo' : '.mapa-dibujo')).toBeVisible()
    const caja = vista === 'Globo' ? (await page.locator('.globo').boundingBox())! : (await pais(page, 'BR').boundingBox())!
    await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2, { steps: 3 })
    await expect(rotulo).toHaveText('Brasil')
    await expect(rotulo.locator('img')).toHaveAttribute('src', /br/)
    await page.mouse.move(5, 5)
    await expect(rotulo).toBeHidden()
  }
  await page.getByRole('radio', { name: 'Continentes' }).check({ force: true })
  const caja = (await page.locator('path[data-continente="sudamerica"]').boundingBox())!
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 3, { steps: 3 })
  await expect(rotulo).toContainText('América del Sur')
  await expect(rotulo).toContainText('1 de 12')
})

test('el globo se amplía lo bastante para tocar un país pequeño por su forma', async ({ page }) => {
  await page.goto('/')
  await marcar(page, 'Liechtenstein')
  const acercar = page.getByRole('button', { name: 'Acercar' })
  const detalle = page.waitForResponse('**/mapa.json')
  while (await acercar.isEnabled()) await acercar.click()
  await detalle
  await page.waitForTimeout(300)
  const caja = (await page.locator('.globo').boundingBox())!
  const [x, y] = [caja.x + caja.width / 2, caja.y + caja.height / 2]
  // Mide decenas de píxeles: a 12 del centro sigue siendo él.
  for (const [dx, dy] of [[0, 0], [0, 12], [0, -12]] as const) {
    await page.mouse.click(x + dx, y + dy)
    await expect(page.getByRole('dialog', { name: 'Liechtenstein' })).toBeVisible()
    await page.getByRole('button', { name: 'Listo' }).click()
  }
})

test('con el globo ampliado, buscar un país del norte lo deja en el centro', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.globo')).toBeVisible()
  const acercar = page.getByRole('button', { name: 'Acercar' })
  while (await acercar.isEnabled()) await acercar.click()
  await marcar(page, 'Islandia')
  const caja = (await page.locator('.globo').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Islandia' })).toBeVisible()
})

test('el cartel del ratón dice siempre lo que hay debajo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'solo con ratón')
  await page.goto('/')
  await marcar(page, 'Alemania', 'He estado', [2015])
  await marcar(page, 'Francia', 'He estado', [2020])
  await page.getByRole('combobox', { name: 'Buscar país' }).fill('Alemania')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Listo' }).click()
  const rotulo = page.locator('.rotulo')
  const caja = (await page.locator('.globo').boundingBox())!
  const [x, y] = [caja.x + caja.width / 2 + 60, caja.y + caja.height / 2]
  await page.mouse.move(x, y, { steps: 3 })
  await expect(rotulo).toBeVisible()
  const antes = await rotulo.textContent()
  // Se amplía desde el centro, sin mover el ratón: debajo queda otro país.
  await page.keyboard.down('Control')
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -60)
  await page.keyboard.up('Control')
  await expect(rotulo).not.toHaveText(antes!)
  const ahora = (await rotulo.textContent())!
  await page.mouse.click(x, y)
  await expect(page.getByRole('dialog', { name: ahora })).toBeVisible()
  await page.getByRole('button', { name: 'Listo' }).click()

  await page.getByRole('radio', { name: 'Continentes' }).check({ force: true })
  const europa = (await page.locator('path[data-continente="europa"]').boundingBox())!
  await page.mouse.move(europa.x + europa.width * 0.7, europa.y + europa.height * 0.4, { steps: 3 })
  await expect(rotulo).toContainText('Europa2 de 44')
  await page.getByRole('slider', { name: 'Línea de tiempo' }).fill('2016')
  await expect(rotulo).toContainText('Europa1 de 44')
})

test('si se busca un país antes de que cargue el globo, al cargar gira hasta él', async ({ page }) => {
  let soltar = () => {}
  const espera = new Promise<void>((r) => (soltar = r))
  await page.route('**/mapa-ligero.json', async (ruta) => {
    await espera
    await ruta.continue()
  })
  await page.goto('/')
  await marcar(page, 'Brasil')
  await expect(page.locator('.globo')).toHaveCount(0)
  soltar()
  await expect(page.locator('.globo')).toBeVisible()
  const caja = (await page.locator('.globo').boundingBox())!
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2)
  await expect(page.getByRole('dialog', { name: 'Brasil' })).toBeVisible()
})
