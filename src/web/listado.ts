import { estadoVisible, puestos } from '../comun/cifras'
import { CONTINENTES, nombre, PAIS } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { bandera } from './banderas'
import { h } from './dom'
import { T } from './textos'

/** Los continentes que cuentan. */
export const ORDEN = CONTINENTES.filter((c) => c !== 'antartida')

/** Con `alTocar` a null el listado es solo para mirar. */
export function pintarListado(donde: HTMLElement, marcas: Marcas, alTocar: ((codigo: string) => void) | null) {
  const conFoco = donde.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.fila : undefined
  const codigos = puestos(marcas).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'))

  const tarjeta = (codigo: string) => {
    const { anos } = marcas[codigo]!
    const estado = estadoVisible(marcas[codigo])!
    // Con años, «he estado» se sobreentiende.
    const textos = [anos.length > 0 && estado === 'visitado' ? null : T.estados[estado], anos.join(', ')].filter(Boolean)
    const dentro = [
      bandera(codigo),
      h('span', {}, h('b', {}, nombre(codigo)), h('small', {}, textos.join(', '))),
      h('i', { class: `luz ${estado}`, 'aria-hidden': 'true' }),
    ]
    const datos = { class: 'tarjeta', 'data-fila': codigo }
    return h('li', {}, alTocar ? h('button', { ...datos, type: 'button', onClick: () => alTocar(codigo) }, ...dentro) : h('div', datos, ...dentro))
  }

  const grupo = (titulo: string, suyos: string[], nota?: string) =>
    suyos.length === 0 ? [] : [h('h3', {}, titulo), ...(nota ? [h('p', { class: 'nota' }, nota)] : []), h('ul', { class: 'tarjetas' }, ...suyos.map(tarjeta))]

  const cuenta = (codigo: string) => PAIS.get(codigo)!.cuenta
  donde.hidden = codigos.length === 0
  donde.replaceChildren(
    h('h2', {}, T.lista),
    ...ORDEN.flatMap((continente) =>
      grupo(T.continentes[continente], codigos.filter((c) => cuenta(c) && PAIS.get(c)!.continente === continente)),
    ),
    ...grupo(T.otrosDestinos, codigos.filter((c) => !cuenta(c)), T.otrosDestinosDetalle),
  )
  if (conFoco) donde.querySelector<HTMLElement>(`[data-fila="${conFoco}"]`)?.focus()
}
