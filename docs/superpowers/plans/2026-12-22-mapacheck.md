# Mapacheck Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web para marcar los países visitados en un mapamundi, sin cuentas, con el mapa guardado en el navegador y en Cloudflare.

**Architecture:** Un Worker sirve la web estática y una API pequeña sobre D1. La lógica de países, cifras y unión de cambios vive en `src/comun/` y la usan la web y el Worker. La web guarda primero en local y sincroniza después.

**Tech Stack:** TypeScript 7, Vite 8 con `@cloudflare/vite-plugin` 2, Wrangler 4, D1, `d3-geo`, `d3-zoom`, `d3-selection`, `topojson-client`, `flag-icons`, `uqr` (QR), Vitest **4.1** con `@cloudflare/vitest-pool-workers` 0.23 (no admite Vitest 5), Playwright, `mapshaper` 0.8.25 (solo para preparar el mapa).

**Spec:** `docs/superpowers/specs/2026-12-22-mapacheck-design.md`

## Global Constraints

- Textos de la interfaz en español, reunidos en `src/web/textos.ts`. Nombres de código en español sin tildes ni ñ.
- 195 países cuentan: Europa 44, Asia 48, África 54, América del Norte 23, América del Sur 12, Oceanía 14. El resto son «Otros destinos» y no suman.
- «He vivido» cuenta como visitado; «quiero ir», no, y no lleva años. Años de 1900 al actual.
- La clave privada (128 bits) nunca va en la ruta, en registros ni en D1; en D1 solo su SHA-256.
- Una sola cookie, `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=34560000`. Sin analítica.
- Trabajar en la rama `feat/primera-version`, creada desde `docs/diseno`. **Sin push, sin repo en GitHub y sin despliegue** hasta que Enrique lo diga. Todo corre con D1 local (`wrangler dev`/Vite), sin tocar ninguna cuenta.
- Fuera: service worker. «Funciona sin conexión» significa con la página ya abierta.

## Review Focus

1. Dos pestañas abiertas en el mismo navegador: lo marcado en una no borra lo de la otra (tarea 5).
2. Móvil con el reloj adelantado: no gana para siempre a los demás dispositivos (tarea 4).
3. Enlace privado cortado o mal pegado: mensaje claro y el mapa local intacto (tareas 4 y 8).
4. Navegador que bloquea `localStorage`: la app funciona en memoria y sigue sincronizando (tarea 5).
5. Dos países marcados muy seguidos la primera vez: se crea un solo mapa en el servidor, no dos (tarea 5).

## Archivos

| Ruta | Para qué |
|---|---|
| `src/comun/tipos.ts` | Tipos compartidos |
| `src/comun/paises.ts` | Catálogo: código, continente y si cuenta |
| `src/comun/cifras.ts` | Contadores y línea de tiempo |
| `src/comun/marcas.ts` | Validar, unir cambios y juntar mapas |
| `scripts/preparar-mapa.mjs` → `public/mapa.json` | Mapa corregido, se guarda en el repo |
| `worker/index.ts`, `worker/clave.ts`, `worker/base.ts`, `migrations/0001_mapas.sql` | API, claves y cookie, D1 |
| `src/web/almacen.ts`, `src/web/api.ts` | Estado local y sincronización; llamadas |
| `src/web/mapa.ts`, `ficha.ts`, `listado.ts`, `buscador.ts`, `tiempo.ts`, `enlaces.ts`, `imagen.ts`, `main.ts` | Una pieza de pantalla cada uno |
| `tests/comun/`, `tests/worker/`, `tests/web/`, `tests/e2e/` | Tests |

---

### Task 1: Proyecto, catálogo y cifras

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts` (proyectos `node` y `worker`), `wrangler.jsonc`, `.gitignore`, `index.html`, `src/comun/{tipos,paises,cifras}.ts`. Test `tests/comun/{paises,cifras}.test.ts`.

**Interfaces — Produces:**

```ts
type Continente = 'europa'|'asia'|'africa'|'norteamerica'|'sudamerica'|'oceania'|'antartida'
type Estado = 'visitado'|'vivido'|'quiero'
interface Marca { estado: Estado|'quitado'; anos: number[]; cambiado: number } // ms
type Marcas = Record<string, Marca>            // clave: ISO alfa-2, o XK
interface Pais { codigo: string; continente: Continente; cuenta: boolean }
const PAISES: readonly Pais[]; const PAIS: ReadonlyMap<string, Pais>
function nombre(codigo: string): string        // Intl.DisplayNames('es') + correcciones
interface Cifras { paises: number; continentes: number; porcentaje: number; otros: number
                   porContinente: Record<Continente, {visitados: number; total: number}> }
