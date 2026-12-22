import { puestos } from '../comun/cifras'
import type { Almacen } from './almacen'
import { ErrorApi } from './api'
import { intentar, ponerSinRed, preguntarMapa } from './dialogos'
import { h, s } from './dom'
import { enlacePrivado } from './enlaces'
import { T } from './textos'
import { abrirVentana, boton, botones, parrafo } from './ventana'

const logotipo = () =>
  s(
    'svg',
    { viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    s('path', { fill: '#EA4335', d: 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z' }),
    s('path', { fill: '#4285F4', d: 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z' }),
    s('path', { fill: '#FBBC05', d: 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z' }),
    s('path', { fill: '#34A853', d: 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z' }),
  )

export function crearCuenta(almacen: Almacen) {
  const texto = h('span')
  const entrar = h('a', { href: '/api/google/entrar', class: 'boton google' }, logotipo(), texto)
  const suya = boton(T.tuCuenta, ver, 'google')

  function ver() {
    const ventana = abrirVentana(T.tuCuenta)
    const salir = () => void intentar(almacen, ventana, async () => (await almacen.salir(), ventana.cerrar()))
    ventana.poner(parrafo(T.tuCuentaDetalle), botones(boton(T.salir, salir, 'discreto'), boton(T.cerrar, ventana.cerrar)))
  }

  function avisar(titulo: string, detalle: string) {
    const ventana = abrirVentana(titulo)
    ventana.poner(parrafo(detalle), botones(boton(T.cerrar, ventana.cerrar)))
  }

  async function unir(): Promise<void> {
    try {
      if (almacen.conexion === 'borrado') almacen.empezarDeCero()
      const { resultado, marcas } = await almacen.entrarConCuenta()
      if (resultado === 'unido') avisar(T.aSalvo, T.aSalvoDetalle)
      if (resultado !== 'elegir') return
      preguntarMapa(almacen, {
        detalle: T.cuentaDetalle(puestos(marcas).length),
        usar: T.usarCuenta,
        anterior: enlacePrivado(await almacen.clave()),
        elegir: (juntar) => almacen.entrarConCuenta(juntar ? 'juntar' : 'usar'),
      })
    } catch (error) {
      if (error instanceof ErrorApi) return avisar(T.googleError, T.googleErrorDetalle)
      const ventana = abrirVentana(T.sinConexion)
      ponerSinRed(ventana, () => {
        ventana.cerrar()
        void unir()
      })
    }
  }

  return {
    lugar: h('div', {}, entrar, suya),
    pintar() {
      entrar.hidden = almacen.conCuenta
      suya.hidden = !almacen.conCuenta
      texto.textContent = puestos(almacen.marcas).length > 0 ? T.guardarConGoogle : T.entrarConGoogle
    },
    /** Al volver de Google, la dirección trae una marca que dice cómo ha ido. */
    async terminarEntrada(antes: Promise<void>): Promise<void> {
      const { hash } = location
      if (hash !== '#google' && hash !== '#google-error') return
      history.replaceState(null, '', location.pathname)
      await antes
      if (hash === '#google') await unir()
      else avisar(T.googleError, T.googleErrorDetalle)
    },
  }
}
