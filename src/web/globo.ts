import { geoCentroid, geoContains, geoDistance, geoGraticule10, geoOrthographic, type GeoPath, geoPath } from 'd3-geo'
import type { Feature, Polygon } from 'geojson'
import { estadoVisible, viajes } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { cargarGeografia, elegirPais, type Geografia, lugares, PEQUENO } from './geografia'
import { leerColores, type OpcionesVista, pintarPaises, pintarPunto, rellenos, type Vista } from './pintura'
import { T } from './textos'
import { DIBUJOS, posturaDe, TAMANO_VEHICULO } from './vehiculos'
import type { Trayecto } from './viaje'

const ZOOM_MAXIMO = 60
/** A partir de aquí se nota que el mapa del globo es ligero, y se usa el detallado. */
const ZOOM_DETALLE = 4
const MARGEN = 14
/** Una vuelta entera de bienvenida, en segundos. Se para en cuanto se toca. */
const VUELTA = 60
const VIAJE = 700
const LATITUD_MAXIMA = 85
/** Cuánto se acerca la cámara al vehículo en cada fotograma. */
const SEGUIR = 0.12
const CASA: [number, number] = [8, 28]

type Giro = [number, number]

/** Más de 2 no se nota y cuesta el doble de dibujar. */
const densidadDe = () => Math.min(2, devicePixelRatio)

/** Dónde mirar al empezar: donde se ha vivido o, si no, el último viaje. */
function casaDe(marcas: Marcas): string | undefined {
  return Object.keys(marcas).find((c) => estadoVisible(marcas[c]) === 'vivido') ?? viajes(marcas)[0]?.codigo
}

/** Lo que hace falta calcular una vez para dibujar deprisa. */
function preparar(geografia: Geografia) {
  // Cada isla por separado, para no dibujar las que están detrás ni las que no llegan a verse.
  // El alcance va en radianes: por el radio del globo da los píxeles.
  const trozos = geografia.paises.flatMap((f) => {
    const { geometry } = f
    const poligonos = geometry.type === 'MultiPolygon' ? geometry.coordinates : geometry.type === 'Polygon' ? [geometry.coordinates] : []
    return poligonos.map((coordinates) => {
      const forma: Feature<Polygon> = { type: 'Feature', id: f.id!, properties: null, geometry: { type: 'Polygon', coordinates } }
      const centro = geoCentroid(forma)
      return { forma, centro, alcance: Math.max(...coordinates[0]!.map((p) => geoDistance(centro, p as [number, number]))) }
    })
  })
  const alcances = new Map(trozos.map((t) => [t.forma.geometry.coordinates, t.alcance]))
  const sitios = lugares(geografia.paises).map(({ codigo, centro, forma }) => ({
    codigo,
    centro,
    medida: forma ? 2 * alcances.get(forma.coordinates)! : 0,
  }))
  return { disputas: geografia.disputas, trozos, sitios }
}

