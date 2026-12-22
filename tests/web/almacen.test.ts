import { crearAlmacen } from '../../src/web/almacen'
import { crearApi } from '../../src/web/api'
import type { Marcas } from '../../src/comun/tipos'
import { m } from '../ayudas'

const HOY = Date.UTC(2026, 11, 22)

function storageFalso(): Storage {
  const datos = new Map<string, string>()
  return {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
    clear: () => datos.clear(),
    key: () => null,
    get length() {
      return datos.size
    },
  }
}

/** Un servidor de mentira con un solo mapa posible, y la cookie del navegador. */
function servidorFalso(inicial: Marcas | null = null) {
  const s = {
    mapa: inicial,
    cookie: inicial !== null,
    red: 'bien' as 'bien' | 'caida' | 429 | 'html',
    espera: null as Promise<void> | null,
    llamadas: [] as string[],
    fetch: async (entrada: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const metodo = init?.method ?? 'GET'
      const linea = `${metodo} ${String(entrada)}`
      s.llamadas.push(linea)
      if (s.espera) await s.espera
      if (s.red === 'caida') throw new TypeError('Failed to fetch')
      if (s.red === 'html') return new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })
      if (s.red === 429) return Response.json({ error: 'x' }, { status: 429 })
      const cuerpo = init?.body ? JSON.parse(String(init.body)) : {}
      if (linea === 'POST /api/mapas') {
        s.mapa = cuerpo.marcas
        s.cookie = true
        return Response.json({ marcas: s.mapa }, { status: 201 })
      }
      if (linea === 'POST /api/abrir') {
        s.cookie = true
        s.mapa ??= {}
        return Response.json({ marcas: s.mapa, publico: null })
      }
      if (!s.cookie) return Response.json({ error: 'sin-clave' }, { status: 401 })
      if (!s.mapa) return Response.json({ error: 'no-existe' }, { status: 404 })
      if (linea === 'GET /api/mapa') return Response.json({ marcas: s.mapa, publico: null })
      if (linea === 'PUT /api/mapa') {
        s.mapa = { ...s.mapa, ...cuerpo.marcas }
        return Response.json({ marcas: s.mapa })
      }
      if (linea === 'POST /api/cuenta') return Response.json({ error: 'sin-cuenta' }, { status: 401 })
      if (linea === 'PUT /api/mapa/publico') return Response.json({ codigo: 'codigo' })
      if (linea === 'GET /api/mapa/clave') return Response.json({ clave: 'clave' })
      if (linea === 'DELETE /api/mapa') {
        s.mapa = null
        s.cookie = false
        return new Response(null, { status: 204 })
      }
      throw new Error(`sin preparar: ${linea}`)
    },
    cuantas: (linea: string) => s.llamadas.filter((l) => l === linea).length,
  }
  return s
}

type Servidor = ReturnType<typeof servidorFalso>
const abrirPestana = (s: Servidor, storage: Storage | null) =>
  crearAlmacen({ api: crearApi((url, init) => s.fetch(url, init)), storage, ahora: () => Date.now() })

const pasar = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => void vi.useFakeTimers({ now: HOY }))
afterEach(() => void vi.useRealTimers())

test('se guarda en local al momento y se envía una sola vez tras 1 s sin cambios', async () => {
  const s = servidorFalso({})
  const storage = storageFalso()
  const a = abrirPestana(s, storage)
  await a.iniciar()
  a.marcar('IT', 'visitado', [2019])
  expect(abrirPestana(s, storage).marcas.IT).toMatchObject({ estado: 'visitado', anos: [2019] })
  await pasar(900)
  a.marcar('PT', 'vivido', [])
  await pasar(900)
  expect(s.cuantas('PUT /api/mapa')).toBe(0)
  expect(a.conexion).toBe('guardando')
  await pasar(100)
  expect(s.cuantas('PUT /api/mapa')).toBe(1)
  expect(Object.keys(s.mapa!)).toEqual(['IT', 'PT'])
  expect(a.conexion).toBe('guardado')
})

