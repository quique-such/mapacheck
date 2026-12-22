import { geoArea, geoCentroid, geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, type ZoomTransform, zoomIdentity } from 'd3-zoom'
import type { Feature, FeatureCollection, Geometry, MultiLineString, Polygon } from 'geojson'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { calcularCifras, estadoVisible, estuvo } from '../comun/cifras'
import { CONTINENTES, nombre, PAIS } from '../comun/paises'
import type { Continente, Marcas } from '../comun/tipos'
import { h, s } from './dom'
import { T } from './textos'

export type Vista = 'paises' | 'continentes'

export interface Mapa {
  pintar(marcas: Marcas, vista: Vista): void
}

const ANCHO = 960
const ALTO = 500
const ZOOM_MAXIMO = 40
/** Por debajo de este tamaño en pantalla, un país se enseña con un punto. */
const PEQUENO = 6
/** A qué distancia, en píxeles, se puede tocar un punto: en el mar y sobre otro país. */
const ALCANCE_MAR = 22
const ALCANCE_TIERRA = 6
/** Los que no tienen forma en los datos. */
const SIN_FORMA: Record<string, [number, number]> = { GI: [-5.35, 36.14], BV: [3.36, -54.42], UM: [166.63, 19.29] }

interface Geografia {
  paises: Feature<Geometry>[]
  disputas: FeatureCollection<Geometry>
}

let cargada: Promise<Topology> | null = null

/** Los datos del mapa, que se piden una sola vez. Si fallan, se puede volver a intentar. */
export function cargarTopologia(): Promise<Topology> {
  cargada ??= fetch('/mapa.json').then((respuesta) => {
    if (!respuesta.ok) throw new Error(`mapa.json: ${respuesta.status}`)
    return respuesta.json() as Promise<Topology>
  })
  cargada.catch(() => (cargada = null))
  return cargada
}

function leer(topo: Topology): Geografia {
  return {
    paises: (feature(topo, topo.objects.paises as GeometryCollection) as FeatureCollection<Geometry>).features,
    disputas: feature(topo, topo.objects.disputas as GeometryCollection) as FeatureCollection<MultiLineString>,
  }
}

const proyectar = (ancho: number, alto: number, margen = 4): GeoProjection =>
  geoNaturalEarth1().fitExtent([[margen, margen], [ancho - margen, alto - margen]], { type: 'Sphere' })

/** El trozo más grande: manda en el tamaño y en dónde va el punto. */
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

interface Punto {
  codigo: string
  x: number
  y: number
  /** Tamaño del país sin ampliar, en unidades del dibujo. */
  medida: number
}

function calcularPuntos(paises: Feature<Geometry>[], proyeccion: GeoProjection): Punto[] {
  const trazo = geoPath(proyeccion)
  const puntos = paises.map((f): Punto => {
    const trozo = trozoPrincipal(f)
    const [[x0, y0], [x1, y1]] = trazo.bounds(trozo)
    const [x, y] = proyeccion(geoCentroid(trozo))!
    return { codigo: String(f.id), x, y, medida: Math.max(x1 - x0, y1 - y0) }
  })
  for (const [codigo, lugar] of Object.entries(SIN_FORMA)) {
    const [x, y] = proyeccion(lugar)!
    puntos.push({ codigo, x, y, medida: 0 })
  }
  return puntos
}

/** Cómo se pinta un país: su estado, o «continente» si se colorea por su continente. */
type Relleno = 'nada' | 'visitado' | 'vivido' | 'quiero' | 'continente'

function rellenos(marcas: Marcas, vista: Vista): (codigo: string) => Relleno {
  if (vista === 'paises')
    return (codigo) => estadoVisible(marcas[codigo]) ?? 'nada'
  const { porContinente } = calcularCifras(marcas)
  return (codigo) => {
    const { continente } = PAIS.get(codigo)!
    if (continente === 'antartida') return codigo === 'AQ' && estuvo(marcas.AQ) ? 'continente' : 'nada'
    return porContinente[continente].visitados > 0 ? 'continente' : 'nada'
  }
}

/** Colores ya resueltos, porque un lienzo no entiende las variables de CSS. */
export interface Colores {
  mar: string
  tierra: string
  costa: string
  tinta: string
  tintaSuave: string
  lapiz: Record<Continente, string>
  vivido: Record<Continente, string>
}

