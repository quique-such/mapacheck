import { puestos } from '../src/comun/cifras'
import { esClave } from '../src/comun/clave'
import { type Eleccion, type Entrada, type Leido, type Mirado, SIN_CLAVE, SIN_CUENTA } from '../src/comun/contrato'
import { juntarMapas, unirCambios, validarMarcas } from '../src/comun/marcas'
import type { Marcas } from '../src/comun/tipos'
import * as base from './base'
import { cookie, huella, leerClave, nuevaClave } from './clave'
import { cuentaRecienEntrada, irAGoogle, olvidarCuenta, volverDeGoogle } from './google'

const MAX_BYTES = 100 * 1024
/** Peticiones que añaden filas a la base de datos: tienen un límite más bajo. */
const CREAN = ['POST /api/mapas', 'POST /api/cuenta']

class Fallo extends Error {
  constructor(readonly estado: number, mensaje: string) {
    super(mensaje)
  }
}

const noExiste = () => new Fallo(404, 'no-existe')

function responder(datos: unknown, estado = 200, ...galletas: string[]): Response {
  const cabeceras = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  for (const galleta of galletas) cabeceras.append('Set-Cookie', galleta)
  if (datos === null) return new Response(null, { status: estado, headers: cabeceras })
  return Response.json(datos, { status: estado, headers: cabeceras })
}

async function leerCuerpo(peticion: Request): Promise<Record<string, unknown>> {
  if (!peticion.headers.get('Content-Type')?.startsWith('application/json')) throw new Fallo(400, 'datos-malos')
  if (Number(peticion.headers.get('Content-Length')) > MAX_BYTES) throw new Fallo(413, 'demasiado-grande')
  // La cabecera puede faltar o mentir: se deja de leer en cuanto se pasa.
  let texto = ''
  let bytes = 0
  const letras = new TextDecoder()
  for await (const trozo of peticion.body ?? []) {
    bytes += trozo.byteLength
    if (bytes > MAX_BYTES) throw new Fallo(413, 'demasiado-grande')
    texto += letras.decode(trozo, { stream: true })
  }
  let datos: unknown
  try {
    datos = JSON.parse(texto + letras.decode())
  } catch {
    throw new Fallo(400, 'datos-malos')
  }
  if (typeof datos !== 'object' || datos === null) throw new Fallo(400, 'datos-malos')
  return datos as Record<string, unknown>
}

const resumen = ({ marcas, publico, conCuenta }: base.Mapa): Leido => ({ marcas, publico, conCuenta })

function exigirMarcas(x: unknown, ahora: number): Marcas {
  const marcas = validarMarcas(x, ahora)
  if (!marcas) throw new Fallo(400, 'datos-malos')
  return marcas
}

/** Lo que se enseña en el enlace público: sin países quitados ni fechas de cambio. */
const paraEnsenar = (marcas: Marcas): Marcas =>
  Object.fromEntries(puestos(marcas).map((codigo) => [codigo, { ...marcas[codigo]!, cambiado: 0 }]))

/** Quien tiene una dirección IPv6 suele tener toda su red /64: el límite va por red. */
function redDe(ip: string): string {
  if (!ip.includes(':')) return ip
  const [antes = '', despues] = ip.split('::')
  const inicio = antes.split(':').filter(Boolean)
  const final = (despues ?? '').split(':').filter(Boolean)
  const ceros = despues === undefined ? [] : Array<string>(Math.max(0, 8 - inicio.length - final.length)).fill('0')
  return [...inicio, ...ceros, ...final].slice(0, 4).join(':')
}

async function limitar(limite: RateLimit, peticion: Request): Promise<void> {
  const { success } = await limite.limit({ key: redDe(peticion.headers.get('CF-Connecting-IP') ?? 'local') })
  if (!success) throw new Fallo(429, 'demasiadas-peticiones')
}

