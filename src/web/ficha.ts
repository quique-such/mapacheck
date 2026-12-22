import { estadoVisible } from '../comun/cifras'
import { PRIMER_ANO } from '../comun/marcas'
import { nombre, PAIS } from '../comun/paises'
import { type Estado, ESTADOS, type Estancia } from '../comun/tipos'
import type { Almacen } from './almacen'
import { bandera } from './banderas'
import { h } from './dom'
import { contarEstancia, T } from './textos'
import { boton, botones } from './ventana'

/** La ficha de un país: su estado y sus años. Todo se guarda al momento. */
export function crearFicha(almacen: Almacen): (codigo: string) => void {
  let codigo = ''
  /** Los años y la estancia que tenía antes de cambiar de estado, por si se vuelve atrás. */
  let recordados: number[] = []
  let recordada: Estancia | undefined
  /** Los años que se están enseñando, para no rehacerlos si no cambian. */
  let pintados = ''

  const estado = () => estadoVisible(almacen.marcas[codigo])
  const estancia = () => almacen.marcas[codigo]?.estancia
  const anosPuestos = () => (estado() ? almacen.marcas[codigo]!.anos : [])

  function elegir(nuevo: Estado) {
    const actuales = anosPuestos()
    if (actuales.length > 0) recordados = actuales
    recordada = estancia() ?? recordada
    almacen.marcar(codigo, nuevo, actuales.length > 0 ? actuales : recordados, recordada)
  }

  /** Parte siempre de los años de ahora: pueden haber llegado otros con la ficha abierta. */
  function cambiarAnos(cambio: (actuales: number[]) => number[]) {
    recordados = []
    almacen.marcar(codigo, estado() ?? 'visitado', cambio(anosPuestos()).sort((a, b) => a - b), estancia())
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
        h('span', { class: `luz ${ESTADOS[i]}`, 'aria-hidden': 'true' }),
        h('span', {}, T.estados[ESTADOS[i]!]),
      ),
    ),
  )
  const anos = h('div', { class: 'anos' })
  const rotuloAnos = h('h3')

  // «He vivido»: desde cuándo y hasta cuándo.
  const desde = h('select', { onChange: () => cambiarEstancia() })
  const hasta = h('select', { onChange: () => cambiarEstancia() })
  const vivido = h(
    'fieldset',
    { class: 'estancia' },
    h('legend', {}, T.cuantoViviste),
    h('label', {}, T.desde, desde),
    h('label', {}, T.hasta, hasta),
    h('p', { class: 'nota', role: 'status' }),
  )
  function cambiarEstancia() {
    const nueva: Estancia = {
      desde: desde.value === '' ? null : desde.value === 'siempre' ? 'siempre' : Number(desde.value),
      hasta: hasta.value === '' ? null : Number(hasta.value),
    }
    if (typeof nueva.desde === 'number' && nueva.hasta !== null && nueva.hasta < nueva.desde) nueva.hasta = null
    recordada = nueva
    almacen.marcar(codigo, 'vivido', anosPuestos(), nueva)
  }
  const opcion = (valor: string | number, texto: string) => h('option', { value: valor }, texto)
  function pintarEstancia() {
    const actual = estancia() ?? { desde: null, hasta: null }
    const hoy = new Date().getFullYear()
    const lista = (primero: number) => Array.from({ length: hoy - primero + 1 }, (_, i) => opcion(hoy - i, String(hoy - i)))
    desde.replaceChildren(opcion('', T.desdeSinDecir), opcion('siempre', T.desdeSiempre), ...lista(PRIMER_ANO))
    hasta.replaceChildren(opcion('', T.hastaHoy), ...lista(typeof actual.desde === 'number' ? actual.desde : PRIMER_ANO))
    desde.value = String(actual.desde ?? '')
    hasta.value = String(actual.hasta ?? '')
    const texto = contarEstancia(actual, hoy)
    vivido.querySelector('.nota')!.textContent = texto ? `${T.estados.vivido} ${texto}.` : ''
  }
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
    h('div', { class: 'ficha-dentro' }, cabecera, estados, vivido, h('div', { class: 'grupo-anos' }, rotuloAnos, anos), botones(quitar, boton(T.listo, () => dialogo.close()))),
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
    vivido.hidden = actual !== 'vivido'
    anos.hidden = rotuloAnos.hidden = actual === 'quiero'
    rotuloAnos.textContent = actual === 'vivido' ? T.anosOtros : T.anosViajes
    if (actual === 'vivido') pintarEstancia()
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
    if (!PAIS.has(nuevo) || almacen.conexion === 'borrado') return
    codigo = nuevo
    recordados = []
    recordada = undefined
    cabecera.replaceChildren(bandera(codigo), nombre(codigo))
    leyenda.textContent = nombre(codigo)
    pintar()
    if (!dialogo.open) dialogo.showModal()
  }
}
