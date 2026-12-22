import { applyD1Migrations } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import type { Marcas } from '../../src/comun/tipos'
import { m } from '../ayudas'

const WEB = 'https://mapacheck.test'
let ip = 0

/** Un navegador: guarda su cookie y tiene su propia IP. */
class Navegador {
  cookie: string | null = null
  ip = `10.0.0.${++ip}`

  async pedir(metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
    const headers = new Headers({ 'CF-Connecting-IP': this.ip })
    if (metodo !== 'GET') headers.set('Origin', WEB)
    if (cuerpo !== undefined) headers.set('Content-Type', 'application/json')
    if (this.cookie) headers.set('Cookie', this.cookie)
    for (const [k, v] of Object.entries(cabeceras)) headers.set(k, v)
    const body = cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)
    const r = await exports.default.fetch(new Request(WEB + ruta, { method: metodo, headers, body: body ?? null }))
    const puesta = r.headers.get('Set-Cookie')
    if (puesta) this.cookie = /Max-Age=0/.test(puesta) ? null : puesta.split(';')[0]!
    const texto = await r.text()
    return { estado: r.status, datos: texto ? JSON.parse(texto) : null, cabeceras: r.headers }
  }

  crear = (marcas: Marcas = { IT: m('visitado', [2019], 1) }) => this.pedir('POST', '/api/mapas', { marcas })
  leer = () => this.pedir('GET', '/api/mapa')
  guardar = (marcas: Marcas) => this.pedir('PUT', '/api/mapa', { marcas })
  clave = async () => (await this.pedir('GET', '/api/mapa/clave')).datos.clave as string
}

beforeEach(() => applyD1Migrations(env.BD, env.MIGRACIONES))

test('crear, leer y guardar un mapa', async () => {
  const n = new Navegador()
  const creado = await n.crear()
  expect(creado).toMatchObject({ estado: 201, datos: { marcas: { IT: m('visitado', [2019], 1) } } })
  const puesta = creado.cabeceras.get('Set-Cookie')!
  expect(puesta).toMatch(/^__Host-mapa=[\w-]{22}; /)
  for (const trozo of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/', 'Max-Age=34560000']) expect(puesta).toContain(trozo)

  expect(await n.guardar({ PT: m('vivido', [], 2) })).toMatchObject({ estado: 200 })
  const leido = await n.leer()
  expect(leido).toMatchObject({ estado: 200, datos: { publico: null } })
  expect(Object.keys(leido.datos.marcas).sort()).toEqual(['IT', 'PT'])
  expect(leido.cabeceras.get('Set-Cookie')).toContain('Max-Age=34560000')
  expect(leido.cabeceras.get('Cache-Control')).toBe('no-store')
})

test('en local la cookie va sin Secure, porque Safari no la acepta', async () => {
  const r = await exports.default.fetch(
    new Request('http://localhost:5173/api/mapas', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
      body: JSON.stringify({ marcas: { IT: m('visitado') } }),
    }),
  )
  expect(r.headers.get('Set-Cookie')).toMatch(/^mapa=/)
  expect(r.headers.get('Set-Cookie')).not.toContain('Secure')
})

test('la clave no se guarda en la base de datos', async () => {
  const n = new Navegador()
  await n.crear()
  const clave = await n.clave()
  expect(clave).toMatch(/^[\w-]{22}$/)
  const { results } = await env.BD.prepare('SELECT * FROM mapas').all()
  expect(results.length).toBeGreaterThan(0)
  expect(JSON.stringify(results)).not.toContain(clave)
})

test('la clave abre el mapa en otro dispositivo', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear()
  expect(await b.pedir('POST', '/api/abrir', { clave: await a.clave() })).toMatchObject({
    estado: 200,
    datos: { marcas: { IT: m('visitado', [2019], 1) }, publico: null },
  })
  await b.guardar({ PT: m('visitado', [], 2) })
  expect((await a.leer()).datos.marcas).toHaveProperty('PT')
})

test('abrir con una clave cortada da 404 y no cambia la cookie', async () => {
  const n = new Navegador()
  await n.crear()
  const antes = n.cookie
  for (const clave of [(await n.clave()).slice(0, 15), 'A'.repeat(22), '', 7, null]) {
    const r = await n.pedir('POST', '/api/abrir', { clave })
    expect(r.estado).toBe(404)
    expect(r.cabeceras.get('Set-Cookie')).toBeNull()
  }
  expect(n.cookie).toBe(antes)
})

