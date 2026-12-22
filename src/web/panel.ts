import { type Cifras, contarEstados } from '../comun/cifras'
import type { Estado, Marcas } from '../comun/tipos'
import { h } from './dom'
import { ORDEN } from './listado'
import { resumir, T } from './textos'

const ESTADOS: Estado[] = ['visitado', 'vivido', 'quiero']

/** Las estadísticas, siempre a la vista al lado del globo. */
export function crearPanel(enBlanco: { titulo: string; detalle: string }, pie: HTMLElement | null) {
  const titulo = h('h1')
  const detalle = h('p', { class: 'detalle' })
  const cuentas = ESTADOS.map((estado) => h('b', { class: `cuenta-${estado}` }))
  const estados = h('ul', { class: 'estados-panel' }, ...ESTADOS.map((e, i) => h('li', {}, cuentas[i]!, T.estados[e])))
  const barras = ORDEN.map((continente) => {
    const cuenta = h('span', { class: 'cuenta' })
    const lleno = h('i')
    return { continente, cuenta, lleno, fila: h('li', {}, h('span', {}, T.continentes[continente]), cuenta, h('span', { class: 'barra', 'aria-hidden': 'true' }, lleno)) }
  })
  const nodo = h('aside', { class: 'panel' }, titulo, detalle, estados, h('ul', { class: 'barras' }, ...barras.map((b) => b.fila)), pie)

  return {
    nodo,
    pintar(visibles: Marcas, cifras: Cifras) {
      const textos = resumir(cifras) ?? enBlanco
      // «12 países en…»: la cifra va grande y el resto, debajo.
      const [, numero, resto] = /^(\d+)\s(.*)$/s.exec(textos.titulo) ?? [null, null, textos.titulo]
      titulo.replaceChildren(...(numero ? [h('b', {}, numero), ' '] : []), h('span', {}, resto!))
      detalle.textContent = textos.detalle
      const porEstado = contarEstados(visibles)
      ESTADOS.forEach((e, i) => (cuentas[i]!.textContent = String(porEstado[e])))
      for (const { continente, cuenta, lleno } of barras) {
        const { visitados, total } = cifras.porContinente[continente]
        cuenta.textContent = T.deTantos(visitados, total)
        lleno.style.width = `${(visitados / total) * 100}%`
      }
    },
  }
}
