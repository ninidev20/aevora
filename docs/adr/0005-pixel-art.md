# 0005 · Aevora pasa a pixel art, empezando por la plaza

Fecha: 2026-12-26. Decisión de Ricardo: rehacer bien Aevora en pixel art, con ayuda de Arais para el concept art.

## Decisión

- Se conserva el núcleo (mapa del arco, escala de 76 × 76, anclas, rutas, movimiento, partida, guardado) y se rehace el dibujo.
- Propuesta de Klarihel, por confirmar: casilla de 32 × 16 px, la mitad exacta de la actual, para que huellas y apoyos sigan valiendo; persona de 46 px; casas de 120 px; contorno ciruela; luz de arriba a la izquierda.
- La proporción de los personajes se decide con la primera lámina de Arais (redondeada, estilizada o intermedia).
- La muestra (`src/pixel/`) vive aparte. El arte actual no se quita hasta que Ricardo apruebe el nuevo.

## Consecuencias

- Las piezas de `src/pixel/atlas.png` son provisionales: el arte que ya había, pasado a píxeles. Al llegar las láminas cambia la fuente de cada pieza, no su nombre ni su apoyo.
- El suelo no usa imágenes: se calcula por píxel y se guarda por cuadros. Pesa solo su código.
