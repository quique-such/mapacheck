import { calcularCifras } from '../../src/comun/cifras'
import { nombre, PAIS, PAISES } from '../../src/comun/paises'

test('195 países y sus continentes', () => {
  const t = calcularCifras({}).porContinente
  expect(PAISES.filter((p) => p.cuenta)).toHaveLength(195)
  expect(PAISES).toHaveLength(250)
  expect(PAIS.size).toBe(250)
  const totales = [t.europa, t.asia, t.africa, t.norteamerica, t.sudamerica, t.oceania].map((c) => c.total)
  expect(totales).toEqual([44, 48, 54, 23, 12, 14])
})

test('ningún nombre sale como código', () => {
  for (const p of PAISES) expect(nombre(p.codigo)).not.toBe(p.codigo)
})

test('nombres corregidos a mano', () => {
  expect(['CI', 'PS', 'HK', 'MO'].map(nombre)).toEqual(['Costa de Marfil', 'Palestina', 'Hong Kong', 'Macao'])
})
