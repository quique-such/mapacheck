import { calcularCifras, viajes } from '../comun/cifras'
import { nombre } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { mapache } from './mapache'
import { resumir, T } from './textos'

export const MAX_SELLOS = 12

/** El pasaporte: un sello por cada viaje con año. */
export function crearPasaporte(accion: HTMLElement | null) {
  const detalle = h('p')
  const sellos = h('ul', { class: 'sellos' })
  const nodo = h(
    'section',
    { class: 'pasaporte', 'aria-labelledby': 'pasaporte-titulo' },
    mapache(),
    h('div', {}, h('h2', { id: 'pasaporte-titulo' }, T.pasaporte), detalle, sellos),
    accion,
  )
  return {
    nodo,
    pintar(marcas: Marcas) {
      const resumen = resumir(calcularCifras(marcas))
      nodo.hidden = resumen === null
      if (!resumen) return
      const todos = viajes(marcas)
      const ultimo = todos[0]
      detalle.textContent = ultimo ? T.ultimoViaje(resumen.titulo, nombre(ultimo.codigo), ultimo.ano) : T.sinSellos
      const quedan = todos.length - MAX_SELLOS
      sellos.replaceChildren(
        ...todos.slice(0, MAX_SELLOS).map(({ codigo, ano }) => h('li', {}, `${nombre(codigo)} ${ano}`)),
        ...(quedan > 0 ? [h('li', { class: 'mas' }, T.masSellos(quedan))] : []),
      )
    },
  }
}
