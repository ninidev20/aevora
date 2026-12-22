# 0002 · Primera sesión jugable: núcleo sin pantalla, interfaz Svelte cargada después

Fecha: 2026-12-22 · Estado: Svelte en la interfaz lo decidió Ricardo (fase 3); el resto es propuesta de Klarihel

## Contexto

El paquete «Aevora-Primera-Jugable» de Arais pide horno, investigación, folio y un entrenamiento táctico en el mapa real, con diario, guardado local e interacción por proximidad. La regla de NiniDev20 pide que se pueda jugar al instante.

## Decisión

- Las reglas (`partida.ts`, `folio.ts`) y el guardado viven en `src/nucleo/`, sin DOM; `src/juego/sesion.ts` las une al caminante y es lo único que ve la interfaz.
- El mapa y el personaje siguen en canvas. La interfaz (tarjeta de acciones, diario, folio, barra del sendero) es Svelte 5 y se pide con `import()` después del primer cuadro: se camina con el mismo peso de antes más unos 6 KiB, y la interfaz llega después (unos 22 KiB comprimidos). El folio es otro trozo que se pide al abrirlo.
- Una acción solo aparece con el personaje quieto sobre la casilla exacta del ancla. Es la regla más simple que cumple «nunca por destino futuro ni a través de paredes».
- El entrenamiento del sendero se ve en las casillas del mapa (rival, alcance, golpe anunciado), no en una pantalla aparte, como pide el género de RPG táctico por turnos.

## Consecuencias

- Si el trozo de la interfaz no llega, se sigue caminando y se reintenta dos veces.
- Las banderas de la demo no marcan misiones oficiales del arco.
