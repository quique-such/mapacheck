declare namespace Cloudflare {
  interface Env {
    MIGRACIONES: import('cloudflare:test').D1Migration[]
  }
  interface GlobalProps {
    mainModule: typeof import('../../worker/index')
  }
}
