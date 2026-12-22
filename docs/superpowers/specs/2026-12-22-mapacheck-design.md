# Mapacheck: diseño

Estado: aprobado por Enrique el 22-12-2026. El nombre es suyo: mapa + check. De ahí sale la mascota, un mapache (propuesta de Claude).

## Qué es y para qué

Una web para marcar los países en los que has estado y verlos en un mapamundi coloreado, con los continentes y un listado con banderas. La usa Enrique, y cualquiera que entre puede hacerse el suyo sin registrarse. Además, se publica en su GitHub personal.

## Lo que decidió Enrique

- Mapamundi coloreado con países y continentes visitados.
- Debajo, un listado de países con su bandera.
- Cada persona se hace su propio mapa, sin cuentas.
- Los datos se guardan en Cloudflare, dentro del plan gratuito.
- Se pasa de un dispositivo a otro con un enlace privado.
- Fotos y diario no: él no los usaría.
- El repo va en su GitHub personal (`quique-such`).

Todo lo demás es propuesta de Claude y se puede cambiar.

## Objetivos

- Marcar el primer país en menos de diez segundos desde que se entra.
- Que funcione igual de bien en el móvil que en el ordenador.
- No perder nunca lo marcado, aunque falle la conexión.
- Coste cero.

## Fuera de la primera versión

Fotos, diario, ciudades, comparar con amigos, logros, curiosidades, sugerencias, importar desde fotos, zoom a provincias de España y otros idiomas.

## Lo que la estropearía

- Obligar a registrarse o pedir datos personales.
- Que marcar un país pequeño en el móvil sea una pelea.
- Que un fallo del servidor borre o bloquee el mapa.

## Formas de montarlo que se valoraron

| | A cambio |
|---|---|
| **A. Enlace privado, sin cuentas (elegida)** | Quien tenga el enlace puede editar. Si se pierde el enlace y se borra el navegador, no se recupera. |
| B. Entrar con Google | Sigue a la persona a cualquier dispositivo, pero hay que registrarse, guarda correos y da más trabajo. |
| C. Solo el navegador, con archivo para exportar | No necesita servidor, pero cambiar de dispositivo es incómodo. |

Se elige A porque se usa al instante y no guarda datos personales. El login se puede añadir después.

## La pantalla

Una sola página, en este orden:

1. **Cifras:** países, continentes y % del mundo.
2. **Mapa:** se puede ampliar y mover. Arriba, un cambio entre «Países» y «Continentes».
3. **Línea de tiempo.**
4. **Buscador** de países.
5. **Listado** por continente, con «9/44» en cada uno.
6. **Acciones:** compartir mi mapa, seguir en otro dispositivo y borrar mi mapa.

### Marcar un país

- Al tocarlo en el mapa, en el buscador o en el listado se abre la misma ficha: bandera, nombre, estado y años.
- Tres estados, uno por país: **visitado**, **he vivido** y **quiero ir**.
- Los años son opcionales y puede haber varios. Van de 1900 al año actual. «Quiero ir» no lleva años.
- Desde la ficha también se quita el país.
- El listado enseña solo los países marcados. Los demás se añaden con el buscador, que ignora tildes y mayúsculas.
- Los países muy pequeños llevan un punto en el mapa para poder verlos y tocarlos.

### Qué cuenta

- «He vivido» cuenta como visitado. «Quiero ir» no suma.
- El total es de **195 países**: los 193 de la ONU, más el Vaticano y Palestina.
- Continentes: Europa 44, Asia 48, África 54, América del Norte 23, América del Sur 12 y Oceanía 14. América Central y el Caribe van en América del Norte; Rusia, en Europa; Turquía y Chipre, en Asia.
- Kosovo, Taiwán, el Sáhara Occidental, Groenlandia, Hong Kong, Puerto Rico, la Antártida y el resto de territorios con código ISO se pueden marcar y se colorean, pero van en un grupo aparte, «Otros destinos», y no suman en países ni en continentes. El código de Kosovo es `XK`.