function calcularCifras(m: Marcas): Cifras
function hastaAno(m: Marcas, ano: number): Marcas   // primer año <= ano; fuera sin año y «quiero»
function rangoAnos(m: Marcas, actual: number): [number, number] | null
function sinAno(m: Marcas): number                   // visitados o vividos sin años
```

Catálogo que cuenta (195):

- **europa:** AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA
- **asia:** AE AF AM AZ BD BH BN BT CN CY GE ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR UZ VN YE
- **africa:** AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW
- **norteamerica:** AG BB BS BZ CA CR CU DM DO GD GT HN HT JM KN LC MX NI PA SV TT US VC
- **sudamerica:** AR BO BR CL CO EC GY PE PY SR UY VE
- **oceania:** AU FJ FM KI MH NR NZ PG PW SB TO TV VU WS

Otros destinos (`cuenta: false`, 55), con el continente solo para colorear:

- **europa:** AX FO GG GI IM JE SJ XK · **asia:** CC CX HK IO MO TW · **africa:** EH RE SH YT
- **norteamerica:** AI AW BL BM BQ CW GL GP KY MF MQ MS PM PR SX TC VG VI · **sudamerica:** FK GF
- **oceania:** AS CK GU MP NC NF NU PF PN TK UM WF · **antartida:** AQ BV GS HM TF

Correcciones de nombre: CI «Costa de Marfil», PS «Palestina», HK «Hong Kong», MO «Macao».

- [ ] **Step 1:** Crear el proyecto. Scripts: `dev`, `build`, `test` (`vitest run`), `lint` (`tsc --noEmit`), `mapa`, `e2e`. En `wrangler.jsonc`: `name: "mapacheck"`, `assets.not_found_handling: "single-page-application"`, `assets.run_worker_first: ["/api/*"]`, D1 `BD` con un id de relleno, `observability` desactivado.
- [ ] **Step 2: Tests que fallan**

```ts
test('195 países y sus continentes', () => {
  const t = calcularCifras({}).porContinente
  expect(PAISES.filter(p => p.cuenta)).toHaveLength(195)
  expect(PAISES).toHaveLength(250); expect(PAIS.size).toBe(250)
  expect([t.europa, t.asia, t.africa, t.norteamerica, t.sudamerica, t.oceania].map(c => c.total)).toEqual([44,48,54,23,12,14])
})
test('ningún nombre sale como código', () => PAISES.forEach(p => expect(nombre(p.codigo)).not.toBe(p.codigo)))
test('vivido suma, quiero, quitado y otros destinos no', () => {
  const c = calcularCifras({ ES: m('vivido'), IT: m('visitado'), JP: m('quiero'), FR: m('quitado'), GL: m('visitado') })
  expect(c).toMatchObject({ paises: 2, continentes: 1, porcentaje: 1, otros: 1 })
})
test('línea de tiempo', () => {
  const x = { IT: m('visitado',[2025,2019]), PT: m('visitado'), JP: m('quiero') }
  expect(Object.keys(hastaAno(x, 2019))).toEqual(['IT']); expect(hastaAno(x, 2018)).toEqual({})
  expect(rangoAnos(x, 2026)).toEqual([2019, 2026]); expect(rangoAnos({}, 2026)).toBeNull(); expect(sinAno(x)).toBe(1)
})
```

- [ ] **Step 3:** `npm test` → FAIL. **Step 4:** Implementar. **Step 5:** `npm test && npm run lint` → PASS.
- [ ] **Step 6:** Commit «Proyecto, catálogo de países y cifras».

### Task 2: Validar y unir marcas

**Files:** Create `src/comun/marcas.ts`. Test `tests/comun/marcas.test.ts`.

**Interfaces — Produces:**

```ts
function validarMarcas(x: unknown, ahora: number): Marcas | null  // null si algo no vale
function unirCambios(a: Marcas, b: Marcas): Marcas   // mismo mapa: gana `cambiado` mayor
function juntarMapas(a: Marcas, b: Marcas, ahora: number): Marcas // mapas distintos
```

- [ ] **Step 1: Tests que fallan**

```ts
test('gana el cambio más reciente, también si es quitar', () => {
  expect(unirCambios({ IT: m('visitado',[],1) }, { IT: m('quitado',[],2) }).IT.estado).toBe('quitado')
})
test('unir da lo mismo en los dos órdenes, incluso con empate', () => {
  const a = { IT: m('visitado',[2019],5) }, b = { IT: m('vivido',[],5), FR: m('visitado',[],1) }
  expect(unirCambios(a,b)).toEqual(unirCambios(b,a))
})
test('juntar no pierde nada', () => {
  const r = juntarMapas({ IT: m('quiero',[],9), FR: m('quitado',[],9), PT: m('vivido',[2020],1) },
                        { IT: m('visitado',[2019],1), FR: m('visitado',[],1), PT: m('visitado',[2018],9) }, 10)
  expect(r).toEqual({ IT: m('visitado',[2019],10), FR: m('visitado',[],10), PT: m('vivido',[2018,2020],10) })
})
test.each([ {ZZ: m('visitado')}, {IT: m('otro')}, {IT: m('visitado',[1899])}, {IT: m('visitado',[2027])},
  {IT: m('visitado',[2019.5])}, {IT: m('quiero',[2019])}, {IT: {estado:'visitado'}}, [], null, 'x' ])('rechaza %j', x =>
  expect(validarMarcas(x, Date.UTC(2026,11,22))).toBeNull())
