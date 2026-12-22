import { juntarMapas, unirCambios, validarMarcas } from '../../src/comun/marcas'
import { m, vivido } from '../ayudas'

const HOY = Date.UTC(2026, 11, 22)

test('gana el cambio más reciente, también si es quitar', () => {
  expect(unirCambios({ IT: m('visitado', [], 1) }, { IT: m('quitado', [], 2) }).IT?.estado).toBe('quitado')
})

test('unir da lo mismo en los dos órdenes, incluso con empate', () => {
  const a = { IT: m('visitado', [2019], 5) }
  const b = { IT: m('vivido', [], 5), FR: m('visitado', [], 1) }
  expect(unirCambios(a, b)).toEqual(unirCambios(b, a))
  expect(Object.keys(unirCambios(a, b)).sort()).toEqual(['FR', 'IT'])
})

test('juntar no pierde nada', () => {
  const r = juntarMapas(
    { IT: m('quiero', [], 9), FR: m('quitado', [], 9), PT: m('vivido', [2020], 1) },
    { IT: m('visitado', [2019], 1), FR: m('visitado', [], 1), PT: m('visitado', [2018], 9) },
    10,
  )
  expect(r).toEqual({ IT: m('visitado', [2019], 10), FR: m('visitado', [], 10), PT: m('vivido', [2018, 2020], 10) })
})

test('juntar no pierde años por muchos que haya', () => {
  const pares = Array.from({ length: 60 }, (_, i) => 1900 + i * 2)
  const impares = pares.map((a) => a + 1)
  const r = juntarMapas({ IT: m('visitado', pares) }, { IT: m('visitado', impares) }, HOY)
  expect(r.IT?.anos).toHaveLength(120)
  expect(validarMarcas(r, HOY)).toEqual(r)
})

test('juntar no cambia la fecha de lo que ya estaba igual en el mapa del enlace', () => {
  const r = juntarMapas({ IT: m('visitado', [2019], 3), FR: m('visitado', [], 4) }, { JP: m('visitado', [], 1), FR: m('quiero', [], 9) }, 10)
  expect(r).toEqual({ IT: m('visitado', [2019], 3), FR: m('visitado', [], 4), JP: m('visitado', [], 10) })
})

test.each([
  { ZZ: m('visitado') },
  { IT: m('otro') },
  { IT: m('visitado', [1899]) },
  { IT: m('visitado', [2019.5]) },
  { IT: m('quiero', [2019]) },
  { IT: { estado: 'visitado' } },
  { IT: m('visitado', [], -1) },
  [],
  null,
  'x',
])('rechaza %j', (x) => {
  expect(validarMarcas(x, HOY)).toBeNull()
})

test('limpia años repetidos y desordenados, y recorta fechas futuras', () => {
  const r = validarMarcas({ IT: m('visitado', [2025, 2019, 2025], 9e15) }, HOY)
  expect(r).toEqual({ IT: m('visitado', [2019, 2025], HOY) })
})

test('quita los años que aún no han llegado, sin rechazar lo demás', () => {
  const marcas = { NZ: m('visitado', [2020, 2027]) }
  expect(validarMarcas(marcas, Date.UTC(2026, 11, 31, 9))).toEqual({ NZ: m('visitado', [2020]) })
  // En Nochevieja ya es año nuevo en algún sitio.
  expect(validarMarcas(marcas, Date.UTC(2026, 11, 31, 11))).toEqual(marcas)
})

test('descarta campos que no conoce', () => {
  const r = validarMarcas({ IT: { ...m('visitado'), nota: 'hola' } }, HOY)
  expect(r).toEqual({ IT: m('visitado') })
})

test('la estancia se valida y solo se guarda donde se ha vivido', () => {
  const bien = { ES: vivido({ desde: 'siempre', hasta: null }), IT: vivido({ desde: 2020, hasta: 2022 }), FR: vivido({ desde: null, hasta: 2015 }) }
  expect(validarMarcas(bien, HOY)).toEqual(bien)
  expect(validarMarcas({ IT: { ...m('visitado'), estancia: { desde: 2020, hasta: null } } }, HOY)).toEqual({ IT: m('visitado') })
  // Años imposibles: se quitan, sin rechazar lo demás.
  expect(validarMarcas({ IT: vivido({ desde: 2020, hasta: 2015 }) }, HOY)?.IT?.estancia).toEqual({ desde: 2020, hasta: null })
  // Una estancia sin nada dicho es como no tenerla.
  expect(validarMarcas({ IT: vivido({ desde: 2040, hasta: 2050 }) }, HOY)).toEqual({ IT: m('vivido') })
  expect(validarMarcas({ IT: vivido({ desde: null, hasta: null }) }, HOY)).toEqual({ IT: m('vivido') })
  for (const mala of [{ desde: 'ayer', hasta: null }, { desde: 1800, hasta: null }, { desde: 2000.5, hasta: null }, 7, { desde: 2000 }])
    expect(validarMarcas({ IT: { ...m('vivido'), estancia: mala } }, HOY), JSON.stringify(mala)).toBeNull()
})

test('juntar conserva la estancia', () => {
  const estancia = { desde: 2020, hasta: 2022 }
  expect(juntarMapas({ IT: m('visitado', [2019], 3) }, { IT: vivido(estancia, [], 1) }, 10)).toEqual({ IT: vivido(estancia, [2019], 10) })
  expect(juntarMapas({ IT: vivido(estancia, [], 3) }, { IT: m('visitado', [], 1) }, 10)).toEqual({ IT: vivido(estancia, [], 3) })
  for (const mia of [m('vivido', [], 3), vivido({ desde: null, hasta: null }, [], 3)])
    expect(juntarMapas({ IT: mia }, { IT: vivido(estancia, [], 1) }, 10)).toEqual({ IT: vivido(estancia, [], 10) })
})
