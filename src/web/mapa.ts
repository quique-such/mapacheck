import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, type ZoomTransform, zoomIdentity } from 'd3-zoom'
import { calcularCifras, estadoVisible, estuvo } from '../comun/cifras'
import { nombre, PAIS } from '../comun/paises'
import type { Estado, Marcas } from '../comun/tipos'
import { s } from './dom'
import { elegirPais, type Geografia, type Lugar, lugares, PEQUENO } from './geografia'
import { T } from './textos'

/** Lo que tienen en común el globo y el mapa plano. */
export interface Vista {
  nodo: Element
  /** Con `continentes`, colorea entero cada continente visitado. */
  pintar(marcas: Marcas, continentes: boolean): void
  acercar(): void
  alejar(): void
  verTodo(): void
  /** Lleva un país al centro, si la vista lo admite. */
  irA(codigo: string): void
}

export interface OpcionesVista {
  alTocar: ((codigo: string) => void) | null
  /** Avisa de si se puede acercar o alejar más. */
  alAmpliar: (alMinimo: boolean, alMaximo: boolean) => void
}

const ANCHO = 960
const ALTO = 500
const ZOOM_MAXIMO = 40

const proyectar = (ancho: number, alto: number, margen = 4): GeoProjection =>
  geoNaturalEarth1().fitExtent([[margen, margen], [ancho - margen, alto - margen]], { type: 'Sphere' })

interface Punto {
  codigo: string
  x: number
  y: number
  /** Tamaño del país sin ampliar, en unidades del dibujo. */
  medida: number
}

function calcularPuntos(sitios: Lugar[], proyeccion: GeoProjection): Punto[] {
  const trazo = geoPath(proyeccion)
  return sitios.map(({ codigo, centro, forma }) => {
    const [x, y] = proyeccion(centro)!
    if (!forma) return { codigo, x, y, medida: 0 }
    const [[x0, y0], [x1, y1]] = trazo.bounds(forma)
    return { codigo, x, y, medida: Math.max(x1 - x0, y1 - y0) }
  })
}

/** Cómo se pinta un país: su estado, «continente» si se colorea por su continente, o nada. */
export type Relleno = Estado | 'continente' | 'nada'

export function rellenos(marcas: Marcas, continentes: boolean): (codigo: string) => Relleno {
  if (!continentes) return (codigo) => estadoVisible(marcas[codigo]) ?? 'nada'
  const { porContinente } = calcularCifras(marcas)
  return (codigo) => {
    const { continente } = PAIS.get(codigo)!
    if (continente === 'antartida') return codigo === 'AQ' && estuvo(marcas.AQ) ? 'continente' : 'nada'
    return porContinente[continente].visitados > 0 ? 'continente' : 'nada'
  }
}

/** Los colores de la hoja de estilos, para dibujar en un lienzo. */
export function leerColores() {
  const estilos = getComputedStyle(document.documentElement)
  const color = (nombre: string) => estilos.getPropertyValue(`--${nombre}`).trim()
  const visitado = color('visitado')
  return {
    fondo: color('fondo'),
    mar: color('mar'),
    tinta: color('tinta'),
    suave: color('suave'),
    costa: color('costa'),
    raya: color('raya'),
    relleno: { nada: color('tierra'), visitado, continente: visitado, vivido: color('vivido'), quiero: color('quiero') } satisfies Record<Relleno, string>,
  }
}
export type Colores = ReturnType<typeof leerColores>

/** Pinta los países y las fronteras en disputa en un lienzo, con la proyección que se diga. */
export function pintarPaises(ctx: CanvasRenderingContext2D, geografia: Geografia, proyeccion: GeoProjection, relleno: (codigo: string) => Relleno, colores: Colores) {
  const trazo = geoPath(proyeccion, ctx)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 0.8
  for (const f of geografia.paises) {
    const como = relleno(String(f.id))
    ctx.beginPath()
    trazo(f)
    ctx.fillStyle = colores.relleno[como]
    ctx.fill()
    ctx.strokeStyle = como === 'nada' ? colores.costa : colores.relleno.nada
    ctx.stroke()
  }
  ctx.beginPath()
  trazo(geografia.disputas)
  ctx.lineWidth = 2
  ctx.strokeStyle = colores.relleno.nada
  ctx.stroke()
  ctx.setLineDash([3, 2.5])
  ctx.lineWidth = 1
  ctx.strokeStyle = colores.suave
  ctx.stroke()
  ctx.setLineDash([])
}