test('entrar sin marcar nada no crea ningún mapa', async () => {
  const s = servidorFalso()
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  await pasar(600_000)
  expect(s.cuantas('POST /api/mapas')).toBe(0)
  expect(a.conexion).toBe('guardado')
})

test('dos países seguidos la primera vez hacen un solo POST, y el segundo va en un PUT', async () => {
  const s = servidorFalso()
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  let soltar = () => {}
  s.espera = new Promise((r) => (soltar = r))
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  a.marcar('PT', 'visitado', [])
  await pasar(5000)
  s.espera = null
  soltar()
  await pasar(1000)
  expect(s.cuantas('POST /api/mapas')).toBe(1)
  expect(s.cuantas('PUT /api/mapa')).toBe(1)
  expect(Object.keys(s.mapa!)).toEqual(['IT', 'PT'])
  expect(Object.keys(a.marcas)).toEqual(['IT', 'PT'])
})

test('sin conexión conserva los cambios y reintenta a los 5, 15, 60 y luego cada 300 s', async () => {
  const s = servidorFalso({})
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.red = 'caida'
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  expect(a.conexion).toBe('sin-conexion')
  let intentos = 1
  for (const segundos of [5, 15, 60, 300, 300]) {
    await pasar(segundos * 1000 - 1)
    expect(s.cuantas('PUT /api/mapa')).toBe(intentos)
    await pasar(1)
    expect(s.cuantas('PUT /api/mapa')).toBe(++intentos)
  }
  s.red = 'bien'
  await a.enviar()
  expect(s.mapa).toHaveProperty('IT')
  expect(a.conexion).toBe('guardado')
  await pasar(600_000)
  expect(s.cuantas('PUT /api/mapa')).toBe(intentos + 1)
})

test.each([429, 'html'] as const)('una respuesta %s cuenta como sin conexión', async (red) => {
  const s = servidorFalso({})
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.red = red
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  expect(a.conexion).toBe('sin-conexion')
  expect(a.marcas).toHaveProperty('IT')
})

test('storage vacío con cookie recupera el mapa del servidor', async () => {
  const s = servidorFalso({ JP: m('visitado', [2024], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  expect(a.marcas).toEqual({ JP: m('visitado', [2024], 5) })
})

test('storage vacío, cookie y sin red al entrar: lo marcado se suma al mapa de siempre', async () => {
  const s = servidorFalso({ JP: m('visitado', [2024], 5) })
  const a = abrirPestana(s, storageFalso())
  s.red = 'caida'
  await a.iniciar()
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  s.red = 'bien'
  await a.enviar()
  expect(s.cuantas('POST /api/mapas')).toBe(0)
  expect(Object.keys(s.mapa!).sort()).toEqual(['IT', 'JP'])
  expect(Object.keys(a.marcas).sort()).toEqual(['IT', 'JP'])
})

test('si se pierde la cookie, se crea un mapa nuevo con todo lo que había en local', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.cookie = false
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  expect(s.cuantas('POST /api/mapas')).toBe(1)
  expect(Object.keys(s.mapa!).sort()).toEqual(['IT', 'JP'])
})

test('un 404 pasa a «borrado» y no hace POST hasta empezar de cero', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const storage = storageFalso()
  const a = abrirPestana(s, storage)
  await a.iniciar()
  s.mapa = null
  await a.recoger()
  expect(a.conexion).toBe('borrado')
  a.marcar('IT', 'visitado', [])
  await pasar(600_000)
  expect(a.marcas).not.toHaveProperty('IT')

  const recargada = abrirPestana(s, storage)
  await recargada.iniciar()
  expect(recargada.conexion).toBe('borrado')
  expect(s.cuantas('POST /api/mapas')).toBe(0)

  a.empezarDeCero()
  expect(a.marcas).toEqual({})
  expect(a.conexion).toBe('guardado')
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  expect(s.cuantas('POST /api/mapas')).toBe(1)
  expect(Object.keys(s.mapa!)).toEqual(['IT'])
})

test('otra pestaña: lo marcado en una no borra lo de la otra', async () => {
  const s = servidorFalso()
  const storage = storageFalso()
  const [a, b] = [abrirPestana(s, storage), abrirPestana(s, storage)]
  await Promise.all([a.iniciar(), b.iniciar()])
  a.marcar('IT', 'visitado', [])
  b.marcar('PT', 'visitado', [])
  a.otraPestana()
  expect(Object.keys(a.marcas).sort()).toEqual(['IT', 'PT'])
  await pasar(5000)
  expect(Object.keys(s.mapa!).sort()).toEqual(['IT', 'PT'])
  expect(Object.keys(abrirPestana(s, storage).marcas).sort()).toEqual(['IT', 'PT'])
})

test('un país marcado mientras se abre un enlace no se pierde', async () => {
  const s = servidorFalso()
  s.mapa = { JP: m('visitado', [], 5) }
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  let soltar = () => {}
  s.espera = new Promise((r) => (soltar = r))
  const abierto = a.abrir('clave', false)
  await pasar(10)
  a.marcar('IT', 'visitado', [])
  s.espera = null
  soltar()
  await abierto
  expect(Object.keys(a.marcas).sort()).toEqual(['IT', 'JP'])
  await pasar(1000)
  expect(Object.keys(s.mapa!).sort()).toEqual(['IT', 'JP'])
})

test('activar el enlace público no pisa lo que marca otra pestaña entre medias', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const storage = storageFalso()
  const [a, b] = [abrirPestana(s, storage), abrirPestana(s, storage)]
  await a.iniciar()
  await b.iniciar()
  let soltar = () => {}
  s.espera = new Promise((r) => (soltar = r))
  const activado = a.activarPublico()
  await pasar(10)
  b.marcar('IT', 'visitado', [])
  s.espera = null
  soltar()
  expect(await activado).toBe('codigo')
  expect(abrirPestana(s, storage).marcas).toHaveProperty('IT')
})

