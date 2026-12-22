import { calcularCifras, puestos, viajes } from '../comun/cifras'
import { nombre } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { mapache } from './mapache'
import { resumir, T } from './textos'

export const MAX_SELLOS = 12

/** El pasaporte: un sello por cada viaje con año. Sin botón para compartir, es el de otra persona. */
export function crearPasaporte(compartir: HTMLElement | null) {
  const detalle = h('p')
  const sellos = h('ul', { class: 'sellos' })
  const nodo = h(
    'section',
    { class: 'pasaporte', 'aria-labelledby': 'pasaporte-titulo' },
    mapache(),
    h('div', {}, h('h2', { id: 'pasaporte-titulo' }, compartir ? T.pasaporte : T.pasaporteAjeno), detalle, sellos),
    compartir,
  )
  return {
    nodo,
    pintar(marcas: Marcas) {
      nodo.hidden = puestos(marcas).length === 0
      const resumen = resumir(calcularCifras(marcas))
      const todos = viajes(marcas)
      const ultimo = todos[0]
      if (resumen && ultimo) detalle.textContent = T.ultimoViaje(resumen.titulo, nombre(ultimo.codigo), ultimo.ano)
      else if (compartir) detalle.textContent = resumen ? T.sinSellos : T.sinViajes
      else detalle.textContent = resumen?.titulo ?? ''
      const quedan = todos.length - MAX_SELLOS
      sellos.replaceChildren(
        ...todos.slice(0, MAX_SELLOS).map(({ codigo, ano }) => h('li', {}, `${nombre(codigo)} ${ano}`)),
        ...(quedan > 0 ? [h('li', { class: 'mas' }, T.masSellos(quedan))] : []),
      )
    },
  }
}
