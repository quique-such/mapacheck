import { calcularCifras, hastaAno } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { cargarGeografia } from './geografia'
import { crearGlobo } from './globo'
import { pintarListado } from './listado'
import { mapache } from './mapache'
import { crearPanel } from './panel'
import type { Vista } from './pintura'
import { crearPasaporte } from './pasaporte'
import { T } from './textos'
import { crearTiempo } from './tiempo'
import { boton, parrafo } from './ventana'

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
  /** El mapa plano no se prepara hasta que se pide: pesa bastante más que el globo. */
  const vistas: Partial<Record<'globo' | 'mapa', Vista>> = {}

  const lienzo = h('div', { class: 'lienzo' })
  const panel = crearPanel(alTocar ? { titulo: T.vacio, detalle: T.vacioDetalle } : { titulo: T.vacioAjeno, detalle: '' }, pieDePanel ?? null)
  const pasaporte = crearPasaporte(compartir ?? null)
  const listado = h('section', { class: 'listado', 'aria-label': alTocar ? T.lista : T.listaAjena })
  const zonaTiempo = h('div', { class: 'tiempo' })
  const tiempo = crearTiempo(zonaTiempo, (nuevo) => {
    ano = nuevo
    pintarVisible()
  })

  const cual = () => (modo === 'globo' ? 'globo' : 'mapa')
  const redondo = (texto: string, signo: string, accion: (v: Vista) => void) =>
    h('button', { type: 'button', class: 'redondo', 'aria-label': texto, title: texto, onClick: () => vistas[cual()] && accion(vistas[cual()]!) }, signo)
  const acercar = redondo(T.acercar, '+', (v) => v.acercar())
  const alejar = redondo(T.alejar, '−', (v) => v.alejar())
  const todo = redondo(T.verTodo, '⤢', (v) => v.verTodo())
  const limites = { globo: [true, false], mapa: [true, false] }
  function ajustarBotones() {
    const [alMinimo, alMaximo] = limites[cual()]
    alejar.disabled = todo.disabled = alMinimo!
    acercar.disabled = alMaximo!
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

  function pintarVisible() {
    const visibles = ano === null ? marcas : hastaAno(marcas, ano)
    panel.pintar(visibles, calcularCifras(visibles))
    vistas[cual()]?.pintar(visibles, modo === 'continentes')
  }

  function cambiarModo(nuevo: Modo) {
    modo = nuevo
    void ponerVista()
  }

  async function ponerVista() {
    const nombre = cual()
    try {
      vistas[nombre] ??= await (async () => {
        const opciones = {
          alTocar,
          alAmpliar: (alMinimo: boolean, alMaximo: boolean) => {
            limites[nombre] = [alMinimo, alMaximo]
            ajustarBotones()
          },
        }
        return nombre === 'globo'
          ? crearGlobo(await cargarGeografia('mapa-ligero'), opciones)
          : (await import('./mapa')).crearMapa(await cargarGeografia('mapa'), opciones)
      })()
    } catch {
      if (nombre !== cual()) return
      lienzo.replaceChildren(h('div', { class: 'mapa-error' }, parrafo(T.mapaError), boton(T.reintentar, () => void ponerVista())))
      return
    }
    // Mientras se cargaba se ha podido cambiar de vista.
    if (nombre !== cual()) return
    const { nodo } = vistas[nombre]!
    if (nodo.parentNode !== lienzo) lienzo.replaceChildren(nodo)
    ajustarBotones()
    pintarVisible()
  }
  ajustarBotones()
  void ponerVista()

  return {
    nodos: [
      h(
        'div',
        { class: 'escena' },
        h('header', { class: 'cabecera' }, h('div', { class: 'marca' }, mapache(), h('span', {}, 'Mapacheck')), cabecera),
        buscador ?? null,
        h('div', { class: 'zona' }, lienzo, h('div', { class: 'ampliar' }, acercar, alejar, todo)),
        h('div', { class: 'mandos' }, selector),
        zonaTiempo,
        panel.nodo,
      ),
      h('main', {}, pasaporte.nodo, listado, pie ?? null),
      h('footer', { class: 'final' }, h('a', { href: '/privacidad' }, T.privacidad)),
    ],
    pintar(nuevas: Marcas) {
      marcas = nuevas
      ano = tiempo.actualizar(marcas)
      pintarVisible()
      pasaporte.pintar(marcas)
      pintarListado(listado, marcas, alTocar)
    },
    /** Gira el globo hasta un país. */
    irA: (codigo: string) => vistas[cual()]?.irA(codigo),
  }
}
