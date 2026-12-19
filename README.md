# Aevora

Mundo de fantasía open source de [NiniDev20](https://ninidev20.dev). Vivirá en **ninidev20.dev/aevora**.

> Estado: prototipo del **arco 01** (etapas 1 y 2 de la guía de diseño). Hay mapa, cámara y un personaje animado en ocho direcciones (el Viajero, hecho con Kinetra). No hay misiones, NPC, combate ni arte final todavía.

## Qué se puede hacer

- Abrir el mapa del arco 01 (80 × 96 casillas) en vista isométrica continua, sin cambios de pantalla: el pueblo del molino, los caminos, el mercado, la biblioteca, el faro y la aldea del norte son un solo mundo.
- Tocar o hacer clic en una casilla para caminar hasta ella. El personaje acelera, frena antes de llegar, afloja en las curvas y gira suave por ocho orientaciones. No cruza agua (`~`), roca (`^`) ni casas, y las diagonales no cortan esquinas bloqueadas.
- Tocar sobre el agua o una casa lleva a la orilla libre más cercana.
- Botones **Ir a** (Inicio, Molino, Mercado, Puente, Biblioteca, Faro, Aldea del norte) y un minimapa que también se toca. Ir a un lugar es caminar hasta él, nunca teletransporte.
- Las 54 anclas del arco se ven como estacas. Solo los lugares ya conocidos llevan nombre.
- El Viajero camina, trota a velocidad de crucero, gira por las ocho vistas y vuelve a reposo mirando hacia donde iba. Los pasos van acompasados con la distancia recorrida, así que los pies no patinan.
- Arrastrar mueve la vista; pellizcar o la rueda del ratón hacen zoom. En escritorio, flechas o WASD mueven una casilla.

## Cómo está hecho

- **Núcleo sin pantalla** (`src/nucleo/`): `mapa.ts` lee `datos/mundo-arco-01.json` (formato `aevora.arc-blockout.v1`), `rutas.ts` busca rutas con A* en ocho direcciones y las suaviza respetando el radio del cuerpo, y `movimiento.ts` mueve al caminante sobre esa ruta. La posición siempre está sobre la ruta validada, así que ni la inercia lo mete en el agua.
- **Dibujo provisional** (`src/juego/`) en canvas 2D: colores planos por terreno y cajas para casas y roca. El arte final cambiará el recurso de cada ID de terreno, no su posición ni su colisión. El personaje es una hoja de Kinetra que se dibuja en `dibujo.ts` (con `sprite.ts`) sin tocar el movimiento.
- **Carga instantánea**: un solo archivo de JavaScript con el mapa incluido. La primera carga pesa unos 11 KiB comprimidos; `bun run build` imprime la medida. La hoja del Viajero (unos 160 KiB) se pide después, cuando ya se puede caminar; mientras llega, o si falla, se dibuja el caminante de formas simples.

## El Viajero (personaje animado)

- Las piezas son un dibujo original hecho con código (`herramientas/viajero/piezas.py`) y quedan bajo la licencia de este repositorio. El humano de ejemplo de Kinetra no se usa aquí porque sus derechos aún no están confirmados.
- Kinetra (`ninidev20/essia-kinetra`) arma los ciclos de reposo, caminar y correr en ocho direcciones y los valida. `herramientas/viajero/empaquetar.py` los junta en `public/sprites/viajero.webp` y `src/juego/viajero.json`. Los pasos para regenerarlo están en `herramientas/viajero/LEEME.md`.
- `src/juego/sprite.ts` elige la vista por la dirección en pantalla, avanza el fotograma con la distancia recorrida (no con el reloj), cambia a trote desde 1,9 casillas/s y funde reposo y marcha. Los ajustes están en `AJUSTES_SPRITE`.
- **Un solo sistema de coordenadas**: X crece al este, Y al sur, base cero. Los tramos de 16 × 16 del paquete de diseño no se copian: el mapa entero es la fuente y los tramos se regeneran de él cuando hagan falta.

## Desarrollo

Requiere Bun 1.4 o más nuevo (y Node 22 o más nuevo, que usa Vite).

```bash
bun install
bun run dev      # servidor local en /aevora/
bun test         # pruebas del núcleo y de las rutas del arco
bun run check    # tipos
bun run build    # cf build: genera .cloudflare/output y build/aevora/, y mide la primera carga
```

Las pruebas (`pruebas/`) recorren con el mismo movimiento del juego, a 60 cuadros por segundo, el criterio de aceptación del arco: del inicio al puente, al faro y a la aldea del norte sin misión y sin pisar agua ni muros, y la vuelta por otra ruta (la orilla oeste en lugar del puente del norte). También comprueban que las 54 anclas se alcanzan caminando, que ninguna diagonal corta esquinas, el molino y regreso, y que cambiar de destino a mitad de camino no atraviesa nada. `pruebas/sprite.test.ts` comprueba las vistas, que cada fotograma avanza justo lo que avanza el dibujo, que no se salta fotogramas ni vistas al girar y que al parar queda en reposo mirando hacia donde iba.

## Publicación

Cloudflare Workers con Workers Builds (sin `deploy.yml`): comando de build `bun cf build`, comando de deploy `bunx cf deploy`. El plugin `@cloudflare/vite-plugin` deja la salida en `.cloudflare/output` y `vite.config.ts` pone los archivos bajo `aevora/`, la ruta que pide el navegador; también quedan en `build/aevora/`, así que `bunx cf deploy build` sirve igual. `cloudflare.config.ts` sirve el Worker solo en `ninidev20.dev/aevora` y `ninidev20.dev/aevora/*`.

## Licencia

[AGPL-3.0-or-later](LICENSE).
