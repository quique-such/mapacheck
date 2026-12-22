import { geoContains, geoDistance, geoInterpolate } from 'd3-geo'
import type { Geografia } from './geografia'

export type Medio = 'coche' | 'barco' | 'avion'
export type Lugar = [number, number]

/** Dibujos de 24×24 que miran a la derecha. El avión se ve desde arriba y gira; los otros, de lado. */
export const DIBUJOS: Record<Medio, string> = {
  avion:
    'M22.5 12c0 1-1 1.7-2.6 1.7h-5.2L9.8 22H7.6l2.3-8.3H5.4l-1.9 2.5H1.7L2.9 12 1.7 7.8h1.8l1.9 2.5h4.5L7.6 2h2.2l4.9 8.3h5.2c1.6 0 2.6.7 2.6 1.7Z',
  coche:
    'M2 15.5v-3c0-.9.6-1.6 1.5-1.8l2.4-.4 2.5-3.5c.5-.7 1.3-1.1 2.1-1.1h4.6c.8 0 1.5.3 2 .9l2.9 3.7 1.4.3c1 .3 1.6 1.1 1.6 2.1v2.8h-1.5a2.7 2.7 0 0 1-5.4 0H7.9a2.7 2.7 0 0 1-5.4 0Zm7.7-7.6L8 10.3h4V7.3h-1.2c-.4 0-.8.2-1.1.6Zm3.9 2.4h4.2l-1.9-2.5c-.2-.3-.6-.5-1-.5h-1.3ZM5.2 13.8a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Zm10.8 0a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z',
  barco: 'M2 15.5h20l-2.3 4.3c-.4.7-1 1.2-1.8 1.2H6.1c-.8 0-1.4-.5-1.8-1.2ZM11.2 2.5v11.5H3.8ZM13 5.5l6.2 8.5H13Z',
}

/** En píxeles de pantalla. */
export const TAMANO_VEHICULO = 34

const RADIO_TIERRA = 6371
/** Hasta aquí, por tierra se va en coche y por mar, en barco. Más lejos, en avión. */
const LIMITE_COCHE = 2500
const LIMITE_BARCO = 1500

/** Un trozo de mar más ancho que esto no se cruza en coche. */
const MAR_CRUZABLE = 50

/** Cómo se iría de un sitio a otro, mirando si por el camino hay mar. */
export function medioPara(geografia: Geografia, desde: Lugar, hasta: Lugar): Medio {
  const km = geoDistance(desde, hasta) * RADIO_TIERRA
  if (km > LIMITE_COCHE) return 'avion'
  const en = geoInterpolate(desde, hasta)
  const pasos = Math.max(4, Math.ceil(km / 25))
  let ultimo: Geografia['paises'][number] | undefined
  let mar = 0
  for (let i = 1; i < pasos; i++) {
    const punto = en(i / pasos)
    // Lo normal es seguir en el mismo país que en el paso anterior: se mira ese primero.
    if (!ultimo || !geoContains(ultimo, punto)) ultimo = geografia.paises.find((f) => geoContains(f, punto))
    mar = ultimo ? 0 : mar + km / pasos
    if (mar > MAR_CRUZABLE) return km > LIMITE_BARCO ? 'avion' : 'barco'
  }
  return 'coche'
}

/** El camino recto entre dos sitios, en puntos seguidos. */
export function camino(desde: Lugar, hasta: Lugar, parte = 1): Lugar[] {
  const en = geoInterpolate(desde, hasta)
  const pasos = Math.max(2, Math.ceil((geoDistance(desde, hasta) / 0.03) * parte))
  return Array.from({ length: pasos + 1 }, (_, i) => en((i / pasos) * parte))
}

export interface Postura {
  angulo: number
  /** Para que el coche y el barco no vayan de espaldas ni boca abajo. */
  espejo: boolean
}

export function posturaDe(medio: Medio, dx: number, dy: number): Postura {
  if (medio === 'avion') return { angulo: Math.atan2(dy, dx), espejo: false }
  return { angulo: 0, espejo: dx < 0 }
}
