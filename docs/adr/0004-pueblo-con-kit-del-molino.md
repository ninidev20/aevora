# 0004 · El pueblo del molino montado con el kit de Arais

Fecha: 2026-12-22. Paquete «Aevora-Molino-Kit» de Arais, mandado por Ricardo tras pedir un kit modular para el pueblo de 76 × 76.

## Decisión

- Las piezas traen su propia huella (casas de 3 × 3, molino de 4 × 3, panadería con horno de 3 × 5). Las huellas viejas del pueblo ampliado (bloques de unos 10 × 10) se liberan y bloquea solo lo que se dibuja (`src/nucleo/pueblo.ts`, tipo de huella `K`). El resto del arco no cambia.
- La colocación es propuesta de Klarihel: cada edificio del plano queda en su bloque y junto a sus anclas (Nela al pie del molino, el horno justo al norte de su ancla, la casa B en su sitio), más tres casas nuevas, calle, plaza, muros del pueblo en piezas y obstáculos alrededor del claro de entrenamiento, dejando libre el duelo.
- El pozo sigue siendo una caja de 2 × 2: el kit no trae pozo.
- Suelo: pasto, tierra y piedra del kit, en rombos de 8 × 8 donde es parejo y de 1 × 1 con bordes donde termina, pintados por sectores de 16 × 16 en una capa guardada (`src/juego/suelo.ts`). El agua y el puente siguen planos.
- Carga: el kit (2,3 MiB en total) no va en la primera carga. Las piezas se piden cuando ya se puede caminar y llegó la interfaz, y solo las de lo que entra en pantalla. Mientras llegan se ve el suelo plano y la huella como sombra.
- La rueda del molino gira cuando el agua volvió (la misma señal del diario que la compuerta). Nela y Galo usan sus figuras del kit, a la escala de la base B, mirando hacia quien juega.

## Consecuencias

- Pruebas nuevas (`pruebas/pueblo.test.ts`): nada se pisa, todo sobre tierra firme, anclas libres y alcanzables, puertas a un lado libre, horno y Nela junto a su edificio.
- Faltan piezas para el pozo, el puente, el agua y los edificios de fuera del pueblo (mercado, biblioteca, faro, aldea), que siguen en cajas.
