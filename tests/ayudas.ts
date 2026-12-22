import type { Marca } from '../src/comun/tipos'

export const m = (estado: string, anos: number[] = [], cambiado = 0) => ({ estado, anos, cambiado }) as Marca
