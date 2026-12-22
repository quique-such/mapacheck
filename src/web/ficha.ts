import { estadoVisible } from '../comun/cifras'
import { PRIMER_ANO } from '../comun/marcas'
import { nombre, PAIS } from '../comun/paises'
import type { Estado } from '../comun/tipos'
import type { Almacen } from './almacen'
import { bandera } from './banderas'
import { h } from './dom'
import { T } from './textos'
import { boton, botones } from './ventana'

const ESTADOS: Estado[] = ['visitado', 'vivido', 'quiero']

/** La ficha de un país: su estado y sus años. Todo se guarda al momento. */
export function crearFicha(almacen: Almacen): (codigo: string) => void {
  let codigo = ''
  /** Los años que tenía antes de pasar por «quiero ir», por si se vuelve atrás. */
  let recordados: number[] = []
  /** Los años que se están enseñando, para no rehacerlos si no cambian. */
  let pintados = ''

  const estado = () => estadoVisible(almacen.marcas[codigo])
  const anosPuestos = () => (estado() ? almacen.marcas[codigo]!.anos : [])

  function elegir(nuevo: Estado) {
    const actuales = anosPuestos()
    if (actuales.length > 0) recordados = actuales
    almacen.marcar(codigo, nuevo, actuales.length > 0 ? actuales : recordados)
  }

  /** Parte siempre de los años de ahora: pueden haber llegado otros con la ficha abierta. */
  function cambiarAnos(cambio: (actuales: number[]) => number[]) {
    recordados = []
    almacen.marcar(codigo, estado() ?? 'visitado', cambio(anosPuestos()).sort((a, b) => a - b))
  }

  const cabecera = h('h2', { id: 'ficha-titulo' })
  const leyenda = h('legend', { class: 'solo-lector' })
  const opciones = ESTADOS.map((opcion) => h('input', { type: 'radio', name: 'estado', value: opcion, onChange: () => elegir(opcion) }))
  const estados = h(
    'fieldset',
    { class: 'estados' },
    leyenda,
    ...opciones.map((campo, i) =>
      h(
        'label',
        { class: 'estado' },
        campo,
        h('span', { class: `muestra ${ESTADOS[i]}`, 'aria-hidden': 'true' }),
        h('span', {}, T.estados[ESTADOS[i]!]),
      ),
    ),
  )
  const anos = h('div', { class: 'anos' })
  const quitar = boton(
    T.quitar,
    () => {
      almacen.quitar(codigo)
      dialogo.close()
    },
    'discreto',
  )
  const dialogo = h(
    'dialog',
    {
      'aria-labelledby': 'ficha-titulo',
      // Tocar fuera de la ficha la cierra.
      onClick: (e: MouseEvent) => e.target === dialogo && dialogo.close(),
    },
    h('div', { class: 'ficha-dentro' }, cabecera, estados, anos, botones(quitar, boton(T.listo, () => dialogo.close()))),
  )
  document.body.append(dialogo)

  function selectorDeAno(puestos: number[]): HTMLSelectElement {
    // En Windows, un selector cerrado cambia con cada tecla: con el teclado se espera a Intro o a salir.
    let conTeclado = false
    const guardar = () => {
      const ano = Number(selector.value)
      if (!ano) return
      const teniaFoco = document.activeElement === selector
      selector.value = ''
      cambiarAnos((actuales) => [...actuales.filter((x) => x !== ano), ano])
      if (teniaFoco) anos.querySelector('select')?.focus()
    }
    const selector = h('select', {
      'aria-label': T.anadirAno,
      onPointerdown: () => (conTeclado = false),
      onKeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') guardar()
        else conTeclado = true
      },
      onChange: () => !conTeclado && guardar(),
      onBlur: guardar,
    })
    selector.append(h('option', { value: '' }, T.anadirAnoVacio))
    for (let ano = new Date().getFullYear(); ano >= PRIMER_ANO; ano--)
      if (!puestos.includes(ano)) selector.append(h('option', { value: ano }, String(ano)))
    return selector
  }

  function pintar() {
    const actual = estado()
    opciones.forEach((campo, i) => (campo.checked = ESTADOS[i] === actual))
    quitar.hidden = !actual
    anos.hidden = actual === 'quiero'
    const puestos = anosPuestos()
    if (pintados === `${codigo} ${puestos}`) return
    pintados = `${codigo} ${puestos}`
    anos.replaceChildren(
      ...puestos.map((ano) =>
        h(
          'button',
          {
            type: 'button',
            class: 'ano',
            'aria-label': T.quitarAno(ano),
            onClick: () => {
              cambiarAnos((actuales) => actuales.filter((x) => x !== ano))
              anos.querySelector('select')?.focus()
            },
          },
          String(ano),
          h('span', { 'aria-hidden': 'true' }, '×'),
        ),
      ),
      selectorDeAno(puestos),
    )
  }

  almacen.suscribir(() => {
    if (!dialogo.open) return
    if (almacen.conexion === 'borrado') dialogo.close()
    else pintar()
  })

  return (nuevo) => {
    const pais = PAIS.get(nuevo)
    if (!pais || almacen.conexion === 'borrado') return
    codigo = nuevo
    recordados = []
    dialogo.dataset.continente = pais.continente
    cabecera.replaceChildren(bandera(codigo), nombre(codigo))
    leyenda.textContent = nombre(codigo)
    pintar()
    if (!dialogo.open) dialogo.showModal()
  }
}
