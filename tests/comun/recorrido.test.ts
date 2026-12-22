import { recorrido } from '../../src/comun/recorrido'
import { m, vivido } from '../ayudas'

// Lugares en una línea, para que se vea bien qué está cerca de qué.
const SITIO: Record<string, number> = { ES: 0, PT: 1, FR: 2, IT: 4, JP: 50, TH: 45 }
const distancia = (a: string, b: string) => Math.abs(SITIO[a]! - SITIO[b]!)

test('sale de casa y va por años; dentro de un año, al más cercano', () => {
  const x = {
    ES: vivido({ desde: 'siempre', hasta: null }),
    JP: m('visitado', [2020]),
    TH: m('visitado', [2020]),
    IT: m('visitado', [2018, 2020]),
    PT: m('visitado', [2018]),
    FR: m('quiero'),
  }
  expect(recorrido(x, distancia)).toEqual({
    salida: 'ES',
    paradas: [
      { codigo: 'PT', ano: 2018 },
      { codigo: 'IT', ano: 2018 },
      { codigo: 'IT', ano: 2020 },
      { codigo: 'TH', ano: 2020 },
      { codigo: 'JP', ano: 2020 },
    ],
  })
})

test('sin casa, sale del primer viaje; y mudarse también es un viaje', () => {
  expect(recorrido({ IT: m('visitado', [2018]), FR: vivido({ desde: 2020, hasta: null }) }, distancia)).toEqual({
    salida: null,
    paradas: [
      { codigo: 'IT', ano: 2018 },
      { codigo: 'FR', ano: 2020 },
    ],
  })
  expect(recorrido({ PT: m('visitado') }, distancia)).toEqual({ salida: null, paradas: [] })
})
