import { s } from './dom'

/** La mascota: un mapache con la insignia de «hecho». Son formas sueltas para dibujarla también en la imagen. */
export const TRAZOS: { color: string; d: string; /** Si es una línea y no un relleno. */ grosor?: number }[] = [
  // Pelo
  { color: '#7f8da3', d: 'M10 7.5c6-1.5 11.5 1.5 15 6.3 4.6-1 9.4-1 14 0 3.5-4.8 9-7.8 15-6.3 1.6 6.5.8 13-2 18 3.8 5.3 5.8 11 5.5 16.5C51 45 46 55 32 58 18 55 13 45 6.5 42 6.2 36.5 8.2 30.8 12 25.5c-2.8-5-3.6-11.5-2-18Z' },
  // Orejas
  { color: '#14213d', d: 'M14 12c3.5-.3 6.6 1.5 8.7 4.3-3 1.2-5.6 2.9-7.7 5-1.2-3-1.6-6.2-1-9.3ZM50 12c-3.5-.3-6.6 1.5-8.7 4.3 3 1.2 5.6 2.9 7.7 5 1.2-3 1.6-6.2 1-9.3Z' },
  // Cara
  { color: '#ffffff', d: 'M32 29c-2-4.5-6-7-10.5-6.5C15.5 23.3 11 31 9.8 39.5 17 43.5 21 52.5 32 55c11-2.5 15-11.5 22.2-15.5C53 31 48.5 23.3 42.5 22.5 38 22 34 24.5 32 29Z' },
  // Antifaz
  { color: '#14213d', d: 'M32 39.5c-1.5-5.5-6-10-11-9.5-5 .5-8.8 4.5-9.5 8.8 3.5 2.2 6.2 6.2 10.5 7.2 4.5 1 8.5-2 10-6.5ZM32 39.5c1.5-5.5 6-10 11-9.5 5 .5 8.8 4.5 9.5 8.8-3.5 2.2-6.2 6.2-10.5 7.2-4.5 1-8.5-2-10-6.5Z' },
  // Ojos
  { color: '#ffffff', d: 'M18.5 37.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0ZM39.5 37.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z' },
  // Hocico
  { color: '#14213d', d: 'M28 48.5c0-1.5 1.8-2.3 4-2.3s4 .8 4 2.3c0 1.9-2 3.7-4 3.7s-4-1.8-4-3.7Z' },
  // Insignia
  { color: '#ffffff', d: 'M41.0 52.5a11.5 11.5 0 1 0 23.0 0a11.5 11.5 0 1 0-23.0 0Z' },
  { color: '#ff5a4f', d: 'M42.8 52.5a9.7 9.7 0 1 0 19.4 0a9.7 9.7 0 1 0-19.4 0Z' },
  { color: '#ffffff', d: 'M48.1 52.8l3.1 3.1 5.7-6.3', grosor: 3.1 },
]

export const mapache = (): SVGSVGElement =>
  s(
    'svg',
    { viewBox: '0 0 64 64', class: 'mapache', 'aria-hidden': 'true' },
    ...TRAZOS.map(({ color, d, grosor }) =>
      s('path', grosor ? { fill: 'none', stroke: color, 'stroke-width': grosor, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d } : { fill: color, d }),
    ),
  )