test('mirar un mapa no cambia de mapa', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear()
  await b.crear({ JP: m('visitado') })
  const antes = b.cookie
  const r = await b.pedir('POST', '/api/abrir', { clave: await a.clave(), mirar: true, juntar: { FR: m('visitado') } })
  expect(r).toMatchObject({ estado: 200, datos: { marcas: { IT: { estado: 'visitado' } } } })
  expect(r.cabeceras.get('Set-Cookie')).toBeNull()
  expect(b.cookie).toBe(antes)
  expect((await a.leer()).datos.marcas).not.toHaveProperty('FR')
})

test('abrir con juntar conserva los países de los dos y no toca el mapa anterior', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear({ IT: m('visitado', [2019], 1), FR: m('quitado', [], 9) })
  await b.crear({ FR: m('visitado', [], 1) })
  const claveB = await b.clave()
  const r = await b.pedir('POST', '/api/abrir', { clave: await a.clave(), juntar: { FR: m('visitado', [], 1) } })
  expect(r.datos.marcas).toMatchObject({ IT: { estado: 'visitado' }, FR: { estado: 'visitado' } })
  expect((await a.leer()).datos.marcas.FR.estado).toBe('visitado')

  const c = new Navegador()
  const viejo = await c.pedir('POST', '/api/abrir', { clave: claveB })
  expect(Object.keys(viejo.datos.marcas)).toEqual(['FR'])
})

test('el enlace público enseña el mapa, sin quitados ni fechas de cambio', async () => {
  const n = new Navegador()
  await n.crear({ IT: m('visitado', [2019], 5), FR: m('quitado', [], 6) })
  const { estado, datos } = await n.pedir('PUT', '/api/mapa/publico')
  expect(estado).toBe(200)
  expect(datos.codigo).toMatch(/^[\w-]{22}$/)
  expect((await n.pedir('PUT', '/api/mapa/publico')).datos.codigo).toBe(datos.codigo)
  expect((await n.leer()).datos.publico).toBe(datos.codigo)
  expect(await new Navegador().pedir('GET', `/api/publico/${datos.codigo}`)).toMatchObject({
    estado: 200,
    datos: { marcas: { IT: m('visitado', [2019], 0) } },
  })
  const visto = await new Navegador().pedir('GET', `/api/publico/${datos.codigo}`)
  expect(visto.datos.marcas).not.toHaveProperty('FR')
  expect(visto.cabeceras.get('Set-Cookie')).toBeNull()
})

test('el código público no abre el mapa para editar', async () => {
  const n = new Navegador()
  await n.crear()
  const { codigo } = (await n.pedir('PUT', '/api/mapa/publico')).datos
  expect((await new Navegador().pedir('POST', '/api/abrir', { clave: codigo })).estado).toBe(404)
})

test('desactivar y reactivar el enlace público da otro código y el antiguo da 404', async () => {
  const n = new Navegador()
  await n.crear()
  const viejo = (await n.pedir('PUT', '/api/mapa/publico')).datos.codigo
  expect((await n.pedir('DELETE', '/api/mapa/publico')).estado).toBe(204)
  const nuevo = (await n.pedir('PUT', '/api/mapa/publico')).datos.codigo
  expect(nuevo).not.toBe(viejo)
  expect((await n.pedir('GET', `/api/publico/${viejo}`)).estado).toBe(404)
  expect((await n.pedir('GET', `/api/publico/${nuevo}`)).estado).toBe(200)
})

test('dos PUT a la vez con países distintos conservan los dos', async () => {
  const n = new Navegador()
  await n.crear()
  const estados = await Promise.all([n.guardar({ PT: m('visitado', [], 2) }), n.guardar({ JP: m('visitado', [], 2) })])
  expect(estados.map((r) => r.estado)).toEqual([200, 200])
  expect(Object.keys((await n.leer()).datos.marcas).sort()).toEqual(['IT', 'JP', 'PT'])
})

