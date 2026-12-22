export type Continente = 'europa' | 'asia' | 'africa' | 'norteamerica' | 'sudamerica' | 'oceania' | 'antartida'
export const ESTADOS = ['visitado', 'vivido', 'quiero'] as const
export type Estado = (typeof ESTADOS)[number]

/** Cuánto se ha vivido en un país. */
export interface Estancia {
  /** «siempre» si es de toda la vida; null si no se ha dicho. */
  desde: number | 'siempre' | null
  /** null si es hasta hoy. */
  hasta: number | null
}

export interface Marca {
  /** «quitado» se conserva para que otro dispositivo no resucite el país. */
  estado: Estado | 'quitado'
  /** Los años en los que se viajó allí. */
  anos: number[]
  /** Milisegundos desde 1970 del último cambio. */
  cambiado: number
  /** Solo donde se ha vivido. */
  estancia?: Estancia | undefined
}

/** Clave: código ISO de dos letras, o XK para Kosovo. */
export type Marcas = Record<string, Marca>

export interface Pais {
  codigo: string
  continente: Continente
  /** Falso en «Otros destinos», que se colorean pero no suman. */
  cuenta: boolean
}
