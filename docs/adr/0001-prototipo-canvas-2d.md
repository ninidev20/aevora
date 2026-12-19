# 0001 · Prototipo del arco 01 en canvas 2D, sin motor

Fecha: 2026-12-18 · Estado: propuesta de Klarihel, pendiente de que Ricardo la confirme

## Contexto

La guía de Arais pide validar primero terreno y movimiento con colores provisionales y cajas simples. La regla de NiniDev20 pide que todo cargue al instante.

## Decisión

- Canvas 2D y TypeScript con Vite, sin motor de juego. Carga en unos 10 KiB comprimidos y se puede probar en cualquier navegador.
- El núcleo (`src/nucleo/`) no depende del dibujo, así que cambiar luego a WebGL o a un motor no toca rutas ni colisión.
- El personaje no usa física libre: avanza sobre una ruta ya validada con el radio de su cuerpo. Así no puede atravesar agua ni muros por inercia, y la sensación se ajusta con aceleración, frenada y giro (`AJUSTES` en `movimiento.ts`).

## Qué queda fuera del repositorio

Las notas solo de diseño del paquete de Arais y su atlas de dirección no se publican, porque adelantan la historia. En la demo solo llevan nombre los lugares ya conocidos.