test('pedir la clave o el enlace público envía antes lo pendiente', async () => {
  const s = servidorFalso()
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  a.marcar('IT', 'visitado', [])
  expect(await a.clave()).toBe('clave')
  expect(s.mapa).toHaveProperty('IT')
  s.red = 'caida'
  a.marcar('PT', 'visitado', [])
  await expect(a.activarPublico()).rejects.toThrow()
})

test('si la entrada con Google caduca, se dice eso y no que falta conexión', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  await expect(a.entrarConCuenta('usar')).rejects.toMatchObject({ status: 401, codigo: 'sin-cuenta' })
  expect(s.cuantas('POST /api/cuenta')).toBe(1)
  expect(a.conexion).toBe('guardado')
})

test('volver a la página sin tener mapa no gasta peticiones', async () => {
  const s = servidorFalso()
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  await a.recoger()
  await a.recoger()
  expect(s.llamadas).toEqual(['GET /api/mapa'])
})

test('recoger sin novedades conserva las mismas marcas, para no repintar', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  const antes = a.marcas
  await a.recoger()
  expect(a.marcas).toBe(antes)
})

test('que el servidor devuelva los países en otro orden no cuenta como novedad', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5), IT: m('visitado', [2019], 6) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  const antes = a.marcas
  s.mapa = { IT: { cambiado: 6, anos: [2019], estado: 'visitado' }, JP: m('visitado', [], 5) }
  await a.recoger()
  expect(a.marcas).toBe(antes)
  s.mapa = { ...s.mapa, IT: m('visitado', [2019, 2020], 7) }
  await a.recoger()
  expect(a.marcas.IT?.anos).toEqual([2019, 2020])
})

test('otra pestaña borra el mapa: esta se vacía y no lo recrea', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const storage = storageFalso()
  const [a, b] = [abrirPestana(s, storage), abrirPestana(s, storage)]
  await a.iniciar()
  await b.iniciar()
  await a.borrar()
  await b.recoger()
  await pasar(600_000)
  expect(b.marcas).toEqual({})
  expect(b.conexion).toBe('guardado')
  expect(s.cuantas('POST /api/mapas')).toBe(0)
  expect(s.mapa).toBeNull()
})

