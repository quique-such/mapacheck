import { encode } from 'uqr'
import { puestos } from '../comun/cifras'
import { esClave } from '../comun/clave'
import type { Almacen } from './almacen'
import { type Api, ErrorApi, SinConexion } from './api'
import { h, s } from './dom'
import { compartir, crearImagen, puedeCompartir } from './imagen'
import { T } from './textos'
import { abrirVentana, boton, botones, campoEnlace, parrafo, type Ventana } from './ventana'

const enlacePrivado = (clave: string): string => `${location.origin}/#clave=${clave}`

function codigoQr(texto: string): SVGSVGElement {
  const { data, size } = encode(texto, { border: 0 })
  const cuadros = data.flatMap((fila, y) => fila.flatMap((lleno, x) => (lleno ? [`M${x} ${y}h1v1h-1z`] : [])))
  return s(
    'svg',
    { viewBox: `0 0 ${size} ${size}`, class: 'qr', role: 'img', 'aria-label': T.qr, 'shape-rendering': 'crispEdges' },
    s('path', { d: cuadros.join(''), fill: '#000' }),
  )
}

function ponerSinRed(ventana: Ventana, otraVez: () => void) {
  ventana.poner(parrafo(T.sinRed, 'fallo'), botones(boton(T.cerrar, ventana.cerrar, 'discreto'), boton(T.reintentar, otraVez)))
}

