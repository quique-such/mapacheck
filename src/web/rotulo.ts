import type { Cifras } from '../comun/cifras'
import { nombre } from '../comun/paises'
import { bandera } from './banderas'
import { h } from './dom'
import type { Senalado } from './pintura'
import { T } from './textos'

/** El cartelito que sigue al ratón con el nombre del país y su bandera. */
export function crearRotulo(zona: HTMLElement) {
  // Quien usa un lector de pantalla tiene los mismos nombres en el buscador y en el listado.
  const nodo = h('div', { class: 'rotulo', 'aria-hidden': 'true', hidden: true })
  zona.append(nodo)
  let actual = ''

  return {
    mostrar(que: Senalado | null, donde: { clientX: number; clientY: number }, cifras: Cifras) {
      nodo.hidden = que === null
      if (!que) return
      const clave = JSON.stringify(que)
      if (clave !== actual) {
        actual = clave
        if ('codigo' in que) nodo.replaceChildren(bandera(que.codigo), nombre(que.codigo))
        else {
          const { visitados, total } = cifras.porContinente[que.continente]
          nodo.replaceChildren(T.continentes[que.continente], ...(total > 0 ? [h('small', {}, T.deTantos(visitados, total))] : []))
        }
      }
      // Encima del ratón, sin salirse por los lados.
      const caja = zona.getBoundingClientRect()
      const mitad = nodo.offsetWidth / 2
      const x = Math.max(mitad, Math.min(caja.width - mitad, donde.clientX - caja.left))
      const y = donde.clientY - caja.top
      const abajo = y < nodo.offsetHeight + 16
      nodo.style.transform = `translate(${x - mitad}px, ${abajo ? y + 22 : y - nodo.offsetHeight - 14}px)`
    },
    /** Los números del cartel pueden haber cambiado. */
    olvidar: () => void (actual = ''),
  }
}