export function pintarPunto(ctx: CanvasRenderingContext2D, x: number, y: number, como: Relleno, radio: number, colores: Colores) {
  ctx.beginPath()
  ctx.arc(x, y, radio, 0, 2 * Math.PI)
  ctx.fillStyle = colores.relleno[como]
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = como === 'nada' ? colores.costa : colores.relleno.nada
  ctx.stroke()
}

/** Dibuja el mapa plano en un lienzo, para la imagen que se comparte. */
export function dibujarMapa(ctx: CanvasRenderingContext2D, geografia: Geografia, marcas: Marcas, ancho: number, alto: number, colores: Colores) {
  const proyeccion = proyectar(ancho, alto)
  const relleno = rellenos(marcas, false)
  pintarPaises(ctx, geografia, proyeccion, relleno, colores)
  for (const p of calcularPuntos(lugares(geografia.paises), proyeccion))
    if (p.medida < PEQUENO && relleno(p.codigo) !== 'nada') pintarPunto(ctx, p.x, p.y, relleno(p.codigo), 5, colores)
}

export function crearMapa({ paises, disputas }: Geografia, { alTocar, alAmpliar }: OpcionesVista): Vista {
  const proyeccion = proyectar(ANCHO, ALTO)
  const trazo = geoPath(proyeccion).digits(2)
  const puntos = calcularPuntos(lugares(paises), proyeccion)

  const formas = new Map(
    paises.map((f) => {
      const codigo = String(f.id)
      const forma = s('path', { d: trazo(f), class: 'pais', 'data-codigo': codigo })
      return [codigo, forma]
    }),
  )
  const circulos = new Map(
    puntos.map((p) => [
      p.codigo,
      s('circle', { cx: p.x, cy: p.y, class: 'punto', 'data-punto': p.codigo }),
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
    svg.classList.toggle('ampliado', ampliacion.k > 1)
    alAmpliar(ampliacion.k <= 1, ampliacion.k >= ZOOM_MAXIMO)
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

  /** Qué país hay en ese lugar de la pantalla, contando los puntos cercanos. */
  function paisEn(e: MouseEvent): string | null {
    const codigo = (e.target as Element).closest<SVGElement>('[data-codigo]')?.dataset.codigo
    const lugar = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
    const [x, y] = ampliacion.invert([lugar.x, lugar.y])
    const visibles = puntos.filter(seVe)
    return elegirPais(
      codigo ? { codigo, esPunto: visibles.some((p) => p.codigo === codigo) } : null,
      visibles.map((p) => ({ codigo: p.codigo, distancia: Math.hypot(p.x - x, p.y - y) * ampliacion.k * escala })),
    )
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

  new ResizeObserver(() => {
    const { width, height } = svg.getBoundingClientRect()
    if (width === 0) return
    escala = Math.min(width / ANCHO, height / ALTO)
    ajustar()
  }).observe(svg)

  return {
    nodo: svg,
    pintar(marcas, continentes) {
      const relleno = rellenos(marcas, continentes)
      for (const [codigo, forma] of formas) forma.dataset.estado = relleno(codigo)
      for (const [codigo, circulo] of circulos) circulo.dataset.estado = relleno(codigo)
      svg.classList.toggle('continentes', continentes)
      ajustar()
    },
    acercar: () => void seleccion.call(comportamiento.scaleBy, 2),
    alejar: () => void seleccion.call(comportamiento.scaleBy, 0.5),
    verTodo: () => void seleccion.call(comportamiento.transform, zoomIdentity),
    irA() {},
  }
}
