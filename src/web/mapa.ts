import { geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, type ZoomTransform, zoomIdentity } from 'd3-zoom'
import { s } from './dom'
import { elegirPais, type Geografia, lugares, PEQUENO } from './geografia'
import { calcularPuntos, type OpcionesVista, proyectar, type Punto, rellenos, type Vista } from './pintura'
import { T } from './textos'
import { DIBUJOS, posturaDe, TAMANO_VEHICULO } from './vehiculos'
import type { Trayecto } from './viaje'

const ANCHO = 960
const ALTO = 500
const ZOOM_MAXIMO = 120

/** El mapa plano. Se carga aparte, porque solo hace falta si se pide. */
export function crearMapa({ paises, disputas }: Geografia, { alTocar, alAmpliar, alPasar }: OpcionesVista): Vista {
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
  const rutaFondo = s('path', { class: 'ruta-fondo' })
  const ruta = s('path', { class: 'ruta' })
  const vehiculo = s('path', { class: 'vehiculo', hidden: true })
  let ultimo: Trayecto | null = null
  const capa = s(
    'g',
    {},
    s('path', { d: trazo({ type: 'Sphere' }), class: 'mar' }),
    s('g', {}, ...formas.values()),
    s('path', { d: lineas, class: 'disputa-fondo' }),
    s('path', { d: lineas, class: 'disputa' }),
    s('g', {}, ...circulos.values()),
    rutaFondo,
    ruta,
    vehiculo,
  )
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
      const marcado = circulo.dataset.estado !== 'nada'
      // En pantallas pequeñas y sin ampliar hay muchos juntos: los no marcados van más finos.
      const radio = marcado ? 4 : Math.min(1.8, Math.max(1, 1.8 * escala * ampliacion.k))
      circulo.setAttribute('r', String(radio * porPixel))
    }
    svg.classList.toggle('ampliado', ampliacion.k > 1)
    alAmpliar(ampliacion.k <= 1, ampliacion.k >= ZOOM_MAXIMO)
    // El vehículo mide siempre lo mismo en pantalla.
    if (ultimo?.vehiculo) vista.ponerTrayecto(ultimo)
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
      codigo ?? null,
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
    alPasar(codigo ? { codigo } : null, e)
    svg.classList.toggle('sobre-pais', codigo !== null && alTocar !== null)
  })

  svg.addEventListener('pointerleave', (e) => alPasar(null, e))

  new ResizeObserver(() => {
    const { width, height } = svg.getBoundingClientRect()
    if (width === 0) return
    escala = Math.min(width / ANCHO, height / ALTO)
    ajustar()
  }).observe(svg)

  const vista: Vista = {
    nodo: svg,
    pintar(marcas) {
      const relleno = rellenos(marcas)
      for (const [codigo, forma] of formas) forma.dataset.estado = relleno(codigo)
      for (const [codigo, circulo] of circulos) circulo.dataset.estado = relleno(codigo)
      ajustar()
    },
    acercar: () => void seleccion.call(comportamiento.scaleBy, 2),
    alejar: () => void seleccion.call(comportamiento.scaleBy, 0.5),
    verTodo: () => void seleccion.call(comportamiento.transform, zoomIdentity),
    irA() {},
    ponerTrayecto(trayecto) {
      ultimo = trayecto
      ruta.setAttribute('d', (trayecto && trazo({ type: 'MultiLineString', coordinates: trayecto.tramos })) ?? '')
      rutaFondo.setAttribute('d', ruta.getAttribute('d')!)
      const coche = trayecto?.vehiculo
      vehiculo.toggleAttribute('hidden', !coche)
      if (!coche) return
      const [x, y] = proyeccion(coche.lugar)!
      const [ax, ay] = proyeccion(coche.anterior)!
      const { angulo, espejo } = posturaDe(coche.medio, x - ax, y - ay)
      const tamano = TAMANO_VEHICULO / 24 / (ampliacion.k * escala)
      vehiculo.setAttribute('d', DIBUJOS[coche.medio])
      vehiculo.setAttribute('transform', `translate(${x} ${y}) rotate(${(angulo * 180) / Math.PI}) scale(${espejo ? -tamano : tamano} ${tamano}) translate(-12 -12)`)
    },
  }
  return vista
}
