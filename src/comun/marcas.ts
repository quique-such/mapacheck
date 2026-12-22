import { PAIS } from './paises'
import type { Marca, Marcas } from './tipos'

export const PRIMER_ANO = 1900

const ESTADOS = new Set(['visitado', 'vivido', 'quiero', 'quitado'])
const CATORCE_HORAS = 14 * 3600 * 1000

/** El año más alto que puede ser ya presente en algún lugar del mundo (UTC+14). */
const ultimoAno = (ahora: number): number => new Date(ahora + CATORCE_HORAS).getUTCFullYear()

const ordenar = (anos: number[]): number[] => [...new Set(anos)].sort((a, b) => a - b)

const esObjeto = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)

function validarMarca(x: unknown, ahora: number | null): Marca | null {
  if (!esObjeto(x)) return null
  const { estado, anos, cambiado } = x
  if (typeof estado !== 'string' || !ESTADOS.has(estado)) return null
  if (typeof cambiado !== 'number' || !Number.isFinite(cambiado) || cambiado < 0) return null
  if (!Array.isArray(anos)) return null
  if (!anos.every((a) => Number.isInteger(a) && a >= PRIMER_ANO)) return null
  // Un año que aún no ha llegado es cosa de un reloj adelantado: se quita, sin rechazar lo demás.
  const maximo = ahora === null ? Infinity : ultimoAno(ahora)
  const limpios = ordenar(anos as number[]).filter((a) => a <= maximo)
  if (limpios.length > 0 && (estado === 'quiero' || estado === 'quitado')) return null
  // Un reloj adelantado no puede ganar para siempre a los demás dispositivos.
  return { estado: estado as Marca['estado'], anos: limpios, cambiado: ahora === null ? cambiado : Math.min(cambiado, ahora) }
}

/** Devuelve las marcas limpias, o null si algo no vale. Con `ahora` a null no mira las fechas. */
export function validarMarcas(x: unknown, ahora: number | null): Marcas | null {
  if (!esObjeto(x)) return null
  const marcas: Marcas = {}
  for (const [codigo, valor] of Object.entries(x)) {
    const marca = PAIS.has(codigo) ? validarMarca(valor, ahora) : null
    if (!marca) return null
    marcas[codigo] = marca
  }
  return marcas
}

function masReciente(a: Marca, b: Marca): Marca {
  if (a.cambiado !== b.cambiado) return a.cambiado > b.cambiado ? a : b
  // Con la misma fecha decide el contenido, para que todos los dispositivos elijan lo mismo.
  return JSON.stringify([a.estado, a.anos]) >= JSON.stringify([b.estado, b.anos]) ? a : b
}

/** Une dos copias del mismo mapa: en cada país gana el cambio más reciente. */
export function unirCambios(a: Marcas, b: Marcas): Marcas {
  const unidas: Marcas = { ...a }
  for (const [codigo, marca] of Object.entries(b)) {
    const otra = unidas[codigo]
    unidas[codigo] = otra ? masReciente(otra, marca) : marca
  }
  return unidas
}

const FUERZA: Record<Marca['estado'], number> = { quitado: 0, quiero: 1, visitado: 2, vivido: 3 }

/**
 * Junta otro mapa distinto en este, sin perder nada de lo marcado en ninguno.
 * Lo que no cambia conserva su fecha: así no gana a un cambio que otro dispositivo aún no ha enviado.
 */
export function juntarMapas(este: Marcas, otro: Marcas, ahora: number): Marcas {
  const juntas: Marcas = { ...este }
  for (const [codigo, suya] of Object.entries(otro)) {
    const mia = este[codigo]
    const estado = mia && FUERZA[mia.estado] >= FUERZA[suya.estado] ? mia.estado : suya.estado
    const anos = ordenar([...(mia?.anos ?? []), ...suya.anos])
    if (mia && mia.estado === estado && mia.anos.length === anos.length) continue
    juntas[codigo] = { estado, anos, cambiado: ahora }
  }
  return juntas
}