/**
 * Junta la cuenta con la que se acaba de entrar y el mapa de este navegador.
 * Si los dos tienen países y son mapas distintos, contesta «elegir» y no toca nada.
 */
async function unirConCuenta(peticion: Request, url: URL, env: Env, ahora: number): Promise<Response> {
  const cuenta = await cuentaRecienEntrada(peticion, url, env)
  if (!cuenta) throw new Fallo(401, SIN_CUENTA)
  const { que } = (await leerCuerpo(peticion)) as { que?: Eleccion }

  const clave = leerClave(peticion, url)
  const [mio, previo] = await Promise.all([
    clave ? huella(clave).then((id) => base.buscar(env.BD, id)) : null,
    base.mapaDeCuenta(env.BD, cuenta),
  ])
  const nueva = nuevaClave()
  const idNueva = await huella(nueva)
  // La primera vez, el mapa de la cuenta es el de aquí, o uno vacío si aquí no hay.
  let suyo = previo ?? (await base.asegurarMapa(env.BD, cuenta, mio?.id ?? idNueva, ahora))

  if (clave && mio && mio.id !== suyo.id && puestos(mio.marcas).length > 0) {
    if (!que && puestos(suyo.marcas).length > 0)
      return responder({ resultado: 'elegir', anterior: clave, ...resumen(suyo) } satisfies Entrada)
    if (que !== 'usar') {
      const juntado = await base.cambiar(env.BD, suyo.id, ahora, (suyas) => juntarMapas(suyas, mio.marcas, ahora))
      if (!juntado) throw noExiste()
      suyo = juntado
    }
  }

  // Una clave nueva y solo de este dispositivo: la anterior puede estar en un enlace que se haya compartido.
  const claveDeAqui = suyo.id === idNueva ? nuevaClave() : nueva
  await base.darAcceso(env.BD, await huella(claveDeAqui), suyo.id, cuenta, ahora)
  const resultado = !previo && suyo.id === mio?.id ? 'unido' : 'abierto'
  return responder({ resultado, ...resumen(suyo), conCuenta: true } satisfies Entrada, 200, cookie(url, claveDeAqui), olvidarCuenta(url))
}

