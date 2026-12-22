import '@fontsource-variable/onest/wght.css'
import './estilos.css'
import type { Marcas } from '../comun/tipos'
import { crearAlmacen } from './almacen'
import { crearApi, ErrorApi } from './api'
import { crearBuscador } from './buscador'
import { crearCuenta } from './cuenta'
import { h } from './dom'
import { crearEnlaces } from './enlaces'
import { crearFicha } from './ficha'
import { mapache } from './mapache'
import { crearPantalla } from './pantalla'
import { T } from './textos'

function storageSeguro(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const app = document.querySelector('#app')!
const api = crearApi()

function mapaPropio() {
  const almacen = crearAlmacen({
    api,
    storage: storageSeguro(),
    ahora: () => Date.now(),
    ...(navigator.locks && { candado: <R>(tarea: () => Promise<R>) => navigator.locks.request('mapacheck', tarea) as Promise<R> }),
  })
  const abrirFicha = crearFicha(almacen)
  const enlaces = crearEnlaces(almacen, api)
  const cuenta = crearCuenta(almacen)
  const conexion = h('p', { class: 'conexion', role: 'status' })
  const pantalla = crearPantalla({
    cabecera: cuenta.lugar,
    buscador: crearBuscador(() => almacen.marcas, abrir),
    pieDePanel: conexion,
    compartir: enlaces.compartir,
    pie: enlaces.botones,
    alTocar: abrirFicha,
  })

  /** Desde el buscador, el globo gira hasta el país mientras se abre su ficha. */
  function abrir(codigo: string) {
    pantalla.irA(codigo)
    abrirFicha(codigo)
  }

  let pintadas: Marcas | null = null
  function pintar() {
    enlaces.pintar()
    cuenta.pintar()
    // Muchos avisos solo cambian el estado de la conexión: no hace falta rehacer el mapa y el listado.
    if (almacen.marcas !== pintadas) pantalla.pintar((pintadas = almacen.marcas))
    conexion.textContent = Object.keys(almacen.marcas).length > 0 ? T.conexion[almacen.conexion] : ''
    conexion.dataset.conexion = almacen.conexion
  }

  app.append(...pantalla.nodos)
  almacen.suscribir(pintar)
  pintar()
  const inicio = almacen.iniciar()
  void enlaces.abrirDesdeUrl(inicio)
  void cuenta.terminarEntrada(inicio)

  window.addEventListener('hashchange', () => void enlaces.abrirDesdeUrl())
  window.addEventListener('storage', () => almacen.otraPestana())
  window.addEventListener('online', () => void almacen.recoger())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void almacen.recoger()
    else if (almacen.conexion === 'guardando') void almacen.enviar()
  })
}

async function mapaAjeno(codigo: string) {
  const enlace = h('a', { href: '/', class: 'boton' }, T.ajeno)
  try {
    const marcas = await api.verPublico(codigo)
    const pantalla = crearPantalla({ cabecera: enlace, alTocar: null })
    app.append(...pantalla.nodos)
    pantalla.pintar(marcas)
  } catch (error) {
    const hayRed = error instanceof ErrorApi
    app.append(
      h(
        'main',
        { class: 'aviso' },
        mapache(),
        h('h1', {}, hayRed ? T.noDisponible : T.sinConexion),
        h('p', { class: 'detalle' }, hayRed ? T.noDisponibleDetalle : T.sinRed),
        enlace,
      ),
    )
  }
}

const publico = /^\/v\/([^/]+)\/?$/.exec(location.pathname)
if (publico) void mapaAjeno(publico[1]!)
else mapaPropio()