test('limpia años repetidos y desordenados, y recorta fechas futuras', () => {
  const r = validarMarcas({ IT: m('visitado',[2025,2019,2025], 9e15) }, Date.UTC(2026,11,22))!
  expect(r.IT).toEqual(m('visitado',[2019,2025], Date.UTC(2026,11,22)))
})
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar. Máximo 50 años por país. En el empate de `unirCambios` gana el `JSON.stringify` mayor. El año máximo admite el siguiente solo si ya es ese año en UTC+14. **Step 4:** PASS. **Step 5:** Commit «Validación y unión de marcas».

### Task 3: Datos del mapa

**Files:** Create `scripts/preparar-mapa.mjs`, `public/mapa.json`. Test `tests/comun/mapa-datos.test.ts`.

**Interfaces — Produces:** `public/mapa.json`, TopoJSON con dos objetos: `paises` (`id` = código del catálogo) y `disputas` (líneas con `properties.zona`).

- [ ] **Step 1: Tests que fallan.** Con `geoContains`, el punto `[lon, lat]` cae en un solo país, el esperado:

```ts
const PUNTOS = { EH:[-13.5,24.5], MA:[-7,32], UA:[34.2,45.2], SY:[35.8,33], CY:[33.5,35.27], SO:[45,9.6], GF:[-53,4],
  FR:[2,47], XK:[20.9,42.6], PS:[35.25,32], IL:[34.9,31.5], TW:[121,23.8], RU:[40,56], IN:[77,35.4], SD:[28.4,9.6] }
```

  Además: los `id` son exactamente el catálogo menos `GI`, `BV` y `UM`; `disputas` contiene las zonas `sahara, kosovo, palestina, chipre, somalilandia, abyei, cachemira, aksai-chin, siachen, arunachal, crimea, golan`; el archivo comprimido pesa menos de 300 KB.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. Descarga de `nvkelso/natural-earth-vector`, etiqueta `v5.1.2`, a una carpeta ignorada por git: `ne_50m_admin_0_map_units`, `…_breakaway_disputed_areas` y `…_boundary_lines_disputed_areas`. Código = `ISO_A2_EH`, salvo Somaliland→SO, N. Cyprus→CY y Siachen Glacier→IN. Las zonas `BRK_NAME` «W. Sahara»→EH, «Golan Heights»→SY y «Crimea»→UA se restan del resto y se suman a su país. Orden ya probado:

