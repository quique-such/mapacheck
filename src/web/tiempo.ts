import { rangoAnos, sinAno } from '../comun/cifras'
import type { Marcas } from '../comun/tipos'
import { h } from './dom'
import { T } from './textos'
import { boton } from './ventana'

export interface Tiempo {
  /** Se adapta a los años de estas marcas y devuelve el año elegido, que puede haber cambiado. */
  actualizar(marcas: Marcas): number | null
  /** Enseña un año, o todo si es null. */
  poner(ano: number | null, enMarcha: boolean): void
}

interface Avisos {
  /** Se ha elegido un año a mano, o verlo todo. */
  alElegir(ano: number | null): void
  alReproducir(): void
  alPausar(): void
}

/** Los mandos de la línea de tiempo. Quien la mueve al reproducir es `viaje.ts`. */
export function crearTiempo(donde: HTMLElement, { alElegir, alReproducir, alPausar }: Avisos): Tiempo {
  let ano: number | null = null
  let enMarcha = false

  const marcha = h('button', { type: 'button', class: 'redondo', onClick: () => (enMarcha ? alPausar() : alReproducir()) })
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
    marcha.title = enMarcha ? T.pausar : T.reproducir
    marcha.setAttribute('aria-label', marcha.title)
    marcha.textContent = enMarcha ? '❚❚' : '▶'
  }

  function elegir(nuevo: number | null) {
    ano = nuevo
    enMarcha = false
    pintar()
    alElegir(ano)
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
      } else ano = null
      pintar()
      return ano
    },
    poner(nuevo, marchando) {
      ano = nuevo
      enMarcha = marchando
      pintar()
    },
  }
}
