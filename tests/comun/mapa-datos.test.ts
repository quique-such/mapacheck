import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { geoBounds, geoContains } from 'd3-geo'
import type { FeatureCollection, Geometry, MultiLineString } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { PAISES } from '../../src/comun/paises'

const PUNTOS: Record<string, [number, number]> = {
  EH: [-13.5, 24.5], MA: [-7, 32], UA: [34.2, 45.2], SY: [35.8, 33], CY: [33.5, 35.27], SO: [45, 9.6], GF: [-53, 4],
  FR: [2, 47], XK: [20.9, 42.6], PS: [35.25, 32], IL: [34.9, 31.5], TW: [121, 23.8], RU: [40, 56], IN: [77, 35.4],
  SD: [28.4, 9.6],
}

function leer(archivo: string) {
  const crudo = readFileSync(new URL(`../../public/${archivo}`, import.meta.url))
  const topo = JSON.parse(crudo.toString()) as Topology
  return {
    crudo,
    paises: feature(topo, topo.objects.paises as GeometryCollection) as FeatureCollection<Geometry>,
    disputas: feature(topo, topo.objects.disputas as GeometryCollection<{ zona: string }>),
  }
}

describe.each([
  ['mapa.json', 300_000],
  ['mapa-ligero.json', 80_000],
])('%s', (archivo, maximo) => {
const { crudo, paises, disputas } = leer(archivo)

test.each(Object.entries(PUNTOS))('%s está en su sitio', (codigo, punto) => {
  expect(paises.features.filter((f) => geoContains(f, punto)).map((f) => f.id)).toEqual([codigo])
})

test('Gaza y Jerusalén Este son Palestina', () => {
  for (const punto of [[34.4, 31.45], [35.26, 31.8]] as [number, number][])
    expect(paises.features.filter((f) => geoContains(f, punto)).map((f) => f.id)).toEqual(['PS'])
})

test('están todos los países del catálogo menos los tres sin forma', () => {
  const esperados = PAISES.map((p) => p.codigo).filter((c) => !['GI', 'BV', 'UM'].includes(c))
  expect(paises.features.map((f) => String(f.id)).sort()).toEqual(esperados.sort())
})

test('las fronteras en disputa están todas y donde toca', () => {
  const zonas = Object.fromEntries(disputas.features.map((f) => [f.properties.zona, f.geometry as MultiLineString]))
  expect(Object.keys(zonas).sort()).toEqual(
    ['abyei', 'aksai-chin', 'arunachal', 'cachemira', 'chipre', 'crimea', 'golan', 'kosovo', 'palestina', 'sahara', 'siachen', 'somalilandia'],
  )
  for (const g of Object.values(zonas)) expect(g.coordinates.flat().length).toBeGreaterThan(1)
  const [[, sur], [, norte]] = geoBounds(zonas.cachemira!)
  expect(sur).toBeGreaterThan(32)
  expect(norte).toBeLessThan(37.5)
})

test('no pesa demasiado comprimido', () => {
  expect(gzipSync(crudo).length).toBeLessThan(maximo)
})
})

describe('continentes.json', () => {
  const crudo = readFileSync(new URL('../../public/continentes.json', import.meta.url))
  const topo = JSON.parse(crudo.toString()) as Topology
  const continentes = feature(topo, topo.objects.todo as GeometryCollection<{ continente: string }>)

  test('hay siete, cada uno en su sitio y con Rusia partida por los Urales', () => {
    expect(continentes.features).toHaveLength(7)
    const puntos: Record<string, [number, number][]> = {
      europa: [[2, 47], [37.6, 55.7], [44, 43.5]],
      asia: [[82.9, 55], [135, 60], [100, 35], [35, 39]],
      africa: [[20, 10], [-13, 24.5]],
      norteamerica: [[-100, 40], [-42, 72]],
      sudamerica: [[-60, -10], [-53, 4]],
      oceania: [[135, -25]],
      antartida: [[20, -80]],
    }
    for (const [continente, lugares] of Object.entries(puntos))
      for (const lugar of lugares)
        expect(continentes.features.filter((f) => geoContains(f, lugar)).map((f) => f.properties.continente), String(lugar)).toEqual([continente])
  })

  test('no pesa demasiado comprimido', () => expect(gzipSync(crudo).length).toBeLessThan(40_000))
})
