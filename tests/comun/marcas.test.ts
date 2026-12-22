import { juntarMapas, unirCambios, validarMarcas } from '../../src/comun/marcas'
import { m } from '../ayudas'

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
