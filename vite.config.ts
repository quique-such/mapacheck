import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'
import { unstable_readConfig } from 'wrangler'

/** El botón de Google solo sale si está su identificador; en local y en las pruebas, siempre. */
const conGoogle = (enLocal: boolean): boolean =>
  enLocal || Boolean(process.env.COMPILADA) || Boolean(unstable_readConfig({ config: 'wrangler.jsonc' }).vars.GOOGLE_ID)

export default defineConfig(({ command }) => ({
  plugins: [cloudflare()],
  define: { __CON_GOOGLE__: JSON.stringify(conGoogle(command === 'serve')) },
  // Las banderas van en archivos sueltos: así solo se descargan las que se ven.
  build: { assetsInlineLimit: 0, assetsDir: 'archivos' },
}))
