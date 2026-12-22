import { type Eleccion, type Entrada, type Leido, SIN_CLAVE } from '../comun/contrato'
import { diceAlgo, sonIguales, validarMarcas } from '../comun/marcas'
import type { Estado, Estancia, Marca, Marcas } from '../comun/tipos'
import { type Api, ErrorApi, SinConexion } from './api'

export type Conexion = 'guardado' | 'guardando' | 'sin-conexion' | 'borrado'

export interface Almacen {
  readonly marcas: Marcas
  readonly publico: string | null
  readonly conexion: Conexion
  readonly conCuenta: boolean
  marcar(codigo: string, estado: Estado, anos: number[], estancia?: Estancia): void
  quitar(codigo: string): void
  suscribir(aviso: () => void): () => void
  /** Al abrir la página. */
  iniciar(): Promise<void>
  /** Al volver a la página: trae lo cambiado en otros dispositivos. */
  recoger(): Promise<void>
  /** Envía ya lo pendiente, sin esperar. */
  enviar(): Promise<void>
  /** Otra pestaña ha cambiado lo guardado en este navegador. */
  otraPestana(): void
  /** Cambia al mapa de un enlace privado, juntándole el de aquí si se pide. */
  abrir(clave: string, juntar: boolean): Promise<void>
  /** La clave del enlace privado, con todo lo pendiente ya enviado. */
  clave(): Promise<string>
  activarPublico(): Promise<string>
  desactivarPublico(): Promise<void>
  /** Al volver de Google. Sin decir qué hacer, puede contestar «elegir». */
  entrarConCuenta(que?: Eleccion): Promise<Entrada>
  /** Quita el mapa de este navegador; sigue en la cuenta. */
  salir(): Promise<void>
  empezarDeCero(): void
  borrar(): Promise<void>
}

interface Guardado {
  marcas: Marcas
  /** Países cambiados aquí que el servidor aún no tiene. */
  pendientes: string[]
  publico: string | null
  conCuenta: boolean
  /** El mapa ya existe en el servidor y este navegador tiene su clave. */
  conServidor: boolean
}

interface Opciones {
  api: Api
  storage: Storage | null
  ahora: () => number
  /** Evita que dos pestañas hablen a la vez con el servidor. */
  candado?: <T>(tarea: () => Promise<T>) => Promise<T>
}

const LLAVE = 'mapacheck'
const ESPERA_ENVIO = 1000
const REINTENTOS = [5, 15, 60, 300].map((s) => s * 1000)

const vacio = (): Guardado => ({ marcas: {}, pendientes: [], publico: null, conCuenta: false, conServidor: false })

const elegir = (marcas: Marcas, codigos: string[]): Marcas =>
  Object.fromEntries(codigos.flatMap((c) => (marcas[c] ? [[c, marcas[c]]] : [])))

const noExiste = (error: unknown): boolean => error instanceof ErrorApi && error.status === 404
const sinClave = (error: unknown): boolean => error instanceof ErrorApi && error.codigo === SIN_CLAVE

