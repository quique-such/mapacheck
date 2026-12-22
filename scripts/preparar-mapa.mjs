// Prepara public/mapa.json a partir de Natural Earth 1:50 millones (dominio público).
// Corrige las zonas en disputa según el criterio de la ONU: ver el diseño, «Fronteras en disputa».
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import mapshaper from 'mapshaper'
import { feature, mergeArcs, mesh, untransform } from 'topojson-client'
import { PAIS } from '../src/comun/paises.ts'

const VERSION = 'v5.1.2'
const ORIGEN = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson`
const CARPETA = new URL('../.datos-mapa/', import.meta.url)
const SALIDA = new URL('../public/mapa.json', import.meta.url)

async function leer(nombre) {
  const archivo = new URL(`${VERSION}-${nombre}.geojson`, CARPETA)
  if (!existsSync(archivo)) {
    const respuesta = await fetch(`${ORIGEN}/${nombre}.geojson`)
    if (!respuesta.ok) throw new Error(`${nombre}: ${respuesta.status}`)
    await mkdir(CARPETA, { recursive: true })
    await writeFile(archivo, await respuesta.text())
  }
  return JSON.parse(await readFile(archivo, 'utf8')).features
}

/** Piezas que Natural Earth trae sin código: a qué país van y con qué nombre se distinguen. */
const SIN_CODIGO = {
  Somaliland: { id: 'SO', parte: 'somalilandia' },
  'N. Cyprus': { id: 'CY', parte: 'chipre-norte' },
  'Siachen Glacier': { id: 'IN', parte: 'siachen' },
}

/** Zonas que Natural Earth da a quien las controla y aquí van a otro país. */
const REASIGNADAS = {
  'W. Sahara': { id: 'EH', parte: 'EH' },
  'Golan Heights': { id: 'SY', parte: 'golan' },
  Crimea: { id: 'UA', parte: 'crimea' },
}

const [unidades, zonas] = await Promise.all([
  leer('ne_50m_admin_0_map_units'),
  leer('ne_50m_admin_0_breakaway_disputed_areas'),
])

const coleccion = (features) => JSON.stringify({ type: 'FeatureCollection', features })
const pieza = (geometry, properties) => ({ type: 'Feature', properties, geometry })
const zona = (nombre) => zonas.find((f) => f.properties.BRK_NAME === nombre).geometry

const piezas = unidades.map((f) => {
  const codigo = f.properties.ISO_A2_EH
  return pieza(f.geometry, SIN_CODIGO[f.properties.NAME] ?? { id: codigo, parte: codigo })
})
const reasignadas = Object.entries(REASIGNADAS).map(([nombre, destino]) => pieza(zona(nombre), destino))

const salida = await mapshaper.applyCommands(
  '-i piezas.json name=piezas -i zonas.json name=zonas -i abyei.json name=abyei ' +
    '-target piezas -erase zonas -merge-layers target=piezas,zonas name=piezas force ' +
    '-o mapa.json target=piezas,abyei format=topojson quantization=100000',
  { 'piezas.json': coleccion(piezas), 'zonas.json': coleccion(reasignadas), 'abyei.json': coleccion([pieza(zona('Abyei'), {})]) },
)
const topo = JSON.parse(salida['mapa.json'])
const partes = topo.objects.piezas.geometries

const grupos = Map.groupBy(partes, (g) => g.properties.id)
const paises = [...grupos].map(([id, geometrias]) => ({ ...mergeArcs(topo, geometrias), id }))

/** Frontera entre dos piezas, dentro de un recuadro [oeste, sur, este, norte] si se da. */
function frontera(a, b, recuadro) {
  const esLa = (x, y) =>
    (x.properties.parte === a && y.properties.parte === b) || (x.properties.parte === b && y.properties.parte === a)
  const lineas = mesh(topo, topo.objects.piezas, (x, y) => x !== y && esLa(x, y)).coordinates
  if (!recuadro) return lineas
  const [oeste, sur, este, norte] = recuadro
  const dentro = ([x, y]) => x >= oeste && x <= este && y >= sur && y <= norte
  return lineas.flatMap((linea) => {
    const tramos = [[]]
    for (const punto of linea) {
      if (dentro(punto)) tramos.at(-1).push(punto)
      else if (tramos.at(-1).length) tramos.push([])
    }
    return tramos.filter((t) => t.length > 1)
  })
}

const contorno = (geometria) => mesh(topo, { type: 'GeometryCollection', geometries: [geometria] }).coordinates

const disputas = {
  sahara: frontera('EH', 'MA'),
  kosovo: frontera('XK', 'RS'),
  palestina: frontera('PS', 'IL'),
  golan: frontera('golan', 'IL'),
  chipre: frontera('chipre-norte', 'CY'),
  somalilandia: frontera('somalilandia', 'SO'),
  crimea: frontera('crimea', 'UA'),
  siachen: contorno(partes.find((g) => g.properties.parte === 'siachen')),
  abyei: contorno(topo.objects.abyei.geometries?.[0] ?? topo.objects.abyei),
  cachemira: frontera('IN', 'PK', [73, 32.5, 78, 37.2]),
  'aksai-chin': frontera('IN', 'CN', [77, 32.3, 80.5, 36.2]),
  arunachal: frontera('IN', 'CN', [91.5, 26.5, 97.5, 29.6]),
}

const guardarArco = (linea) => topo.arcs.push(linea.map(untransform(topo.transform))) - 1

topo.objects = {
  paises: { type: 'GeometryCollection', geometries: paises },
  disputas: {
    type: 'GeometryCollection',
    geometries: Object.entries(disputas).map(([nombre, lineas]) => ({
      type: 'MultiLineString',
      properties: { zona: nombre },
      arcs: lineas.map((l) => [guardarArco(l)]),
    })),
  },
}

await writeFile(SALIDA, JSON.stringify(topo))

// El globo se redibuja entero al girar: usa una versión con muchos menos puntos.
const ligera = await mapshaper.applyCommands(
  '-i mapa.json -target paises,disputas -simplify 20% keep-shapes -o mapa-ligero.json format=topojson target=paises,disputas id-field=id',
  { 'mapa.json': JSON.stringify(topo) },
)
await writeFile(new URL('../public/mapa-ligero.json', import.meta.url), ligera['mapa-ligero.json'])
// Los continentes, sin fronteras. Rusia cuenta en Europa, pero aquí se parte por los Urales:
// si no, Europa llegaría hasta el Pacífico.
const URALES = [[59, 40], [59, 50], [59.5, 54], [59, 56], [59.5, 60], [60, 64], [66, 67.5], [68, 69], [69.5, 71], [69.5, 90]]
const ASIA_RUSA = {
  type: 'MultiPolygon',
  coordinates: [[[...URALES, [180, 90], [180, 40], [59, 40]]], [[[-180, 40], [-180, 90], [-168, 90], [-168, 40], [-180, 40]]]],
}
const conContinente = feature(topo, topo.objects.paises).features.map((f) =>
  pieza(f.geometry, { id: f.id, continente: PAIS.get(f.id).continente }),
)
const continentes = await mapshaper.applyCommands(
  '-i paises.json name=paises -i rusia.json name=rusa -i asia.json name=asia ' +
    '-target rusa -clip asia -each "continente=\'asia\'" -target paises -erase rusa -merge-layers target=paises,rusa name=todo force ' +
    '-dissolve2 continente -simplify 16% keep-shapes -o continentes.json format=topojson quantization=20000 target=todo',
  {
    'paises.json': coleccion(conContinente),
    'rusia.json': coleccion(conContinente.filter((f) => f.properties.id === 'RU')),
    'asia.json': coleccion([pieza(ASIA_RUSA, {})]),
  },
)
await writeFile(new URL('../public/continentes.json', import.meta.url), continentes['continentes.json'])

for (const [nombre, lineas] of Object.entries(disputas)) console.log(nombre, lineas.length, lineas.flat().length)
console.log('varias piezas:', [...grupos].filter(([, g]) => g.length > 1).map(([id, g]) => `${id}×${g.length}`).join(' '))