```
-i p.json name=p -i z.json name=z -target p -erase z -merge-layers target=p,z name=paises force
-dissolve2 id -o format=topojson quantization=100000 id-field=id
```

  `disputas`: frontera compartida EH–MA, XK–RS, PS–IL y SY–IL en el mapa final; frontera interior de Chipre del Norte, Somalilandia, Siachen y Crimea antes de fundirlas; contorno de «Abyei», y las líneas de Cachemira, Aksai Chin y Arunachal del archivo de líneas.
- [ ] **Step 4:** `npm run mapa && npm test` → PASS. **Step 5:** Commit «Mapa con las fronteras según la ONU».

### Task 4: API

**Files:** Create `migrations/0001_mapas.sql`, `worker/{index,clave,base}.ts`. Test `tests/worker/api.test.ts`.

**Interfaces — Consumes:** `validarMarcas`, `unirCambios`, `juntarMapas`. **Produces:**

| Petición | Respuesta |
|---|---|
| `POST /api/mapas` `{marcas}` | 201 `{marcas}` y cookie |
| `GET /api/mapa` | 200 `{marcas, publico: string\|null}`; renueva la cookie |
| `PUT /api/mapa` `{marcas}` | 200 `{marcas}` ya unidas |
| `DELETE /api/mapa` | 204 y borra la cookie |
| `GET /api/mapa/clave` | 200 `{clave}`, con `Cache-Control: no-store` |
| `POST /api/abrir` `{clave, juntar?: Marcas}` | 200 `{marcas, publico}` y cookie |
| `PUT` / `DELETE /api/mapa/publico` | 200 `{codigo}` / 204 |
| `GET /api/publico/:codigo` | 200 `{marcas}` sin «quitados» y con `cambiado: 0` |

Errores `{error}`: 400 datos malos, 401 sin cookie, 403 otro origen, 404 el mapa no existe, 413 más de 100 KB, 429 demasiadas peticiones.

```sql
CREATE TABLE mapas (id TEXT PRIMARY KEY, publico TEXT UNIQUE, marcas TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1, creado INTEGER NOT NULL, cambiado INTEGER NOT NULL);
```

- `id` = SHA-256 en hexadecimal de la clave. Clave y código público: 16 bytes aleatorios en base64url (22 caracteres).
- Cookie `__Host-mapa`; en `localhost`, `mapa` sin `Secure`, porque Safari no la acepta en local.
- `PUT` guarda con `WHERE version = ?` y reintenta hasta 3 veces, para no pisar otro guardado simultáneo.
- Todo lo que no sea `GET` exige `Origin` igual al de la web y `Content-Type: application/json` si lleva cuerpo.
- Límite con `ratelimits` por IP: `LIMITE_CREAR` 10 por minuto para `POST /api/mapas`, `LIMITE_API` 120 por minuto para lo demás. La IP no se guarda.

- [ ] **Step 1: Tests que fallan**, uno por fila de la tabla y uno por error, más estos:

