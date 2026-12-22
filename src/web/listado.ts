import { estadoVisible, puestos } from '../comun/cifras'
import { nombre, ORDEN, PAIS } from '../comun/paises'
import type { Marcas } from '../comun/tipos'
import { bandera } from './banderas'
import { h } from './dom'
import { contarEstancia, T } from './textos'

/** Con `alTocar` a null el listado es solo para mirar. */
export function pintarListado(donde: HTMLElement, marcas: Marcas, alTocar: ((codigo: string) => void) | null) {
  const conFoco = donde.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.fila : undefined
  const codigos = puestos(marcas).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'))

  const tarjeta = (codigo: string) => {
    const { anos, estancia } = marcas[codigo]!
    const vivido = contarEstancia(estancia, new Date().getFullYear())
    const estado = estadoVisible(marcas[codigo])!
    // Con años, «he estado» se sobreentiende.
    const principal = vivido ? `${T.estados.vivido} ${vivido}` : anos.length > 0 && estado === 'visitado' ? null : T.estados[estado]
    const textos = [principal, anos.join(', ')].filter(Boolean)
    const dentro = [
      bandera(codigo),
      h('span', {}, h('b', {}, nombre(codigo)), h('small', {}, textos.join(vivido ? '. Viajes: ' : ', '))),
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
    h('h2', {}, alTocar ? T.lista : T.listaAjena),
    ...ORDEN.flatMap((continente) =>
      grupo(T.continentes[continente], codigos.filter((c) => cuenta(c) && PAIS.get(c)!.continente === continente)),
    ),
    ...grupo(T.otrosDestinos, codigos.filter((c) => !cuenta(c)), T.otrosDestinosDetalle),
  )
  if (conFoco) donde.querySelector<HTMLElement>(`[data-fila="${conFoco}"]`)?.focus()
}
