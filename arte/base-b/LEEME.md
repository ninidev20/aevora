# Base B

Base de personaje de Arais para Aevora (opción B de su hoja de opciones): traje azul y cabeza sin pelo, en vista estática de tres cuartos. Seis capas transparentes que comparten un lienzo de 330 × 685 px; los pies van en (165, 640). Izquierda y derecha corresponden a quien mira.

- `avatar.json`: orden de dibujo de las capas y las doce ranuras de equipo.
- `capas/`: los PNG originales. El juego usa la copia en WebP de `public/sprites/base-b/` (se regenera con `python3 herramientas/base-b/convertir.py .`).

Los cortes tienen bordes de recorte y faltan las superficies ocultas de las articulaciones: antes de rotar piezas hay que completar los solapes y definir los pivotes.
