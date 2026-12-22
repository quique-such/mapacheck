import { type Eleccion, SIN_CUENTA } from '../comun/contrato'
import type { Almacen } from './almacen'
import { ErrorApi } from './api'
import { T } from './textos'
import { abrirVentana, boton, botones, campoEnlace, parrafo, type Ventana } from './ventana'

function ponerSinRed(ventana: Ventana, otraVez: () => void) {
  ventana.poner(parrafo(T.sinRed, 'fallo'), botones(boton(T.cerrar, ventana.cerrar, 'discreto'), boton(T.reintentar, otraVez)))
}

export function avisar(titulo: string, detalle: string) {
  const ventana = abrirVentana(titulo)
  ventana.poner(parrafo(detalle), botones(boton(T.cerrar, ventana.cerrar)))
}

export function avisarSinRed(otraVez: () => void) {
  const ventana = abrirVentana(T.sinConexion)
  ponerSinRed(ventana, () => {
    ventana.cerrar()
    otraVez()
  })
}

/** Hace algo que necesita el servidor; si falla, lo dice en la ventana y deja volver a intentarlo. */
export async function intentar(
  almacen: Almacen,
  ventana: Ventana,
  tarea: () => Promise<void>,
  otraVez: () => void = () => void intentar(almacen, ventana, tarea),
) {
  try {
    await tarea()
  } catch (error) {
    if (almacen.conexion === 'borrado') ventana.cerrar()
    else if (error instanceof ErrorApi && error.codigo === SIN_CUENTA) {
      ventana.cerrar()
      avisar(T.googleCaducado, T.googleErrorDetalle)
    } else ponerSinRed(ventana, otraVez)
  }
}

/** Para un botón: hace algo y, si sale bien, cierra la ventana. */
export const alHacer = (almacen: Almacen, ventana: Ventana, tarea: () => Promise<unknown>) => () =>
  void intentar(almacen, ventana, async () => {
    await tarea()
    ventana.cerrar()
  })

interface Pregunta {
  detalle: string
  /** El botón para cambiar al otro mapa. */
  usar: string
  /** El enlace del mapa que hay ahora aquí, para no perderlo. */
  anterior: string
  elegir: (que: Eleccion) => Promise<unknown>
}

/** Aquí ya hay un mapa y se quiere abrir otro: juntarlos, cambiar o dejarlo. */
export function preguntarMapa(almacen: Almacen, { detalle, usar, anterior, elegir }: Pregunta) {
  const ventana = abrirVentana(T.yaTienes)
  const hacer = (que: Eleccion) => alHacer(almacen, ventana, () => elegir(que))
  ventana.poner(
    parrafo(detalle),
    parrafo(T.yaTienesAnterior),
    campoEnlace(T.enlacePrivado, anterior),
    botones(boton(T.dejarlo, ventana.cerrar, 'discreto'), boton(usar, hacer('usar')), boton(T.juntar, hacer('juntar'))),
  )
}
