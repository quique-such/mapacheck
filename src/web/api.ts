import type { Marcas } from '../comun/tipos'

/** La red o el servidor no responden como deben: se puede reintentar. */
export class SinConexion extends Error {}

/** El servidor ha contestado que no. */
export class ErrorApi extends Error {
  constructor(readonly status: number) {
    super(`La API ha respondido ${status}`)
  }
}

export interface Leido {
  marcas: Marcas
  publico: string | null
  /** El mapa está unido a una cuenta de Google. */
  conCuenta: boolean
}

/** «elegir»: la cuenta ya tiene otro mapa y hay que decidir. «unido»: este mapa es ahora el de la cuenta. */
export type Entrada = Leido & { resultado: 'elegir' | 'unido' | 'abierto' }

export interface Api {
  crear(marcas: Marcas): Promise<{ marcas: Marcas }>
  leer(): Promise<Leido>
  guardar(marcas: Marcas): Promise<{ marcas: Marcas }>
  borrar(): Promise<void>
  clave(): Promise<string>
  abrir(clave: string, juntar?: Marcas): Promise<Leido>
  /** Comprueba que la clave vale, sin cambiar de mapa. */
  mirar(clave: string): Promise<Leido>
  /** Une este mapa a la cuenta de Google con la que se acaba de entrar, o abre el de la cuenta. */
  entrarConCuenta(que: { usar?: true; juntar?: Marcas }): Promise<Entrada>
  salir(): Promise<void>
  activarPublico(): Promise<string>
  desactivarPublico(): Promise<void>
  verPublico(codigo: string): Promise<Marcas>
}

const ESPERA_MAXIMA = 15_000

export function crearApi(pedir: typeof fetch = fetch.bind(globalThis)): Api {
  async function llamar<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
    let respuesta: Response
    let datos: unknown
    try {
      respuesta = await pedir(`/api/${ruta}`, {
        method: metodo,
        signal: AbortSignal.timeout(ESPERA_MAXIMA),
        ...(cuerpo !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }),
      })
      datos = respuesta.status === 204 ? null : await respuesta.json()
    } catch (causa) {
      throw new SinConexion('Sin conexión', { cause: causa })
    }
    if (respuesta.status === 429 || respuesta.status >= 500) throw new SinConexion(`Respuesta ${respuesta.status}`)
    if (!respuesta.ok) throw new ErrorApi(respuesta.status)
    return datos as T
  }

  return {
    crear: (marcas) => llamar('POST', 'mapas', { marcas }),
    leer: () => llamar('GET', 'mapa'),
    guardar: (marcas) => llamar('PUT', 'mapa', { marcas }),
    borrar: () => llamar('DELETE', 'mapa'),
    clave: async () => (await llamar<{ clave: string }>('GET', 'mapa/clave')).clave,
    abrir: (clave, juntar) => llamar('POST', 'abrir', { clave, juntar }),
    mirar: (clave) => llamar('POST', 'abrir', { clave, mirar: true }),
    entrarConCuenta: (que) => llamar('POST', 'cuenta', que),
    salir: () => llamar('POST', 'salir'),
    activarPublico: async () => (await llamar<{ codigo: string }>('PUT', 'mapa/publico')).codigo,
    desactivarPublico: () => llamar('DELETE', 'mapa/publico'),
    verPublico: async (codigo) => (await llamar<{ marcas: Marcas }>('GET', `publico/${encodeURIComponent(codigo)}`)).marcas,
  }
}
