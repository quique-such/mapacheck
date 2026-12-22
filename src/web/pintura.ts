import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo'
import { calcularCifras, estadoVisible, estuvo } from '../comun/cifras'
import { PAIS } from '../comun/paises'
import type { Estado, Marcas } from '../comun/tipos'
import { type Geografia, type Lugar, lugares, PEQUENO } from './geografia'

// Lo que comparten el globo, el mapa plano y la imagen.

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

export const proyectar = (ancho: number, alto: number, margen = 4): GeoProjection =>
  geoNaturalEarth1().fitExtent([[margen, margen], [ancho - margen, alto - margen]], { type: 'Sphere' })

export interface Punto {
  codigo: string
  x: number
  y: number
  /** Tamaño del país sin ampliar, en unidades del dibujo. */
  medida: number
}

export function calcularPuntos(sitios: Lugar[], proyeccion: GeoProjection): Punto[] {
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
    sobreTinta: color('sobre-tinta'),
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
