import type { Cifras, Viaje } from '../comun/cifras'
import { nombre } from '../comun/paises'
import type { Continente, Estado, Estancia } from '../comun/tipos'
import type { Conexion } from './almacen'

const cuantos = (n: number, uno: string, varios: string): string => `${n}\u00a0${n === 1 ? uno : varios}`

export const T = {
  vacio: '¿Dónde has estado?',
  vacioDetalle: 'Busca un país, o gira el globo y tócalo.',
  vacioAjeno: 'Este mapa aún está en blanco',
  titulo: (paises: number, continentes: number) =>
    `${cuantos(paises, 'país', 'países')} en ${cuantos(continentes, 'continente', 'continentes')}`,
  sinPaises: 'países todavía',
  tituloOtros: (otros: number) => cuantos(otros, 'destino', 'destinos'),
  porcentaje: (n: number) => (n === 0 ? 'Menos del 1 % del mundo.' : `El ${n} % del mundo.`),
  otros: (n: number) => `Además, ${cuantos(n, 'destino que no suma', 'destinos que no suman')} como país.`,

  conexion: {
    guardado: 'Guardado',
    guardando: 'Guardando…',
    'sin-conexion': 'Sin guardar en la nube: se volverá a intentar',
    borrado: 'Este mapa se borró',
  } satisfies Record<Conexion, string>,

  buscar: 'Buscar país',
  buscarEjemplo: 'Buscar país…',
  sinResultados: 'Ningún país se llama así.',
  resultados: (n: number) => cuantos(n, 'resultado', 'resultados'),

  mapa: 'Mapamundi',
  globo: 'Globo terráqueo con tus países',
  mapaContinentes: 'Los continentes que has pisado',
  sinPisar: 'Sin pisar',
  pisado: 'Pisado',
  mapaError: 'No se ha podido cargar el mapa. El listado funciona igual.',
  reintentar: 'Volver a intentar',
  acercar: 'Acercar',
  alejar: 'Alejar',
  verTodo: 'Ver el mundo entero',
  vista: 'Cómo ver el mundo',
  modos: { globo: 'Globo', mapa: 'Mapa', continentes: 'Continentes' },
  deTantos: (n: number, total: number) => `${n} de ${total}`,

  pasaporte: 'Tu pasaporte',
  pasaporteAjeno: 'Pasaporte',
  sinViajes: 'Marca un país en el que hayas estado y aquí saldrá su sello.',
  ultimoViaje: (resumen: string, pais: string, ano: number) => `${resumen}. El último viaje, ${pais} en ${ano}.`,
  sinSellos: 'Pon el año a tus países y aquí saldrá un sello por cada viaje.',
  masSellos: (n: number) => `y ${n} más`,

  tiempo: 'Línea de tiempo',
  tiempoTodo: 'Todo',
  verTodoTiempo: 'Ver todo',
  reproducir: 'Reproducir mis viajes',
  pausar: 'Pausar',
  sinAno: (n: number) => `${cuantos(n, 'país', 'países')} sin año`,

  estados: { visitado: 'He estado', vivido: 'He vivido', quiero: 'Quiero ir' } satisfies Record<Estado, string>,
  anosViajes: '¿Qué años fuiste?',
  anosOtros: 'Otros viajes que hiciste allí',
  cuantoViviste: '¿Cuánto has vivido allí?',
  desde: 'Desde',
  hasta: 'Hasta',
  desdeSinDecir: 'Elige…',
  desdeSiempre: 'Toda la vida',
  hastaHoy: 'Hoy',
  anadirAno: 'Añadir año',
  anadirAnoVacio: 'Añadir año…',
  quitarAno: (ano: number) => `Quitar ${ano}`,
  quitar: 'Quitar del mapa',
  listo: 'Listo',

  cerrar: 'Cerrar',
  copiar: 'Copiar',
  copiado: 'Copiado',
  sinConexion: 'Sin conexión',
  sinRed: 'No hay conexión. Comprueba la red y vuelve a intentarlo.',

  ensenar: 'Enseñar mi mapa',
  imagen: 'Tu mapa',
  imagenError: 'No se ha podido crear la imagen.',
  compartirImagen: 'Compartir imagen',
  descargarImagen: 'Descargar imagen',
  enlacePublico: 'Enlace para enseñar',
  enlacePublicoDetalle: 'También puedes dar un enlace: se ve tu mapa, siempre al día, pero no se puede cambiar.',
  crearEnlace: 'Crear enlace',
  desactivarEnlace: 'Desactivar enlace',

  otroDispositivo: 'Seguir en otro dispositivo',
  otroDispositivoDetalle: 'Escanea el código con el móvil o abre este enlace donde quieras seguir.',
  enlacePrivado: 'Enlace privado',
  enlacePrivadoAviso: 'Quien tenga este enlace puede cambiar tu mapa. Guárdalo: es la única forma de recuperarlo.',
  qr: 'Código QR',

  abrirMapa: '¿Abrir este mapa?',
  abrirMapaDetalle: (n: number) =>
    `Tiene ${cuantos(n, 'país marcado', 'países marcados')}. Lo que marques se guardará en él, y quien tenga el enlace puede verlo y cambiarlo.`,
  abrirMapaSi: 'Abrir este mapa',
  hacerElMio: 'Hacer el mío',

  guardarConGoogle: 'Guardar con Google',
  entrarConGoogle: 'Entrar con Google',
  tuCuenta: 'Tu cuenta',
  tuCuentaDetalle: 'Tu mapa está guardado con tu cuenta de Google. En otro móvil u ordenador, pulsa «Entrar con Google» y aparecerá.',
  salir: 'Salir en este navegador',
  aSalvo: 'Tu mapa está a salvo',
  aSalvoDetalle: 'Se guarda solo con cada cambio. En otro móvil u ordenador, pulsa «Entrar con Google» y aparecerá.',
  googleError: 'No se ha podido entrar con Google',
  googleCaducado: 'Ha pasado demasiado tiempo',
  googleErrorDetalle: 'Tu mapa sigue aquí, como estaba. Vuelve a pulsar el botón de Google.',
  cuentaDetalle: (n: number) =>
    `En tu cuenta hay otro mapa, con ${cuantos(n, 'país marcado', 'países marcados')}. Puedes juntarlo con el de aquí o cambiar a él.`,
  usarCuenta: 'Usar el de mi cuenta',
  privacidad: 'Privacidad',

  yaTienes: 'Ya tienes un mapa aquí',
  yaTienesDetalle: (n: number) =>
    `El mapa del enlace tiene ${cuantos(n, 'país marcado', 'países marcados')}. Puedes juntarlo con el tuyo o cambiar a él.`,
  yaTienesAnterior: 'El mapa que tenías aquí se podrá abrir con este enlace. Guárdalo si lo quieres conservar.',
  juntar: 'Juntar los dos',
  usarEnlace: 'Usar el del enlace',
  dejarlo: 'Dejarlo como está',
  enlaceMalo: 'Este enlace no es válido',
  enlaceMaloDetalle: 'Puede que esté cortado o que el mapa se haya borrado. Cópialo entero y vuelve a abrirlo.',

  borrar: 'Borrar mi mapa',
  borrarDetalle: 'Se borra de todos tus dispositivos y dejan de funcionar sus enlaces. No se puede deshacer.',
  borrarSi: 'Borrar para siempre',
  cancelar: 'Cancelar',
  borrado: 'Este mapa se borró',
  borradoDetalle: 'Alguien con el enlace privado lo ha borrado desde otro dispositivo.',
  empezarDeCero: 'Empezar de cero',

  ajeno: 'Hacer mi mapa',
  noDisponible: 'Este mapa ya no está disponible',
  noDisponibleDetalle: 'Quien lo compartió ha desactivado el enlace o ha borrado el mapa.',

  lista: 'Mis países',
  listaAjena: 'Países',
  otrosDestinos: 'Otros destinos',
  otrosDestinosDetalle: 'Se colorean en el mapa, pero no suman como país.',
  continentes: {
    europa: 'Europa',
    asia: 'Asia',
    africa: 'África',
    norteamerica: 'América del Norte',
    sudamerica: 'América del Sur',
    oceania: 'Oceanía',
    antartida: 'Antártida',
  } satisfies Record<Continente, string>,
}

