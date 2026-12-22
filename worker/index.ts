import { puestos } from '../src/comun/cifras'
import { esClave } from '../src/comun/clave'
import { juntarMapas, unirCambios, validarMarcas } from '../src/comun/marcas'
import type { Marcas } from '../src/comun/tipos'
import * as base from './base'
import { cookie, huella, leerClave, nuevaClave } from './clave'

const MAX_BYTES = 100 * 1024

class Fallo extends Error {
  constructor(readonly estado: number, mensaje: string) {
    super(mensaje)
  }
}

const noExiste = () => new Fallo(404, 'no-existe')

function responder(datos: unknown, estado = 200, galleta?: string): Response {
  const cabeceras = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  if (galleta) cabeceras.set('Set-Cookie', galleta)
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

async function atender(peticion: Request, env: Env): Promise<Response> {
  const url = new URL(peticion.url)
  const ruta = `${peticion.method} ${url.pathname}`
  const ahora = Date.now()

  if (peticion.method !== 'GET' && peticion.headers.get('Origin') !== url.origin) throw new Fallo(403, 'otro-origen')
  await limitar(ruta === 'POST /api/mapas' ? env.LIMITE_CREAR : env.LIMITE_API, peticion)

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
    const otras = juntar === undefined || mirar === true ? null : exigirMarcas(juntar, ahora)
    const mapa = otras
      ? await base.cambiar(env.BD, id, ahora, (actuales) => juntarMapas(actuales, otras, ahora))
      : await base.buscar(env.BD, id)
    if (!mapa) throw noExiste()
    return responder({ marcas: mapa.marcas, publico: mapa.publico }, 200, mirar === true ? undefined : cookie(url, clave))
  }

  const publico = /^GET \/api\/publico\/([^/]+)$/.exec(ruta)
  if (publico) {
    const mapa = esClave(publico[1]) ? await base.buscarPublico(env.BD, publico[1]) : null
    if (!mapa) throw noExiste()
    return responder({ marcas: paraEnsenar(mapa.marcas) })
  }

  if (url.pathname !== '/api/mapa' && !url.pathname.startsWith('/api/mapa/')) throw noExiste()

  // De aquí en adelante, todo es sobre el mapa propio.
  const clave = leerClave(peticion, url)
  if (!clave) throw new Fallo(401, 'sin-clave')
  const id = await huella(clave)

  switch (ruta) {
    case 'GET /api/mapa': {
      const mapa = await base.buscar(env.BD, id)
      if (!mapa) throw noExiste()
      return responder({ marcas: mapa.marcas, publico: mapa.publico }, 200, cookie(url, clave))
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

export default {
  async fetch(peticion, env): Promise<Response> {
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
