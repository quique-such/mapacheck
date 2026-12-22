import { estadoVisible } from '../comun/cifras'
import { nombre, PAISES } from '../comun/paises'
import type { Marcas, Pais } from '../comun/tipos'
import { bandera } from './banderas'
import { h } from './dom'
import { T } from './textos'

const MAXIMO = 8

const simplificar = (texto: string): string =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

const INDICE = PAISES.map((pais) => ({ pais, texto: simplificar(nombre(pais.codigo)) })).sort((a, b) =>
  a.texto.localeCompare(b.texto, 'es'),
)

/** Primero los que empiezan así, luego los que tienen una palabra que empieza así, y luego el resto. */
export function buscar(texto: string): Pais[] {
  const buscado = simplificar(texto)
  if (!buscado) return []
  const orden = (t: string) =>
    t.startsWith(buscado) ? 0 : [' ', '-', '('].some((separador) => t.includes(separador + buscado)) ? 1 : 2
  return INDICE.filter((x) => x.texto.includes(buscado))
    .map((x) => ({ ...x, orden: orden(x.texto) }))
    .sort((a, b) => a.orden - b.orden)
    .map((x) => x.pais)
}

export function crearBuscador(marcas: () => Marcas, alElegir: (codigo: string) => void): HTMLElement {
  let resultados: Pais[] = []
  let activo = 0

  const campo = h('input', {
    type: 'text',
    role: 'combobox',
    class: 'buscador-campo',
    placeholder: T.buscarEjemplo,
    'aria-label': T.buscar,
    'aria-expanded': 'false',
    'aria-controls': 'resultados',
    'aria-autocomplete': 'list',
    autocomplete: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'go',
    onInput: () => pintar(true),
    onFocus: () => pintar(true),
    onBlur: () => cerrar(),
    onKeydown: teclear,
  })
  const opciones = h('ul', { id: 'resultados', role: 'listbox', class: 'resultados', 'aria-label': T.buscar, hidden: true })
  const aviso = h('p', { class: 'solo-lector', role: 'status' })

  function cerrar() {
    opciones.hidden = true
    campo.setAttribute('aria-expanded', 'false')
    campo.removeAttribute('aria-activedescendant')
  }

  function elegir(pais: Pais) {
    campo.value = ''
    cerrar()
    aviso.textContent = ''
    alElegir(pais.codigo)
  }

  function pintar(desdeElPrincipio = false) {
    resultados = buscar(campo.value).slice(0, MAXIMO)
    if (desdeElPrincipio) activo = 0
    if (!campo.value.trim()) return cerrar()
    opciones.replaceChildren(
      ...resultados.map((pais, i) => {
        const estado = estadoVisible(marcas()[pais.codigo])
        return h(
          'li',
          {
            id: `resultado-${pais.codigo}`,
            role: 'option',
            'aria-selected': String(i === activo),
            // mousedown y no click: así el campo no pierde el foco antes de elegir.
            onMousedown: (e: MouseEvent) => {
              e.preventDefault()
              elegir(pais)
            },
          },
          bandera(pais.codigo),
          h('span', {}, nombre(pais.codigo)),
          estado && h('span', { class: 'etiqueta' }, T.estados[estado]),
        )
      }),
    )
    if (resultados.length === 0) opciones.append(h('li', { class: 'sin-resultados', role: 'presentation' }, T.sinResultados))
    aviso.textContent = resultados.length === 0 ? T.sinResultados : T.resultados(resultados.length)
    opciones.hidden = false
    campo.setAttribute('aria-expanded', 'true')
    const elegido = resultados[activo]
    if (elegido) campo.setAttribute('aria-activedescendant', `resultado-${elegido.codigo}`)
    else campo.removeAttribute('aria-activedescendant')
  }

  function teclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      campo.value = ''
      return cerrar()
    }
    if (opciones.hidden || resultados.length === 0) return
    if (e.key === 'Enter') {
      e.preventDefault()
      return elegir(resultados[activo]!)
    }
    const paso = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!paso) return
    e.preventDefault()
    activo = (activo + paso + resultados.length) % resultados.length
    pintar()
  }

  return h('div', { class: 'buscador' }, campo, opciones, aviso)
}
