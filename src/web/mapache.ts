import { s } from './dom'

const ojo = (x: number, y: number) => `M${x - 2.6} ${y}a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0Z`

/** La mascota: el antifaz del mapache es una marca de «hecho». */
export const TRAZOS = [
  { color: '#7f8da3', d: 'M9 8c6-2 12 1 16 6 5-1 9-1 14 0 4-5 10-8 16-6 2 7 1 14-2 19 4 6 6 12 5 17-8 3-12 12-26 15C18 56 14 47 6 44c-1-5 1-11 5-17C8 22 7 15 9 8Z' },
  { color: '#ffffff', d: 'M32 24c9 0 17 5 24 17-8 4-12 12-24 15C20 53 16 45 8 41c7-12 15-17 24-17Z' },
  { color: '#14213d', d: 'M12 34c3-6 10-6 14-1l6 8 12.5-17.5c3-3.5 9-2 8.5 3-.4 4.5-.8 9-2.5 13.5L38 49.5c-3.5 3-8.5 3-12 0L13 41c-3-2-2.5-4.5-1-7Z' },
  { color: '#ffffff', d: ojo(20.5, 37) + ojo(43.5, 37) },
]

export const mapache = (): SVGSVGElement =>
  s('svg', { viewBox: '0 0 64 64', class: 'mapache', 'aria-hidden': 'true' }, ...TRAZOS.map(({ color, d }) => s('path', { fill: color, d })))
