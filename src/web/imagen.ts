import { calcularCifras, viajes } from '../comun/cifras'
import { ORDEN } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { cargarGeografia } from './geografia'
import { TRAZOS } from './mapache'
import { dibujarMapa, leerColores } from './pintura'
import { resumir, sello, T } from './textos'

const ANCHO = 1080
const ALTO = 1350
const MARGEN = 72
const TAPA = 372
const NOMBRE = 'mapacheck.png'

const letra = (puntos: number, peso: number) => `${peso} ${puntos}px "Onest Variable", sans-serif`

/** El pasaporte: la tapa con la cifra, el mapa, el progreso por continente y los últimos sellos. */
export async function crearImagen(marcas: Marcas): Promise<Blob> {
  const [geografia] = await Promise.all([cargarGeografia('mapa'), document.fonts.load(letra(40, 400)), document.fonts.load(letra(40, 800))])
  const colores = leerColores()
  const cifras = calcularCifras(marcas)
  const { numero, resto, detalle } = resumir(cifras) ?? { numero: 0, resto: T.sinPaises, detalle: '' }
  const lienzo = document.createElement('canvas')
  lienzo.width = ANCHO
  lienzo.height = ALTO
  const ctx = lienzo.getContext('2d')!

  /** Escribe un texto, encogiéndolo si no cabe a lo ancho. */
  function escribir(texto: string, x: number, y: number, puntos: number, peso: number, color: string, ancho = ANCHO - MARGEN - x) {
    do ctx.font = letra(puntos, peso)
    while (ctx.measureText(texto).width > ancho && --puntos > 20)
    ctx.fillStyle = color
    ctx.fillText(texto, x, y)
  }
  function caja(x: number, y: number, ancho: number, alto: number, radio: number, color: string) {
    ctx.beginPath()
    ctx.roundRect(x, y, ancho, alto, radio)
    ctx.fillStyle = color
    ctx.fill()
  }

  ctx.fillStyle = colores.fondo
  ctx.fillRect(0, 0, ANCHO, ALTO)

  // La tapa
  ctx.fillStyle = colores.tinta
  ctx.fillRect(0, 0, ANCHO, TAPA)
  ctx.save()
  ctx.translate(MARGEN - 6, 48)
  ctx.scale(1.35, 1.35)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const { d, color, grosor } of TRAZOS) {
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.lineWidth = grosor ?? 0
    if (grosor) ctx.stroke(new Path2D(d))
    else ctx.fill(new Path2D(d))
  }
  ctx.restore()
  escribir('Mapacheck', MARGEN + 100, 108, 40, 800, '#fff')
  escribir(String(numero), MARGEN, 316, 200, 800, colores.relleno.visitado)
  const despues = MARGEN + ctx.measureText(String(numero)).width + 32
  escribir(resto, despues, 262, 60, 800, '#fff')
  escribir(detalle, despues, 314, 32, 400, colores.sobreTinta)

  // El mapa
  caja(0, TAPA, ANCHO, 566, 0, colores.mar)
  ctx.save()
  ctx.translate(0, TAPA + 8)
  dibujarMapa(ctx, geografia, marcas, ANCHO, 550, colores)
  ctx.restore()

  // Los continentes, en dos columnas
  const columna = (ANCHO - MARGEN * 2 - 48) / 2
  ORDEN.forEach((continente, i) => {
    const { visitados, total } = cifras.porContinente[continente]
    const x = MARGEN + (i % 2) * (columna + 48)
    const y = 994 + Math.floor(i / 2) * 78
    escribir(T.continentes[continente], x, y, 28, 600, colores.tinta, columna - 130)
    ctx.textAlign = 'right'
    escribir(T.deTantos(visitados, total), x + columna, y, 28, 400, colores.suave, 130)
    ctx.textAlign = 'left'
    caja(x, y + 16, columna, 12, 6, colores.raya)
    if (visitados > 0) caja(x, y + 16, Math.max(12, (columna * visitados) / total), 12, 6, colores.relleno.visitado)
  })

  // Los sellos que quepan en dos filas
  let [x, y] = [MARGEN, 1232]
  ctx.font = letra(24, 700)
  for (const viaje of viajes(marcas)) {
    const texto = sello(viaje)
    const ancho = ctx.measureText(texto).width + 36
    if (x + ancho > ANCHO - MARGEN) [x, y] = [MARGEN, y + 58]
    if (y > 1290) break
    ctx.beginPath()
    ctx.roundRect(x, y, ancho, 46, 12)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = colores.relleno.visitado
    ctx.setLineDash([7, 5])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = colores.relleno.vivido
    ctx.fillText(texto, x + 18, y + 32)
    x += ancho + 14
  }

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
