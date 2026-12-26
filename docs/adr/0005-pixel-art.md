# 0005 · Aevora pasa a pixel art, empezando por la plaza

Fecha: 2026-12-26. Decisión de Ricardo: rehacer bien Aevora en pixel art, con ayuda de Arais para el concept art.

## Decisión

- Se conserva el núcleo (mapa del arco, escala de 76 × 76, anclas, rutas, movimiento, partida, guardado) y se rehace el dibujo.
- Propuesta de Klarihel, por confirmar: casilla de 24 × 12 px. El Viajero de la lámina 03 mide 33 px en su cuadrícula real; se respeta tal cual y casas, árboles y objetos bajan a tres cuartos de las metas del pedido. Contorno ciruela; luz de arriba a la izquierda.
- Personajes de proporción intermedia (maqueta C de la lámina 01, elegida por Ricardo). Esa maqueta es la referencia visual de todo el mundo.
- La muestra (`src/pixel/`) vive aparte. El arte actual no se quita hasta que Ricardo apruebe el nuevo.

## Consecuencias

- `herramientas/pixel/atlas.py` saca las piezas de las láminas de Arais (Aevora-Arte-C.zip, fuera del repo por su peso). Cambiar una lámina no cambia el nombre ni el apoyo de la pieza.
- El diseño de los personajes no se toca (observación de Ricardo del 26 dic). `rejilla.py` lee la lámina celda por celda; `viajero.py` y `gente.py` guardan esos píxeles, corregidos a ojo. Cabeza, cara, ropa y colores quedan intactos y solo se dibujan a mano piernas, brazos, bufanda y rebote. `src/pixel/andar.ts` ata cada cuadro a la distancia recorrida.
- El canal de entrada del molino está seco hasta abrir la compuerta, como dice la partida. Su trazado es propuesta de Klarihel.
- La losa sigue la cuadrícula de casillas, como en la lámina 02.
- El suelo no usa imágenes: se calcula por píxel y se guarda por cuadros. Pesa solo su código.
- Ricardo aprobó la caminata del Viajero (26 dic 2026). Nela, Galo y la piedra con cristales siguen la misma regla. La piedra mide 40 px en su cuadrícula real; como Arais la dibujó solo de frente, camina de lado. Sus paseos por la plaza son propuesta de Klarihel.
- Ricardo eligió seguir con el pueblo completo (26 dic 2026). La muestra cubre el bloque de 76 × 76 (88,228 a 163,303) y usa los paneles del juego (diario, folio, entrenamiento, «Cerca de aquí»), con otro marco y colores por variables. El arte en vivo no cambia.
- El puente de piedra de la lámina 10b mide 8 × 3 casillas; las otras filas del puente viejo vuelven a ser canal. Se cruza por la fila del medio y los pies suben con el tablero.
- La piedra con cristales es la rival del entrenamiento, en el claro del sendero. La colocación de casas y objetos es propuesta de Klarihel.
- Sin lámina de Arais: compuerta, mesa del molino y caja de servicio. La compuerta es un dibujo provisional; las otras dos usan sus cajas.
