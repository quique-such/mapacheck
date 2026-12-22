import { exports } from 'cloudflare:workers'
import type { Marcas } from '../../src/comun/tipos'
import { m } from '../ayudas'

export const WEB = 'https://mapacheck.test'
let ip = 0

/** Un navegador: guarda sus cookies y tiene su propia IP. */
export class Navegador {
  cookies = new Map<string, string>()
  ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${++ip}`

  get cookie(): string | null {
    return this.cookies.get('__Host-mapa') ?? null
  }

  async pedir(metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
    const headers = new Headers({ 'CF-Connecting-IP': this.ip })
    if (metodo !== 'GET') headers.set('Origin', WEB)
    if (cuerpo !== undefined) headers.set('Content-Type', 'application/json')
    if (this.cookies.size > 0) headers.set('Cookie', [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '))
    for (const [k, v] of Object.entries(cabeceras)) headers.set(k, v)
    const body = cuerpo === undefined ? undefined : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)
    const r = await exports.default.fetch(new Request(WEB + ruta, { method: metodo, headers, body: body ?? null, redirect: 'manual' }))
    for (const puesta of r.headers.getSetCookie()) {
      const [nombre, valor] = puesta.split(';')[0]!.split('=') as [string, string]
      if (/Max-Age=0/.test(puesta)) this.cookies.delete(nombre)
      else this.cookies.set(nombre, valor)
    }
    const texto = await r.text()
    return { estado: r.status, datos: texto ? JSON.parse(texto) : null, cabeceras: r.headers }
  }

  crear = (marcas: Marcas = { IT: m('visitado', [2019], 1) }) => this.pedir('POST', '/api/mapas', { marcas })
  leer = () => this.pedir('GET', '/api/mapa')
  guardar = (marcas: Marcas) => this.pedir('PUT', '/api/mapa', { marcas })
  clave = async () => (await this.pedir('GET', '/api/mapa/clave')).datos.clave as string
}