### Fronteras en disputa

Criterio: el de la ONU, y las fronteras en disputa van con **línea discontinua**. Los datos del mapa siguen a quien controla el terreno, así que hay que corregirlos en algunos sitios.

| Zona | A qué país se asigna al marcar | Línea |
|---|---|---|
| Belice | País normal | Continua |
| Palestina | País único: Gaza, Cisjordania y Jerusalén Este | Discontinua con Israel |
| Sáhara Occidental | Destino propio, con todo su territorio. En los datos, la mayor parte viene como Marruecos: se corrige | Discontinua con Marruecos |
| Kosovo | Destino propio | Discontinua con Serbia |
| Taiwán | Destino propio | No tiene frontera terrestre |
| Chipre del Norte | Chipre | Discontinua |
| Somalilandia | Somalia | Discontinua |
| Abyei (Sudán y Sudán del Sur) | Sudán, que es como viene en los datos | Discontinua |
| Cachemira, Aksai Chin, Siachen y Arunachal Pradesh | Quien lo administra: India, Pakistán o China. Siachen, India | Discontinua |
| Crimea | Ucrania. En los datos viene como Rusia: se corrige | Discontinua |
| Altos del Golán | Siria. En los datos vienen como Israel: se corrige | Discontinua |

- Las líneas y las zonas salen también de Natural Earth.
- El resto de disputas (Abjasia, Transnistria, islas Kuriles, Halaib y otras) se quedan con el país que traen los datos, sin línea especial, para no llenar el mapa de rayas.

### Vista de continentes

Colorea entero cada continente en el que haya al menos un país visitado, y enseña su progreso.

### Línea de tiempo

- Va del primer año marcado al actual, con botón de reproducir. No aparece si no hay ningún año.
- Al abrir la página se ve todo. Al elegir un año, se colorean los países cuyo primer año es ese o anterior, y las cifras cambian con ellos.
- Los países sin año y los de «quiero ir» no salen durante la reproducción; se avisa con «3 países sin año».
- Es solo una forma de mirar: no cambia los datos.

### Compartir

- **Imagen:** vertical, con el mapa y las cifras, creada en el propio navegador. Usa el menú de compartir del móvil; si no existe, se descarga.
- **Enlace de solo lectura:** apagado por defecto. Al activarlo se crea un enlace distinto del privado, con el que se ve el mapa sin poder tocarlo. Se puede desactivar, y entonces deja de funcionar; si se reactiva, el enlace es nuevo.

### Seguir en otro dispositivo

Enseña el enlace privado y su QR, con un aviso claro: «Quien tenga este enlace puede cambiar tu mapa. Guárdalo: es la única forma de recuperarlo».

Al abrirlo en otro dispositivo:

- Si allí no hay mapa, se avisa de que quien tenga el enlace puede verlo y cambiarlo, y se abre al aceptar. Así un enlace ajeno no mete a nadie en el mapa de otro sin saberlo.
- Si ya hay otro distinto, se pregunta entre usar el del enlace o juntar los dos en el del enlace. Antes de cambiar, se enseña el enlace privado del mapa que había, por si se quiere guardar. Ese mapa sigue en el servidor, porque puede estar en uso en otro dispositivo.
- **Al juntar dos mapas distintos no se pierde nada marcado:** entran los países de los dos, se suman los años y, si el estado no coincide, gana «he vivido», luego «visitado» y luego «quiero ir». Los «quitados» de un mapa no borran países del otro.
- Después, la clave se guarda en ese dispositivo y se quita de la barra de direcciones.

## Datos y sincronización

