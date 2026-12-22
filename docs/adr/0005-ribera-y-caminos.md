# 0005 · La ribera y los caminos con el kit de Arais

Fecha: 2026-12-22 · Estado: propuesta (PR sin fusionar, espera el sí de Ricardo)

## Contexto

Con el pueblo del molino montado (ADR 0004) quedaban en cajas lisas el pozo de la plaza, el agua, los puentes y los edificios de fuera del pueblo (aldea del norte, mercado, biblioteca, faro y el bloque del banco de ensayo). Arais entregó la extensión «Aevora-Ribera-Kit»: pozo con punto de interacción, puente modular, agua de 8 × 8 con reflejos, orillas por máscara, fachadas y techos de granja, cobertizo, casa del norte, caseta y faro.

## Decisión

- El catálogo de la extensión vive en `datos/ribera-kit.json` (solo las piezas que usa el juego: base `rio-8`, sus tres reflejos, orillas `rio-b1`…`rio-b15`, puente, pozo y edificios) y se suma a `PIEZAS` y `MONTAJES` del kit del molino. Las imágenes están en `public/sprites/molino/ribera/` y se piden solo cuando entran en pantalla.
- El pozo es la pieza `pozo-plaza` en su huella de 2 × 2 del plano (127, 273); bloquea como el resto del kit.
- Fuera del pueblo, cada bloque de edificio del plano (10 bloques, `SITIOS`) se libera y lleva uno o dos edificios de 3 × 3 (o el faro de 2 × 2) con la puerta al este libre y algún objeto del kit del molino. Qué edificio va en cada bloque es propuesta de Klarihel. Ya no queda ninguna caja de edificio en el arco.
- El agua (canal `~` y el tramo de puente que pasa sobre él) se pinta en la capa guardada del suelo: rombos de 8 × 8 con origen fijo del mundo, recortados por la silueta del agua, y las orillas encima según la máscara de tierra (el puente no cuenta como tierra). Debajo va su color medio para tapar la costura entre sectores.
- Los reflejos van por cuadro, uno de tres con un reloj compartido, recortados al agua sin orilla, y se omiten con movimiento reducido.
- Los cuatro puentes salen de `enMapa.puentes` (calzan justo con las casillas `=`): tablero y umbrales a ras del suelo, baranda del fondo detrás de quien cruza y la del frente delante, atenuada si tapa a quien juega. No cambian el paso: `~` bloquea y `=` se camina.

## Consecuencias

- Primera carga: 31,4 KiB comprimido (antes 28,1); caminar a los 0,51 s en 4G lento.
- El kit total sube a 3,4 MiB en el servidor, pero cada vista pide solo lo que ve.
- Falta probar en un celular real y decidir si el pozo tendrá una acción.
