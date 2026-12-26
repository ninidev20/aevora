# 0005 · Aevora pasa a pixel art, empezando por la plaza

Fecha: 2026-12-26. Decisión de Ricardo: rehacer bien Aevora en pixel art, con ayuda de Arais para el concept art.

## Decisión

- Se conserva el núcleo (mapa del arco, escala de 76 × 76, anclas, rutas, movimiento, partida, guardado) y se rehace el dibujo.
- Propuesta de Klarihel, por confirmar: casilla de 32 × 16 px, la mitad exacta de la actual, para que huellas y apoyos sigan valiendo; persona de 46 px; casas de 120 px; contorno ciruela; luz de arriba a la izquierda.
- Personajes de proporción intermedia (maqueta C de la lámina 01, elegida por Ricardo). Esa maqueta es la referencia visual de todo el mundo.
- La muestra (`src/pixel/`) vive aparte. El arte actual no se quita hasta que Ricardo apruebe el nuevo.

## Consecuencias

- `herramientas/pixel/atlas.py` saca las piezas de las láminas de Arais (Aevora-Arte-C.zip, fuera del repo por su peso). Cambiar una lámina no cambia el nombre ni el apoyo de la pieza.
- Las láminas traen personajes quietos en cinco vistas. Caminar y correr se arman por código moviendo piernas, manos y bufanda; las otras tres vistas son reflejos.
- La losa sigue la cuadrícula de casillas, como en la lámina 02.
- El suelo no usa imágenes: se calcula por píxel y se guarda por cuadros. Pesa solo su código.