export function crearAlmacen({ api, storage, ahora, candado = (tarea) => tarea() }: Opciones): Almacen {
  let estado = vacio()
  /** Lo último leído o escrito en el navegador. Si luego no está, es que otra pestaña lo ha borrado. */
  let texto: string | null = null
  /** Ya se le ha preguntado al servidor si hay un mapa con la cookie de este navegador. */
  let comprobado = false
  /** El mapa existía en el servidor y ya no está. */
  let borrado = false
  /** Intentos seguidos sin conseguir hablar con el servidor. */
  let fallos = 0
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let cola: Promise<unknown> = Promise.resolve()
  const avisos = new Set<() => void>()

  const avisar = () => avisos.forEach((f) => f())

  function conexion(): Conexion {
    if (borrado) return 'borrado'
    if (fallos > 0) return 'sin-conexion'
    return estado.pendientes.length > 0 ? 'guardando' : 'guardado'
  }

  /** Cambia el estado conservando las marcas si son las mismas, para que la pantalla no se repinte. */
  function poner(nuevo: Guardado) {
    estado = sonIguales(nuevo.marcas, estado.marcas) ? { ...nuevo, marcas: estado.marcas } : nuevo
  }

  function interpretar(leido: string): Guardado | null {
    try {
      const datos = JSON.parse(leido) as Partial<Guardado>
      const marcas = validarMarcas(datos.marcas, null)
      if (!marcas) return null
      return {
        marcas,
        pendientes: (datos.pendientes ?? []).filter((c) => c in marcas),
        publico: datos.publico ?? null,
        conCuenta: datos.conCuenta === true,
        conServidor: datos.conServidor === true,
      }
    } catch {
      return null
    }
  }

  /** Toma lo último guardado en el navegador, que puede venir de otra pestaña. */
  function ponerseAlDia() {
    if (!storage) return
    let leido: string | null
    try {
      leido = storage.getItem(LLAVE)
    } catch {
      return
    }
    if (leido === texto) return
    if (leido === null) return vaciar()
    const guardado = interpretar(leido)
    if (!guardado) return
    texto = leido
    poner(guardado)
  }

  /** La única forma de cambiar el mapa: parte de lo último guardado, lo cambia, lo guarda y avisa. */
  function actualizar(cambio: (actual: Guardado) => Guardado) {
    ponerseAlDia()
    poner(cambio(estado))
    if (storage) {
      try {
        const nuevo = JSON.stringify(estado)
        if (nuevo !== texto) storage.setItem(LLAVE, nuevo)
        texto = nuevo
      } catch {
        // Lleno o bloqueado: se sigue en memoria, y el servidor tiene la copia.
        storage = null
      }
    }
    avisar()
  }

  function vaciar() {
    clearTimeout(temporizador)
    estado = vacio()
    texto = null
    // Puede que la cookie siga ahí: antes de crear otro mapa hay que volver a preguntar.
    comprobado = false
    borrado = false
    fallos = 0
    try {
      storage?.removeItem(LLAVE)
    } catch {
      storage = null
    }
    avisar()
  }

  /** Una sola conversación con el servidor a la vez, también entre pestañas. */
  function enCola<T>(tarea: () => Promise<T>): Promise<T> {
    const turno = cola.then(() =>
      candado(() => {
        ponerseAlDia()
        return tarea()
      }),
    )
    cola = turno.catch(() => {})
    return turno
  }

  function programar(espera: number) {
    clearTimeout(temporizador)
    temporizador = setTimeout(() => void enviar(), espera)
  }

  /** Lo que dice el servidor vale, salvo en lo que se ha cambiado aquí después de enviarlo. */
  function recibir({ marcas, publico = estado.publico, conCuenta = estado.conCuenta }: Pick<Leido, 'marcas'> & Partial<Leido>, enviadas: Marcas) {
    actualizar((actual) => {
      const pendientes = actual.pendientes.filter((c) => enviadas[c]?.cambiado !== actual.marcas[c]?.cambiado)
      return { marcas: { ...marcas, ...elegir(actual.marcas, pendientes) }, pendientes, publico, conCuenta, conServidor: true }
    })
  }

  async function traer(): Promise<void> {
    try {
      recibir(await api.leer(), {})
    } catch (error) {
      if (!sinClave(error) && !noExiste(error)) throw error
      ponerseAlDia()
      if (estado.conServidor) {
        if (noExiste(error)) throw error
        // Se ha perdido la cookie: lo de aquí pasa a ser un mapa nuevo.
        actualizar(({ marcas }) => ({ marcas, pendientes: Object.keys(marcas), publico: null, conCuenta: false, conServidor: false }))
      }
    }
    comprobado = true
  }

  async function mandarPendientes(): Promise<void> {
    while (estado.pendientes.length > 0) {
      if (!estado.conServidor && !comprobado) {
        await traer()
        continue
      }
      const enviadas = estado.conServidor ? elegir(estado.marcas, estado.pendientes) : estado.marcas
      try {
        recibir(await (estado.conServidor ? api.guardar(enviadas) : api.crear(enviadas)), enviadas)
      } catch (error) {
        if (!sinClave(error)) throw error
        await traer()
      }
    }
  }

  /** Habla con el servidor y anota cómo ha ido. Si falla la red, lo reintenta más tarde. */
  async function probar(tarea: () => Promise<void>): Promise<void> {
    if (borrado) return
    clearTimeout(temporizador)
    try {
      await tarea()
      fallos = 0
    } catch (error) {
      if (noExiste(error)) borrado = true
      else programar(REINTENTOS[Math.min(fallos++, REINTENTOS.length - 1)]!)
    }
    avisar()
  }

  const enviar = () => enCola(() => probar(mandarPendientes))

  const recoger = () =>
    enCola(async () => {
      if (estado.pendientes.length === 0 && !estado.conServidor && comprobado) return
      await probar(async () => {
        if (estado.pendientes.length === 0 || !estado.conServidor) await traer()
        await mandarPendientes()
      })
    })

  /** Deja el servidor al día, o falla diciendo que no hay conexión. */
  async function ponerAlDiaElServidor(tarea: () => Promise<void>) {
    await probar(tarea)
    if (conexion() !== 'guardado') throw new SinConexion('No se ha podido enviar lo pendiente')
  }

  /** Para lo que necesita que el servidor tenga ya el mapa entero. Si la tarea falla, se sabe por qué. */
  const conTodoEnviado = <T>(tarea: () => Promise<T>): Promise<T> =>
    enCola(async () => {
      await ponerAlDiaElServidor(mandarPendientes)
      try {
        return await tarea()
      } catch (error) {
        if (noExiste(error)) {
          borrado = true
          avisar()
        }
        if (!sinClave(error)) throw error
        // Sin cookie: se crea el mapa con lo que hay aquí y se vuelve a pedir.
        await ponerAlDiaElServidor(async () => {
          await traer()
          await mandarPendientes()
        })
        return tarea()
      }
    })

  function cambiarDeMapa(leido: Leido, enviadas: Marcas) {
    comprobado = true
    fallos = 0
    recibir(leido, enviadas)
    if (estado.pendientes.length > 0) programar(ESPERA_ENVIO)
  }

  function anotar(codigo: string, marca: Omit<Marca, 'cambiado'>) {
    if (borrado) return
    actualizar((actual) => {
      const cambiado = Math.max(ahora(), (actual.marcas[codigo]?.cambiado ?? -1) + 1)
      return {
        ...actual,
        marcas: { ...actual.marcas, [codigo]: { ...marca, cambiado } },
        pendientes: [...new Set([...actual.pendientes, codigo])],
      }
    })
    programar(ESPERA_ENVIO)
  }

  ponerseAlDia()

  return {
    get marcas() {
      return estado.marcas
    },
    get publico() {
      return estado.publico
    },
    get conCuenta() {
      return estado.conCuenta
    },
    get conexion() {
      return conexion()
    },
    marcar: (codigo, nuevo, anos, estancia) =>
      anotar(codigo, { estado: nuevo, anos: nuevo === 'quiero' ? [] : anos, ...(nuevo === 'vivido' && diceAlgo(estancia) && { estancia }) }),
    quitar: (codigo) => anotar(codigo, { estado: 'quitado', anos: [] }),
    suscribir(aviso) {
      avisos.add(aviso)
      return () => avisos.delete(aviso)
    },
    iniciar: recoger,
    recoger,
    enviar,
    otraPestana() {
      ponerseAlDia()
      avisar()
    },
    abrir: (clave, juntar) =>
      enCola(async () => {
        const enviadas = estado.marcas
        cambiarDeMapa(await api.abrir(clave, juntar ? enviadas : undefined), enviadas)
      }),
    entrarConCuenta: (que) =>
      conTodoEnviado(async () => {
        const enviadas = estado.marcas
        const entrada = await api.entrarConCuenta(que)
        if (entrada.resultado !== 'elegir') cambiarDeMapa(entrada, enviadas)
        return entrada
      }),
    salir: () =>
      conTodoEnviado(async () => {
        await api.salir()
        vaciar()
      }),
    clave: () => conTodoEnviado(api.clave),
    activarPublico: () =>
      conTodoEnviado(async () => {
        const publico = await api.activarPublico()
        actualizar((actual) => ({ ...actual, publico }))
        return publico
      }),
    desactivarPublico: () =>
      conTodoEnviado(async () => {
        await api.desactivarPublico()
        actualizar((actual) => ({ ...actual, publico: null }))
      }),
    empezarDeCero: vaciar,
    borrar: () =>
      enCola(async () => {
        try {
          if (estado.conServidor || !comprobado) await api.borrar()
        } catch (error) {
          if (!sinClave(error) && !noExiste(error)) throw error
        }
        vaciar()
      }),
  }
}