export function crearEnlaces(almacen: Almacen, api: Api) {
  let aviso: Ventana | null = null

  /** Hace algo que necesita el servidor; si falla, lo dice en la ventana y deja volver a intentarlo. */
  async function intentar(ventana: Ventana, tarea: () => Promise<void>, otraVez: () => void = () => void intentar(ventana, tarea)) {
    try {
      await tarea()
    } catch {
      if (almacen.conexion === 'borrado') ventana.cerrar()
      else ponerSinRed(ventana, otraVez)
    }
  }

  function privado() {
    const ventana = abrirVentana(T.otroDispositivo)
    void intentar(ventana, async () => {
      const enlace = enlacePrivado(await almacen.clave())
      ventana.poner(
        parrafo(T.otroDispositivoDetalle),
        codigoQr(enlace),
        campoEnlace(T.enlacePrivado, enlace),
        parrafo(T.enlacePrivadoAviso, 'aviso-clave'),
        botones(boton(T.cerrar, ventana.cerrar)),
      )
    })
  }

  function ensenar() {
    let url = ''
    const ventana = abrirVentana(T.ensenar, () => URL.revokeObjectURL(url))
    const previa = h('div', { class: 'vista-previa' })
    const compartirla = boton(puedeCompartir() ? T.compartirImagen : T.descargarImagen, () => {})
    compartirla.disabled = true
    // Se crea al abrir: así el menú de compartir sale al momento de tocar el botón.
    crearImagen(almacen.marcas).then(
      (imagen) => {
        url = URL.createObjectURL(imagen)
        previa.replaceWith(h('img', { class: 'vista-previa', src: url, alt: T.imagen }))
        compartirla.disabled = false
        compartirla.addEventListener('click', () => void compartir(imagen))
      },
      () => previa.replaceWith(parrafo(T.imagenError, 'fallo')),
    )
    const imagen = h('div', { class: 'imagen' }, previa, botones(compartirla))
    const cambiar = (tarea: () => Promise<unknown>) => () =>
      void intentar(
        ventana,
        async () => {
          await tarea()
          pintar()
        },
        pintar,
      )
    function pintar() {
      const { publico } = almacen
      ventana.poner(
        imagen,
        parrafo(T.enlacePublicoDetalle),
        ...(publico ? [campoEnlace(T.enlacePublico, `${location.origin}/v/${publico}`)] : []),
        botones(
          publico
            ? boton(T.desactivarEnlace, cambiar(almacen.desactivarPublico), 'discreto')
            : boton(T.crearEnlace, cambiar(almacen.activarPublico), 'discreto'),
          boton(T.cerrar, ventana.cerrar),
        ),
      )
    }
    pintar()
  }

  function borrar() {
    const ventana = abrirVentana(T.borrar)
    const confirmar = () => void intentar(ventana, async () => (await almacen.borrar(), ventana.cerrar()))
    ventana.poner(
      parrafo(T.borrarDetalle),
      botones(boton(T.borrarSi, confirmar, 'discreto'), boton(T.cancelar, ventana.cerrar)),
    )
  }

  function enlaceMalo() {
    const ventana = abrirVentana(T.enlaceMalo)
    ventana.poner(parrafo(T.enlaceMaloDetalle), botones(boton(T.cerrar, ventana.cerrar)))
  }

  function preguntar(clave: string, anterior: string, paises: number) {
    const ventana = abrirVentana(T.yaTienes)
    const elegir = (juntar: boolean) => () =>
      void intentar(ventana, async () => (await almacen.abrir(clave, juntar), ventana.cerrar()))
    ventana.poner(
      parrafo(T.yaTienesDetalle(paises)),
      parrafo(T.yaTienesAnterior),
      campoEnlace(T.enlacePrivado, enlacePrivado(anterior)),
      botones(
        boton(T.dejarlo, ventana.cerrar, 'discreto'),
        boton(T.usarEnlace, elegir(false)),
        boton(T.juntar, elegir(true)),
      ),
    )
  }

  /** Aquí no hay mapa, pero el enlace puede ser de otra persona: que se sepa antes de marcar nada en él. */
  function confirmar(clave: string, paises: number) {
    const ventana = abrirVentana(T.abrirMapa)
    const abrir = () => void intentar(ventana, async () => (await almacen.abrir(clave, false), ventana.cerrar()))
    ventana.poner(
      parrafo(T.abrirMapaDetalle(paises)),
      botones(boton(T.hacerElMio, ventana.cerrar, 'discreto'), boton(T.abrirMapaSi, abrir)),
    )
  }

  async function abrirClave(clave: string): Promise<void> {
    if (!esClave(clave)) return enlaceMalo()
    try {
      // Hasta que el servidor no conteste no se sabe si aquí ya había un mapa.
      if (almacen.conexion !== 'guardado') await almacen.recoger()
      if (almacen.conexion === 'sin-conexion') throw new SinConexion()
      const { marcas } = await api.mirar(clave)
      const paises = puestos(marcas).length
      if (almacen.conexion === 'borrado') almacen.empezarDeCero()
      if (puestos(almacen.marcas).length === 0) return confirmar(clave, paises)
      const actual = await almacen.clave()
      if (actual !== clave) preguntar(clave, actual, paises)
    } catch (error) {
      if (error instanceof ErrorApi) return enlaceMalo()
      if (almacen.conexion === 'borrado') return abrirClave(clave)
      const ventana = abrirVentana(T.sinConexion)
      ponerSinRed(ventana, () => {
        ventana.cerrar()
        void abrirClave(clave)
      })
    }
  }

  /** Si la dirección lleva una clave, la quita de la vista enseguida y, cuando se pueda, abre ese mapa. */
  async function abrirDesdeUrl(antes: Promise<void> = Promise.resolve()): Promise<void> {
    const trozo = /^#clave=(.*)$/.exec(location.hash)
    if (!trozo) return
    history.replaceState(null, '', location.pathname)
    await antes
    await abrirClave(trozo[1]!)
  }

  function avisarBorrado() {
    if (aviso) return
    const ventana = abrirVentana(T.borrado, () => {
      aviso = null
      // Mientras no se decida nada, el mapa no se puede tocar: se vuelve a preguntar.
      if (almacen.conexion === 'borrado') avisarBorrado()
    })
    aviso = ventana
    ventana.poner(parrafo(T.borradoDetalle), botones(boton(T.empezarDeCero, almacen.empezarDeCero)))
  }

  const pie = h(
    'div',
    { class: 'pie' },
    boton(T.ensenar, ensenar),
    boton(T.otroDispositivo, privado),
    boton(T.borrar, borrar, 'discreto'),
  )

  return {
    botones: pie,
    abrirDesdeUrl,
    pintar() {
      pie.hidden = puestos(almacen.marcas).length === 0
      if (almacen.conexion === 'borrado') avisarBorrado()
      // Se ha resuelto por otro lado: con un enlace, o en otra pestaña.
      else aviso?.cerrar()
    },
  }
}