export interface Resumen {
  titulo: string
  /** El titular partido, para poner la cifra en grande. */
  numero: number
  resto: string
  detalle: string
}

/** El titular del mapa: el mismo en la página y en la imagen. Null si no se ha estado en ningún sitio. */
export function resumir({ paises, continentes, porcentaje, otros }: Cifras): Resumen | null {
  const partir = (titulo: string, numero: number) => ({ titulo, numero, resto: titulo.slice(String(numero).length).trim() })
  if (paises > 0)
    return {
      ...partir(T.titulo(paises, continentes), paises),
      detalle: otros > 0 ? `${T.porcentaje(porcentaje)} ${T.otros(otros)}` : T.porcentaje(porcentaje),
    }
  return otros > 0 ? { ...partir(T.tituloOtros(otros), otros), detalle: T.otrosDestinosDetalle } : null
}

/** Cuánto se ha vivido en un sitio: «2019–2022, 3 años». Null si no se ha dicho. */
export function contarEstancia(estancia: Estancia | undefined, actual: number): string | null {
  if (!estancia) return null
  const { desde, hasta } = estancia
  if (desde === 'siempre') return hasta === null ? 'toda la vida' : `desde siempre hasta ${hasta}`
  if (desde === null) return hasta === null ? null : `hasta ${hasta}`
  const anos = (hasta ?? actual) - desde
  const cuanto = anos === 0 ? 'menos de un año' : cuantos(anos, 'año', 'años')
  return hasta === null ? `desde ${desde}, ${cuanto}` : hasta === desde ? `${desde}, ${cuanto}` : `${desde}–${hasta}, ${cuanto}`
}

/** Lo que pone en un sello: «Italia 2019», o «Italia 2020–2022» si se vivió allí. */
export function sello({ codigo, ano, estancia }: Viaje): string {
  if (!estancia) return `${nombre(codigo)} ${ano}`
  return `${nombre(codigo)} ${ano}–${estancia.hasta ?? 'hoy'}`
}
