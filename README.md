# Aevora

Mundo de fantasía open source de [NiniDev20](https://ninidev20.dev). Vivirá en **ninidev20.dev/aevora**.

> Estado: prototipo del **arco 01** (etapas 1 y 2 de la guía de diseño). Hay mapa, cámara y un personaje que camina. No hay misiones, NPC, combate ni arte final todavía.

## Qué se puede hacer

- Abrir el mapa del arco 01 (80 × 96 casillas) en vista isométrica continua, sin cambios de pantalla: el pueblo del molino, los caminos, el mercado, la biblioteca, el faro y la aldea del norte son un solo mundo.
- Tocar o hacer clic en una casilla para caminar hasta ella. El personaje acelera, frena antes de llegar, afloja en las curvas y gira suave por ocho orientaciones. No cruza agua (`~`), roca (`^`) ni casas, y las diagonales no cortan esquinas bloqueadas.
- Tocar sobre el agua o una casa lleva a la orilla libre más cercana.
- Botones **Ir a** (Inicio, Molino, Mercado, Puente, Biblioteca, Faro, Aldea del norte) y un minimapa que también se toca. Ir a un lugar es caminar hasta él, nunca teletransporte.
- Las 54 anclas del arco se ven como estacas. Solo los lugares ya conocidos llevan nombre.
- Arrastrar mueve la vista; pellizcar o la rueda del ratón hacen zoom. En escritorio, flechas o WASD mueven una casilla.

## Cómo está hecho

- **Núcleo sin pantalla** (`src/nucleo/`): `mapa.ts` lee `datos/mundo-arco-01.json` (formato `aevora.arc-blockout.v1`), `rutas.ts` busca rutas con A* en ocho direcciones y las suaviza respetando el radio del cuerpo, y `movimiento.ts` mueve al caminante sobre esa ruta. La posición siempre está sobre la ruta validada, así que ni la inercia lo mete en el agua.
- **Dibujo provisional** (`src/juego/`) en canvas 2D: colores planos por terreno y cajas para casas y roca. El arte final cambiará el recurso de cada ID de terreno, no su posición ni su colisión. Las ocho orientaciones del personaje se procesarán luego en Kinetra.
- **Carga instantánea**: un solo archivo de JavaScript con el mapa incluido. La primera carga pesa unos 10 KiB comprimidos; `bun run build` imprime la medida.
- **Un solo sistema de coordenadas**: X crece al este, Y al sur, base cero. Los tramos de 16 × 16 del paquete de diseño no se copian: el mapa entero es la fuente y los tramos se regeneran de él cuando hagan falta.

## Desarrollo

Requiere Bun 1.4 o más nuevo (y Node 22 o más nuevo, que usa Vite).

```bash
bun install
bun run dev      # servidor local en /aevora/
bun test         # pruebas del núcleo y de las rutas del arco
bun run check    # tipos
bun run build    # genera build/aevora/ y mide la primera carga
```

Las pruebas (`pruebas/`) recorren con el mismo movimiento del juego, a 60 cuadros por segundo, el criterio de aceptación del arco: del inicio al puente, al faro y a la aldea del norte sin misión y sin pisar agua ni muros, y la vuelta por otra ruta (la orilla oeste en lugar del puente del norte). También comprueban que las 54 anclas se alcanzan caminando, que ninguna diagonal corta esquinas, el molino y regreso, y que cambiar de destino a mitad de camino no atraviesa nada.

## Publicación

Cloudflare Workers con Workers Builds (sin `deploy.yml`): comando de build `bun run build`, comando de deploy `bunx cf deploy build`. `cloudflare.config.ts` sirve el Worker solo en `ninidev20.dev/aevora` y `ninidev20.dev/aevora/*`.

## Licencia

[AGPL-3.0-or-later](LICENSE).
