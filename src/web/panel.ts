import { type Cifras, contarEstados } from '../comun/cifras'
import { ORDEN } from '../comun/paises'
import { ESTADOS, type Marcas } from '../comun/tipos'
import { h } from './dom'
import { resumir, T } from './textos'

/** Las estadísticas, siempre a la vista al lado del globo. */
export function crearPanel(enBlanco: { titulo: string; detalle: string }, pie: HTMLElement | null) {
  const titulo = h('h1')
  const detalle = h('p', { class: 'detalle' })
  const cuentas = ESTADOS.map(() => h('b'))
  const estados = h('ul', { class: 'estados-panel' }, ...ESTADOS.map((e, i) => h('li', {}, h('div', {}, h('i', { class: `luz ${e}`, 'aria-hidden': 'true' }), cuentas[i]!), T.estados[e])))
  const barras = ORDEN.map((continente) => {
    const cuenta = h('span', { class: 'cuenta' })
    const lleno = h('i')
    return { continente, cuenta, lleno, fila: h('li', { 'data-continente': continente }, h('span', {}, T.continentes[continente]), cuenta, h('span', { class: 'barra', 'aria-hidden': 'true' }, lleno)) }
  })
  const nodo = h('aside', { class: 'panel' }, titulo, detalle, estados, h('ul', { class: 'barras' }, ...barras.map((b) => b.fila)), pie)

  return {
    nodo,
    pintar(visibles: Marcas, cifras: Cifras) {
      const resumen = resumir(cifras)
      if (resumen) titulo.replaceChildren(h('b', {}, String(resumen.numero)), ' ', h('span', {}, resumen.resto))
      else titulo.replaceChildren(h('span', {}, enBlanco.titulo))
      detalle.textContent = (resumen ?? enBlanco).detalle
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