test('si el navegador vacía lo guardado con la página abierta, el mapa vuelve del servidor', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const storage = storageFalso()
  const a = abrirPestana(s, storage)
  await a.iniciar()
  storage.clear()
  a.marcar('IT', 'visitado', [])
  await pasar(1000)
  expect(s.cuantas('POST /api/mapas')).toBe(0)
  expect(Object.keys(a.marcas).sort()).toEqual(['IT', 'JP'])
  storage.clear()
  await a.recoger()
  expect(Object.keys(a.marcas).sort()).toEqual(['IT', 'JP'])
})

test('pedir la clave de un mapa que ya no existe lo da por borrado', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.mapa = null
  await expect(a.clave()).rejects.toThrow()
  expect(a.conexion).toBe('borrado')
})

test('pedir el enlace público sin cookie vuelve a crear el mapa y sigue', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.cookie = false
  expect(await a.activarPublico()).toBe('codigo')
  expect(s.mapa).toHaveProperty('JP')
})

test('si se pierde la cookie y luego falla la red, se vuelve a intentar', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.cookie = false
  const pedir = s.fetch
  s.fetch = async (url, init) => {
    if (init?.method === 'POST') throw new TypeError('Failed to fetch')
    return pedir(url, init)
  }
  await expect(a.clave()).rejects.toThrow()
  expect(a.conexion).toBe('sin-conexion')
  s.fetch = pedir
  await pasar(5000)
  expect(s.cuantas('POST /api/mapas')).toBe(1)
  expect(a.conexion).toBe('guardado')
})

test('borrar sin conexión avisa y no pierde nada', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  s.red = 'caida'
  await expect(a.borrar()).rejects.toThrow()
  expect(a.marcas).toHaveProperty('JP')
})

test.each([
  ['null', () => null],
  ['que falla al escribir', () => ({ ...storageFalso(), getItem: () => null, setItem: () => { throw new Error('lleno') } }) as Storage],
  ['que falla siempre', () => ({ ...storageFalso(), getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') }, removeItem: () => { throw new Error('no') } }) as Storage],
])('con storage %s funciona en memoria y sincroniza', async (_, crear) => {
  const s = servidorFalso()
  const a = abrirPestana(s, crear())
  await a.iniciar()
  a.marcar('IT', 'visitado', [])
  a.marcar('PT', 'visitado', [])
  await pasar(1000)
  expect(Object.keys(a.marcas)).toEqual(['IT', 'PT'])
  expect(Object.keys(s.mapa!)).toEqual(['IT', 'PT'])
})

test('datos locales estropeados: se recupera del servidor', async () => {
  const s = servidorFalso({ JP: m('visitado', [], 5) })
  const storage = storageFalso()
  storage.setItem('mapacheck', '{"marcas":{"IT":7}}')
  const a = abrirPestana(s, storage)
  await a.iniciar()
  expect(Object.keys(a.marcas)).toEqual(['JP'])
})

test('un reloj atrasado no impide cambiar un país ya marcado', async () => {
  const s = servidorFalso({ JP: m('visitado', [], HOY + 1000) })
  const a = abrirPestana(s, storageFalso())
  await a.iniciar()
  a.quitar('JP')
  expect(a.marcas.JP).toEqual(m('quitado', [], HOY + 1001))
})

test('«quiero ir» no guarda años', async () => {
  const a = abrirPestana(servidorFalso({}), storageFalso())
  a.marcar('JP', 'quiero', [2020])
  expect(a.marcas.JP?.anos).toEqual([])
})

test('avisa a la pantalla de cada cambio', async () => {
  const a = abrirPestana(servidorFalso({}), storageFalso())
  const aviso = vi.fn()
  const dejar = a.suscribir(aviso)
  a.marcar('IT', 'visitado', [])
  expect(aviso).toHaveBeenCalled()
  dejar()
  aviso.mockClear()
  a.quitar('IT')
  expect(aviso).not.toHaveBeenCalled()
})
