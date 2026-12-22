import type { Marcas } from '../src/comun/tipos'

export interface Mapa {
  id: string
  publico: string | null
  marcas: Marcas
  version: number
  /** La clave con la que se ha abierto es de un dispositivo que entró con Google. */
  conCuenta: boolean
}

type Fila = Omit<Mapa, 'marcas' | 'conCuenta'> & { marcas: string; conCuenta?: number }

const INTENTOS = 3
const CAMPOS = 'id, publico, marcas, version'
/** El mapa que abre una clave: el suyo, o aquel al que se le dio acceso. */
const CUAL = 'id = COALESCE((SELECT mapa FROM accesos WHERE id = ?1), ?1)'

const aMapa = (fila: Fila | null): Mapa | null =>
  fila && { ...fila, marcas: JSON.parse(fila.marcas) as Marcas, conCuenta: fila.conCuenta === 1 }

export async function buscar(bd: D1Database, id: string): Promise<Mapa | null> {
  const conCuenta = 'EXISTS (SELECT 1 FROM accesos WHERE id = ?1 AND cuenta IS NOT NULL) AS conCuenta'
  return aMapa(await bd.prepare(`SELECT ${CAMPOS}, ${conCuenta} FROM mapas WHERE ${CUAL}`).bind(id).first<Fila>())
}

export async function buscarPublico(bd: D1Database, codigo: string): Promise<Mapa | null> {
  return aMapa(await bd.prepare(`SELECT ${CAMPOS} FROM mapas WHERE publico = ?`).bind(codigo).first<Fila>())
}

export async function crear(bd: D1Database, id: string, marcas: Marcas, ahora: number): Promise<void> {
  await bd
    .prepare('INSERT INTO mapas (id, marcas, creado, cambiado) VALUES (?, ?, ?, ?)')
    .bind(id, JSON.stringify(marcas), ahora, ahora)
    .run()
}

/**
 * Cambia las marcas partiendo siempre de lo último guardado: si otro dispositivo
 * guarda entre medias, vuelve a leer y a unir. Devuelve null si el mapa no existe.
 */
export async function cambiar(
  bd: D1Database,
  id: string,
  ahora: number,
  cambio: (actuales: Marcas) => Marcas,
): Promise<Mapa | null> {
  for (let intento = 0; intento < INTENTOS; intento++) {
    const mapa = await buscar(bd, id)
    if (!mapa) return null
    const marcas = cambio(mapa.marcas)
    const { meta } = await bd
      .prepare('UPDATE mapas SET marcas = ?, version = version + 1, cambiado = ? WHERE id = ? AND version = ?')
      .bind(JSON.stringify(marcas), ahora, mapa.id, mapa.version)
      .run()
    if (meta.changes > 0) return { ...mapa, marcas, version: mapa.version + 1 }
  }
  throw new Error('Demasiados guardados a la vez')
}

/** Activa el enlace público si no lo estaba y devuelve su código. */
export async function publicar(bd: D1Database, id: string, codigo: string): Promise<string | null> {
  const fila = await bd
    .prepare(`UPDATE mapas SET publico = COALESCE(publico, ?2) WHERE ${CUAL} RETURNING publico`)
    .bind(id, codigo)
    .first<{ publico: string }>()
  return fila?.publico ?? null
}

export async function despublicar(bd: D1Database, id: string): Promise<boolean> {
  const { meta } = await bd.prepare(`UPDATE mapas SET publico = NULL WHERE ${CUAL}`).bind(id).run()
  return meta.changes > 0
}

export async function borrar(bd: D1Database, id: string): Promise<boolean> {
  // Sus accesos y su cuenta se van con él.
  const fila = await bd.prepare(`DELETE FROM mapas WHERE ${CUAL} RETURNING id`).bind(id).first()
  return fila !== null
}

export async function mapaDeCuenta(bd: D1Database, cuenta: string): Promise<Mapa | null> {
  return aMapa(
    await bd.prepare(`SELECT ${CAMPOS} FROM mapas WHERE id = (SELECT mapa FROM cuentas WHERE id = ?)`).bind(cuenta).first<Fila>(),
  )
}

/**
 * Da un mapa a una cuenta que aún no tiene: el que se dice, creándolo vacío si no existe.
 * Va todo de una vez. Si otro dispositivo se ha adelantado, vale el suyo.
 */
export async function asegurarMapa(bd: D1Database, cuenta: string, id: string, ahora: number): Promise<Mapa> {
  await bd.batch([
    bd
      .prepare(
        "INSERT OR IGNORE INTO mapas (id, marcas, creado, cambiado) SELECT ?1, '{}', ?2, ?2 WHERE NOT EXISTS (SELECT 1 FROM cuentas WHERE id = ?3)",
      )
      .bind(id, ahora, cuenta),
    bd.prepare('INSERT OR IGNORE INTO cuentas (id, mapa, creado) SELECT ?1, id, ?3 FROM mapas WHERE id = ?2').bind(cuenta, id, ahora),
  ])
  const mapa = await mapaDeCuenta(bd, cuenta)
  if (!mapa) throw new Error('La cuenta se ha quedado sin mapa')
  return mapa
}

/** Da a otra clave acceso a un mapa que ya existe. Con cuenta, si el dispositivo ha entrado con Google. */
export async function darAcceso(bd: D1Database, id: string, mapa: string, cuenta: string | null, ahora: number): Promise<void> {
  await bd.prepare('INSERT INTO accesos (id, mapa, cuenta, creado) VALUES (?, ?, ?, ?)').bind(id, mapa, cuenta, ahora).run()
}
