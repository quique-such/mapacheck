import { PAIS } from './paises'
import type { Estancia, Marca, Marcas } from './tipos'

export const PRIMER_ANO = 1900

const ESTADOS = new Set(['visitado', 'vivido', 'quiero', 'quitado'])
const CATORCE_HORAS = 14 * 3600 * 1000

/** El año más alto que puede ser ya presente en algún lugar del mundo (UTC+14). */
const ultimoAno = (ahora: number): number => new Date(ahora + CATORCE_HORAS).getUTCFullYear()

const ordenar = (anos: number[]): number[] => [...new Set(anos)].sort((a, b) => a - b)

const esObjeto = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)

const esAno = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= PRIMER_ANO

/** Una estancia sin «desde» ni «hasta» es como no tenerla. */
export const diceAlgo = (x: Estancia | undefined): x is Estancia => x !== undefined && (x.desde !== null || x.hasta !== null)

/** Devuelve la estancia limpia, o undefined si no vale. */
function validarEstancia(x: unknown, maximo: number): Estancia | undefined {
  if (!esObjeto(x)) return undefined
  const { desde, hasta } = x
  if (desde !== null && desde !== 'siempre' && !esAno(desde)) return undefined
  if (hasta !== null && !esAno(hasta)) return undefined
  const desdeLimpio = typeof desde === 'number' && desde > maximo ? null : desde
  const sobra = hasta !== null && (hasta > maximo || (typeof desdeLimpio === 'number' && hasta < desdeLimpio))
  return { desde: desdeLimpio, hasta: sobra ? null : hasta }
}

function validarMarca(x: unknown, ahora: number | null): Marca | null {
  if (!esObjeto(x)) return null
  const { estado, anos, cambiado } = x
  if (typeof estado !== 'string' || !ESTADOS.has(estado)) return null
  if (typeof cambiado !== 'number' || !Number.isFinite(cambiado) || cambiado < 0) return null
  if (!Array.isArray(anos)) return null
  if (!anos.every(esAno)) return null
  // Un año que aún no ha llegado es cosa de un reloj adelantado: se quita, sin rechazar lo demás.
  const maximo = ahora === null ? Infinity : ultimoAno(ahora)
  const limpios = ordenar(anos as number[]).filter((a) => a <= maximo)
  if (limpios.length > 0 && (estado === 'quiero' || estado === 'quitado')) return null
  const estancia = estado === 'vivido' && x.estancia !== undefined ? validarEstancia(x.estancia, maximo) : undefined
  if (estado === 'vivido' && x.estancia !== undefined && !estancia) return null
  // Un reloj adelantado no puede ganar para siempre a los demás dispositivos.
  return {
    estado: estado as Marca['estado'],
    anos: limpios,
    cambiado: ahora === null ? cambiado : Math.min(cambiado, ahora),
    ...(diceAlgo(estancia) && { estancia }),
  }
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

/** Lo que dice una marca, sin la fecha. No depende del orden en que lleguen los campos. */
const contenido = (x: Marca): string => JSON.stringify([x.estado, x.anos, x.estancia?.desde, x.estancia?.hasta])

function masReciente(a: Marca, b: Marca): Marca {
  if (a.cambiado !== b.cambiado) return a.cambiado > b.cambiado ? a : b
  // Con la misma fecha decide el contenido, para que todos los dispositivos elijan lo mismo.
  return contenido(a) >= contenido(b) ? a : b
}

/** Si dos mapas dicen lo mismo, aunque los países vengan en otro orden. */
export function sonIguales(a: Marcas, b: Marcas): boolean {
  const codigos = Object.keys(a)
  return (
    codigos.length === Object.keys(b).length &&
    codigos.every((c) => b[c] && a[c]!.cambiado === b[c].cambiado && contenido(a[c]!) === contenido(b[c]))
  )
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
    const estancia = estado === 'vivido' ? [mia?.estancia, suya.estancia].find(diceAlgo) : undefined
    const junta: Marca = { estado, anos, cambiado: ahora, ...(estancia && { estancia }) }
    if (!mia || contenido(mia) !== contenido(junta)) juntas[codigo] = junta
  }
  return juntas
}
