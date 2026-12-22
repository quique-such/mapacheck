import { buscar } from '../../src/web/buscador'

test.each([
  ['japon', 'JP'],
  ['COSTA DE M', 'CI'],
  ['méxico', 'MX'],
  ['  estados u ', 'US'],
  ['guinea', 'GN'],
  ['corea del s', 'KR'],
  ['birmania', 'MM'],
])('%j encuentra %s el primero', (texto, codigo) => {
  expect(buscar(texto)[0]?.codigo).toBe(codigo)
})

test('sin texto no hay resultados', () => {
  expect(buscar('')).toEqual([])
  expect(buscar('   ')).toEqual([])
  expect(buscar('xyzw')).toEqual([])
})