- **Primero el navegador.** Cada cambio se guarda al momento en local y se envía después a Cloudflare, agrupando los cambios seguidos. Sin conexión, la app sigue funcionando y reintenta sola.
- El mapa se crea en el servidor al marcar el primer país, no al entrar.
- Por cada país se guarda: código, estado, años y cuándo se cambió. Los países quitados se conservan como «quitado» para que otro dispositivo no los resucite.
- **Si dos dispositivos con el mismo mapa cambian cosas a la vez**, se juntan país a país y gana el cambio más reciente de cada uno.
- Los cambios de otro dispositivo se recogen al abrir la página y al volver a ella. No hay tiempo real.
- «Borrar mi mapa» pide confirmación y lo elimina del servidor y del navegador. Los demás dispositivos con ese enlace ven que ya no existe y se les ofrece empezar de cero; no lo vuelven a crear solos.
- Los mapas no caducan.
- **Safari borra lo que guarda una web tras siete días de uso del navegador sin entrar en ella.** Por eso la clave va en una cookie que pone el servidor, a la que no afecta ese borrado. Al volver, el mapa se recupera de Cloudflare. La cookie se renueva en cada visita y dura lo máximo que permite el navegador (unos 400 días).

## Seguridad y privacidad

- La clave privada es aleatoria, de al menos 128 bits. Va en la parte del enlace que el navegador no envía al servidor (`#`) y nunca viaja en la dirección. Al abrir el enlace se manda una vez al servidor, que la deja en una cookie protegida (`HttpOnly`, `Secure`, `SameSite`). La API comprueba además que las peticiones vengan de la propia web.
- El servidor guarda solo la huella de la clave, no la clave.
- El enlace de solo lectura usa otro código, del que no se puede sacar el privado.
- El servidor valida todo lo que recibe: códigos conocidos, años válidos y tamaño máximo.
- Límite de peticiones por visitante, sobre todo al crear mapas, para que nadie agote el cupo gratuito.
- Una sola cookie, la de la clave, necesaria para que funcione. Sin analítica, publicidad ni nombres. Ninguna clave en los registros ni en el repo.

## Cómo se construye

- **Un solo despliegue en Cloudflare:** un Worker que sirve la web y la API, con una base de datos D1. Los archivos de la web no gastan cupo; solo lo hace la API (100.000 peticiones al día). En D1 hay 5 millones de lecturas y 100.000 escrituras al día, y 500 MB por base de datos. Al pasarse, da error y no cobra. La app trata ese error como «sin conexión».
- **TypeScript y Vite, sin framework.** `d3-geo` para dibujar el mapa.
- **Mapa:** Natural Earth 1:50 millones, versión 5.1.2, archivo `map_units` (dominio público), preparado con `mapshaper`. Pesa unos 234 KB comprimido. Probado: ya trae sueltas Guayana Francesa, Guadalupe, Martinica, Reunión, Mayotte, Svalbard y el Caribe Neerlandés, así que marcar Francia no colorea Sudamérica. Solo faltan Gibraltar, Bouvet y las islas menores de EE. UU., que se dibujan como puntos.
- **Banderas:** imágenes de `flag-icons`, no emojis, porque Windows no los pinta.
- **Nombres en español:** los da el propio navegador (`Intl.DisplayNames`), con correcciones a mano donde haga falta, como Costa de Marfil.
- **Tests:** las cuentas de países y continentes, la unión de cambios, la validación y los permisos de la API. Y una prueba en navegador del recorrido completo: marcar, abrir en otro dispositivo y ver el enlace de solo lectura.
- **Accesibilidad:** todo se puede hacer con el teclado desde el buscador y el listado, y los tres estados no se distinguen solo por el color.

## Publicación

- El repo local está en `~/Desktop/mapacheck`. Crear el repo en GitHub, subirlo y desplegar necesitan el sí de Enrique, cada cosa en su momento.
- Cloudflare: cuenta personal de Enrique. Antes de crear nada hay que comprobar con `wrangler whoami` que la sesión es la suya.
- Dirección prevista: `mapacheck.quique-such.workers.dev`, gratuita. **No se puede cambiar después de publicar:** los enlaces privados la llevan dentro y dejarían de servir.

