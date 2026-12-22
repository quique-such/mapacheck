import { VUELTA } from '../src/comun/contrato'
import { base64url, deBase64url, esLocal, huella, leerCookie, nuevaClave, ponerCookie } from './clave'

// Entrar con Google (OpenID Connect con código y PKCE). Solo se pide «openid»: ni correo ni nombre.
const AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKENS = 'https://oauth2.googleapis.com/token'
const EMISORES = ['https://accounts.google.com', 'accounts.google.com']
const VIAJE = 'google'
const CUENTA = 'cuenta'
const DIEZ_MINUTOS = 600

const letras = new TextEncoder()

const redirigir = (destino: string, ...cookies: string[]): Response => {
  const cabeceras = new Headers({ Location: destino, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  for (const c of cookies) cabeceras.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers: cabeceras })
}

const vuelta = (url: URL): string => `${url.origin}/api/google/vuelta`

/** Manda a Google, guardando en el navegador lo necesario para reconocer la vuelta. */
export async function irAGoogle(url: URL, env: Env): Promise<Response> {
  if (!env.GOOGLE_ID || !env.GOOGLE_SECRETO) return redirigir(`/${VUELTA.mal}`)
  const [estado, nonce] = [nuevaClave(), nuevaClave()]
  const verificador = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const reto = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', letras.encode(verificador))))
  const destino = new URL(AUTORIZAR)
  destino.search = new URLSearchParams({
    client_id: env.GOOGLE_ID,
    redirect_uri: vuelta(url),
    response_type: 'code',
    scope: 'openid',
    state: estado,
    nonce,
    code_challenge: reto,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString()
  // Lax, porque la vuelta llega desde la web de Google.
  return redirigir(destino.href, ponerCookie(url, VIAJE, `${estado}.${nonce}.${verificador}`, DIEZ_MINUTOS, 'Lax'))
}

async function pedirIdentidad(url: URL, env: Env, codigo: string, verificador: string): Promise<Record<string, unknown>> {
  const respuesta = await fetch((esLocal(url) && env.GOOGLE_TOKENS) || TOKENS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_ID,
      client_secret: env.GOOGLE_SECRETO!,
      code: codigo,
      code_verifier: verificador,
      grant_type: 'authorization_code',
      redirect_uri: vuelta(url),
    }).toString(),
    signal: AbortSignal.timeout(10_000),
  })
  if (!respuesta.ok) throw new Error(`Google ha respondido ${respuesta.status}`)
  const { id_token } = (await respuesta.json()) as { id_token: string }
  // La firma no hace falta: el token llega directo de Google por HTTPS, no por el navegador.
  return JSON.parse(new TextDecoder().decode(deBase64url(id_token.split('.')[1]!))) as Record<string, unknown>
}

/** Comprueba la vuelta de Google y deja en el navegador una nota firmada con la cuenta. */
export async function volverDeGoogle(peticion: Request, url: URL, env: Env): Promise<Response> {
  const limpiar = ponerCookie(url, VIAJE, null, 0, 'Lax')
  if (url.searchParams.get('error') === 'access_denied') return redirigir('/', limpiar)
  try {
    const [estado, nonce, verificador] = (leerCookie(peticion, url, VIAJE) ?? '').split('.')
    const codigo = url.searchParams.get('code')
    if (!estado || !nonce || !verificador || !codigo || url.searchParams.get('state') !== estado) throw new Error('Vuelta no pedida')
    const { iss, aud, sub, exp, nonce: suyo } = await pedirIdentidad(url, env, codigo, verificador)
    const vale =
      EMISORES.includes(String(iss)) && aud === env.GOOGLE_ID && suyo === nonce && Number(exp) * 1000 > Date.now() && typeof sub === 'string' && sub !== ''
    if (!vale) throw new Error('Identidad no válida')
    const datos = `${await huella(`google:${sub}`)}.${Date.now() + DIEZ_MINUTOS * 1000}`
    return redirigir(`/${VUELTA.bien}`, limpiar, ponerCookie(url, CUENTA, `${datos}.${await firmar(datos, env)}`, DIEZ_MINUTOS))
  } catch (error) {
    console.error('Google:', error instanceof Error ? error.message : 'desconocido')
    return redirigir(`/${VUELTA.mal}`, limpiar)
  }
}

const llave = (env: Env) =>
  crypto.subtle.importKey('raw', letras.encode(`cuenta:${env.GOOGLE_SECRETO}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

const firmar = async (datos: string, env: Env): Promise<string> =>
  base64url(new Uint8Array(await crypto.subtle.sign('HMAC', await llave(env), letras.encode(datos))))

/** La cuenta con la que se acaba de entrar en este navegador, si la nota es buena y no ha caducado. */
export async function cuentaRecienEntrada(peticion: Request, url: URL, env: Env): Promise<string | null> {
  const [cuenta, caduca, firma] = (leerCookie(peticion, url, CUENTA) ?? '').split('.')
  if (!env.GOOGLE_SECRETO || !cuenta || !caduca || !firma || Number(caduca) < Date.now()) return null
  try {
    const vale = await crypto.subtle.verify('HMAC', await llave(env), deBase64url(firma), letras.encode(`${cuenta}.${caduca}`))
    return vale ? cuenta : null
  } catch {
    return null
  }
}

export const olvidarCuenta = (url: URL): string => ponerCookie(url, CUENTA, null, 0)
