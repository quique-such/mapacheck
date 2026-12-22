type Hijo = Node | string | null | false
type Atributos = Record<string, string | number | boolean | null | undefined | ((e: never) => void)>

function rellenar(nodo: Element, atributos: Atributos, hijos: Hijo[]) {
  for (const [nombre, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue
    if (typeof valor === 'function') nodo.addEventListener(nombre.slice(2).toLowerCase(), valor as unknown as EventListener)
    else nodo.setAttribute(nombre, valor === true ? '' : String(valor))
  }
  nodo.append(...hijos.filter((h): h is Node | string => h !== null && h !== false))
}

/** Crea un elemento. Los atributos que empiezan por «on» son escuchadores. */
export function h<K extends keyof HTMLElementTagNameMap>(etiqueta: K, atributos: Atributos = {}, ...hijos: Hijo[]) {
  const nodo = document.createElement(etiqueta)
  rellenar(nodo, atributos, hijos)
  return nodo
}

export function s<K extends keyof SVGElementTagNameMap>(etiqueta: K, atributos: Atributos = {}, ...hijos: Hijo[]) {
  const nodo = document.createElementNS('http://www.w3.org/2000/svg', etiqueta)
  rellenar(nodo, atributos, hijos)
  return nodo
}
