import { viajes } from './cifras'
import type { Marcas } from './tipos'

export interface Parada {
  codigo: string
  ano: number
}

export interface Recorrido {
  /** De dónde se sale: el país de toda la vida, si lo hay. */
  salida: string | null
  paradas: Parada[]
}

/** Los viajes en orden. No se sabe el mes, así que dentro de un año se va cada vez al más cercano. */
export function recorrido(marcas: Marcas, distancia: (a: string, b: string) => number): Recorrido {
  const salida = Object.keys(marcas).find((c) => marcas[c]!.estado === 'vivido' && marcas[c]!.estancia?.desde === 'siempre') ?? null
  const quedan = viajes(marcas).map(({ codigo, ano }) => ({ codigo, ano }))
  const paradas: Parada[] = []
  let aqui = salida
  while (quedan.length > 0) {
    const ano = Math.min(...quedan.map((v) => v.ano))
    const lejos = (v: Parada) => (aqui === null ? 0 : distancia(aqui, v.codigo))
    const siguiente = quedan.filter((v) => v.ano === ano).reduce((a, b) => (lejos(b) < lejos(a) ? b : a))
    paradas.push(siguiente)
    quedan.splice(quedan.indexOf(siguiente), 1)
    aqui = siguiente.codigo
  }
  return { salida, paradas }
}