function trama(ctx: CanvasRenderingContext2D, fondo: string, raya: string): CanvasPattern {
  const lado = 10
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = lado
  const c = lienzo.getContext('2d')!
  c.fillStyle = fondo
  c.fillRect(0, 0, lado, lado)
  c.fillStyle = raya
  c.fillRect(0, 0, 4.5, lado)
  const patron = ctx.createPattern(lienzo, 'repeat')!
  patron.setTransform(new DOMMatrix().rotate(45))
  return patron
}

/** Dibuja el mapa en un lienzo, para la imagen que se comparte. */
export function dibujar(ctx: CanvasRenderingContext2D, topo: Topology, marcas: Marcas, ancho: number, alto: number, colores: Colores) {
  const { paises, disputas } = leer(topo)
  const proyeccion = proyectar(ancho, alto)
  const trazo = geoPath(proyeccion, ctx)
  const relleno = rellenos(marcas, 'paises')
  const tramas: Partial<Record<Continente, CanvasPattern>> = {}
  const color = (codigo: string) => {
    const { continente } = PAIS.get(codigo)!
    const como = relleno(codigo)
    if (como === 'nada') return colores.tierra
    if (como === 'vivido') return colores.vivido[continente]
    if (como === 'quiero') return (tramas[continente] ??= trama(ctx, colores.tierra, colores.lapiz[continente]))
    return colores.lapiz[continente]
  }
  ctx.lineJoin = 'round'
  for (const f of paises) {
    const codigo = String(f.id)
    ctx.beginPath()
    trazo(f)
    ctx.fillStyle = color(codigo)
    ctx.fill()
    ctx.lineWidth = 0.8
    ctx.strokeStyle = relleno(codigo) === 'nada' ? colores.costa : colores.tierra
    ctx.stroke()
  }
  ctx.beginPath()
  trazo(disputas)
  ctx.lineWidth = 2
  ctx.strokeStyle = colores.tierra
  ctx.stroke()
  ctx.setLineDash([3, 2.5])
  ctx.lineWidth = 1
  ctx.strokeStyle = colores.tintaSuave
  ctx.stroke()
  ctx.setLineDash([])
  for (const p of calcularPuntos(paises, proyeccion)) {
    if (p.medida >= PEQUENO || relleno(p.codigo) === 'nada') continue
    ctx.beginPath()
    ctx.arc(p.x, p.y, 5, 0, 2 * Math.PI)
    ctx.fillStyle = color(p.codigo)
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = colores.tierra
    ctx.stroke()
  }
}