export function crearGlobo(ligera: Geografia, { alTocar, alAmpliar, alPasar, alAgarrar }: OpcionesVista): Vista {
  const lienzo = h('canvas', { class: 'globo', role: 'img', 'aria-label': T.globo })
  const ctx = lienzo.getContext('2d')!
  const colores = leerColores()
  const rejilla = geoGraticule10()
  const ligeros = preparar(ligera)
  let detallados: typeof ligeros | null = null
  /** El detallado solo mientras está ampliado: con el globo entero iría a tirones. */
  const datos = () => (ampliacion >= ZOOM_DETALLE && detallados) || ligeros
  const centros = new Map(ligeros.sitios.map((s) => [s.codigo, s.centro]))

  let pedido = false
  /** Al ampliar se cambia al mapa detallado; mientras llega, o si falla, se sigue con el ligero. */
  function pedirDetalle() {
    if (pedido || ampliacion < ZOOM_DETALLE) return
    pedido = true
    cargarGeografia('mapa').then(
      (detallada) => {
        detallados = preparar(detallada)
        repintar()
      },
      () => (pedido = false),
    )
  }

  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches

  let giro: Giro = [-CASA[0], -CASA[1]]
  let ampliacion = 1
  let ancho = 0
  let alto = 0
  let relleno = rellenos({})
  let tocado = false
  let fotograma = 0
  let animando = false
  let senalando = 0
  /** Dónde está el ratón, si está encima. Mientras, el globo se queda quieto para poder apuntar. */
  let raton: { clientX: number; clientY: number } | null = null

  // Un dedo gira; dos dedos amplían. En vertical y sin ampliar, el dedo desplaza la página.
  const dedos = new Map<number, { x: number; y: number }>()

  // Sin precisión añadida: los tramos de los países ya son cortos, y así gira mucho más fluido.
  const proyeccion = geoOrthographic().clipAngle(90).precision(0)
  const radio = () => (Math.min(ancho, alto) / 2 - MARGEN) * ampliacion

  let densidad = 0
  function ajustarLienzo() {
    densidad = densidadDe()
    lienzo.width = Math.round(ancho * densidad)
    lienzo.height = Math.round(alto * densidad)
  }

  function dibujar() {
    if (ancho === 0 || lienzo.offsetParent === null) return
    // Al pasar la ventana a otra pantalla puede cambiar la densidad sin cambiar el tamaño.
    if (densidad !== densidadDe()) ajustarLienzo()
    ctx.setTransform(densidad, 0, 0, densidad, 0, 0)
    ctx.clearRect(0, 0, ancho, alto)
    const r = radio()
    // Con el globo ampliado solo se ve una parte: lo de fuera no se dibuja.
    const horizonte = Math.asin(Math.min(1, Math.hypot(ancho, alto) / 2 / r))
    proyeccion.rotate(giro).translate([ancho / 2, alto / 2]).scale(r).clipAngle(Math.min(90, horizonte * 57.3 * 1.05))
    const trazo = geoPath(proyeccion, ctx)
    ctx.beginPath()
    trazo({ type: 'Sphere' })
    ctx.fillStyle = colores.mar
    ctx.fill()
    ctx.beginPath()
    trazo(rejilla)
    ctx.lineWidth = 0.6
    ctx.strokeStyle = colores.raya
    ctx.stroke()
    const frente = mirando()
    // Mientras gira no se dibujan las islas más pequeñas: así va fluido en el móvil. Al parar, vuelven.
    const minimo = dedos.size > 0 || animando || trayecto?.vehiculo ? 2.5 : 0.6
    const visibles = datos().trozos.filter((t) => t.alcance * r > minimo && geoDistance(t.centro, frente) - t.alcance < horizonte)
    pintarPaises(ctx, { paises: visibles.map((t) => t.forma), disputas: datos().disputas }, proyeccion, relleno, colores)
    for (const { codigo, centro, medida } of datos().sitios) {
      if (medida * r >= PEQUENO || !deCara(centro)) continue
      const [x, y] = proyeccion(centro)!
      const como = relleno(codigo)
      pintarPunto(ctx, x, y, como, como === 'nada' ? 1.6 : 4, colores)
    }
    if (trayecto) dibujarTrayecto(trayecto, trazo)
    // Al ampliar o girar cambia lo que hay debajo del ratón, aunque no se mueva.
    if (raton) senalar()
  }

  let trayecto: Trayecto | null = null
  const siluetas = new Map(Object.entries(DIBUJOS).map(([medio, d]) => [medio, new Path2D(d)]))
  function dibujarTrayecto({ tramos, vehiculo }: Trayecto, trazo: GeoPath) {
    ctx.beginPath()
    trazo({ type: 'MultiLineString', coordinates: tramos })
    ctx.lineCap = 'round'
    ctx.lineWidth = 4.5
    ctx.strokeStyle = colores.fondo
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = colores.tinta
    ctx.stroke()
    if (!vehiculo || !deCara(vehiculo.lugar)) return
    const [x, y] = proyeccion(vehiculo.lugar)!
    const [ax, ay] = proyeccion(vehiculo.anterior)!
    const { angulo, espejo } = posturaDe(vehiculo.medio, x - ax, y - ay)
    const tamano = TAMANO_VEHICULO / 24
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angulo)
    ctx.scale(espejo ? -tamano : tamano, tamano)
    ctx.translate(-12, -12)
    const silueta = siluetas.get(vehiculo.medio)!
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = colores.fondo
    ctx.stroke(silueta)
    ctx.fillStyle = colores.tinta
    ctx.fill(silueta)
    ctx.restore()
  }

  const mirando = (): [number, number] => [-giro[0], -giro[1]]
  const deCara = (lugar: [number, number]) => geoDistance(lugar, mirando()) < Math.PI / 2 - 0.02

  const repintar = () => {
    cancelAnimationFrame(fotograma)
    fotograma = requestAnimationFrame(dibujar)
  }

  /** Repite un paso en cada fotograma hasta que devuelve false. Otro movimiento lo sustituye. */
  let movimiento = 0
  function animar(paso: (transcurrido: number) => boolean) {
    const suyo = ++movimiento
    animando = true
    let inicio: number | null = null
    const seguir = (ahora: number) => {
      if (suyo !== movimiento) return
      const antes = giro
      animando = paso(ahora - (inicio ??= ahora))
      if (giro !== antes || !animando) dibujar()
      if (animando) requestAnimationFrame(seguir)
    }
    requestAnimationFrame(seguir)
  }

  function parar() {
    tocado = true
    animando = false
    movimiento++
  }

  function ampliar(cuanto: number) {
    parar()
    ampliacion = Math.min(ZOOM_MAXIMO, Math.max(1, ampliacion * cuanto))
    lienzo.classList.toggle('ampliado', ampliacion > 1)
    alAmpliar(ampliacion <= 1, ampliacion >= ZOOM_MAXIMO)
    pedirDetalle()
    repintar()
  }

  function girarHasta(destino: Giro) {
    parar()
    if (sinMovimiento) {
      giro = destino
      return repintar()
    }
    const desde = giro
    // Por el camino más corto.
    const vuelta = ((((destino[0] - desde[0]) % 360) + 540) % 360) - 180
    animar((t) => {
      const parte = Math.min(1, t / VIAJE)
      const suave = 1 - (1 - parte) ** 3
      giro = [desde[0] + vuelta * suave, desde[1] + (destino[1] - desde[1]) * suave]
      return parte < 1
    })
  }

  let arrastrado = 0
  let separacion = 0
  const separados = () => {
    const [a, b] = [...dedos.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  lienzo.addEventListener('pointerdown', (e) => {
    if (e.button) return
    parar()
    alAgarrar()
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
    lienzo.setPointerCapture(e.pointerId)
    if (dedos.size === 1) arrastrado = 0
    separacion = separados()
  })
  lienzo.addEventListener('pointermove', (e) => {
    const antes = dedos.get(e.pointerId)
    if (!antes) {
      if (e.pointerType !== 'mouse') return
      raton = { clientX: e.clientX, clientY: e.clientY }
      return senalar()
    }
    alPasar(null, e)
    const [dx, dy] = [e.clientX - antes.x, e.clientY - antes.y]
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
    arrastrado += Math.hypot(dx, dy)
    if (dedos.size > 1) {
      const ahora = separados()
      if (separacion > 0) ampliar(ahora / separacion)
      separacion = ahora
      return
    }
    const grados = 57.3 / radio()
    giro = [giro[0] + dx * grados, Math.max(-LATITUD_MAXIMA, Math.min(LATITUD_MAXIMA, giro[1] - dy * grados))]
    repintar()
  })
  /** Qué hay debajo del ratón. Como mucho, una vez por fotograma. */
  function senalar() {
    cancelAnimationFrame(senalando)
    senalando = requestAnimationFrame(() => {
      if (!raton || dedos.size > 0) return
      const caja = lienzo.getBoundingClientRect()
      const codigo = paisEn(raton.clientX - caja.left, raton.clientY - caja.top)
      alPasar(codigo ? { codigo } : null, raton)
      lienzo.classList.toggle('sobre-pais', codigo !== null && alTocar !== null)
    })
  }
  lienzo.addEventListener('pointerleave', (e) => {
    raton = null
    alPasar(null, e)
  })

  const soltar = (e: PointerEvent) => {
    dedos.delete(e.pointerId)
    separacion = 0
    repintar()
  }
  lienzo.addEventListener('pointercancel', soltar)
  lienzo.addEventListener('pointerup', soltar)
  // En «click» y no al levantar el dedo: si no, el clic que manda el móvil después caería en la ficha recién abierta.
  lienzo.addEventListener('click', (e) => {
    if (arrastrado >= 6) return
    const caja = lienzo.getBoundingClientRect()
    const codigo = paisEn(e.clientX - caja.left, e.clientY - caja.top)
    if (codigo) alTocar?.(codigo)
  })
  lienzo.addEventListener(
    'wheel',
    (e) => {
      // Como en el mapa: la rueda sola desplaza la página.
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      ampliar(Math.exp(-e.deltaY * 0.01))
    },
    { passive: false },
  )

  function paisEn(x: number, y: number): string | null {
    const r = radio()
    if (Math.hypot(x - ancho / 2, y - alto / 2) > r) return null
    const lugar = proyeccion.invert!([x, y])!
    // Primero se descarta por distancia: mirar forma por forma es caro para hacerlo al mover el ratón.
    const debajo = datos().trozos.find((t) => geoDistance(t.centro, lugar) <= t.alcance && geoContains(t.forma, lugar))
    const codigo = debajo && String(debajo.forma.id)
    const pequenos = datos().sitios.filter((s) => s.medida * r < PEQUENO && deCara(s.centro))
    return elegirPais(
      codigo ?? null,
      pequenos.map((s) => {
        const [px, py] = proyeccion(s.centro)!
        return { codigo: s.codigo, distancia: Math.hypot(px - x, py - y) }
      }),
    )
  }

  new ResizeObserver(() => {
    const caja = lienzo.getBoundingClientRect()
    if (caja.width === 0) return
    ancho = caja.width
    alto = caja.height
    ajustarLienzo()
    dibujar()
  }).observe(lienzo)

  const mirarA = (codigo: string | undefined): Giro => {
    const [lon, lat] = centros.get(codigo ?? '') ?? CASA
    return [-lon, -Math.max(-LATITUD_MAXIMA, Math.min(LATITUD_MAXIMA, lat))]
  }

  let casa: string | undefined
  if (!sinMovimiento) {
    // La vuelta de bienvenida va a 30 imágenes por segundo y se para si el globo no está a la vista.
    let aLaVista = true
    let ultima = 0
    const vigia = new IntersectionObserver(([e]) => (aLaVista = e!.isIntersecting))
    vigia.observe(lienzo)
    animar((t) => {
      if (!aLaVista || raton) ultima = t
      else if (t - ultima > 30) {
        giro = [giro[0] + ((t - ultima) / 1000 / VUELTA) * 360, giro[1]]
        ultima = t
      }
      return t < VUELTA * 1000
    })
  }

  return {
    nodo: lienzo,
    pintar(marcas) {
      relleno = rellenos(marcas)
      // Solo la primera vez que hay países: luego, con la línea de tiempo, no debe ir dando saltos.
      if (!tocado && !casa && casaDe(marcas)) giro = mirarA((casa = casaDe(marcas)))
      repintar()
    },
    acercar: () => ampliar(1.8),
    alejar: () => ampliar(1 / 1.8),
    verTodo: () => ampliar(0),
    irA: (codigo) => girarHasta(mirarA(codigo)),
    ponerTrayecto(nuevo) {
      if (nuevo?.vehiculo) {
        if (!trayecto) parar()
        // La cámara sigue al vehículo con un poco de retraso, por el camino más corto.
        const [lon, lat] = nuevo.vehiculo.lugar
        const vuelta = ((((-lon - giro[0]) % 360) + 540) % 360) - 180
        giro = [giro[0] + vuelta * SEGUIR, giro[1] + (-Math.max(-60, Math.min(60, lat)) - giro[1]) * SEGUIR]
      }
      trayecto = nuevo
      repintar()
    },
  }
}