async function atender(peticion: Request, env: Env): Promise<Response> {
  const url = new URL(peticion.url)
  const ruta = `${peticion.method} ${url.pathname}`
  const ahora = Date.now()

  if (peticion.method !== 'GET' && peticion.headers.get('Origin') !== url.origin) throw new Fallo(403, 'otro-origen')
  await limitar(CREAN.includes(ruta) ? env.LIMITE_CREAR : env.LIMITE_API, peticion)

  if (ruta === 'POST /api/mapas') {
    const marcas = exigirMarcas((await leerCuerpo(peticion)).marcas, ahora)
    if (Object.keys(marcas).length === 0) throw new Fallo(400, 'datos-malos')
    const clave = nuevaClave()
    await base.crear(env.BD, await huella(clave), marcas, ahora)
    return responder({ marcas }, 201, cookie(url, clave))
  }

  if (ruta === 'POST /api/abrir') {
    const { clave, juntar, mirar } = await leerCuerpo(peticion)
    if (!esClave(clave)) throw noExiste()
    const id = await huella(clave)
    const aqui = leerClave(peticion, url)
    if (mirar === true) {
      const [mapa, mio] = await Promise.all([base.buscar(env.BD, id), aqui ? huella(aqui).then((h) => base.buscar(env.BD, h)) : null])
      if (!mapa) throw noExiste()
      return responder({ ...resumen(mapa), esElDeAqui: mapa.id === mio?.id } satisfies Mirado)
    }
    const otras = juntar === undefined ? null : exigirMarcas(juntar, ahora)
    const mapa = otras
      ? await base.cambiar(env.BD, id, ahora, (actuales) => juntarMapas(actuales, otras, ahora))
      : await base.buscar(env.BD, id)
    if (!mapa) throw noExiste()
    // Cada dispositivo tiene su clave: la del enlace puede ser la de alguien que entró con su cuenta.
    const nueva = nuevaClave()
    await base.darAcceso(env.BD, await huella(nueva), mapa.id, null, ahora)
    return responder({ ...resumen(mapa), conCuenta: false } satisfies Leido, 200, cookie(url, nueva))
  }

  if (ruta === 'GET /api/google/entrar') return irAGoogle(url, env)
  if (ruta === 'GET /api/google/vuelta') return volverDeGoogle(peticion, url, env)
  if (ruta === 'POST /api/cuenta') return unirConCuenta(peticion, url, env, ahora)
  if (ruta === 'POST /api/salir') return responder(null, 204, cookie(url, null))

  const publico = /^GET \/api\/publico\/([^/]+)$/.exec(ruta)
  if (publico) {
    const mapa = esClave(publico[1]) ? await base.buscarPublico(env.BD, publico[1]) : null
    if (!mapa) throw noExiste()
    return responder({ marcas: paraEnsenar(mapa.marcas) })
  }

  if (url.pathname !== '/api/mapa' && !url.pathname.startsWith('/api/mapa/')) throw noExiste()

  // De aquí en adelante, todo es sobre el mapa propio.
  const clave = leerClave(peticion, url)
  if (!clave) throw new Fallo(401, SIN_CLAVE)
  const id = await huella(clave)

  switch (ruta) {
    case 'GET /api/mapa': {
      const mapa = await base.buscar(env.BD, id)
      if (!mapa) throw noExiste()
      return responder(resumen(mapa), 200, cookie(url, clave))
    }
    case 'PUT /api/mapa': {
      const cambios = exigirMarcas((await leerCuerpo(peticion)).marcas, ahora)
      const mapa = await base.cambiar(env.BD, id, ahora, (actuales) => unirCambios(actuales, cambios))
      if (!mapa) throw noExiste()
      return responder({ marcas: mapa.marcas })
    }
    case 'DELETE /api/mapa':
      if (!(await base.borrar(env.BD, id))) throw noExiste()
      return responder(null, 204, cookie(url, null))
    case 'GET /api/mapa/clave':
      if (!(await base.buscar(env.BD, id))) throw noExiste()
      return responder({ clave })
    case 'PUT /api/mapa/publico': {
      const codigo = await base.publicar(env.BD, id, nuevaClave())
      if (!codigo) throw noExiste()
      return responder({ codigo })
    }
    case 'DELETE /api/mapa/publico':
      if (!(await base.despublicar(env.BD, id))) throw noExiste()
      return responder(null, 204)
    default:
      throw noExiste()
  }
}

/** Lo que no es ni un archivo ni la API: el enlace para enseñar es la misma página; lo demás no existe. */
function atenderPagina(peticion: Request, url: URL, env: Env): Response | Promise<Response> {
  if (['GET', 'HEAD'].includes(peticion.method) && url.pathname.startsWith('/v/')) return env.ARCHIVOS.fetch(new Request(new URL('/', url), peticion))
  if (peticion.headers.get('Sec-Fetch-Mode') === 'navigate') return Response.redirect(new URL('/', url).href, 302)
  return new Response('No existe', { status: 404, headers: { 'Cache-Control': 'no-store' } })
}

export default {
  async fetch(peticion, env): Promise<Response> {
    const url = new URL(peticion.url)
    if (!url.pathname.startsWith('/api/')) return atenderPagina(peticion, url, env)
    try {
      return await atender(peticion, env)
    } catch (error) {
      if (error instanceof Fallo) return responder({ error: error.message }, error.estado)
      // Sin detalles de la petición: podría llevar la clave.
      console.error('Error en la API:', error instanceof Error ? error.message : 'desconocido')
      return responder({ error: 'error-interno' }, 500)
    }
  },
} satisfies ExportedHandler<Env>
