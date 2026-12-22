/** Secretos: no están en wrangler.jsonc, así que `wrangler types` no los conoce. */
declare namespace Cloudflare {
  interface Env {
    GOOGLE_SECRETO?: string
    /** Solo en local: un servidor de mentira que hace de Google en las pruebas. */
    GOOGLE_TOKENS?: string
  }
}
interface Env extends Cloudflare.Env {}
