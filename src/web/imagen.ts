import { calcularCifras } from '../comun/cifras'
import { CONTINENTES } from '../comun/paises'
import type { Continente, Marcas } from '../comun/tipos'
import { ORDEN } from './listado'
import { cargarTopologia, type Colores, dibujar } from './mapa'
import { resumir, T } from './textos'

const ANCHO = 1080
const ALTO = 1350
const MARGEN = 72
const ALTO_MAPA = 562
const NOMBRE = 'mapacheck.png'

const letraTitulo = (puntos: number) => `700 ${puntos}px "Shantell Sans Variable", sans-serif`
const letraNormal = (puntos: number) => `400 ${puntos}px "Atkinson Hyperlegible Next Variable", sans-serif`

/** Los colores que se ven en la página, en el modo claro u oscuro de quien mira. */
function leerColores(): Colores {
  const muestra = document.createElement('span')
  document.body.append(muestra)
  const color = (variable: string, continente = '') => {
    muestra.dataset.continente = continente
    muestra.style.color = `var(--${variable})`
    return getComputedStyle(muestra).color
  }
  const porContinente = (variable: string) =>
    Object.fromEntries(CONTINENTES.map((c) => [c, color(variable, c)])) as Record<Continente, string>
  const colores = {
    mar: color('mar'),
    tierra: color('tierra'),
    costa: color('costa'),
    tinta: color('tinta'),
    tintaSuave: color('tinta-suave'),
    lapiz: porContinente('lapiz'),
    vivido: porContinente('vivido'),
  }
  muestra.remove()
  return colores
}

export async function crearImagen(marcas: Marcas): Promise<Blob> {
  const [topo] = await Promise.all([
    cargarTopologia(),
    document.fonts.load(letraTitulo(40)),
    document.fonts.load(letraNormal(40)),
  ])
  const colores = leerColores()
  const cifras = calcularCifras(marcas)
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO
  lienzo.height = ALTO
  const ctx = lienzo.getContext('2d')!
  const util = ANCHO - MARGEN * 2

  /** Escribe un texto, encogiéndolo si no cabe a lo ancho. */
  function escribir(texto: string, x: number, y: number, puntos: number, letra: (puntos: number) => string, ancho = util) {
    do ctx.font = letra(puntos)
    while (ctx.measureText(texto).width > ancho && --puntos > 20)
    ctx.fillText(texto, x, y)
  }

  ctx.fillStyle = colores.mar
  ctx.fillRect(0, 0, ANCHO, ALTO)
  ctx.fillStyle = colores.tinta
  const { titulo, detalle } = resumir(cifras) ?? { titulo: T.titulo(0, 0), detalle: '' }
  escribir(titulo, MARGEN, 156, 84, letraTitulo)
  ctx.fillStyle = colores.tintaSuave
  escribir(detalle, MARGEN, 214, 36, letraNormal)

  ctx.save()
  ctx.translate(0, 262)
  dibujar(ctx, topo, marcas, ANCHO, ALTO_MAPA, colores)
  ctx.restore()

  ORDEN.forEach((continente, i) => {
    const { visitados, total } = cifras.porContinente[continente]
    const y = 900 + i * 62
    ctx.fillStyle = colores.tinta
    escribir(T.continentes[continente], MARGEN, y, 34, letraTitulo, 330)
    ctx.textAlign = 'right'
    ctx.fillStyle = colores.tintaSuave
    escribir(`${visitados}/${total}`, ANCHO - MARGEN, y, 34, letraNormal, 120)
    ctx.textAlign = 'left'

    const [x, ancho, alto] = [430, 460, 24]
    const cola = (largo: number) => {
      ctx.beginPath()
      ctx.roundRect(x, y - 23, largo, alto, [5, 12, 12, 5])
    }
    ctx.fillStyle = colores.tierra
    cola(ancho)
    ctx.fill()
    if (visitados === 0) return
    ctx.save()
    cola(Math.max(12, (ancho * visitados) / total))
    ctx.clip()
    ctx.fillStyle = colores.lapiz[continente]
    ctx.fillRect(x, y - 23, ancho, alto)
    ctx.fillStyle = colores.vivido[continente]
    for (let raya = x + 16; raya < x + ancho; raya += 27) ctx.fillRect(raya, y - 23, 11, alto)
    ctx.restore()
  })

  ctx.fillStyle = colores.tinta
  ctx.textAlign = 'right'
  escribir('Mapacheck', ANCHO - MARGEN, ALTO - 48, 34, letraTitulo)

  return new Promise((bien, mal) => lienzo.toBlob((b) => (b ? bien(b) : mal(new Error('Sin imagen'))), 'image/png'))
}

const aArchivo = (imagen: Blob): File => new File([imagen], NOMBRE, { type: 'image/png' })

export const puedeCompartir = (): boolean => navigator.canShare?.({ files: [aArchivo(new Blob())] }) ?? false

export async function compartir(imagen: Blob): Promise<void> {
  if (puedeCompartir()) {
    try {
      return await navigator.share({ files: [aArchivo(imagen)] })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      // No se ha podido compartir: se descarga.
    }
  }
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(imagen)
  enlace.download = NOMBRE
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000)
}
