import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { m } from '../ayudas'
import { Navegador, WEB } from './navegador'

type Datos = Record<string, unknown>
let cambios: Datos = {}
let intercambio: URLSearchParams | null = null

const base64url = (x: unknown) => btoa(JSON.stringify(x)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

beforeEach(async () => {
  await applyD1Migrations(env.BD, env.MIGRACIONES)
  cambios = {}
  intercambio = null
  // Google de mentira: el código lleva dentro quién entra y el «nonce».
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    expect(String(url)).toBe('https://oauth2.googleapis.com/token')
    intercambio = new URLSearchParams(String(init?.body))
    const [sub, nonce] = intercambio.get('code')!.split('|')
    const datos = { iss: 'https://accounts.google.com', aud: 'mapacheck-prueba', sub, nonce, exp: Date.now() / 1000 + 3600, ...cambios }
    return Response.json({ id_token: `${base64url({ alg: 'RS256' })}.${base64url(datos)}.firma` })
  })
})
afterEach(() => void vi.restoreAllMocks())

/** Va a Google y vuelve; deja la cuenta lista para unirla. */
async function irAGoogle(n: Navegador, quien: string, estado?: string) {
  const ida = await n.pedir('GET', '/api/google/entrar')
  const google = new URL(ida.cabeceras.get('Location')!)
  const codigo = encodeURIComponent(`${quien}|${google.searchParams.get('nonce')}`)
  const vuelta = await n.pedir('GET', `/api/google/vuelta?state=${estado ?? google.searchParams.get('state')}&code=${codigo}`)
  return { ida, google, vuelta }
}
const unir = (n: Navegador, cuerpo: unknown = {}) => n.pedir('POST', '/api/cuenta', cuerpo)
const quien = () => crypto.randomUUID()

