import { PAIS, PAISES } from './paises'
import type { Continente, Estado, Estancia, Marca, Marcas } from './tipos'

export interface Cifras {
  paises: number
  continentes: number
  porcentaje: number
  otros: number
  porContinente: Record<Continente, { visitados: number; total: number }>
}

/** El estado que se enseña: un país quitado es como si no estuviera. */
export const estadoVisible = (marca: Marca | undefined): Estado | null =>
  marca && marca.estado !== 'quitado' ? marca.estado : null

/** Los países que se ven, sin los quitados. */
export const puestos = (marcas: Marcas): string[] => Object.keys(marcas).filter((c) => estadoVisible(marcas[c]))

export const estuvo = (marca: Marca | undefined): boolean =>
  marca?.estado === 'visitado' || marca?.estado === 'vivido'

const TOTAL = PAISES.filter((p) => p.cuenta).length

export function calcularCifras(marcas: Marcas): Cifras {
  const porContinente = {} as Cifras['porContinente']
  for (const p of PAISES) {
    const c = (porContinente[p.continente] ??= { visitados: 0, total: 0 })
    if (p.cuenta) c.total++
  }
  let paises = 0
  let otros = 0
  for (const [codigo, marca] of Object.entries(marcas)) {
    const pais = PAIS.get(codigo)
    if (!pais || !estuvo(marca)) continue
    if (!pais.cuenta) {
      otros++
      continue
    }
    paises++
    porContinente[pais.continente].visitados++
  }
  return {
    paises,
    continentes: Object.values(porContinente).filter((c) => c.visitados > 0).length,
    porcentaje: Math.round((paises / TOTAL) * 100),
    otros,
    porContinente,
  }
}

/** Lo visitado y lo vivido suman el total de países, así que ahí no entran los otros destinos. */
export function contarEstados(marcas: Marcas): Record<Estado, number> {
  const cuentas: Record<Estado, number> = { visitado: 0, vivido: 0, quiero: 0 }
  for (const codigo of puestos(marcas)) {
    const estado = estadoVisible(marcas[codigo])!
    if (estado === 'quiero' || PAIS.get(codigo)?.cuenta) cuentas[estado]++
  }
  return cuentas
}

export interface Viaje {
  codigo: string
  ano: number
  /** Si no fue un viaje, sino irse a vivir. */
  estancia?: Estancia
}

/** Un viaje por cada país y año, y otro por cada mudanza, del más reciente al más antiguo. */
export const viajes = (marcas: Marcas): Viaje[] =>
  Object.entries(marcas)
    .filter(([, x]) => estuvo(x))
    .flatMap(([codigo, { anos, estancia }]): Viaje[] => {
      const llegada = typeof estancia?.desde === 'number' ? estancia.desde : null
      return [
        ...(llegada !== null ? [{ codigo, ano: llegada, estancia: estancia! }] : []),
        ...anos.filter((ano) => ano !== llegada).map((ano) => ({ codigo, ano })),
      ]
    })
    .sort((a, b) => b.ano - a.ano || a.codigo.localeCompare(b.codigo))

/** El primer año en un país: -Infinity si es de toda la vida, o null si no se sabe. */
function primerAno({ anos, estancia }: Marca): number | null {
  if (estancia?.desde === 'siempre') return -Infinity
  const todos = [...anos, ...(estancia?.desde ? [estancia.desde] : [])]
  return todos.length > 0 ? Math.min(...todos) : null
}

/** Los países en los que se había estado al acabar ese año. */
export const hastaAno = (marcas: Marcas, ano: number): Marcas =>
  Object.fromEntries(Object.entries(marcas).filter(([, x]) => estuvo(x) && (primerAno(x) ?? Infinity) <= ano))

/** Del primer año marcado al actual, o null si no hay ningún año. */
export function rangoAnos(marcas: Marcas, actual: number): [number, number] | null {
  const anos = viajes(marcas).map((v) => v.ano)
  return anos.length > 0 ? [Math.min(...anos), Math.max(actual, ...anos)] : null
}

export const sinAno = (marcas: Marcas): number =>
  Object.values(marcas).filter((x) => estuvo(x) && primerAno(x) === null).length
