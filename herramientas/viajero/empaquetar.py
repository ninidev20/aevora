#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Empaqueta las hojas que exporta Kinetra en una sola hoja pequeña para el juego.

Lee ORIGEN/viajero/{quieto,caminar,correr}.png y atlas.json (salida de generar.py de
ninidev20/essia-kinetra) y escribe:
  public/sprites/viajero.webp      hoja de 8 columnas × 24 filas (quieto, caminar, correr)
  src/juego/viajero.json           medidas, anclaje, ritmo y avance por fotograma

Uso: python3 empaquetar.py ORIGEN RAIZ_DEL_REPO
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ESTADOS = ('quieto', 'caminar', 'correr')
ORDEN = ('N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW')
# Ventana dentro de la celda de 256 px de Kinetra (el anclaje de los pies está en 128, 214).
X0, Y0, X1, Y1 = 66, 24, 190, 236
ESCALA = 0.5


def main(origen: Path, raiz: Path):
    carpeta = origen / 'viajero'
    atlas = json.loads((carpeta / 'atlas.json').read_text(encoding='utf-8'))
    ancho, alto = round((X1 - X0) * ESCALA), round((Y1 - Y0) * ESCALA)
    hoja = Image.new('RGBA', (ancho * 8, alto * 8 * len(ESTADOS)), (0, 0, 0, 0))
    datos = {
        'origen': 'Kinetra (ninidev20/essia-kinetra), generar.py con herramientas/viajero/rig.json',
        'celda': [ancho, alto],
        'ancla': [round((128 - X0) * ESCALA, 2), round((214 - Y0) * ESCALA, 2)],
        'escalaKinetra': ESCALA,
        'altoFigura': None,
        'orden': list(ORDEN),
        'estados': {}
    }
    arriba, abajo = 256, 0
    for e, estado in enumerate(ESTADOS):
        im = Image.open(carpeta / f'{estado}.png').convert('RGBA')
        a = np.array(im)
        a[a[:, :, 3] == 0] = 0  # sin color bajo lo transparente: comprime mucho mejor
        im = Image.fromarray(a)
        filas = {}
        for d in ORDEN:
            a = atlas['animaciones'][f'{estado}/{d}']
            fila = a['fila']
            for c in range(8):
                x, y, w, h = a['fotogramas'][c]['rect']
                celda = im.crop((x, y, x + w, y + h))
                caja = celda.getchannel('A').getbbox()
                if caja:
                    arriba, abajo = min(arriba, caja[1]), max(abajo, caja[3])
                assert caja and caja[0] >= X0 and caja[1] >= Y0 and caja[2] <= X1 and caja[3] <= Y1, (estado, d, c, caja)
                trozo = celda.crop((X0, Y0, X1, Y1)).resize((ancho, alto), Image.Resampling.LANCZOS)
                hoja.alpha_composite(trozo, (c * ancho, (e * 8 + ORDEN.index(d)) * alto))
            filas[d] = {
                'fila': e * 8 + ORDEN.index(d),
                # Avance por fotograma en píxeles de la celda de Kinetra (256 px).
                'avance': [round(v, 4) for v in a['avance_px']]
            }
            assert fila == ORDEN.index(d)
        datos['estados'][estado] = {'ms': atlas['animaciones'][f'{estado}/S']['ms'], 'direcciones': filas}
    datos['altoFigura'] = 214 - arriba  # de los pies a la coronilla, en px de Kinetra
    destino = raiz / 'public' / 'sprites'
    destino.mkdir(parents=True, exist_ok=True)
    # Colores planos: con 128 colores no se nota la diferencia y la hoja pesa la quinta parte.
    hoja = hoja.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA')
    hoja.save(destino / 'viajero.webp', 'WEBP', lossless=True, method=6)
    (raiz / 'src' / 'juego' / 'viajero.json').write_text(json.dumps(datos, ensure_ascii=False, indent='\t') + '\n', encoding='utf-8')
    print('Hoja', hoja.size, (destino / 'viajero.webp').stat().st_size, 'bytes')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
