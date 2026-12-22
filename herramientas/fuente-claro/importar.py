#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Importa la zona de prueba «De la fuente al claro» del paquete de Arais.

Lee arte/fuente-claro/mapa.json y arte/fuente-claro/originales/*.webp (primer paquete) y
arte/fuente-claro/plaza/ (segundo paquete: plano.json, piezas.json y arte/*.webp) y escribe:
  datos/fuente-claro.json             el plano en filas (terreno, altura, paso), piezas y puntos
  public/sprites/fuente-claro/*.webp  cada pieza reducida a lo que se ve en pantalla

Las piezas originales miden 512 px. En pantalla una pieza de `width` px lógicos (casillas de 80 px)
se dibuja a 0,8 × zoom × densidad, así que basta con 1,7 × width px (zoom 1 en pantallas 2x, la vista inicial en celular es 0,75).
La proporción, y con ella el ancla normalizada, no cambia. Las piezas que la plaza nueva agranda
(casa, forja, fuente, puesto, árboles) se reducen según su ancho nuevo. Las 16 piezas de la plaza
se copian tal cual (ya vienen a su tamaño y conservan sus credenciales de contenido C2PA).

Uso: python3 herramientas/fuente-claro/importar.py RAIZ_DEL_REPO
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

TERRENO = {'plaza': '+', 'prado': '.', 'rio': '~', 'puente': '=', 'escalera': 'e'}
FACTOR = 1.7
CALIDAD = 70
# El fondo de las piezas no es transparente del todo (alfa 1-15): sobre el fondo oscuro se ven
# rectángulos. Lo que queda por debajo de UMBRAL pasa a 0 y el resto se reescala.
UMBRAL = 20


def limpiar_alfa(img: Image.Image) -> Image.Image:
    a = np.asarray(img).copy()
    alfa = a[:, :, 3].astype(np.float32)
    alfa = np.clip((alfa - UMBRAL) * 255 / (255 - UMBRAL), 0, 255)
    a[:, :, 3] = alfa.round().astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def main(raiz: Path):
    origen = raiz / 'arte/fuente-claro'
    m = json.loads((origen / 'mapa.json').read_text(encoding='utf-8'))
    ancho = max(c['x'] for c in m['cells']) + 1
    alto = max(c['y'] for c in m['cells']) + 1
    celda = {(c['x'], c['y']): c for c in m['cells']}
    assert len(celda) == ancho * alto, 'faltan casillas'
    terreno, altura, paso = [], [], []
    for y in range(alto):
        fila = [celda[(x, y)] for x in range(ancho)]
        terreno.append(''.join(TERRENO[c['t']] for c in fila))
        for c in fila:
            assert abs(c['z'] * 4 - round(c['z'] * 4)) < 1e-9, f'altura fuera de cuartos: {c}'
        altura.append(''.join(str(round(c['z'] * 4)) for c in fila))
        paso.append(''.join('.' if c['walk'] else '#' for c in fila))

    destino = raiz / 'public/sprites/fuente-claro'
    destino.mkdir(parents=True, exist_ok=True)
    plaza = origen / 'plaza'
    plano = json.loads((plaza / 'plano.json').read_text(encoding='utf-8'))
    # Ancho en px lógicos de Arais (casillas de 80) que pide la plaza nueva para cada pieza.
    ancho_nuevo = {k: v[0] / 0.8 for k, v in plano['escala'].items()}
    piezas = {}
    total = 0
    for nombre, a in m['assets'].items():
        img = limpiar_alfa(Image.open(origen / 'originales' / Path(a['file']).name).convert('RGBA'))
        w = min(img.width, math.ceil(max(a['width'], ancho_nuevo.get(nombre, 0)) * FACTOR))
        h = round(img.height * w / img.width)
        if w < img.width:
            img = img.resize((w, h), Image.LANCZOS)
        salida = destino / f'{nombre}.webp'
        img.save(salida, 'WEBP', quality=CALIDAD, method=6)
        total += salida.stat().st_size
        # Caja de lo bien visible (alfa > 64), normalizada: para saber si la pieza tapa al personaje.
        ys, xs = np.nonzero(np.asarray(img)[:, :, 3] > 64)
        caja = [round(xs.min() / img.width, 3), round(ys.min() / img.height, 3), round((xs.max() + 1) / img.width, 3), round((ys.max() + 1) / img.height, 3)]
        piezas[nombre] = {'archivo': f'{nombre}.webp', 'ancho': a['width'], 'ancla': a['anchor'], 'caja': caja, 'kib': round(salida.stat().st_size / 1024, 1)}

    for nombre, a in json.loads((plaza / 'piezas.json').read_text(encoding='utf-8')).items():
        salida = destino / a['archivo']
        salida.write_bytes((plaza / 'arte' / a['archivo']).read_bytes())
        total += salida.stat().st_size
        assert nombre not in piezas, nombre
        piezas[nombre] = {**a, 'kib': round(salida.stat().st_size / 1024, 1)}

    datos = {
        'formato': 'aevora.zona.v1',
        'nombre': 'De la fuente al claro',
        'origen': 'Paquete «Aevora-Mapa-Klarihel» de Arais (arte/fuente-claro/)',
        'dimensiones': [ancho, alto],
        'casilla': m['tile'],
        'subida': m['rise'],
        'terreno': terreno,
        'altura': altura,
        'paso': paso,
        'piezas': piezas,
        'props': [[p['id'], p['x'], p['y']] for p in m['props']],
        'ruta': m['route'],
        'puerta': m['door'],
        'claro': m['arena'],
        # Plaza de Arais (segundo paquete): solo dibujo. No cambia paso, ruta, altura ni props.
        'plaza': plano
    }
    (raiz / 'datos/fuente-claro.json').write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{ancho} × {alto} casillas, {len(m["props"])} props, {len(piezas)} piezas: {total / 1024:.0f} KiB en {destino}')
    for n in sorted(ancho_nuevo):
        if n in piezas:
            print(f'  {n}: {piezas[n]["kib"]} KiB')


if __name__ == '__main__':
    main(Path(sys.argv[1] if len(sys.argv) > 1 else '.'))
