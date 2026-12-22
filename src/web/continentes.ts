import { geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { calcularCifras, estuvo } from '../comun/cifras'
import type { Continente } from '../comun/tipos'
import { s } from './dom'
import { type OpcionesVista, proyectar, type Vista } from './pintura'
import { T } from './textos'

const ANCHO = 960
const ALTO = 500

/** Dónde va el nombre de cada continente. */
const NOMBRES: Record<Continente, [number, number]> = {
  europa: [22, 53],
  asia: [92, 45],
  africa: [19, 8],
  norteamerica: [-101, 46],
  sudamerica: [-58, -13],
  oceania: [134, -25],
  antartida: [20, -80],
}

export async function cargarContinentes() {
  const respuesta = await fetch('/continentes.json')
  if (!respuesta.ok) throw new Error(`continentes: ${respuesta.status}`)
  const topo = (await respuesta.json()) as Topology
  return feature(topo, topo.objects.todo as GeometryCollection<{ continente: Continente }>) as FeatureCollection<Geometry, { continente: Continente }>
}

/** Solo los continentes, sin fronteras: cada uno con su color; los que faltan por pisar, en blanco y con el borde a rayas. */
export function crearContinentes(datos: Awaited<ReturnType<typeof cargarContinentes>>, { alPasar }: OpcionesVista): Vista {
  const proyeccion = proyectar(ANCHO, ALTO)
  const trazo = geoPath(proyeccion).digits(1)
  const formas = datos.features.map((f) => {
    const { continente } = f.properties
    return { continente, nodo: s('path', { d: trazo(f), class: 'continente', 'data-continente': continente }) }
  })
  const nombres = formas.map(({ continente }) => {
    const [x, y] = proyeccion(NOMBRES[continente])!
    const cuenta = s('tspan', { x, dy: '1.25em', class: 'continente-cuenta' })
    return { continente, cuenta, nodo: s('text', { x, y, class: 'continente-nombre' }, T.continentes[continente], cuenta) }
  })
  const svg = s(
    'svg',
    { viewBox: `0 0 ${ANCHO} ${ALTO}`, class: 'mapa-continentes', role: 'img', 'aria-label': T.mapaContinentes },
    ...formas.map((f) => f.nodo),
    ...nombres.map((n) => n.nodo),
  )
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const continente = (e.target as Element).closest<SVGElement>('[data-continente]')?.dataset.continente as Continente | undefined
    alPasar(continente ? { continente } : null, e)
  })
  svg.addEventListener('pointerleave', (e) => alPasar(null, e))

  return {
    nodo: svg,
    pintar(marcas) {
      const { porContinente } = calcularCifras(marcas)
      const pisado = (c: Continente) => (c === 'antartida' ? estuvo(marcas.AQ) : porContinente[c].visitados > 0)
      for (const { continente, nodo } of formas) nodo.toggleAttribute('data-visitado', pisado(continente))
      for (const { continente, nodo, cuenta } of nombres) {
        const { visitados, total } = porContinente[continente]
        nodo.toggleAttribute('data-visitado', pisado(continente))
        cuenta.textContent = !pisado(continente) ? T.sinPisar : total > 0 ? `✓ ${T.deTantos(visitados, total)}` : `✓ ${T.pisado}`
      }
    },
    acercar() {},
    alejar() {},
    verTodo() {},
    irA() {},
    // Aquí no hay países entre los que viajar.
    ponerTrayecto() {},
  }
}
