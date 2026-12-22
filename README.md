# Mapacheck

Marca los países en los que has estado y míralos en un mapamundi que se va coloreando. Sin registrarte.

![Mapamundi con los países visitados coloreados por continente y el listado con banderas](docs/captura.png)

## Qué hace

- **Tres estados por país:** he estado, he vivido y quiero ir. Los años son opcionales.
- **Mapa** por países o por continentes, y una **línea de tiempo** que lo colorea año a año.
- **Listado con banderas** y tu progreso en cada continente.
- **Enlace privado con QR** para seguir en otro dispositivo, sin cuentas.
- **Imagen para compartir** y un enlace de solo lectura, apagado hasta que lo actives.

## Cómo guarda los datos

Cada cambio se guarda primero en tu navegador y después en Cloudflare D1. Si no hay conexión, la app sigue funcionando y lo envía al volver.

No hay cuentas. Cada mapa tiene una clave aleatoria de 128 bits, que va en el enlace privado y en una cookie que JavaScript no puede leer. En la base de datos solo está su huella (SHA-256). No se guardan nombres ni correos, y no hay analítica.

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
npm run mapa       # vuelve a generar public/mapa.json
```

## Con qué está hecho

TypeScript y Vite, sin framework. El mapa se dibuja con D3 en SVG, y la API es un Worker de Cloudflare con D1.

El mapa sale de [Natural Earth](https://www.naturalearthdata.com/) (dominio público) y las banderas, de [flag-icons](https://github.com/lipis/flag-icons) (MIT). Las letras son Shantell Sans y Atkinson Hyperlegible Next (OFL).

Licencia [MIT](LICENSE).