test('un cambio con fecha del año 3000 no gana a uno posterior de otro dispositivo', async () => {
  const n = new Navegador()
  await n.crear({ IT: m('visitado', [], Date.UTC(3000, 0, 1)) })
  await new Promise((r) => setTimeout(r, 5))
  const r = await n.guardar({ IT: m('quitado', [], Date.now() + 1) })
  expect(r.datos.marcas.IT.estado).toBe('quitado')
})

test('tras borrar, PUT con la cookie vieja da 404 y no lo recrea', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear()
  await b.pedir('POST', '/api/abrir', { clave: await a.clave() })
  expect((await a.pedir('DELETE', '/api/mapa')).estado).toBe(204)
  expect(a.cookie).toBeNull()
  expect((await b.guardar({ PT: m('visitado') })).estado).toBe(404)
  expect((await b.leer()).estado).toBe(404)
  expect((await b.pedir('DELETE', '/api/mapa')).estado).toBe(404)
})

test('sin cookie da 401', async () => {
  const n = new Navegador()
  for (const [metodo, ruta, cuerpo] of [
    ['GET', '/api/mapa'],
    ['PUT', '/api/mapa', { marcas: {} }],
    ['DELETE', '/api/mapa'],
    ['GET', '/api/mapa/clave'],
    ['PUT', '/api/mapa/publico'],
    ['DELETE', '/api/mapa/publico'],
  ] as [string, string, unknown?][])
    expect((await n.pedir(metodo, ruta, cuerpo)).estado, `${metodo} ${ruta}`).toBe(401)
})

test('otro origen da 403', async () => {
  const n = new Navegador()
  await n.crear()
  const cuerpo = { marcas: {} }
  expect((await n.pedir('PUT', '/api/mapa', cuerpo, { Origin: 'https://malo.test' })).estado).toBe(403)
  expect((await n.pedir('DELETE', '/api/mapa', undefined, { Origin: 'null' })).estado).toBe(403)
  expect((await n.leer()).estado).toBe(200)
})

test('datos malos dan 400', async () => {
  const n = new Navegador()
  expect((await n.crear({ ZZ: m('visitado') })).estado).toBe(400)
  expect((await n.pedir('POST', '/api/mapas', '{roto')).estado).toBe(400)
  expect((await n.pedir('POST', '/api/mapas', 'null')).estado).toBe(400)
  expect((await n.pedir('POST', '/api/mapas', { marcas: { IT: m('visitado') } }, { 'Content-Type': 'text/plain' })).estado).toBe(400)
  expect(n.cookie).toBeNull()
})

test('no se crean mapas vacíos', async () => {
  expect((await new Navegador().crear({})).estado).toBe(400)
})

test('la clave de un mapa borrado da 404', async () => {
  const [a, b] = [new Navegador(), new Navegador()]
  await a.crear()
  await b.pedir('POST', '/api/abrir', { clave: await a.clave() })
  await a.pedir('DELETE', '/api/mapa')
  expect((await b.pedir('GET', '/api/mapa/clave')).estado).toBe(404)
})

test('cambiar de dirección dentro de la misma red IPv6 no esquiva el límite', async () => {
  const estados: number[] = []
  for (let i = 1; i <= 12; i++) {
    const n = new Navegador()
    n.ip = i % 2 ? `2001:db8:1:2::${i}` : `2001:db8:1:2:a:b:c:${i}`
    estados.push((await n.crear()).estado)
  }
  expect(estados.at(-1)).toBe(429)
  const vecino = new Navegador()
  vecino.ip = '2001:db8:1:3::1'
  expect((await vecino.crear()).estado).toBe(201)
})

test('más de 100 KB da 413', async () => {
  const r = await new Navegador().pedir('POST', '/api/mapas', { marcas: {}, relleno: 'x'.repeat(100 * 1024) })
  expect(r.estado).toBe(413)
})

test('una ruta desconocida da 404', async () => {
  expect((await new Navegador().pedir('GET', '/api/otra')).estado).toBe(404)
})

test('crear demasiados mapas seguidos da 429', async () => {
  const n = new Navegador()
  const estados: number[] = []
  for (let i = 0; i < 12; i++) estados.push((await n.crear()).estado)
  expect(estados.slice(0, 10).every((e) => e === 201)).toBe(true)
  expect(estados.at(-1)).toBe(429)
  expect((await new Navegador().crear()).estado).toBe(201)
})
