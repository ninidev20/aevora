# Aevora

Mundo de fantasía open source de [NiniDev20](https://ninidev20.dev). Vivirá en **ninidev20.dev/aevora**.

Ribera es la primera zona 3D del arco 01. La entrada de desarrollo monta Svelte 5 y Three.js sobre WebGL 2. Cámara isométrica fija, estilo C · Suave, modelos y efectos hechos en código. El mapa compacto incluye 16 destinos. El mapa extenso del arco aún no se ha trasladado a 3D.

## En pausa (2026-12-28)

Ricardo dejó Aevora como «Próximamente». Mientras `EN_PAUSA` sea `true` en `vite.config.ts`, lo que se publica es la página de `pausa/`. El código, las ramas y las partidas guardadas en cada navegador siguen igual.

- **Volver a abrirla:** `EN_PAUSA = false` y fusionar a `main`. Cuando responda en vivo, cambiar su estado en la web (`src/lib/juegos.ts` de `ninidev20.dev`).
- **Trabajar en el juego mientras tanto:** `bun run dev`, o `bun run build:juego` para construirlo y medirlo.

## Recorrer Ribera

Usa WASD, flechas o toca el suelo. En **Ir a…** puedes elegir un destino. Detente en un aro y pulsa E o el botón del lugar. Hay tres atuendos, zoom, día y ocaso.

- Habla con Nela, escucha el patio o el corredor y revisa la baranda y la caja de servicio.
- Consulta a Galo y examina la pasarela para abrir la compuerta. Las aspas dependen de esa decisión.
- Prueba el horno, el folio de la mesa y el entrenamiento del sendero. El progreso se guarda por origen en `aevora.ribera3d.1`.

## Escena

`src/ribera/Ribera.svelte` monta y desmonta la escena y gestiona la interfaz. `escena.js` reutiliza las rutas, el folio y la partida del núcleo. `modelos.js` contiene la geometría de Ribera y `ambiente.js` anima la escena con el viajero quieto. La compilación excluye los antiguos sprites y no ofrece modo 2D.

Para revisar la animación deja la cámara quieta junto a Nela y comprueba el río, la fuente, los árboles y los gestos. Al ocaso aparecen luciérnagas. Acércate a la herbolaria para examinar el sombrero. Prueba también caminar detrás de una casa y recargar después de hornear.

## El pueblo del molino en 3D (rama de prueba)

El pueblo entero, replanteado para 3D: terraza al norte con cascada, molino al pie, plaza del cristal, huerto en una hondonada, muelle y tres puentes. Está aparte (`pueblo.html`, `src/pueblo3d/`) y no entra en la construcción del juego.

- `trazado.ts` decide alturas, agua, caminos, lugares y por dónde se camina. Usa las anclas, la partida y el guardado de siempre. El trazado es propuesta de Klarihel.
- `piezas.js` usa los modelos de Arais sin cambiarles el diseño y suma los que faltaban (rueda, horno, piedra con cristales, cerezo, manzano, cercas, muelle, bote y otros). `fundir` quita las caras que la cámara nunca ve.
- `terreno.js` arma el suelo, los cortes de piedra y las escaleras; `escena.js` dibuja con el acabado C · Suave; `vida.js` y `gente.js` mueven el agua, el aire, los vecinos y los animales.
- **La pelea del sendero** (opcional, tarjeta del arco): por turnos y casillas en el mismo mapa. `src/nucleo/pelea.ts` son solo reglas, sin azar ni reloj: recibe estado y orden, y devuelve el estado nuevo con la lista de sucesos. `pelea3d.js` los cuenta en la escena; `combate.ts` une toques, teclas, reloj y guardado (`3d.aevora.practica`). Arriba de `pelea.ts` dice qué decidió Ricardo y qué es propuesta por probar.
- Teclas por posición: W A S D o flechas mueven una casilla, 1 a 6 apuntan, Espacio pega o termina el turno, Q cubrirse, E pan, R poción, F ficha del rival, Esc suelta. Al terminar, la misma cruz escoge hacia dónde quedas y Espacio te deja de frente al rival.
- Daño: lo que pega menos lo que aguanta, y encima 15 % de lado o 30 % por la espalda. La altura no cuenta. La vida va siempre encima de cada quien.
- **La primera manada** (campo de flores): tortugas de musgo y polillas de hojas, diseños aprobados por Ricardo (2026-12-30). Las reglas aceptan varios por bando: `ESCUADRON` (6) y `ESCUADRON_JEFE` (12) son un solo valor en `src/nucleo/pelea-base.ts`, los turnos se intercalan, los cuerpos y las rocas tapan los tiros y salen más criaturas según cuántos entran. `rivales.ts` dice qué hace cada criatura. Se puede ganar con un solo personaje. Entrar con dos o tres propios es un adelanto para probar el escuadrón; Tab cambia de blanco.
- **De la fuente al claro** (`claro.ts`): la zona al este del barrio alto, con su propio minimapa y `pasos.ts` para practicar pasos entre las runas.
- `bun run dev` y abrir `/aevora/pueblo.html`. `bun run pagina` lo deja en un solo archivo (`salida/pueblo.html`). `pruebas/navegador/pueblo3d.mjs` lo recorre con dedos en Chrome (GitHub Actions).

## Desarrollo

Requiere Bun 1.4 o más nuevo (y Node 22 o más nuevo, que usa Vite).

```bash
bun install
bun run dev      # servidor local en /aevora/
bun test         # pruebas del núcleo y de las rutas del arco
bun run check    # tipos (tsc y svelte-check)
bun run build:juego  # el juego: genera .cloudflare/output y build/aevora/, y mide la primera carga
```

Las pruebas del núcleo incluyen los mapas históricos. Las específicas de Ribera verifican la animación en reposo y la geometría de la herbolaria. Sigue pendiente medir en hardware de gama baja.

## Publicación

Cloudflare Workers con Workers Builds (sin `deploy.yml`): comando de build `bun cf build`, comando de deploy `bunx cf deploy`. El plugin `@cloudflare/vite-plugin` deja la salida en `.cloudflare/output` y `vite.config.ts` pone los archivos bajo `aevora/`, la ruta que pide el navegador; también quedan en `build/aevora/`, así que `bunx cf deploy build` sirve igual. `cloudflare.config.ts` sirve el Worker solo en `ninidev20.dev/aevora` y `ninidev20.dev/aevora/*`.

## Licencia

[AGPL-3.0-or-later](LICENSE).