## A criterio de quien lo construya

Colores y estilo visual (con modo claro y oscuro), proyección del mapa, velocidad de la animación, estructura del código, forma exacta de la API y las tablas, y tiempos de reintento.

## Ampliación: entrar con Google (aprobada el 22-12-2026)

Enrique quiere que su mapa se guarde siempre, sin depender del QR ni del enlace.

- **Opcional.** Sin cuenta todo sigue igual, y el enlace privado y el QR se quedan.
- **Un solo botón,** arriba: «Guardar con Google» si ya hay países y «Entrar con Google» si no. Dentro de la cuenta pasa a ser «Tu cuenta», con la opción de salir.
- **El mapa que ya había se une a la cuenta.** Si la cuenta ya tiene otro, se pregunta entre juntarlos, usar el de la cuenta o dejarlo como está.
- **Solo se pide el identificador** (`openid`), y se guarda su huella SHA-256. Ni correo, ni nombre, ni foto.
- **Cada dispositivo recibe su propia clave,** que abre el mismo mapa. Las claves de los demás no se conocen ni se tocan.
- **Formas que se valoraron:** Google (elegida) o Face ID/huella, que no encuentra el mapa si se mezclan dispositivos de Apple y de Google.
- Al borrar el mapa se borra también la unión con la cuenta. Hay una página de privacidad, que Google exige.

## Rediseño (elegido por Enrique el 22-12-2026)

El primer aspecto, de mapa mudo del cole, no le convencía. Pidió basarlo en been, Countries Been, DataViz Dojo, BuscoUnViaje y GlobeTrekkr. Entre dos propuestas eligió **la estructura de la oscura con los colores de la clara**. Esto sustituye a lo anterior donde no coincida.

- **El globo es lo primero que se ve,** ocupa la pantalla y gira. Al buscar un país, gira hasta él. También hay mapa plano y vista de continentes.
- **Un color por estado:** coral para «he estado», más oscuro para «he vivido» y más pálido para «quiero ir». Fondo blanco y mar azul claro, sin modo oscuro.
- **Estadísticas siempre a la vista:** total, cuenta por estado y progreso por continente.
- **Pasaporte:** un sello por cada viaje con año. La imagen para compartir es el pasaporte.
- **Listado en tarjetas** con bandera, agrupado por continente.
- **Para después:** regiones y ciudades.

Ajustes que pidió después:

- **Más zoom:** el globo llega a 60 aumentos y el mapa a 120. Al ampliar, el globo cambia solo al mapa detallado.
- **Fronteras en disputa** con el mismo color y grosor que las demás; solo cambia que son discontinuas.
- **Al pasar el ratón** sale el nombre del país con su bandera. En continentes, el nombre y cuántos países llevas.
- **La vista de continentes no enseña países:** cada continente tiene su color, vivo si se ha pisado y pálido si no. Rusia se pinta partida por los Urales, aunque cuenta en Europa.

Segunda tanda de ajustes que pidió:

- **«He vivido» lleva desde y hasta,** no años sueltos: «toda la vida», «2019–2022, 3 años» o «desde 2020». Aparte se pueden poner los viajes hechos a ese país. Es una sola estancia por país.
- **Al reproducir, un vehículo va de un país al siguiente:** coche por tierra (hasta 2.500 km), barco si hay más de 50 km de mar seguidos (hasta 1.500 km) y avión si está más lejos. El globo lo sigue y el recorrido queda dibujado. Se sale del país de toda la vida, si lo hay. No se sabe el mes de cada viaje, así que dentro de un año se va cada vez al país más cercano. En continentes, o si el sistema pide menos movimiento, no hay vehículo.
- **Continentes:** los que faltan van en blanco, con el borde a rayas y «Sin pisar». Los pisados, a todo color con ✓ y la cuenta.
- **El mapache** ya no lleva el ✓ en el antifaz: la cara es simétrica y el ✓ va en una insignia.
