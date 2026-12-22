import { calcularCifras, contarEstados, hastaAno, rangoAnos, sinAno, viajes } from '../../src/comun/cifras'
import { m, vivido } from '../ayudas'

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

test('los viajes salen del más reciente al más antiguo, sin los de «quiero ir»', () => {
  const x = { IT: m('visitado', [2019, 2025]), ES: m('vivido', [2020]), PT: m('visitado'), FR: m('quitado', [2024]), DE: m('visitado', [2020]) }
  expect(viajes(x)).toEqual([
    { codigo: 'IT', ano: 2025 },
    { codigo: 'DE', ano: 2020 },
    { codigo: 'ES', ano: 2020 },
    { codigo: 'IT', ano: 2019 },
  ])
})

test('cuenta los países de cada estado, y lo visitado cuadra con el total', () => {
  const x = { IT: m('visitado'), GL: m('visitado'), ES: m('vivido'), JP: m('quiero'), FR: m('quitado') }
  expect(contarEstados(x)).toEqual({ visitado: 1, vivido: 1, quiero: 1 })
  expect(calcularCifras(x).paises).toBe(2)
  expect(contarEstados({ GL: m('quiero') }).quiero).toBe(1)
})

test('donde se ha vivido entra en la línea de tiempo desde que se llegó', () => {
  const x = {
    ES: vivido({ desde: 'siempre', hasta: null }),
    IT: vivido({ desde: 2025, hasta: 2026 }, [2019]),
    FR: vivido({ desde: 2010, hasta: null }),
    DE: vivido({ desde: null, hasta: null }),
  }
  expect(rangoAnos(x, 2026)).toEqual([2010, 2026])
  expect(Object.keys(hastaAno(x, 2009))).toEqual(['ES'])
  expect(Object.keys(hastaAno(x, 2019)).sort()).toEqual(['ES', 'FR', 'IT'])
  expect(sinAno(x)).toBe(1)
  expect(rangoAnos({ ES: x.ES }, 2026)).toBeNull()
  expect(viajes(x)).toEqual([
    { codigo: 'IT', ano: 2025, estancia: { desde: 2025, hasta: 2026 } },
    { codigo: 'IT', ano: 2019 },
    { codigo: 'FR', ano: 2010, estancia: { desde: 2010, hasta: null } },
  ])
})
