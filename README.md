# Mapacheck

Marca los países en los que has estado y míralos en un globo que gira o en un mapa. Sin registrarte.

![Globo con los países visitados en coral, estadísticas por continente y pasaporte con sellos](docs/captura.png)

## Qué hace

- **Tres estados por país:** he estado, he vivido y quiero ir. Los años son opcionales, y donde has vivido se dice desde cuándo y hasta cuándo.
- **Globo y mapa,** con los continentes que has pisado, y una **línea de tiempo** que reproduce tus viajes en coche, barco o avión.
- **Estadísticas** siempre a la vista y tu progreso en cada continente.
- **Pasaporte** con un sello por viaje, que es también la **imagen para compartir**.
- **Entrar con Google**, si quieres, para tener tu mapa en cualquier dispositivo. No pide ni el correo ni el nombre.
- **Enlace privado con QR** para seguir en otro dispositivo sin ninguna cuenta.
- **Enlace de solo lectura** para enseñar tu mapa, apagado hasta que lo actives.

## Cómo guarda los datos

Cada cambio se guarda primero en tu navegador y después en Cloudflare D1. Si no hay conexión, la app sigue funcionando y lo envía al volver.

No hace falta cuenta. Cada mapa tiene una clave aleatoria de 128 bits, que va en el enlace privado y en una cookie que JavaScript no puede leer. En la base de datos solo está su huella (SHA-256). No se guardan nombres ni correos, y no hay analítica.

Quien entra con Google une su mapa a una huella de su identificador. Cada dispositivo recibe su propia clave, así que el resto funciona igual con cuenta o sin ella.

Si dos dispositivos cambian el mapa a la vez, los cambios se unen país a país y gana el más reciente.

## Qué cuenta como país

El total es de 195: los 193 miembros de la ONU, más el Vaticano y Palestina. Kosovo, Taiwán, Groenlandia, Puerto Rico y el resto de territorios se pueden marcar y se colorean, pero no suman.

Las fronteras en disputa van con línea discontinua y siguen el criterio de la ONU. El detalle está en [el diseño](docs/superpowers/specs/2026-12-22-mapacheck-design.md#fronteras-en-disputa).

## Arrancarlo

Hace falta Node 24 o posterior.

```bash
npm install
npm run dev        # la app, con una base de datos local
npm test           # tests de la lógica y de la API
npm run e2e        # tests en navegador (antes: npx playwright install chromium)
npm run mapa       # vuelve a generar los mapas de public/
```

En local, «Entrar con Google» solo funciona dentro de las pruebas, con un Google de mentira. Para publicarlo hacen falta una credencial de Google con la dirección de vuelta `https://<tu-dirección>/api/google/vuelta`, su identificador en `wrangler.jsonc` y su secreto con `npx wrangler secret put GOOGLE_SECRETO`.

## Con qué está hecho

TypeScript y Vite, sin framework. El globo se dibuja con D3 en un lienzo y el mapa plano, en SVG, y la API es un Worker de Cloudflare con D1.

El mapa sale de [Natural Earth](https://www.naturalearthdata.com/) (dominio público) y las banderas, de [flag-icons](https://github.com/lipis/flag-icons) (MIT). La letra es Onest (OFL).

Licencia [MIT](LICENSE).
