import type { Almacen } from './almacen'
import { T } from './textos'
import { abrirVentana, boton, botones, campoEnlace, parrafo, type Ventana } from './ventana'

export function ponerSinRed(ventana: Ventana, otraVez: () => void) {
  ventana.poner(parrafo(T.sinRed, 'fallo'), botones(boton(T.cerrar, ventana.cerrar, 'discreto'), boton(T.reintentar, otraVez)))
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
  } catch {
    if (almacen.conexion === 'borrado') ventana.cerrar()
    else ponerSinRed(ventana, otraVez)
  }
}

interface Pregunta {
  detalle: string
  /** El botón para cambiar al otro mapa. */
  usar: string
  /** El enlace del mapa que hay ahora aquí, para no perderlo. */
  anterior: string
  elegir: (juntar: boolean) => Promise<unknown>
}

/** Aquí ya hay un mapa y se quiere abrir otro: juntarlos, cambiar o dejarlo. */
export function preguntarMapa(almacen: Almacen, { detalle, usar, anterior, elegir }: Pregunta) {
  const ventana = abrirVentana(T.yaTienes)
  const hacer = (juntar: boolean) => () => void intentar(almacen, ventana, async () => (await elegir(juntar), ventana.cerrar()))
  ventana.poner(
    parrafo(detalle),
    parrafo(T.yaTienesAnterior),
    campoEnlace(T.enlacePrivado, anterior),
    botones(boton(T.dejarlo, ventana.cerrar, 'discreto'), boton(usar, hacer(false)), boton(T.juntar, hacer(true))),
  )
}
