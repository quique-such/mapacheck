import { esClave } from '../src/comun/clave'

/** Lo máximo que admiten los navegadores: 400 días. */
const DURACION = 34_560_000

/** 128 bits aleatorios en base64url: 22 caracteres. */
export function nuevaClave(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** Lo único de la clave que llega a la base de datos. */
export async function huella(clave: string): Promise<string> {
  const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave))
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Safari no acepta cookies «Secure» en http://localhost.
const esLocal = (url: URL): boolean => url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)

const nombreCookie = (url: URL): string => (esLocal(url) ? 'mapa' : '__Host-mapa')

export function leerClave(peticion: Request, url: URL): string | null {
  const inicio = `${nombreCookie(url)}=`
  const trozo = (peticion.headers.get('Cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(inicio))
  const clave = trozo?.slice(inicio.length)
  return esClave(clave) ? clave : null
}

/** Cabecera que guarda la clave en el navegador, o la borra si es null. */
export function cookie(url: URL, clave: string | null): string {
  const partes = [`${nombreCookie(url)}=${clave ?? ''}`, 'Path=/', 'HttpOnly', 'SameSite=Strict']
  if (!esLocal(url)) partes.push('Secure')
  partes.push(`Max-Age=${clave ? DURACION : 0}`)
  return partes.join('; ')
}
