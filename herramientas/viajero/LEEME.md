# El Viajero

Personaje provisional de Aevora, animado con [Kinetra](https://github.com/ninidev20/essia-kinetra). Las piezas son formas dibujadas con código en `piezas.py`, así que el dibujo es original y queda bajo la licencia del repositorio (AGPL-3.0-or-later). `rig.json` marca las articulaciones sobre esas piezas con la convención del humano de Kinetra.

## Regenerar la hoja

Requiere Python 3.12 con NumPy y Pillow, y una copia de `ninidev20/essia-kinetra`.

```sh
python3 herramientas/viajero/piezas.py /tmp/viajero                 # piezas y rig
python3 RUTA/essia-kinetra/generar.py --recursos /tmp/viajero --actor viajero --destino /tmp/viajero-salida
python3 RUTA/essia-kinetra/comprobar.py --destino /tmp/viajero-salida # validación de Kinetra
python3 herramientas/viajero/empaquetar.py /tmp/viajero-salida .      # public/sprites y src/juego
```

`empaquetar.py` recorta cada celda de 256 px alrededor de la figura, la reduce a la mitad y deja 128 colores (WebP sin pérdida, unos 160 KiB). Filas: reposo, caminar y correr, cada una en el orden N, NE, E, SE, S, SW, W, NW de Kinetra.
