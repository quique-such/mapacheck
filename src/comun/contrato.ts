import type { Marcas } from './tipos'

// Lo que se dicen la web y el servidor. Lo usan los dos, para que no se desajusten.

export interface Leido {
  marcas: Marcas
  publico: string | null
  /** En este dispositivo se ha entrado con Google. */
  conCuenta: boolean
}

/** Lo que hay detrás de un enlace privado, antes de abrirlo. */
export type Mirado = Leido & { /** Es el mismo mapa que ya hay en este dispositivo. */ esElDeAqui: boolean }

/** Qué hacer cuando la cuenta y este dispositivo tienen mapas distintos. */
export type Eleccion = 'usar' | 'juntar'

export type Entrada = Leido &
  (
    | { /** «unido»: este mapa es ahora el de la cuenta. «abierto»: se ha abierto el de la cuenta. */ resultado: 'unido' | 'abierto' }
    | { /** La cuenta tiene otro mapa y hay que decidir. */ resultado: 'elegir'; /** La clave del mapa de aquí. */ anterior: string }
  )

/** Falta la cookie del mapa, o la nota de haber pasado por Google ha caducado. */
export const SIN_CLAVE = 'sin-clave'
export const SIN_CUENTA = 'sin-cuenta'

/** Cómo se vuelve de Google. */
export const VUELTA = { bien: '#google', mal: '#google-error' } as const
