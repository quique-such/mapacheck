import { geoDistance } from 'd3-geo'
import { hastaAno } from '../comun/cifras'
import { type Parada, recorrido } from '../comun/recorrido'
import type { Marcas } from '../comun/tipos'
import { cargarGeografia, type Geografia, lugares } from './geografia'
import { camino, type Lugar, type Medio, medioPara } from './vehiculos'

/** Lo que se dibuja encima del globo o del mapa mientras se viaja. */
export interface Trayecto {
  /** Los caminos ya hechos, y el de ahora hasta donde se va. */
  tramos: Lugar[][]
  vehiculo: { medio: Medio; lugar: Lugar; anterior: Lugar } | null
}

interface Avisos {
  /** Null para quitarlo. */
  dibujar(trayecto: Trayecto | null): void
  /** Los países que se ven en este momento del viaje, y el año. */
  alLlegar(visibles: Marcas, ano: number): void
  alAcabar(): void
}

/** Todo el viaje cabe en unos 45 segundos, sin ir ni muy lento ni a saltos. */
const DURACION_TOTAL = 45_000
const TRAMO_MINIMO = 600
const TRAMO_MAXIMO = 1700
const PARADA = 350
const SIN_VEHICULO = 700
/** A partir de esta distancia, en radianes, un tramo dura lo máximo. */
const LEJOS = 1.2

/** Recorre los viajes en orden, con un coche, un barco o un avión de un país al siguiente. */
export function crearViaje({ dibujar, alLlegar, alAcabar }: Avisos) {
  let turno = 0
  let paradas: Parada[] = []
  let siguiente = 0
  let visibles: Marcas = {}
  let marcas: Marcas = {}
  let aqui: string | null = null
  let tramos: Lugar[][] = []
  let hecho = 0
  let conVehiculo = true

  function olvidar() {
    turno++
    paradas = []
    tramos = []
    hecho = 0
    dibujar(null)
  }

  const fotograma = () => new Promise<number>(requestAnimationFrame)

  /** Deja pasar un rato, llamando a `paso` con la parte que va. Devuelve false si se ha interrumpido. */
  async function durante(ms: number, mio: number, desde: number, paso?: (parte: number) => void): Promise<boolean> {
    let antes = await fotograma()
    let parte = desde
    while (mio === turno && parte < 1) {
      const ahora = await fotograma()
      // Con la pestaña oculta no corre el tiempo de golpe.
      parte = Math.min(1, parte + Math.min(100, ahora - antes) / ms)
      antes = ahora
      if (mio === turno) paso?.(parte)
    }
    return mio === turno
  }

  async function ir(parada: Parada, geografia: Geografia, sitios: Map<string, Lugar>, mio: number): Promise<boolean> {
    const [desde, hasta] = [aqui && sitios.get(aqui), sitios.get(parada.codigo)!]
    if (!conVehiculo) return durante(SIN_VEHICULO, mio, 0)
    if (!desde || aqui === parada.codigo) {
      dibujar({ tramos, vehiculo: { medio: 'avion', lugar: hasta, anterior: hasta } })
      return durante(PARADA, mio, 0)
    }
    const medio = medioPara(geografia, desde, hasta)
    const base = Math.min(TRAMO_MAXIMO, Math.max(TRAMO_MINIMO, DURACION_TOTAL / paradas.length))
    const ms = base * (0.6 + 0.4 * Math.min(1, geoDistance(desde, hasta) / LEJOS))
    const entero = await durante(ms, mio, hecho, (parte) => {
      hecho = parte
      // Arranca y frena con suavidad.
      const suave = parte < 0.5 ? 2 * parte * parte : 1 - (2 - 2 * parte) ** 2 / 2
      const puntos = camino(desde, hasta, Math.max(0.001, suave))
      dibujar({ tramos: [...tramos, puntos], vehiculo: { medio, lugar: puntos.at(-1)!, anterior: puntos.at(-2)! } })
    })
    if (entero) tramos = [...tramos, camino(desde, hasta)]
    return entero
  }

  async function seguir() {
    const mio = ++turno
    const geografia = await cargarGeografia('mapa-ligero')
    const sitios = new Map(lugares(geografia.paises).map((l) => [l.codigo, l.centro]))
    while (siguiente < paradas.length) {
      const parada = paradas[siguiente]!
      if (!(await ir(parada, geografia, sitios, mio))) return
      hecho = 0
      siguiente++
      aqui = parada.codigo
      visibles = { ...visibles, [aqui]: marcas[aqui]! }
      alLlegar(visibles, parada.ano)
      if (conVehiculo && !(await durante(PARADA, mio, 0))) return
    }
    if (mio !== turno) return
    // Se deja dibujado todo el recorrido, ya sin vehículo.
    dibujar(conVehiculo ? { tramos, vehiculo: null } : null)
    paradas = []
    alAcabar()
  }

  return {
    /** Empieza, o sigue por donde se había pausado. Con un año, desde ese año. */
    async reproducir(nuevas: Marcas, desdeAno: number | null, vehiculo: boolean) {
      conVehiculo = vehiculo
      if (paradas.length === 0) {
        const mio = ++turno
        const sitios = new Map(lugares((await cargarGeografia('mapa-ligero')).paises).map((l) => [l.codigo, l.centro]))
        if (mio !== turno) return
        const plan = recorrido(nuevas, (a, b) => geoDistance(sitios.get(a)!, sitios.get(b)!))
        let hechas = plan.paradas.filter((p) => desdeAno !== null && p.ano <= desdeAno)
        // Si ya no queda nada por delante, se empieza por el principio.
        if (hechas.length === plan.paradas.length) [hechas, desdeAno] = [[], null]
        marcas = nuevas
        paradas = plan.paradas.slice(hechas.length)
        siguiente = 0
        tramos = []
        hecho = 0
        aqui = hechas.at(-1)?.codigo ?? plan.salida
        visibles = hastaAno(nuevas, desdeAno ?? -Infinity)
        if (paradas[0]) alLlegar(visibles, desdeAno ?? paradas[0].ano)
      }
      await seguir()
    },
    /** Se queda donde está, para seguir luego. Si ya había acabado, se quita el recorrido. */
    pausar() {
      if (paradas.length > 0) turno++
      else olvidar()
    },
    olvidar,
  }
}
