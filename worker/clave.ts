import { esClave } from '../src/comun/clave'

/** Lo máximo que admiten los navegadores: 400 días. */
const DURACION = 34_560_000

export function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function deBase64url(texto: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(texto.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
}

/** 128 bits aleatorios en base64url: 22 caracteres. */
export const nuevaClave = (): string => base64url(crypto.getRandomValues(new Uint8Array(16)))

/** Lo único de la clave que llega a la base de datos. */
export async function huella(clave: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave))
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Safari no acepta cookies «Secure» en http://localhost.
export const esLocal = (url: URL): boolean => url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)

const nombreCookie = (url: URL, nombre: string): string => (esLocal(url) ? nombre : `__Host-${nombre}`)

export function leerCookie(peticion: Request, url: URL, nombre: string): string | null {
  const inicio = `${nombreCookie(url, nombre)}=`
  const trozo = (peticion.headers.get('Cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(inicio))
  return trozo?.slice(inicio.length) || null
}

/** Cabecera que guarda una cookie, o la borra si el valor es null. */
export function ponerCookie(url: URL, nombre: string, valor: string | null, segundos: number, sitio: 'Strict' | 'Lax' = 'Strict'): string {
  const partes = [`${nombreCookie(url, nombre)}=${valor ?? ''}`, 'Path=/', 'HttpOnly', `SameSite=${sitio}`]
  if (!esLocal(url)) partes.push('Secure')
  partes.push(`Max-Age=${valor ? segundos : 0}`)
  return partes.join('; ')
}

export function leerClave(peticion: Request, url: URL): string | null {
  const clave = leerCookie(peticion, url, 'mapa')
  return esClave(clave) ? clave : null
}

/** Cabecera que guarda la clave del mapa en el navegador, o la borra si es null. */
export const cookie = (url: URL, clave: string | null): string => ponerCookie(url, 'mapa', clave, DURACION)