test('la ida a Google no pide correo ni nombre, y va protegida', async () => {
  const { ida, google } = await irAGoogle(new Navegador(), quien())
  expect(ida.estado).toBe(302)
  expect(google.origin + google.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
  expect(Object.fromEntries(google.searchParams)).toMatchObject({
    client_id: 'mapacheck-prueba',
    redirect_uri: `${WEB}/api/google/vuelta`,
    response_type: 'code',
    scope: 'openid',
    code_challenge_method: 'S256',
  })
  expect(google.searchParams.get('state')).toMatch(/^[\w-]{22}$/)
  const puesta = ida.cabeceras.get('Set-Cookie')!
  for (const trozo of ['__Host-google=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=600']) expect(puesta).toContain(trozo)
  expect(intercambio!.get('client_secret')).toBe('secreto-de-prueba')
  expect(intercambio!.get('code_verifier')).toMatch(/^[\w-]{43,}$/)
})

test('guardar con Google y entrar desde otro dispositivo', async () => {
  const [a, b, yo] = [new Navegador(), new Navegador(), quien()]
  await a.crear()
  const { vuelta } = await irAGoogle(a, yo)
  expect(vuelta.estado).toBe(302)
  expect(vuelta.cabeceras.get('Location')).toBe('/#google')
  expect(await unir(a)).toMatchObject({ estado: 200, datos: { resultado: 'unido', conCuenta: true } })
  expect((await a.leer()).datos.conCuenta).toBe(true)

  await irAGoogle(b, yo)
  expect(await unir(b)).toMatchObject({ estado: 200, datos: { resultado: 'abierto', marcas: { IT: { estado: 'visitado' } } } })
  expect(b.cookie).not.toBe(a.cookie)
  await b.guardar({ PT: m('visitado', [], 2) })
  expect((await a.leer()).datos.marcas).toHaveProperty('PT')

  // El enlace privado del segundo dispositivo también vale.
  const c = new Navegador()
  expect(await c.pedir('POST', '/api/abrir', { clave: await b.clave() })).toMatchObject({ estado: 200, datos: { conCuenta: false } })
})

test('entrar sin tener ningún mapa prepara uno vacío en la cuenta', async () => {
  const [a, b, yo] = [new Navegador(), new Navegador(), quien()]
  await irAGoogle(a, yo)
  expect(await unir(a)).toMatchObject({ datos: { resultado: 'abierto', marcas: {}, conCuenta: true } })
  await a.guardar({ JP: m('visitado', [], 1) })
  await irAGoogle(b, yo)
  expect((await unir(b)).datos.marcas).toHaveProperty('JP')
})

test('con otro mapa en el dispositivo se pregunta, y se puede juntar o usar el de la cuenta', async () => {
  const yo = quien()
  const a = new Navegador()
  await a.crear()
  await irAGoogle(a, yo)
  await unir(a)
  for (const [cuerpo, esperado] of [
    [{ que: 'usar' }, ['IT']],
    [{ que: 'juntar' }, ['IT', 'JP']],
  ] as const) {
    const b = new Navegador()
    await b.crear({ JP: m('visitado', [], 1) })
    const antes = b.cookie
    await irAGoogle(b, yo)
    expect(await unir(b)).toMatchObject({ estado: 200, datos: { resultado: 'elegir', anterior: antes, marcas: { IT: {} } } })
    expect(b.cookie).toBe(antes)
    const r = await unir(b, cuerpo)
    expect(r.datos.resultado).toBe('abierto')
    expect(Object.keys(r.datos.marcas).sort()).toEqual(esperado)
    const viejo = new Navegador()
    viejo.cookies.set('__Host-mapa', antes!)
    expect(Object.keys((await viejo.leer()).datos.marcas)).toEqual(['JP'])
  }
})

test('dos dispositivos que entran a la vez por primera vez acaban en el mismo mapa', async () => {
  const [a, b, yo] = [new Navegador(), new Navegador(), quien()]
  await irAGoogle(a, yo)
  await irAGoogle(b, yo)
  await Promise.all([unir(a), unir(b)])
  await a.guardar({ JP: m('visitado', [], 1) })
  expect((await b.leer()).datos.marcas).toHaveProperty('JP')
})

test('que otra persona guarde mi mapa con su cuenta no hace que parezca guardado en la mía', async () => {
  const [ana, luis, suCuenta, miCuenta] = [new Navegador(), new Navegador(), quien(), quien()]
  await ana.crear()
  await luis.pedir('POST', '/api/abrir', { clave: await ana.clave() })
  await irAGoogle(luis, suCuenta)
  expect((await unir(luis)).datos.conCuenta).toBe(true)
  expect((await ana.leer()).datos.conCuenta).toBe(false)
  await irAGoogle(ana, miCuenta)
  expect((await unir(ana)).datos).toMatchObject({ resultado: 'unido', conCuenta: true, marcas: { IT: {} } })

  // Quien abre el enlace de alguien con cuenta tampoco está en esa cuenta.
  const otro = new Navegador()
  expect((await otro.pedir('POST', '/api/abrir', { clave: await ana.clave() })).datos.conCuenta).toBe(false)
  expect((await otro.leer()).datos).toMatchObject({ conCuenta: false, marcas: { IT: {} } })
})

test('si el mapa de la cuenta está vacío, se guarda el de aquí sin preguntar', async () => {
  const [portatil, movil, yo] = [new Navegador(), new Navegador(), quien()]
  await irAGoogle(portatil, yo)
  await unir(portatil)
  await movil.crear({ JP: m('visitado', [], 1) })
  await irAGoogle(movil, yo)
  expect((await unir(movil)).datos).toMatchObject({ resultado: 'abierto', marcas: { JP: {} } })
  expect((await portatil.leer()).datos.marcas).toHaveProperty('JP')
})

test('mirar un enlace dice si es el mapa que ya hay aquí, aunque la clave sea otra', async () => {
  const [a, b, c, yo] = [new Navegador(), new Navegador(), new Navegador(), quien()]
  await a.crear()
  const clave = await a.clave()
  await irAGoogle(a, yo)
  await unir(a)
  await irAGoogle(b, yo)
  await unir(b)
  expect((await b.pedir('POST', '/api/abrir', { clave, mirar: true })).datos.esElDeAqui).toBe(true)
  await c.crear({ JP: m('visitado') })
  expect((await c.pedir('POST', '/api/abrir', { clave, mirar: true })).datos.esElDeAqui).toBe(false)
  expect((await new Navegador().pedir('POST', '/api/abrir', { clave, mirar: true })).datos.esElDeAqui).toBe(false)
})

test('volver a entrar en el mismo mapa no pregunta ni pierde nada', async () => {
  const [a, yo] = [new Navegador(), quien()]
  await a.crear()
  await irAGoogle(a, yo)
  await unir(a)
  await irAGoogle(a, yo)
  expect((await unir(a)).datos).toMatchObject({ resultado: 'abierto', conCuenta: true, marcas: { IT: {} } })
})

test('otra persona no entra en mi mapa', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear()
  await irAGoogle(a, quien())
  await unir(a)
  await irAGoogle(b, quien())
  expect((await unir(b)).datos.marcas).toEqual({})
})

