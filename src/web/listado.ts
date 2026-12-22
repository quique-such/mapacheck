import { calcularCifras, estadoVisible, puestos } from '../comun/cifras'
import { CONTINENTES, nombre, PAIS } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { bandera } from './banderas'
import { h } from './dom'
import { T } from './textos'

/** Los continentes que cuentan. */
export const ORDEN = CONTINENTES.filter((c) => c !== 'antartida')

/** Con `alTocar` a null el listado es solo para mirar. */
export function pintarListado(donde: HTMLElement, marcas: Marcas, alTocar: ((codigo: string) => void) | null) {
  const cifras = calcularCifras(marcas)
  const conFoco = donde.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.fila : undefined

  const codigos = puestos(marcas).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'))

  const fila = (codigo: string) => {
    const { anos } = marcas[codigo]!
    const estado = estadoVisible(marcas[codigo])!
    const dentro = [
      bandera(codigo),
      h('span', { class: 'fila-nombre' }, nombre(codigo)),
      estado !== 'visitado' && h('span', { class: `etiqueta ${estado}` }, T.estados[estado]),
      anos.length > 0 && h('span', { class: 'fila-anos' }, anos.join(', ')),
    ]
    const datos = { class: 'fila', 'data-fila': codigo }
    return h(
      'li',
      { 'data-continente': PAIS.get(codigo)!.continente },
      alTocar ? h('button', { ...datos, type: 'button', onClick: () => alTocar(codigo) }, ...dentro) : h('div', datos, ...dentro),
    )
  }

  const grupos = ORDEN.map((continente) => {
    const { visitados, total } = cifras.porContinente[continente]
    const suyos = codigos.filter((c) => PAIS.get(c)!.cuenta && PAIS.get(c)!.continente === continente)
    return h(
      'section',
      { class: 'continente', 'data-continente': continente },
      h(
        'header',
        {},
        h('h3', {}, T.continentes[continente]),
        h('span', { class: 'cola', 'aria-hidden': 'true', style: `--lleno: ${(visitados / total) * 100}%` }),
        h('span', { class: 'cuenta' }, `${visitados}/${total}`),
      ),
      suyos.length > 0 && h('ul', {}, ...suyos.map(fila)),
    )
  })

  const otros = codigos.filter((c) => !PAIS.get(c)!.cuenta)
  if (otros.length > 0)
    grupos.push(
      h(
        'section',
        { class: 'continente' },
        h('header', {}, h('h3', {}, T.otrosDestinos)),
        h('p', { class: 'nota' }, T.otrosDestinosDetalle),
        h('ul', {}, ...otros.map(fila)),
      ),
    )

  donde.replaceChildren(h('h2', { class: 'solo-lector' }, T.lista), ...grupos)
  if (conFoco) donde.querySelector<HTMLElement>(`[data-fila="${conFoco}"]`)?.focus()
}
