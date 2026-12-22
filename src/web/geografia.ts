import { geoArea, geoCentroid } from 'd3-geo'
import type { Feature, FeatureCollection, Geometry, MultiLineString, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

export interface Geografia {
  paises: Feature<Geometry>[]
  disputas: FeatureCollection<Geometry>
}

type Archivo = 'mapa' | 'mapa-ligero'

const cargadas: Partial<Record<Archivo, Promise<Geografia>>> = {}

/** Los países y las fronteras en disputa. Se piden una sola vez; si falla, se puede volver a intentar. */
export function cargarGeografia(archivo: Archivo): Promise<Geografia> {
  const pedir = async (): Promise<Geografia> => {
    const respuesta = await fetch(`/${archivo}.json`)
    if (!respuesta.ok) throw new Error(`${archivo}: ${respuesta.status}`)
    const topo = (await respuesta.json()) as Topology
    return {
      paises: (feature(topo, topo.objects.paises as GeometryCollection) as FeatureCollection<Geometry>).features,
      disputas: feature(topo, topo.objects.disputas as GeometryCollection) as FeatureCollection<MultiLineString>,
    }
  }
  const promesa = (cargadas[archivo] ??= pedir())
  promesa.catch(() => delete cargadas[archivo])
  return promesa
}

/** Los que no tienen forma en los datos. */
const SIN_FORMA: Record<string, [number, number]> = { GI: [-5.35, 36.14], BV: [3.36, -54.42], UM: [166.63, 19.29] }

/** El trozo más grande de un país: manda en su tamaño y en dónde va su punto. */
function trozoPrincipal(f: Feature<Geometry>): Polygon {
  if (f.geometry.type === 'Polygon') return f.geometry
  if (f.geometry.type !== 'MultiPolygon') throw new Error(`Forma inesperada en ${f.id}`)
  let mayor: Polygon | null = null
  let area = -1
  for (const coordinates of f.geometry.coordinates) {
    const trozo: Polygon = { type: 'Polygon', coordinates }
    const suya = geoArea(trozo)
    if (suya > area) [mayor, area] = [trozo, suya]
  }
  return mayor!
}

export interface Lugar {
  codigo: string
  centro: [number, number]
  /** El trozo principal, o null si no tiene forma. */
  forma: Polygon | null
}

export const lugares = (paises: Feature<Geometry>[]): Lugar[] => [
  ...paises.map((f): Lugar => {
    const forma = trozoPrincipal(f)
    return { codigo: String(f.id), centro: geoCentroid(forma), forma }
  }),
  ...Object.entries(SIN_FORMA).map(([codigo, centro]): Lugar => ({ codigo, centro, forma: null })),
]

/** Por debajo de este tamaño en pantalla, en píxeles, un país se enseña con un punto. */
export const PEQUENO = 6

export interface Cerca {
  codigo: string
  /** A cuántos píxeles está del dedo. */
  distancia: number
}

/** A qué distancia se puede tocar un punto: en el mar, y sobre un país que ya se ve bien. */
const ALCANCE_MAR = 22
const ALCANCE_TIERRA = 6

/** Qué país se ha tocado: un punto cercano o, si no hay, lo que haya debajo. */
export function elegirPais(debajo: string | null, puntos: Cerca[]): string | null {
  // Un país que se enseña con un punto no estorba a los de al lado.
  const alcance = debajo && !puntos.some((p) => p.codigo === debajo) ? ALCANCE_TIERRA : ALCANCE_MAR
  let mejor: Cerca | null = null
  for (const p of puntos) if (p.distancia <= alcance && (!mejor || p.distancia < mejor.distancia)) mejor = p
  return mejor?.codigo ?? debajo
}