```ts
test('la clave no se guarda en la base de datos')            // ninguna columna contiene la clave de la cookie
test('el código público no abre el mapa para editar')        // POST /api/abrir con él → 404
test('desactivar y reactivar el enlace público da otro código y el antiguo da 404')
test('dos PUT a la vez con países distintos conservan los dos')
test('un cambio con fecha del año 3000 no gana a uno posterior de otro dispositivo')
test('abrir con una clave cortada da 404 y no cambia la cookie')
test('abrir con juntar conserva los países de los dos y no toca el mapa anterior')
test('tras borrar, PUT con la cookie vieja da 404 y no lo recrea')
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit «API de mapas».

### Task 5: Guardado local y sincronización

**Files:** Create `src/web/{api,almacen}.ts`. Test `tests/web/almacen.test.ts` (con `Storage` y `fetch` falsos y reloj simulado).

**Interfaces — Consumes:** la tabla de la tarea 4. **Produces:**

```ts
type Conexion = 'guardado'|'guardando'|'sin-conexion'|'borrado'
interface Almacen {
  readonly marcas: Marcas; readonly publico: string|null; readonly conexion: Conexion
  marcar(codigo: string, estado: Estado, anos: number[]): void
  quitar(codigo: string): void
  suscribir(f: () => void): () => void
  iniciar(): Promise<void>; recoger(): Promise<void>      // al abrir y al volver a la página
  reemplazar(marcas: Marcas, publico: string|null): void  // al abrir un enlace
  ponerPublico(codigo: string|null): void                 // al activar o apagar el enlace público
  empezarDeCero(): void; borrar(): Promise<void>
}
function crearAlmacen(o: { api: Api; storage: Storage|null; ahora: () => number }): Almacen
```

`crearApi(fetch)` devuelve `Api`, con un método por fila de la tabla. Una respuesta 429, 5xx, que no sea JSON o un fallo de red lanza `SinConexion`; las demás, `ErrorApi` con `status`.

- [ ] **Step 1: Tests que fallan**

```ts
test('se guarda en local al momento y se envía una sola vez tras 1 s sin cambios')
test('entrar sin marcar nada no crea ningún mapa')
test('dos países seguidos la primera vez hacen un solo POST, y el segundo va en un PUT')
test('sin conexión conserva los cambios y reintenta a los 5, 15, 60 y luego cada 300 s, y al volver la red')
test('un error 429 o una página HTML cuentan como sin conexión')
test('storage vacío con cookie recupera el mapa del servidor')       // el caso de Safari
test('404 pasa a «borrado» y no hace POST hasta empezarDeCero')
test('otra pestaña: antes de guardar se une con lo que haya en storage')
test('otra pestaña borra el mapa: esta se vacía y no lo recrea')
test('con storage null o que lanza error funciona en memoria')
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar con una cola de un solo envío a la vez. **Step 4:** PASS. **Step 5:** Commit «Guardado local y sincronización».

### Task 6: Mapa, ficha, buscador y listado

**Files:** Create `src/web/{textos,mapa,ficha,buscador,listado,main}.ts`, `src/web/estilos.css`. Test `tests/web/buscador.test.ts`, `tests/e2e/marcar.spec.ts`.

**Interfaces — Consumes:** `Almacen`, `calcularCifras`, `nombre`, `public/mapa.json`. **Produces:**

```ts
type Vista = 'paises'|'continentes'
interface Mapa { pintar(m: Marcas, vista: Vista): void }
function crearMapa(el: HTMLElement, topo: Topology, alTocar: (codigo: string) => void): Mapa
function dibujar(ctx: CanvasRenderingContext2D, topo: Topology, m: Marcas, ancho: number, alto: number): void // tarea 9
function buscar(texto: string): Pais[]       // sin tildes ni mayúsculas; primero los que empiezan así
function abrirFicha(codigo: string): void    // <dialog> con estado, años y «Quitar»
```

- [ ] **Step 1: Tests que fallan.** `buscar('japon')`, `buscar('COSTA DE M')` y `buscar('méxico')` devuelven primero JP, CI y MX; `buscar('')` devuelve `[]`. En Playwright, a 390×844 y a 1280×800: buscar «Italia», marcar visitado con 2019, ver «1 país», «Europa 1/44» y la bandera; recargar y que siga; quitarlo y que desaparezca. Otro: tocar el punto del Vaticano abre «Ciudad del Vaticano», no Italia.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar en SVG con `geoNaturalEarth1` y `d3-zoom` (de 1 a 40 aumentos). Llevan punto los países sin forma (`GI` −5.35/36.14, `BV` 3.36/−54.42, `UM` 166.63/19.29) y los que midan menos de 6 px de lado en pantalla. El punto se toca en un radio de 22 px y, si hay varios, gana el más cercano. Las `disputas` llevan debajo un trazo ancho del color de la tierra que tapa la línea continua, y encima la discontinua. «Quiero ir» lleva rayado además de color; «he vivido», un icono en el listado. El aspecto, con la skill `frontend-design`: modo claro y oscuro, y mascota mapache en SVG propio.
- [ ] **Step 4:** PASS y revisar capturas en móvil y ordenador, con zoom en Chipre, Cachemira, Sáhara e Israel. **Step 5:** Commit «Mapa, ficha, buscador y listado».

