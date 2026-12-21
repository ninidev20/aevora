# Aevora · De la fuente al claro
**Klarihel**, abre visor.html tras descomprimir. Avanza con las flechas y activa Casillas. El rojo indica bloqueo y el turquesa delimita el claro. El visor muestra un recorrido fijo con B estático. Usa mapa.json como fuente para el juego. El visor lleva una copia incrustada para funcionar sin servidor.

## Dirección aprobada por Ricardo
Mundo isométrico continuo, sin cubos visibles. Desniveles con escaleras entre bordes naturales de roca, piedra y vegetación. La plaza y el campo de referencias/ fijan el ambiente. Mantén el centro despejado y concentra detalles en las orillas. Piedra clara, madera miel, tejas azules y flores cálidas. Repite el turquesa en la fuente, el arroyo y las runas para guiar la mirada. Usa a B a escala de los aldeanos. Conserva la animación actual hasta tener las poses de B.

## Propuesta de montaje para ninidev20/aevora
1. Conserva el motor, controles y cámara existentes. Crea una zona de prueba reversible. En arte/ cada WebP es independiente. assets indica ruta, ancho sugerido en píxeles lógicos y ancla normalizada. Ajusta las bases mirando los pies del personaje. B/ incluye su visor, piezas y ancla original.
2. Plano de 30 × 17 con origen cero. Proyecta u = 40(x − y), v = 20(x + y) − 64z. Las alturas son niveles. Interpola al andar. cells determina el movimiento cardinal por walk. Evita atajos diagonales por las esquinas. door es el punto de interacción frente a la casa. arena contiene límites inclusivos [xMin,yMin,xMax,yMax]. route es una prueba de navegación.
3. Dibuja suelo continuo, luego detalles, escaleras y puente. Ordena props y actores por la base de apoyo. Atenúa copas y tejados que oculten al jugador. Mantén ocultas las casillas en exploración. Superpón alcance y obstáculos durante el combate. Los parches de terreno son decorativos, sin garantía de repetición perfecta. Mezcla sus bordes y evita repetir flores en cada casilla.
4. Precarga únicamente lo visible y difiere el campo. Excluye referencias, visores y originales de la descarga inicial. Mide KB y tiempo hasta caminar con caché fría en móvil.
5. Comprueba ida y vuelta desde (5,8) hasta (23,8). Debe bajar por (11–13,8), cruzar en (16,8) y bloquear el resto del agua. Prueba rodear la fuente, llegar a la puerta y mostrar el área de combate. Revisa solapes a 320, 360 y 390 px.

## Alcance
Las piezas son reinterpretaciones nuevas de las ilustraciones. Los tamaños, huellas y posiciones son de prueba. Faltan integración, ajuste fino de colisiones y transiciones, animaciones ambientales, NPC y poses de movimiento. El zorro de las ilustraciones queda como referencia. No uses los fondos completos como superficies transitables.
