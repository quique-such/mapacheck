export type Continente = 'europa' | 'asia' | 'africa' | 'norteamerica' | 'sudamerica' | 'oceania' | 'antartida'
export const ESTADOS = ['visitado', 'vivido', 'quiero'] as const
export type Estado = (typeof ESTADOS)[number]

export interface Marca {
  /** «quitado» se conserva para que otro dispositivo no resucite el país. */
  estado: Estado | 'quitado'
  anos: number[]
  /** Milisegundos desde 1970 del último cambio. */
  cambiado: number
}

/** Clave: código ISO de dos letras, o XK para Kosovo. */
export type Marcas = Record<string, Marca>

export interface Pais {
  codigo: string
  continente: Continente
  /** Falso en «Otros destinos», que se colorean pero no suman. */
  cuenta: boolean
}