export function crearMapa(donde: HTMLElement, topo: Topology, alTocar: ((codigo: string) => void) | null): Mapa {
  const { paises, disputas } = leer(topo)
  const proyeccion = proyectar(ANCHO, ALTO)
  const trazo = geoPath(proyeccion).digits(2)
  const puntos = calcularPuntos(paises, proyeccion)

  const tramas = CONTINENTES.map((c) =>
    s(
      'pattern',
      { id: `trama-${c}`, 'data-continente': c, width: 5, height: 5, patternUnits: 'userSpaceOnUse' },
      s('rect', { width: 5, height: 5, class: 'trama-fondo' }),
      s('rect', { width: 2.2, height: 5, class: 'trama-raya' }),
    ),
  )
  const formas = new Map(
    paises.map((f) => {
      const codigo = String(f.id)
      const forma = s('path', { d: trazo(f), class: 'pais', 'data-codigo': codigo, 'data-continente': PAIS.get(codigo)!.continente })
      return [codigo, forma]
    }),
  )
  const circulos = new Map(
    puntos.map((p) => [
      p.codigo,
      s('circle', { cx: p.x, cy: p.y, class: 'punto', 'data-punto': p.codigo, 'data-continente': PAIS.get(p.codigo)!.continente }),
    ]),
  )
  const lineas = trazo(disputas)
  const capa = s(
    'g',
    {},
    s('path', { d: trazo({ type: 'Sphere' }), class: 'mar' }),
    s('g', {}, ...formas.values()),
    s('path', { d: lineas, class: 'disputa-fondo' }),
    s('path', { d: lineas, class: 'disputa' }),
    s('g', {}, ...circulos.values()),
  )
  const rotulo = s('title')
  const svg = s(
    'svg',
    { viewBox: `0 0 ${ANCHO} ${ALTO}`, class: 'mapa-dibujo', role: 'img', 'aria-label': T.mapa, preserveAspectRatio: 'xMidYMid meet' },
    s('defs', {}, ...tramas),
    capa,
  )

  let ampliacion: ZoomTransform = zoomIdentity
  /** Píxeles de pantalla por unidad del dibujo, sin contar la ampliación. */
  let escala = 1

  const seVe = (p: Punto) => p.medida * ampliacion.k * escala < PEQUENO

  function ajustar() {
    const porPixel = 1 / (ampliacion.k * escala)
    for (const p of puntos) {
      const circulo = circulos.get(p.codigo)!
      const visible = seVe(p)
      circulo.toggleAttribute('hidden', !visible)
      if (!visible) continue
      const marcado = !['nada', 'continente'].includes(circulo.dataset.estado!)
      // En pantallas pequeñas y sin ampliar hay muchos juntos: los no marcados van más finos.
      const radio = marcado ? 4 : Math.min(1.8, Math.max(1, 1.8 * escala * ampliacion.k))
      circulo.setAttribute('r', String(radio * porPixel))
    }
    for (const trama of tramas) trama.setAttribute('patternTransform', `rotate(45) scale(${porPixel})`)
    svg.classList.toggle('ampliado', ampliacion.k > 1)
    alejar.disabled = todo.disabled = ampliacion.k <= 1
    acercar.disabled = ampliacion.k >= ZOOM_MAXIMO
  }

  const comportamiento = zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, ZOOM_MAXIMO])
    .translateExtent([[0, 0], [ANCHO, ALTO]])
    .extent([[0, 0], [ANCHO, ALTO]])
    .clickDistance(6)
    .filter((e: Event) => {
      // Sin ampliar, el dedo y la rueda desplazan la página; con dos dedos o Ctrl/⌘ se amplía.
      if (e.type === 'wheel') return (e as WheelEvent).ctrlKey || (e as WheelEvent).metaKey
      if (e.type === 'dblclick') return false
      if (e.type.startsWith('touch')) return ampliacion.k > 1 || (e as TouchEvent).touches.length > 1
      return !(e as MouseEvent).button
    })
    .on('zoom', (e: { transform: ZoomTransform }) => {
      const cambiaTamano = e.transform.k !== ampliacion.k
      ampliacion = e.transform
      capa.setAttribute('transform', ampliacion.toString())
      // Al arrastrar no cambia el tamaño de nada: basta con mover la capa.
      if (cambiaTamano) ajustar()
    })
  const seleccion = select(svg as SVGSVGElement).call(comportamiento)

  const boton = (texto: string, signo: string, accion: () => void) =>
    h('button', { type: 'button', class: 'boton-mapa', 'aria-label': texto, title: texto, onClick: accion }, signo)
  const acercar = boton(T.acercar, '+', () => seleccion.call(comportamiento.scaleBy, 2))
  const alejar = boton(T.alejar, '−', () => seleccion.call(comportamiento.scaleBy, 0.5))
  const todo = boton(T.verTodo, '⤢', () => seleccion.call(comportamiento.transform, zoomIdentity))

  /** Qué país hay en ese lugar de la pantalla, contando los puntos cercanos. */
  function paisEn(e: MouseEvent): string | null {
    const debajo = (e.target as Element).closest<SVGElement>('[data-codigo]')?.dataset.codigo ?? null
    const lugar = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    const [x, y] = ampliacion.invert([lugar.x, lugar.y])
    const porPixel = 1 / (ampliacion.k * escala)
    let mejor: string | null = null
    const enTierra = debajo !== null && !seVe(puntos.find((p) => p.codigo === debajo)!)
    let distancia = (enTierra ? ALCANCE_TIERRA : ALCANCE_MAR) * porPixel
    for (const p of puntos) {
      const d = Math.hypot(p.x - x, p.y - y)
      if (d > distancia || !seVe(p)) continue
      mejor = p.codigo
      distancia = d
    }
    return mejor ?? debajo
  }

  svg.addEventListener('click', (e) => {
    const codigo = paisEn(e)
    if (codigo) alTocar?.(codigo)
  })
  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return
    const codigo = paisEn(e)
    rotulo.textContent = codigo ? nombre(codigo) : ''
    if (!rotulo.isConnected) svg.prepend(rotulo)
    svg.classList.toggle('sobre-pais', codigo !== null && alTocar !== null)
  })

  donde.replaceChildren(svg, h('div', { class: 'botones-mapa' }, acercar, alejar, todo))

  new ResizeObserver(() => {
    const { width, height } = svg.getBoundingClientRect()
    if (width === 0) return
    escala = Math.min(width / ANCHO, height / ALTO)
    ajustar()
  }).observe(svg)

  return {
    pintar(marcas, vista) {
      const relleno = rellenos(marcas, vista)
      for (const [codigo, forma] of formas) forma.dataset.estado = relleno(codigo)
      for (const [codigo, circulo] of circulos) circulo.dataset.estado = relleno(codigo)
      svg.dataset.vista = vista
      ajustar()
    },
  }
}
