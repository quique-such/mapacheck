import { h } from './dom'

// Imágenes y no emojis: Windows no pinta las banderas de los emojis.
const urls = import.meta.glob<string>('/node_modules/flag-icons/flags/4x3/??.svg', {
  query: '?url',
  import: 'default',
  eager: true,
})

/** Decorativa: el nombre del país siempre va al lado. */
export const bandera = (codigo: string): HTMLImageElement =>
  h('img', {
    class: 'bandera',
    src: urls[`/node_modules/flag-icons/flags/4x3/${codigo.toLowerCase()}.svg`],
    alt: '',
    loading: 'lazy',
    width: 32,
    height: 24,
  })
