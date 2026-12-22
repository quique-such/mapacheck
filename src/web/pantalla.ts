import { calcularCifras, hastaAno } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { cargarContinentes, crearContinentes } from './continentes'
import { h } from './dom'
import { cargarGeografia } from './geografia'
import { crearGlobo } from './globo'
import { pintarListado } from './listado'
import { mapache } from './mapache'
import { crearPanel } from './panel'
import type { Senalado, Vista } from './pintura'
import { crearPasaporte } from './pasaporte'
import { crearRotulo } from './rotulo'
import { T } from './textos'
import { crearTiempo } from './tiempo'
import { boton, parrafo } from './ventana'
import { crearViaje } from './viaje'

interface Opciones {
  /** Lo que va a la derecha de la cabecera. */
  cabecera: HTMLElement
  buscador?: HTMLElement
  /** Al final del panel de estadísticas. */
  pieDePanel?: HTMLElement
  /** El botón del pasaporte. */
  compartir?: HTMLElement
  /** Debajo del listado. */
  pie?: HTMLElement
  /** Al tocar un país; null si el mapa es solo para mirar. */
  alTocar: ((codigo: string) => void) | null
}

const MODOS = ['globo', 'mapa', 'continentes'] as const
type Modo = (typeof MODOS)[number]

/** La página: globo o mapa, estadísticas, pasaporte y listado. La usan el mapa propio y el enlace público. */
export function crearPantalla({ cabecera, buscador, pieDePanel, compartir, pie, alTocar }: Opciones) {
  let marcas: Marcas = {}
  let modo: Modo = 'globo'
  let ano: number | null = null
  let cifras = calcularCifras(marcas)
  /** A dónde ir en cuanto cargue el globo, si se ha buscado un país antes. */
  let destino: string | null = null
  /** Cada vista se prepara la primera vez que se pide. */
  const vistas: Partial<Record<Modo, Vista>> = {}

  const lienzo = h('div', { class: 'lienzo' })
  const panel = crearPanel(alTocar ? { titulo: T.vacio, detalle: T.vacioDetalle } : { titulo: T.vacioAjeno, detalle: '' }, pieDePanel ?? null)
  const pasaporte = crearPasaporte(compartir ?? null)
  const listado = h('section', { class: 'listado', 'aria-label': alTocar ? T.lista : T.listaAjena })
  const zonaTiempo = h('div', { class: 'tiempo' })
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)')
  const tiempo = crearTiempo(zonaTiempo, {
    alElegir(nuevo) {
      viaje.olvidar()
      ano = nuevo
      pintarVisible()
    },
    alReproducir() {
      tiempo.poner(ano, true)
      // Si falla la carga del mapa, la línea se queda donde estaba.
      void viaje.reproducir(marcas, ano, modo !== 'continentes' && !sinMovimiento.matches).catch(() => tiempo.poner(ano, false))
    },
    alPausar: pausarViaje,
  })
  const viaje = crearViaje({
    dibujar: (trayecto) => vistas[modo]?.ponerTrayecto(trayecto),
    alLlegar(visibles, nuevo) {
      ano = nuevo
      tiempo.poner(ano, true)
      pintarVisible(visibles)
    },
    alAcabar() {
      ano = null
      tiempo.poner(null, false)
      pintarVisible()
    },
  })
  function pausarViaje() {
    viaje.pausar()
    tiempo.poner(ano, false)
  }
  /** Quita el viaje de en medio, dejando la línea de tiempo donde estaba. */
  function dejarViaje() {
    viaje.olvidar()
    tiempo.poner(ano, false)
  }

  const redondo = (texto: string, signo: string, accion: (v: Vista) => void) =>
    h('button', { type: 'button', class: 'redondo', 'aria-label': texto, title: texto, onClick: () => vistas[modo] && accion(vistas[modo]!) }, signo)
  const acercar = redondo(T.acercar, '+', (v) => v.acercar())
  const alejar = redondo(T.alejar, '−', (v) => v.alejar())
  const todo = redondo(T.verTodo, '⤢', (v) => v.verTodo())
  const limites: Record<Modo, [boolean, boolean]> = { globo: [true, false], mapa: [true, false], continentes: [true, true] }
  function ajustarBotones() {
    const [alMinimo, alMaximo] = limites[modo]
    alejar.disabled = todo.disabled = alMinimo
    acercar.disabled = alMaximo
    ampliar.hidden = modo === 'continentes'
    escena.classList.toggle('por-continentes', modo === 'continentes')
  }

  const selector = h(
    'fieldset',
    { class: 'modos' },
    h('legend', { class: 'solo-lector' }, T.vista),
    ...MODOS.map((m) =>
      h(
        'label',
        {},
        h('input', { type: 'radio', name: 'vista', value: m, checked: m === modo, onChange: () => cambiarModo(m) }),
        h('span', {}, T.modos[m]),
      ),
    ),
  )

  function pintarVisible(visibles = ano === null ? marcas : hastaAno(marcas, ano)) {
    cifras = calcularCifras(visibles)
    panel.pintar(visibles, cifras)
    rotulo.actualizar(cifras)
    vistas[modo]?.pintar(visibles)
  }

  function cambiarModo(nuevo: Modo) {
    dejarViaje()
    modo = nuevo
    rotulo.mostrar(null, { clientX: 0, clientY: 0 }, cifras)
    void ponerVista()
  }

  async function ponerVista() {
    const nombre = modo
    try {
      vistas[nombre] ??= await (async () => {
        const opciones = {
          alTocar,
          alAgarrar: pausarViaje,
          alPasar: (que: Senalado | null, donde: { clientX: number; clientY: number }) => rotulo.mostrar(que, donde, cifras),
          alAmpliar: (alMinimo: boolean, alMaximo: boolean) => {
            limites[nombre] = [alMinimo, alMaximo]
            ajustarBotones()
          },
        }
        if (nombre === 'globo') return crearGlobo(await cargarGeografia('mapa-ligero'), opciones)
        if (nombre === 'mapa') return (await import('./mapa')).crearMapa(await cargarGeografia('mapa'), opciones)
        return crearContinentes(await cargarContinentes(), opciones)
      })()
    } catch {
      if (nombre !== modo) return
      lienzo.replaceChildren(h('div', { class: 'mapa-error' }, parrafo(T.mapaError), boton(T.reintentar, () => void ponerVista())))
      return
    }
    // Mientras se cargaba se ha podido cambiar de vista.
    if (nombre !== modo) return
    const { nodo } = vistas[nombre]!
    if (nodo.parentNode !== lienzo) lienzo.replaceChildren(nodo)
    ajustarBotones()
    pintarVisible()
    if (destino) vistas[nombre]!.irA(destino)
    destino = null
  }

  const ampliar = h('div', { class: 'ampliar' }, acercar, alejar, todo)
  const zona = h('div', { class: 'zona' }, lienzo, ampliar)
  const rotulo = crearRotulo(zona)
  const escena = h(
    'div',
    { class: 'escena' },
    h('header', { class: 'cabecera' }, h('div', { class: 'marca' }, mapache(), h('span', {}, 'Mapacheck')), cabecera),
    buscador ?? null,
    zona,
    h('div', { class: 'mandos' }, selector),
    zonaTiempo,
    panel.nodo,
  )
  ajustarBotones()
  void ponerVista()

  return {
    nodos: [
      escena,
      h('main', {}, pasaporte.nodo, listado, pie ?? null),
      h('footer', { class: 'final' }, h('a', { href: '/privacidad' }, T.privacidad)),
    ],
    pintar(nuevas: Marcas) {
      dejarViaje()
      marcas = nuevas
      ano = tiempo.actualizar(marcas)
      pintarVisible()
      pasaporte.pintar(marcas)
      pintarListado(listado, marcas, alTocar)
    },
    /** Gira el globo hasta un país. */
    irA(codigo: string) {
      const vista = vistas[modo]
      if (vista) vista.irA(codigo)
      else destino = codigo
    },
  }
}