### Task 7: Continentes y línea de tiempo

**Files:** Create `src/web/tiempo.ts`; Modify `src/web/{mapa,main}.ts`. Test `tests/e2e/tiempo.spec.ts`.

**Interfaces — Consumes:** `hastaAno`, `rangoAnos`, `sinAno`. **Produces:** `crearTiempo(el: HTMLElement, alCambiar: (ano: number|null) => void): { actualizar(m: Marcas): void }`; `null` es «Todo».

- [ ] **Step 1: Tests que fallan.** Con IT 2019, JP 2024 y PT sin año: se ve «1 país sin año»; al elegir 2020 las cifras dicen «1 país»; en «Todo», «3 países»; reproducir acaba en el año actual; sin ningún año, la línea no aparece. En «Continentes», Groenlandia no se colorea con solo JP marcado y sí al marcar México.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar: 700 ms por año, con pausa, y sin animación de color si hay `prefers-reduced-motion`. **Step 4:** PASS. **Step 5:** Commit «Continentes y línea de tiempo».

### Task 8: Enlaces y borrado

**Files:** Create `src/web/enlaces.ts`; Modify `src/web/main.ts`. Test `tests/e2e/enlaces.spec.ts`.

**Interfaces — Consumes:** `Api`, `Almacen`. **Produces:** enlace privado `/#clave=<22 caracteres>`, enlace público `/v/<código>` y `crearEnlaces(almacen: Almacen, api: Api): { privado(): void; publico(): void; borrar(): void; abrirDesdeUrl(): Promise<void> }`.

Texto fijo: «Quien tenga este enlace puede cambiar tu mapa. Guárdalo: es la única forma de recuperarlo».

- [ ] **Step 1: Tests que fallan**, con dos contextos de navegador:
  - Abrir el enlace privado en B carga el mapa de A y quita la clave de la dirección; un cambio en B aparece en A al volver a la página.
  - Con otro mapa en B, se pregunta y se enseña su enlace anterior; «Juntar» conserva los dos y «Usar el del enlace» deja solo el de A. Si el enlace es del mismo mapa, no pregunta.
  - Un enlace cortado dice «Este enlace no es válido» y el mapa de B sigue igual.
  - `/v/…` enseña el mapa sin botones de editar y no toca el mapa propio; desactivado, dice que ya no está disponible.
  - Borrar pide confirmación; en B sale «Este mapa se borró» con «Empezar de cero».
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit «Enlaces privado y público, y borrado».

### Task 9: Imagen para compartir

**Files:** Create `src/web/imagen.ts`; Modify `src/web/main.ts`. Test `tests/e2e/imagen.spec.ts`.

**Interfaces — Consumes:** `dibujar`, `calcularCifras`. **Produces:** `crearImagen(m: Marcas): Promise<Blob>` (PNG de 1080×1350) y `compartir(b: Blob): Promise<void>`.

- [ ] **Step 1: Test que falla:** sin `navigator.canShare`, el botón descarga `mapacheck.png` de 1080×1350. Cancelar el menú de compartir no enseña ningún error.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS y mirar la imagen. **Step 5:** Commit «Imagen para compartir».

### Task 10: Cierre

**Files:** Create `README.md`, `LICENSE` (MIT), `tests/e2e/teclado.spec.ts`.

- [ ] **Step 1:** Test: marcar y quitar un país usando solo el teclado, desde el buscador y desde el listado. Corregir lo que falle.
- [ ] **Step 2:** README en español: qué es, captura, cómo arrancarlo, cómo se guardan los datos, criterio de fronteras y créditos (Natural Earth y `flag-icons`).
- [ ] **Step 3:** `/simplify`; luego `npm test && npm run lint && npm run build && npm run e2e` → todo en verde.
- [ ] **Step 4:** `/code-review` y `/security-review`; corregir lo que sea real y enseñar el resultado a Enrique.
- [ ] **Step 5:** Parar. Con su sí, y por separado: crear `quique-such/mapacheck` y subirlo; después, comprobar con `wrangler whoami` que la cuenta es la personal, crear la D1, pasar la migración y desplegar.
