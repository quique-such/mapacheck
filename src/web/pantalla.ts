import { calcularCifras, hastaAno } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { pintarListado } from './listado'
import { cargarTopologia, crearMapa, type Mapa, type Vista } from './mapa'
import { mapache } from './mapache'
import { resumir, T } from './textos'
import { crearTiempo } from './tiempo'
import { boton, parrafo } from './ventana'

interface Opciones {
  /** Lo que va a la derecha de la cabecera. */
  cabecera: HTMLElement
  /** Entre el mapa y el listado. */
  medio?: HTMLElement
  /** Debajo del listado. */
  pie?: HTMLElement
  /** Al tocar un país; null si el mapa es solo para mirar. */
  alTocar: ((codigo: string) => void) | null
}

/** La página: cifras, mapa, línea de tiempo y listado. La usan el mapa propio y el enlace público. */
export function crearPantalla({ cabecera, medio, pie, alTocar }: Opciones): { nodos: HTMLElement[]; pintar(marcas: Marcas): void } {
  let marcas: Marcas = {}
  let mapa: Mapa | null = null
  let vista: Vista = 'paises'
  let ano: number | null = null

  const titulo = h('h1')
  const detalle = h('p', { class: 'detalle' })
  const lienzo = h('div', { class: 'lienzo' })
  const listado = h('section', { class: 'listado', 'aria-label': T.lista })
  const zonaTiempo = h('div', { class: 'tiempo' })
  const tiempo = crearTiempo(zonaTiempo, (nuevo) => {
    ano = nuevo
    pintarMapa()
  })

  const vistas = h(
    'fieldset',
    { class: 'vistas' },
    h('legend', { class: 'solo-lector' }, T.vista),
    ...(['paises', 'continentes'] as const).map((v) =>
      h(
        'label',
        {},
        h('input', {
          type: 'radio',
          name: 'vista',
          value: v,
          checked: v === vista,
          onChange: () => {
            vista = v
            pintarMapa()
          },
        }),
        h('span', {}, T.vistas[v]),
      ),
    ),
  )

  function pintarCifras(visibles: Marcas) {
    const enBlanco = alTocar ? { titulo: T.vacio, detalle: T.vacioDetalle } : { titulo: T.vacioAjeno, detalle: '' }
    const textos = resumir(calcularCifras(visibles)) ?? enBlanco
    titulo.textContent = textos.titulo
    detalle.textContent = textos.detalle
  }

  /** Lo que cambia con el año elegido: el listado siempre está entero. */
  function pintarMapa() {
    const visibles = ano === null ? marcas : hastaAno(marcas, ano)
    pintarCifras(visibles)
    mapa?.pintar(visibles, vista)
  }

  async function cargarMapa() {
    try {
      mapa = crearMapa(lienzo, await cargarTopologia(), alTocar)
      pintarMapa()
    } catch {
      lienzo.replaceChildren(h('div', { class: 'mapa-error' }, parrafo(T.mapaError), boton(T.reintentar, () => void cargarMapa())))
    }
  }
  void cargarMapa()

  return {
    nodos: [
      h('header', { class: 'cabecera' }, h('div', { class: 'marca' }, mapache(), h('span', {}, 'Mapacheck')), cabecera),
      h(
        'main',
        {},
        h('div', { class: 'cifras' }, titulo, detalle),
        h('div', { class: 'zona-mapa' }, vistas, lienzo),
        zonaTiempo,
        medio ?? null,
        listado,
        pie ?? null,
      ),
      h('footer', { class: 'final' }, h('a', { href: '/privacidad' }, T.privacidad)),
    ],
    pintar(nuevas) {
      marcas = nuevas
      ano = tiempo.actualizar(marcas)
      pintarMapa()
      pintarListado(listado, marcas, alTocar)
    },
  }
}
