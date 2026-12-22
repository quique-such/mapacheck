import type { Marcas } from '../src/comun/tipos'

export interface Mapa {
  id: string
  publico: string | null
  marcas: Marcas
  version: number
}

type Fila = Omit<Mapa, 'marcas'> & { marcas: string }

const INTENTOS = 3
const CAMPOS = 'id, publico, marcas, version'

const aMapa = (fila: Fila | null): Mapa | null => fila && { ...fila, marcas: JSON.parse(fila.marcas) as Marcas }

export async function buscar(bd: D1Database, id: string): Promise<Mapa | null> {
  return aMapa(await bd.prepare(`SELECT ${CAMPOS} FROM mapas WHERE id = ?`).bind(id).first<Fila>())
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
      .bind(JSON.stringify(marcas), ahora, id, mapa.version)
      .run()
    if (meta.changes > 0) return { ...mapa, marcas, version: mapa.version + 1 }
  }
  throw new Error('Demasiados guardados a la vez')
}

/** Activa el enlace público si no lo estaba y devuelve su código. */
export async function publicar(bd: D1Database, id: string, codigo: string): Promise<string | null> {
  const fila = await bd
    .prepare('UPDATE mapas SET publico = COALESCE(publico, ?) WHERE id = ? RETURNING publico')
    .bind(codigo, id)
    .first<{ publico: string }>()
  return fila?.publico ?? null
}

export async function despublicar(bd: D1Database, id: string): Promise<boolean> {
  const { meta } = await bd.prepare('UPDATE mapas SET publico = NULL WHERE id = ?').bind(id).run()
  return meta.changes > 0
}

export async function borrar(bd: D1Database, id: string): Promise<boolean> {
  const { meta } = await bd.prepare('DELETE FROM mapas WHERE id = ?').bind(id).run()
  return meta.changes > 0
}
