#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Convierte las capas de la base B (arte/base-b/capas/*.png) a WebP para el juego.

Las seis capas comparten lienzo de 330 × 685 px con los pies en (165, 640). Se guardan a
tamaño completo en public/sprites/base-b/ (WebP con pérdida, calidad 90, alfa sin pérdida):
unos 30 KiB las seis. Se piden después de que ya se puede caminar.

También imprime la caja visible de las seis capas juntas, que usa src/juego/avatar.ts para
saber dónde se toca a un personaje.

Uso: python3 herramientas/base-b/convertir.py RAIZ_DEL_REPO
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def main(raiz: Path):
    datos = json.loads((raiz / 'arte/base-b/avatar.json').read_text(encoding='utf-8'))
    destino = raiz / 'public/sprites/base-b'
    destino.mkdir(parents=True, exist_ok=True)
    caja = [10**9, 10**9, -1, -1]
    total = 0
    for nombre in datos['layers']:
        img = Image.open(raiz / f'arte/base-b/capas/{nombre}.png').convert('RGBA')
        assert list(img.size) == datos['size'], f'{nombre}: {img.size} != {datos["size"]}'
        alfa = np.array(img)[:, :, 3]
        ys, xs = np.nonzero(alfa > 20)
        caja = [min(caja[0], xs.min()), min(caja[1], ys.min()), max(caja[2], xs.max()), max(caja[3], ys.max())]
        salida = destino / f'{nombre}.webp'
        img.save(salida, 'WEBP', quality=90, method=6)
        total += salida.stat().st_size
    print(f'{len(datos["layers"])} capas, {total / 1024:.1f} KiB en {destino}')
    print(f'caja visible [x0, y0, x1, y1] = {[int(v) for v in caja]}')


if __name__ == '__main__':
    main(Path(sys.argv[1] if len(sys.argv) > 1 else '.'))
