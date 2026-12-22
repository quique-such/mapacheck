import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [cloudflare()],
  // Las banderas van en archivos sueltos: así solo se descargan las que se ven.
  build: { assetsInlineLimit: 0 },
})
