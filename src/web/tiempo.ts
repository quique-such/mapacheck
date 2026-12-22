import { rangoAnos, sinAno } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { T } from './textos'
import { boton } from './ventana'

const RITMO = 700

export interface Tiempo {
  /** Se adapta a los años de estas marcas y devuelve el año elegido, que puede haber cambiado. */
  actualizar(marcas: Marcas): number | null
}

/** Avisa cuando se elige un año, o con null cuando se ve todo. */
export function crearTiempo(donde: HTMLElement, alCambiar: (ano: number | null) => void): Tiempo {
  let ano: number | null = null
  let reloj: ReturnType<typeof setInterval> | undefined

  const marcha = h('button', { type: 'button', class: 'boton-mapa', onClick: () => (reloj ? elegir(ano) : reproducir()) })
  const linea = h('input', { type: 'range', step: 1, 'aria-label': T.tiempo, onInput: () => elegir(Number(linea.value)) })
  const rotulo = h('output', { class: 'tiempo-ano' })
  const todo = boton(T.verTodoTiempo, () => elegir(null), 'discreto')
  const nota = h('p', { class: 'nota' })

  function pintar() {
    const texto = ano === null ? T.tiempoTodo : String(ano)
    linea.value = ano === null ? linea.max : texto
    linea.setAttribute('aria-valuetext', texto)
    rotulo.textContent = texto
    todo.style.visibility = ano === null ? 'hidden' : 'visible'
    marcha.title = reloj ? T.pausar : T.reproducir
    marcha.setAttribute('aria-label', marcha.title)
    marcha.textContent = reloj ? '❚❚' : '▶'
  }

  function parar() {
    clearInterval(reloj)
    reloj = undefined
  }

  /** Elegir a mano detiene la reproducción. */
  function elegir(nuevo: number | null, seguir = false) {
    if (!seguir) parar()
    ano = nuevo
    pintar()
    alCambiar(ano)
  }

  function reproducir() {
    const [primero, ultimo] = [Number(linea.min), Number(linea.max)]
    // Si ya se está al final, se empieza desde el primer año.
    const desde = ano === null || ano >= ultimo ? primero : ano
    if (desde >= ultimo) return elegir(ultimo)
    reloj = setInterval(() => elegir(ano! + 1, ano! + 1 < Number(linea.max)), RITMO)
    elegir(desde, true)
  }

  donde.append(marcha, linea, rotulo, todo, nota)

  return {
    actualizar(marcas) {
      const rango = rangoAnos(marcas, new Date().getFullYear())
      donde.hidden = rango === null
      if (rango) {
        linea.min = String(rango[0])
        linea.max = String(rango[1])
        if (ano !== null) ano = Math.min(Math.max(ano, rango[0]), rango[1])
        const sin = sinAno(marcas)
        nota.textContent = sin > 0 ? T.sinAno(sin) : ''
      } else {
        parar()
        ano = null
      }
      pintar()
      return ano
    },
  }
}
