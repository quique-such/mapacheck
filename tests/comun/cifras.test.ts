import { calcularCifras, hastaAno, rangoAnos, sinAno } from '../../src/comun/cifras'
import { m } from '../ayudas'

test('vivido suma; quiero, quitado y otros destinos no', () => {
  const c = calcularCifras({ ES: m('vivido'), IT: m('visitado'), JP: m('quiero'), FR: m('quitado'), GL: m('visitado') })
  expect(c).toMatchObject({ paises: 2, continentes: 1, porcentaje: 1, otros: 1 })
  expect(c.porContinente.europa).toEqual({ visitados: 2, total: 44 })
})

test('línea de tiempo', () => {
  const x = { IT: m('visitado', [2025, 2019]), PT: m('visitado'), JP: m('quiero') }
  expect(Object.keys(hastaAno(x, 2019))).toEqual(['IT'])
  expect(hastaAno(x, 2018)).toEqual({})
  expect(rangoAnos(x, 2026)).toEqual([2019, 2026])
  expect(rangoAnos({}, 2026)).toBeNull()
  expect(sinAno(x)).toBe(1)
})