test('sin haber pasado por Google, o con la cuenta falsificada, da 401', async () => {
  const n = new Navegador()
  await n.crear()
  expect((await unir(n)).estado).toBe(401)
  await irAGoogle(n, quien())
  const buena = n.cookies.get('__Host-cuenta')!
  const [cuenta, caduca, firma] = buena.split('.')
  for (const mala of [`${'0'.repeat(64)}.${caduca}.${firma}`, `${cuenta}.${Number(caduca) + 1}.${firma}`, `${cuenta}.${caduca}.`, 'x']) {
    n.cookies.set('__Host-cuenta', mala)
    expect((await unir(n)).estado).toBe(401)
  }
  n.cookies.set('__Host-cuenta', buena)
  expect((await unir(n)).estado).toBe(200)
  // Solo sirve una vez en este navegador.
  expect(n.cookies.has('__Host-cuenta')).toBe(false)
})

test('una vuelta de Google que no se pidió aquí no vale', async () => {
  const n = new Navegador()
  const { vuelta } = await irAGoogle(n, quien(), 'A'.repeat(22))
  expect(vuelta.cabeceras.get('Location')).toBe('/#google-error')
  expect(n.cookies.has('__Host-cuenta')).toBe(false)
  expect((await new Navegador().pedir('GET', '/api/google/vuelta?state=x&code=y')).cabeceras.get('Location')).toBe('/#google-error')
  expect(intercambio).toBeNull()
})

test.each([{ aud: 'otra-web' }, { iss: 'https://malo.test' }, { exp: 1 }, { nonce: 'otro' }, { sub: '' }, { sub: undefined }])(
  'no acepta una identidad con %j',
  async (malo) => {
    cambios = malo
    const n = new Navegador()
    const { vuelta } = await irAGoogle(n, quien())
    expect(vuelta.cabeceras.get('Location')).toBe('/#google-error')
    expect(n.cookies.has('__Host-cuenta')).toBe(false)
  },
)

test('decir que no en Google vuelve al mapa sin más', async () => {
  const n = new Navegador()
  await n.pedir('GET', '/api/google/entrar')
  const r = await n.pedir('GET', '/api/google/vuelta?error=access_denied&state=x')
  expect(r.cabeceras.get('Location')).toBe('/')
})

test('no se guarda nada que identifique a la persona', async () => {
  const [n, yo] = [new Navegador(), quien()]
  await n.crear()
  await irAGoogle(n, yo)
  await unir(n)
  const todo = await Promise.all(['mapas', 'accesos', 'cuentas'].map((t) => env.BD.prepare(`SELECT * FROM ${t}`).all()))
  expect(todo[2]!.results.length).toBeGreaterThan(0)
  expect(JSON.stringify(todo)).not.toContain(yo)
})

test('borrar el mapa borra también la cuenta y los accesos', async () => {
  const [a, b, yo] = [new Navegador(), new Navegador(), quien()]
  await a.crear()
  await irAGoogle(a, yo)
  await unir(a)
  await irAGoogle(b, yo)
  await unir(b)
  expect((await b.pedir('DELETE', '/api/mapa')).estado).toBe(204)
  expect((await a.leer()).estado).toBe(404)
  const sueltos = await env.BD.prepare('SELECT COUNT(*) AS n FROM accesos WHERE mapa NOT IN (SELECT id FROM mapas)').first<{ n: number }>()
  expect(sueltos?.n).toBe(0)
  const c = new Navegador()
  await irAGoogle(c, yo)
  expect((await unir(c)).datos.marcas).toEqual({})
})

test('salir quita la clave de este navegador y el mapa sigue en la cuenta', async () => {
  const [a, yo] = [new Navegador(), quien()]
  await a.crear()
  await irAGoogle(a, yo)
  await unir(a)
  expect((await a.pedir('POST', '/api/salir')).estado).toBe(204)
  expect(a.cookie).toBeNull()
  await irAGoogle(a, yo)
  expect((await unir(a)).datos.marcas).toHaveProperty('IT')
})
