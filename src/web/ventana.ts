import { h } from './dom'
import { T } from './textos'

let siguiente = 0

export interface Ventana {
  cerrar(): void
  /** Cambia lo que hay dentro, debajo del título. */
  poner(...nodos: Element[]): void
}

export function abrirVentana(titulo: string, alCerrar?: () => void): Ventana {
  const id = `ventana-${siguiente++}`
  const dentro = h('div', { class: 'ficha-dentro' })
  const cabecera = h('h2', { id }, titulo)
  const dialogo = h(
    'dialog',
    {
      'aria-labelledby': id,
      onClick: (e: MouseEvent) => e.target === dialogo && dialogo.close(),
      onClose: () => {
        dialogo.remove()
        alCerrar?.()
      },
    },
    dentro,
  )
  dentro.append(cabecera)
  document.body.append(dialogo)
  dialogo.showModal()
  return {
    cerrar: () => dialogo.close(),
    poner: (...nodos) => dentro.replaceChildren(cabecera, ...nodos),
  }
}

export const parrafo = (texto: string, clase = '') => h('p', { class: clase || null }, texto)

export const boton = (texto: string, accion: () => void, clase = '') =>
  h('button', { type: 'button', class: `boton ${clase}`.trim(), onClick: accion }, texto)

export const botones = (...lista: HTMLElement[]) => h('div', { class: 'botones' }, ...lista)

/** Un enlace que se puede copiar. */
export function campoEnlace(etiqueta: string, enlace: string): HTMLElement {
  const campo = h('input', { type: 'text', readonly: true, value: enlace, 'aria-label': etiqueta, onFocus: () => campo.select() })
  const copiar = boton(T.copiar, () => {
    campo.select()
    // Sin permiso para copiar, el enlace queda seleccionado para hacerlo a mano.
    navigator.clipboard?.writeText(enlace).then(
      () => {
        copiar.textContent = T.copiado
        setTimeout(() => (copiar.textContent = T.copiar), 2000)
      },
      () => {},
    )
  })
  return h('div', { class: 'campo' }, campo, copiar)
}
