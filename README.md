# Aevora

Mundo de fantasía open source de [NiniDev20](https://ninidev20.dev). Vivirá en **ninidev20.dev/aevora**.

> Estado: prototipo del **arco 01** con la **primera sesión jugable**: en el mapa real se puede hornear pan, investigar los golpes y el agua del molino (capítulo I), ensayar el folio I del grimorio y entrenar en el sendero. Todo es opcional y se guarda en el dispositivo. Hay un personaje animado en ocho direcciones (el Viajero, hecho con Kinetra) y una vista de prueba de la base B. Sin cuenta, sin tutorial y sin arte final todavía. Las banderas de esta sesión no marcan como terminadas las misiones oficiales del arco.

## Qué se puede hacer

- Abrir el mapa del arco 01 en vista isométrica continua. El plano de Arais mide 80 × 96 casillas y el juego lo amplía al cargar a 253 × 304 para que el pueblo del molino mida 76 × 76 (antes 24 × 24) y las casas queden a escala de la gente (`src/nucleo/escala.ts`, ADR 0003). El pueblo está montado con el kit del molino de Arais: casas, molino con rueda, panadería, calle, suelos con bordes y aldeanos (`src/nucleo/pueblo.ts`, `src/juego/kit.ts`, `src/juego/suelo.ts`, ADR 0004). Todo va sin cambios de pantalla: el pueblo del molino, los caminos, el mercado, la biblioteca, el faro y la aldea del norte son un solo mundo.
- Tocar o hacer clic en una casilla para caminar hasta ella. El personaje acelera, frena antes de llegar, afloja en las curvas y gira suave por ocho orientaciones. No cruza agua (`~`), roca (`^`) ni casas, y las diagonales no cortan esquinas bloqueadas.
- Tocar sobre el agua o una casa lleva a la orilla libre más cercana.
- Botones **Ir a** (Inicio, Molino, Mercado, Puente, Biblioteca, Faro, Aldea del norte) y un minimapa que también se toca. Ir a un lugar es caminar hasta él, nunca teletransporte.
- Las 54 anclas del arco se ven como estacas. Solo los lugares ya conocidos llevan nombre.
- El Viajero camina, trota a velocidad de crucero, gira por las ocho vistas y vuelve a reposo mirando hacia donde iba. Los pasos van acompasados con la distancia recorrida, así que los pies no patinan.
- Botón **Zona: fuente → claro**: la zona de prueba de Arais con alturas, escalera, arroyo y claro de combate (ver abajo).
- Selector **Viajero / Base B** arriba a la izquierda. La base B es una vista de prueba: el personaje pasa a ser la base de Arais y aparecen cinco más en la plaza del pueblo (seis en total). Tocar a uno lo selecciona (rombo turquesa bajo los pies) y el suelo lo lleva a él. `?avatar=base-b` abre directo en esa vista. **Viajero** vuelve al personaje animado.
- Arrastrar mueve la vista; pellizcar o la rueda del ratón hacen zoom. En escritorio, flechas o WASD mueven una casilla.

## La primera sesión jugable

Propuesta de Arais (paquete «Aevora-Primera-Jugable»), integrada en el mapa del arco. La prueba: abrir sin cuenta, acercarse a algo interesante, decidir, ver la consecuencia y poder volver después. En diez minutos cabe una actividad a elección.

- **Cerca de aquí** (al empezar, y en su botón): «Oigo golpes» lleva a Nela, «Probar el horno» al horno, «Descifrar un folio» a la mesa del molino y «Entrenar» al sendero. Tocar camina hasta allí; no abre nada. Se cierra con ×.
- **Interacción por proximidad**: las acciones aparecen solo con el personaje **quieto sobre la casilla del ancla** (rombo turquesa que late encima). Nunca por un destino futuro ni a través de paredes; cambiar de destino las quita. Con un panel abierto (diario, folio, sendero) no se aceptan órdenes de caminar, y al cerrarlo el foco vuelve a donde estaba.
- **Horno**: masa y calor con dibujo y pista. Amasar, añadir leña o ventilar, y hornear cuando quieras. Una hornada buena suma pan a la bolsa y cambia el calor inicial de la siguiente. El pan se ve en la bandeja junto al horno y en la bolsa. Sin cronómetro ni gasto.
- **Investigación del capítulo I**: Nela orienta (no es requisito). Escuchar en el patio o el corredor, tocar la baranda y examinar la caja permite ajustar la varilla: el segundo golpe deja de oírse (las ondas sobre la baranda pasan de dos a una). Aparte, Galo y la pasarela en cualquier orden permiten abrir la compuerta: la rueda del molino gira y Galo cambia lo que dice. El folio no hace falta.
- **Folio I** (solo a petición, en la mesa del molino; su código se pide al abrirlo): tres ejemplos ilustrados, una pieza por columna y una rueda de prueba. Ocho fórmulas; solo una mueve la rueda y queda en el diario. La rueda es la de la mesa: no abre la compuerta del mundo.
- **Sendero** (pide confirmar antes de empezar): el entrenamiento se juega **en las casillas del mapa**, a la manera de un RPG táctico por turnos: el rival a una o dos casillas, el alcance del golpe cercano en turquesa, la casilla donde caerá su golpe en rojo (más fuerte si carga) y un escudo cuando está en guardia. La barra de abajo tiene vida, intención, acciones y **Retirarse**. Derrota y retirada conservan la bolsa y el diario. Es un entrenamiento simplificado, no el sistema táctico final.
- **Diario**: lo que se oyó, vio y logró, la bolsa y las fórmulas.
- **Guardado local** (`src/nucleo/guardado.ts`): una entrada versionada (`aevora.partida`) con casilla validada contra el mapa, estado, fórmulas y fecha. Se escribe tras cada acción y cada parada, no en cada cuadro. Si el almacenamiento falla, se sigue jugando en memoria con un aviso («Sin guardar»). Si encuentra datos que no entiende, los copia aparte antes de escribir; no toca otras entradas. Un entrenamiento a medias se retoma al recargar.
- **Carga**: el núcleo de la sesión va con el mapa en el primer archivo; la interfaz (Svelte) se pide cuando ya se puede caminar y el folio solo al abrirlo. `bun run build` imprime las medidas.

## Cómo está hecho

- **Núcleo sin pantalla** (`src/nucleo/`): `mapa.ts` lee `datos/mundo-arco-01.json` (formato `aevora.arc-blockout.v1`), `rutas.ts` busca rutas con A* en ocho direcciones y las suaviza respetando el radio del cuerpo, y `movimiento.ts` mueve al caminante sobre esa ruta. La posición siempre está sobre la ruta validada, así que ni la inercia lo mete en el agua.
- **Sesión jugable**: `src/nucleo/partida.ts` (reglas de la propuesta de Arais, sin pantalla), `src/nucleo/folio.ts` (el banco de ensayo), `src/nucleo/guardado.ts`, `src/juego/sesion.ts` (proximidad, paneles y guardado, sin DOM) y `src/juego/adornos.ts` (señales y huellas en el mundo). La interfaz está en `src/interfaz/` (Svelte 5).
- **Dibujo provisional** (`src/juego/`) en canvas 2D: colores planos por terreno y cajas para casas y roca. El arte final cambiará el recurso de cada ID de terreno, no su posición ni su colisión. El personaje es una hoja de Kinetra que se dibuja en `dibujo.ts` (con `sprite.ts`) sin tocar el movimiento.
- **Carga instantánea**: un solo archivo de JavaScript con el mapa incluido. La primera carga pesa unos 22 KiB comprimidos (con la sesión jugable; el mapa ampliado se arma al cargar, no se descarga); `bun run build` imprime la medida. La hoja del Viajero (unos 160 KiB) se pide después, cuando ya se puede caminar; mientras llega, o si falla, se dibuja el caminante de formas simples.

## El Viajero (personaje animado)

- Las piezas son un dibujo original hecho con código (`herramientas/viajero/piezas.py`) y quedan bajo la licencia de este repositorio. El humano de ejemplo de Kinetra no se usa aquí porque sus derechos aún no están confirmados.
- Kinetra (`ninidev20/essia-kinetra`) arma los ciclos de reposo, caminar y correr en ocho direcciones y los valida. `herramientas/viajero/empaquetar.py` los junta en `public/sprites/viajero.webp` y `src/juego/viajero.json`. Los pasos para regenerarlo están en `herramientas/viajero/LEEME.md`.
- `src/juego/sprite.ts` elige la vista por la dirección en pantalla, avanza el fotograma con la distancia recorrida (no con el reloj), cambia a trote desde 1,9 casillas/s y funde reposo y marcha. Los ajustes están en `AJUSTES_SPRITE`.
- **Un solo sistema de coordenadas**: X crece al este, Y al sur, base cero. Los tramos de 16 × 16 del paquete de diseño no se copian: el mapa entero es la fuente y los tramos se regeneran de él cuando hagan falta.

## Zona de prueba «De la fuente al claro»

- Botón **Zona: fuente → claro** abajo a la izquierda (o `?zona=fuente-claro`). **Volver al arco 01** regresa; el mapa de 80 × 96, el Viajero y todo lo demás siguen igual.
- Plano de 30 × 17 de Arais (`arte/fuente-claro/mapa.json`) con alturas: la plaza arriba (nivel 1), una ladera que solo se baja por la escalera de (11-13, 8), el arroyo que solo se cruza por el puente de (16, 8) y el prado con el claro de combate. `herramientas/fuente-claro/importar.py` lo pasa a `datos/fuente-claro.json` y reduce las 24 piezas a lo que se ve en pantalla (428 KiB en WebP, antes 2,2 MiB).
- Mismo motor: la zona se convierte al `Mapa` del arco, así que rutas, colisiones, movimiento, cámara y controles son los de siempre. Lo nuevo es la altura (se interpola al bajar la escalera) y el dibujo (`src/zona/`): suelo continuo con parches de Arais, caras de los desniveles, escalera y puente, y props y personaje ordenados por la base de apoyo. Lo que está delante y tapa el pecho del personaje se atenúa.
- Tocar tiene en cuenta la altura (se elige la casilla de delante hacia atrás). Tocar la casa lleva a su puerta (2, 4). Tocar el arroyo lleva a la orilla.
- Las casillas no se ven al explorar. En el claro aparecen el alcance (4 pasos cardinales, turquesa) y los obstáculos (rojo). El botón **Casillas** muestra todo el plano, como el visor de Arais.
- Carga: el código de la zona (unos 5 KiB comprimidos) se pide solo al abrirla y ya se puede caminar; las piezas llegan de a cuatro, primero el suelo y lo que se ve, luego el campo. Con la base B elegida no se pide la hoja del Viajero. `bun run build` imprime las medidas.

## Muestra en pixel art (rama de prueba)

El pueblo del molino completo (76 × 76 casillas) en pixel art, aparte del juego: `pixel.html` y `src/pixel/`. No entra en `bun run build`, así que no cambia lo que está en vivo.

- Mismo mapa, anclas, rutas, movimiento, partida y guardado (en una entrada aparte). Cambian el dibujo y lo colocado (`src/pixel/mundo.ts`).
- Casilla de 24 × 12 px. La medida la pone el Viajero, que en la lámina 03 mide 33 px de alto: se usa celda por celda y todo lo demás guarda esa proporción. El lienzo se agranda por un número entero (`src/pixel/main.ts`), así todos los píxeles miden lo mismo.
- El suelo se pinta con código (`src/pixel/suelo.ts`). Los personajes están en `herramientas/pixel/viajero.py`, `gente.py` (Nela y Galo) y `piedra.py`, como mapas de píxeles. Sus paseos están en `src/pixel/vecinos.ts`. Casas, árboles y objetos salen de las láminas de Arais (estilo C) con `python3 herramientas/pixel/atlas.py CARPETA`, donde la carpeta es Aevora-Arte-C.zip abierto.
- `bun run dev` y abrir `/aevora/pixel.html`; `bun run pagina` la deja en un solo archivo (`salida/pixel.html`). `pruebas/navegador/pixel.mjs` la recorre con dedos en Chrome (GitHub Actions).

## La base B (prueba)

- Seis capas de Arais (`arte/base-b/`, lienzo de 330 × 685 con los pies en 165, 640) que se dibujan en el orden de `avatar.json`: brazo derecho, pierna derecha, pierna izquierda, torso, cabeza y brazo izquierdo (izquierda y derecha de quien mira). `herramientas/base-b/convertir.py` las pasa a WebP (unos 30 KiB las seis) en `public/sprites/base-b/`.
- Escala de `referencias/plaza.png`: la figura mide unos 99 px con zoom 1, como los aldeanos (el Viajero mide 62). Cada capa se dibuja desde (x − 165s, y − 640s) con tamaño (330s, 685s), con s = 101 / 685 × zoom. El ajuste está en `AJUSTES_AVATAR` (`src/juego/avatar.ts`).
- Es una plantilla estática de tres cuartos: se desliza con el mismo movimiento del Viajero y, para girar, se voltea sobre la vertical de los pies (hacia la derecha de la pantalla, tal cual; hacia la izquierda, reflejada; recto arriba o abajo conserva el lado). Los personajes se ordenan por la posición de los pies junto con casas y estacas.
- Las capas se piden cuando se elige la base B, con el juego ya andando. Mientras llegan, o si falla alguna, se sigue viendo el Viajero; nunca se dibuja una base a medias.
- Doce ranuras de equipo (`RANURAS` en `avatar.ts`, según `avatar.json`), separadas de las capas gráficas. Guantes, botas y hombreras son un solo objeto por par. Todavía no hay objetos.
- Pendiente (siguiente entrega de Arais): reposo, caminar y correr en ocho direcciones, pivotes y solapes de las articulaciones, el resto de vistas, pelo, rasgos y accesorios, y una pechera de prueba antes del catálogo.

## Desarrollo

Requiere Bun 1.4 o más nuevo (y Node 22 o más nuevo, que usa Vite).

```bash
bun install
bun run dev      # servidor local en /aevora/
bun test         # pruebas del núcleo y de las rutas del arco
bun run check    # tipos (tsc y svelte-check)
bun run build    # cf build: genera .cloudflare/output y build/aevora/, y mide la primera carga
```

Las pruebas (`pruebas/`) recorren con el mismo movimiento del juego, a 60 cuadros por segundo, el criterio de aceptación del arco: del inicio al puente, al faro y a la aldea del norte sin misión y sin pisar agua ni muros, y la vuelta por otra ruta (la orilla oeste en lugar del puente del norte). También comprueban que las 54 anclas se alcanzan caminando, que ninguna diagonal corta esquinas, el molino y regreso, y que cambiar de destino a mitad de camino no atraviesa nada. `pruebas/sprite.test.ts` comprueba las vistas, que cada fotograma avanza justo lo que avanza el dibujo, que no se salta fotogramas ni vistas al girar y que al parar queda en reposo mirando hacia donde iba. `pruebas/avatar.test.ts` comprueba las capas y el ancla de la base B, la escala de la plaza, que al voltearse los pies no se mueven, el orden por los pies, la selección por toque, las doce ranuras, la carga en segundo plano con su respaldo y que los seis de la plaza cambian de destino en marcha sin pisar casas. `pruebas/partida.test.ts` porta las pruebas del núcleo de Arais (anclas en el mapa real, molino pacífico, dos hornadas, folio, derrota, victoria, retirada y recuperación) y `pruebas/sesion.test.ts` recorre la sesión con el movimiento real: cambiar de destino no abre el horno a distancia, hornada con recarga, compuerta tras recargar, folio, sendero pendiente al recargar, guardado tras paradas y acciones, casilla guardada inválida, datos desconocidos respaldados y almacenamiento bloqueado o lleno. `pruebas/zona.test.ts` recorre la zona de prueba: plano y alturas, la ruta de (5, 8) a (23, 8) ida y vuelta por la escalera y el puente, el arroyo, rodear la fuente, la puerta, el alcance del claro, tocar con altura y el orden de carga.

## Publicación

Cloudflare Workers con Workers Builds (sin `deploy.yml`): comando de build `bun cf build`, comando de deploy `bunx cf deploy`. El plugin `@cloudflare/vite-plugin` deja la salida en `.cloudflare/output` y `vite.config.ts` pone los archivos bajo `aevora/`, la ruta que pide el navegador; también quedan en `build/aevora/`, así que `bunx cf deploy build` sirve igual. `cloudflare.config.ts` sirve el Worker solo en `ninidev20.dev/aevora` y `ninidev20.dev/aevora/*`.

## Licencia

[AGPL-3.0-or-later](LICENSE).
