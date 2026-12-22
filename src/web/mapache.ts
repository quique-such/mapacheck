import { s } from './dom'

/** La mascota: el antifaz del mapache es una marca de «hecho». */
export const mapache = (): SVGSVGElement =>
  s(
    'svg',
    { viewBox: '0 0 64 64', class: 'mapache', 'aria-hidden': 'true' },
    s('path', { class: 'mapache-pelo', d: 'M9 8c6-2 12 1 16 6 5-1 9-1 14 0 4-5 10-8 16-6 2 7 1 14-2 19 4 6 6 12 5 17-8 3-12 12-26 15C18 56 14 47 6 44c-1-5 1-11 5-17C8 22 7 15 9 8Z' }),
    s('path', { class: 'mapache-claro', d: 'M32 24c9 0 17 5 24 17-8 4-12 12-24 15C20 53 16 45 8 41c7-12 15-17 24-17Z' }),
    s('path', { class: 'mapache-antifaz', d: 'M12 35c4-6 10-6 14-1l5 6 13-15c3-3 8-2 8 2 0 2-1 4-2 5L36 50c-3 3-7 3-10 0L13 42c-3-2-3-4-1-7Z' }),
    s('circle', { class: 'mapache-ojo', cx: 20.5, cy: 38, r: 2.6 }),
    s('circle', { class: 'mapache-ojo', cx: 43.5, cy: 34, r: 2.6 }),
  )
