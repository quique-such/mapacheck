import type { Cifras } from '../comun/cifras'
import { nombre } from '../comun/paises'
import { bandera } from './banderas'
import { h } from './dom'
import type { Senalado } from './pintura'
import { T } from './textos'

interface Lugar {
  clientX: number
  clientY: number
}

/** El cartelito que sigue al ratón con el nombre del país y su bandera. */
export function crearRotulo(zona: HTMLElement) {
  // Quien usa un lector de pantalla tiene los mismos nombres en el buscador y en el listado.
  const nodo = h('div', { class: 'rotulo', 'aria-hidden': 'true', hidden: true })
  zona.append(nodo)
  let ultimo: { que: Senalado; donde: Lugar } | null = null
  let actual = ''

  function mostrar(que: Senalado | null, donde: Lugar, cifras: Cifras) {
    ultimo = que && { que, donde }
    nodo.hidden = que === null
    if (!que) return
    const texto = 'codigo' in que ? nombre(que.codigo) : T.continentes[que.continente]
    const { visitados, total } = 'codigo' in que ? { visitados: 0, total: 0 } : cifras.porContinente[que.continente]
    const clave = `${texto} ${visitados}`
    if (clave !== actual) {
      actual = clave
      nodo.replaceChildren(
        ...('codigo' in que ? [bandera(que.codigo)] : []),
        texto,
        ...(total > 0 ? [h('small', {}, T.deTantos(visitados, total))] : []),
      )
    }
    // Encima del ratón, sin salirse por los lados.
    const caja = zona.getBoundingClientRect()
    const mitad = nodo.offsetWidth / 2
    const x = Math.max(mitad, Math.min(caja.width - mitad, donde.clientX - caja.left))
    const y = donde.clientY - caja.top
    const abajo = y < nodo.offsetHeight + 16
    nodo.style.transform = `translate(${x - mitad}px, ${abajo ? y + 22 : y - nodo.offsetHeight - 14}px)`
  }

  return {
    mostrar,
    /** Los números han cambiado: si se está viendo, se rehace. */
    actualizar(cifras: Cifras) {
      if (ultimo) mostrar(ultimo.que, ultimo.donde, cifras)
    },
  }
}
