import { readFileSync } from 'node:fs'
import type { FeatureCollection, Geometry } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { lugares } from '../../src/web/geografia'
import { camino, medioPara, posturaDe } from '../../src/web/vehiculos'

const topo = JSON.parse(readFileSync(new URL('../../public/mapa-ligero.json', import.meta.url), 'utf8')) as Topology
const { features: paises } = feature(topo, topo.objects.paises as GeometryCollection) as FeatureCollection<Geometry>
const sitios = new Map(lugares(paises).map((l) => [l.codigo, l.centro]))
const medio = (a: string, b: string) => medioPara({ paises, disputas: { type: 'FeatureCollection', features: [] } }, sitios.get(a)!, sitios.get(b)!)

test('por tierra se va en coche, por mar cerca en barco y lejos en avión', () => {
  const casos = {
    coche: ['ES-FR', 'ES-PT', 'DE-PL', 'US-MX', 'TH-KH', 'FR-IT', 'AR-CL'],
    barco: ['FR-GB', 'GB-IE', 'ES-MA', 'IT-GR', 'JP-KR'],
    avion: ['ES-JP', 'AU-NZ', 'US-ES', 'GB-IS', 'BR-ZA'],
  }
  for (const [esperado, pares] of Object.entries(casos))
    expect(Object.fromEntries(pares.map((p) => [p, medio(...(p.split('-') as [string, string]))]))).toEqual(Object.fromEntries(pares.map((p) => [p, esperado])))
})

test('el camino empieza y acaba donde debe, y el coche no va de espaldas', () => {
  const [a, b] = [sitios.get('ES')!, sitios.get('JP')!]
  const entero = camino(a, b)
  expect(entero[0]![0]).toBeCloseTo(a[0])
  expect(entero.at(-1)![1]).toBeCloseTo(b[1])
  expect(camino(a, b, 0.5).length).toBeLessThan(entero.length)
  expect(posturaDe('coche', -5, 1)).toEqual({ angulo: 0, espejo: true })
  expect(posturaDe('avion', 0, 1).angulo).toBeCloseTo(Math.PI / 2)
})
