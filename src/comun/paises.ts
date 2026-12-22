import type { Continente, Pais } from './tipos'

/** Los 193 miembros de la ONU, más el Vaticano y Palestina. */
const CUENTAN: Partial<Record<Continente, string>> = {
  europa: 'AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA',
  asia: 'AE AF AM AZ BD BH BN BT CN CY GE ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR UZ VN YE',
  africa: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW',
  norteamerica: 'AG BB BS BZ CA CR CU DM DO GD GT HN HT JM KN LC MX NI PA SV TT US VC',
  sudamerica: 'AR BO BR CL CO EC GY PE PY SR UY VE',
  oceania: 'AU FJ FM KI MH NR NZ PG PW SB TO TV VU WS',
}

/** «Otros destinos»: el continente solo sirve para colorear. */
const OTROS: Record<Continente, string> = {
  europa: 'AX FO GG GI IM JE SJ XK',
  asia: 'CC CX HK IO MO TW',
  africa: 'EH RE SH YT',
  norteamerica: 'AI AW BL BM BQ CW GL GP KY MF MQ MS PM PR SX TC VG VI',
  sudamerica: 'FK GF',
  oceania: 'AS CK GU MP NC NF NU PF PN TK UM WF',
  antartida: 'AQ BV GS HM TF',
}

export const CONTINENTES = Object.keys(OTROS) as Continente[]
/** Los continentes que cuentan. */
export const ORDEN = CONTINENTES.filter((c) => c !== 'antartida')

const lista = (grupos: Partial<Record<Continente, string>>, cuenta: boolean): Pais[] =>
  Object.entries(grupos).flatMap(([continente, codigos]) =>
    codigos.split(' ').map((codigo) => ({ codigo, continente: continente as Continente, cuenta })),
  )

export const PAISES: readonly Pais[] = [...lista(CUENTAN, true), ...lista(OTROS, false)]
export const PAIS: ReadonlyMap<string, Pais> = new Map(PAISES.map((p) => [p.codigo, p]))

/** Donde el nombre que da el navegador no es el que usaría la gente. */
const CORRECCIONES: Record<string, string> = {
  CI: 'Costa de Marfil',
  HK: 'Hong Kong',
  MO: 'Macao',
  PS: 'Palestina',
}

const regiones = new Intl.DisplayNames('es', { type: 'region' })

export const nombre = (codigo: string): string => CORRECCIONES[codigo] ?? regiones.of(codigo) ?? codigo
