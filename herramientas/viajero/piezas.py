#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Dibuja las piezas del Viajero, el personaje provisional de Aevora, para animarlo con Kinetra.

El dibujo es original y se hace solo con código (formas simples), así que queda bajo la misma
licencia que el repositorio. Genera las cinco vistas maestras (N, NE, E, SE, S) en lienzos de
320 × 460 px con la convención de piezas del humano de Kinetra: cuerpo con cabeza, bota, manga
y mano. Las coordenadas de las articulaciones están en rig.json, junto a este archivo.

Uso: python3 piezas.py DESTINO   (crea DESTINO/viajero/*.png y copia rig.json)
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
S = 4  # superusmuestreo para bordes suaves
W, H = 320, 460

TINTA = (28, 22, 30, 255)
PIEL = (240, 201, 160, 255)
PIEL_SOMBRA = (214, 168, 128, 255)
PELO = (74, 46, 36, 255)
PELO_LUZ = (112, 72, 50, 255)
CAPA = (61, 110, 143, 255)
CAPA_SOMBRA = (44, 84, 112, 255)
CAPA_LUZ = (88, 140, 172, 255)
TUNICA = (232, 220, 190, 255)
BUFANDA = (242, 193, 78, 255)
BUFANDA_SOMBRA = (205, 152, 52, 255)
BOTA = (122, 74, 46, 255)
BOTA_LUZ = (156, 102, 64, 255)
CINTO = (92, 60, 40, 255)
OJO = (28, 22, 30, 255)
MEJILLA = (232, 150, 130, 255)

LINEA = 4  # grosor del contorno, en píxeles del arte


def lienzo():
    im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def p(*xy):
    return [round(v * S) for v in xy]


def pts(lista):
    return [(round(x * S), round(y * S)) for x, y in lista]


def forma(d, lista, relleno, linea=LINEA):
    d.polygon(pts(lista), fill=relleno, outline=TINTA, width=round(linea * S))


def elipse(d, cx, cy, rx, ry, relleno, linea=LINEA):
    d.ellipse(p(cx - rx, cy - ry, cx + rx, cy + ry), fill=relleno, outline=TINTA if linea else None, width=round(linea * S) if linea else 0)


def guardar(im, ruta):
    im = im.resize((W, H), Image.Resampling.LANCZOS)
    # Kinetra exige transparencia real alrededor de la pieza.
    a = im.getchannel('A').point(lambda v: 0 if v < 6 else v)
    im.putalpha(a)
    im.save(ruta)


# --- Cuerpo y cabeza por vista ---------------------------------------------------------------
# Convenciones del rig: cintura en y≈254, hombros en y≈190–215, cadera en y=286 y suelo en
# y≈430. La capa cubre la cadera para tapar el arranque de las piernas.


def capa_frente(d, cx, ancho_hombro, ancho_borde, abierta, desvio=0.0):
    """Capa vista de frente o de espaldas, con un leve vuelo hacia abajo."""
    forma(d, [
        (cx - ancho_hombro, 196), (cx + ancho_hombro, 196),
        (cx + ancho_borde + desvio, 318), (cx + ancho_borde * 0.4 + desvio, 330),
        (cx - ancho_borde * 0.4 + desvio, 330), (cx - ancho_borde + desvio, 318)
    ], CAPA)
    # Sombra lateral para dar volumen.
    d.polygon(pts([(cx + ancho_hombro - 10, 200), (cx + ancho_hombro - 2, 200), (cx + ancho_borde + desvio - 4, 316), (cx + ancho_borde + desvio - 18, 322)]), fill=CAPA_SOMBRA)
    if abierta:
        forma(d, [(cx - 14 + desvio * 0.3, 206), (cx + 14 + desvio * 0.3, 206), (cx + 18 + desvio, 326), (cx - 18 + desvio, 326)], TUNICA, 3)
        d.rectangle(p(cx - 19 + desvio * 0.6, 262, cx + 19 + desvio * 0.6, 272), fill=CINTO)


def bufanda(d, cx, ancho, cola=None):
    forma(d, [(cx - ancho, 184), (cx + ancho, 184), (cx + ancho + 4, 204), (cx - ancho - 4, 204)], BUFANDA)
    d.line(p(cx - ancho + 4, 196, cx + ancho - 4, 196), fill=BUFANDA_SOMBRA, width=3 * S)
    if cola:
        x, lado = cola
        forma(d, [(x, 200), (x + 16 * lado, 200), (x + 20 * lado, 246), (x + 6 * lado, 242)], BUFANDA)


def cabeza(d, cx, cy, vista):
    r = 66
    # Pelo de atrás (volumen), luego la cara y el flequillo.
    if vista == 'N':
        elipse(d, cx, cy, r, r - 2, PELO)
        d.chord(p(cx - r + 10, cy - r + 8, cx + r - 10, cy + r - 30), 200, 340, fill=PELO_LUZ)
        for dx in (-30, 0, 30):
            forma(d, [(cx + dx - 14, cy + 50), (cx + dx + 14, cy + 50), (cx + dx, cy + 70)], PELO, 3)
        return
    elipse(d, cx, cy, r, r - 2, PIEL)
    if vista == 'S':
        d.chord(p(cx - r, cy - r, cx + r, cy + r - 8), 180, 360, fill=PELO, outline=TINTA, width=LINEA * S)
        for dx in (-44, -16, 14, 42):
            forma(d, [(cx + dx - 18, cy - 6), (cx + dx + 16, cy - 8), (cx + dx + 2, cy + 18)], PELO, 0)
        d.chord(p(cx - r + 14, cy - r + 8, cx + r - 30, cy + 10), 200, 300, fill=PELO_LUZ)
        for ex in (-24, 24):
            elipse(d, cx + ex, cy + 24, 6, 9, OJO, 0)
            elipse(d, cx + ex + 2, cy + 20, 2, 3, (255, 255, 255, 255), 0)
            elipse(d, cx + ex * 1.45, cy + 40, 9, 5, MEJILLA, 0)
        d.arc(p(cx - 8, cy + 36, cx + 8, cy + 48), 20, 160, fill=TINTA, width=3 * S)
    elif vista == 'SE':
        d.chord(p(cx - r, cy - r, cx + r, cy + r - 8), 170, 350, fill=PELO, outline=TINTA, width=LINEA * S)
        elipse(d, cx - r + 18, cy + 6, 22, 34, PELO, 0)
        for dx in (-20, 6, 34):
            forma(d, [(cx + dx - 16, cy - 8), (cx + dx + 18, cy - 10), (cx + dx + 8, cy + 16)], PELO, 0)
        d.chord(p(cx - r + 20, cy - r + 8, cx + r - 26, cy + 8), 210, 300, fill=PELO_LUZ)
        for ex, ry in ((-2, 9), (34, 8)):
            elipse(d, cx + ex, cy + 24, 5.5, ry, OJO, 0)
            elipse(d, cx + ex + 2, cy + 20, 2, 3, (255, 255, 255, 255), 0)
        elipse(d, cx + 48, cy + 40, 8, 5, MEJILLA, 0)
        elipse(d, cx - 12, cy + 42, 8, 5, MEJILLA, 0)
        d.arc(p(cx + 10, cy + 38, cx + 24, cy + 48), 20, 160, fill=TINTA, width=3 * S)
        # oreja
        elipse(d, cx - 34, cy + 20, 9, 13, PIEL_SOMBRA, 3)
    elif vista == 'E':
        d.chord(p(cx - r, cy - r, cx + r, cy + r - 6), 150, 340, fill=PELO, outline=TINTA, width=LINEA * S)
        elipse(d, cx - 22, cy + 6, 44, 50, PELO, 0)
        d.chord(p(cx - r + 6, cy - r + 6, cx + r - 30, cy + 4), 200, 290, fill=PELO_LUZ)
        forma(d, [(cx + 20, cy - 10), (cx + 58, cy - 12), (cx + 46, cy + 10)], PELO, 0)
        elipse(d, cx + 40, cy + 24, 5, 8.5, OJO, 0)
        elipse(d, cx + 41, cy + 20, 1.8, 2.6, (255, 255, 255, 255), 0)
        elipse(d, cx + 44, cy + 40, 8, 5, MEJILLA, 0)
        elipse(d, cx - 4, cy + 18, 10, 14, PIEL_SOMBRA, 3)  # oreja
        forma(d, [(cx + r - 4, cy + 22), (cx + r + 6, cy + 32), (cx + r - 4, cy + 36)], PIEL, 0)  # nariz
    elif vista == 'NE':
        elipse(d, cx, cy, r, r - 2, PELO)
        # Solo asoma la mejilla derecha y la oreja.
        d.chord(p(cx + 10, cy - 20, cx + r + 2, cy + r - 4), 290, 80, fill=PIEL)
        elipse(d, cx + 34, cy + 22, 9, 13, PIEL_SOMBRA, 3)
        d.chord(p(cx - r + 10, cy - r + 8, cx + r - 20, cy + 10), 200, 320, fill=PELO_LUZ)
        for dx in (-34, -6):
            forma(d, [(cx + dx - 14, cy + 48), (cx + dx + 14, cy + 48), (cx + dx, cy + 68)], PELO, 3)


def cuerpo(vista):
    im, d = lienzo()
    if vista == 'S':
        capa_frente(d, 160, 54, 66, True)
        bufanda(d, 160, 40, (176, 1))
        cabeza(d, 160, 118, 'S')
    elif vista == 'N':
        capa_frente(d, 160, 54, 68, False)
        # Capucha caída sobre la espalda.
        forma(d, [(118, 196), (202, 196), (190, 238), (160, 252), (130, 238)], CAPA_LUZ)
        bufanda(d, 160, 40)
        cabeza(d, 160, 122, 'N')
    elif vista == 'SE':
        capa_frente(d, 166, 50, 62, True, 8)
        bufanda(d, 166, 38, (180, 1))
        cabeza(d, 168, 116, 'SE')
    elif vista == 'E':
        forma(d, [(132, 196), (186, 196), (206, 318), (190, 332), (118, 332), (108, 318)], CAPA)
        d.polygon(pts([(118, 206), (134, 206), (122, 326), (112, 318)]), fill=CAPA_SOMBRA)
        forma(d, [(170, 210), (190, 210), (202, 322), (184, 326)], TUNICA, 3)
        d.rectangle(p(150, 262, 200, 272), fill=CINTO)
        bufanda(d, 160, 32, (128, -1))
        cabeza(d, 160, 118, 'E')
    elif vista == 'NE':
        capa_frente(d, 156, 52, 64, False, -6)
        forma(d, [(116, 196), (196, 196), (184, 236), (154, 250), (126, 236)], CAPA_LUZ)
        bufanda(d, 158, 38)
        cabeza(d, 156, 120, 'NE')
    return im


def bota(vista):
    im, d = lienzo()
    # La suela queda sobre el punto «suela» del rig; la caña llega hasta «cania».
    sx, sy, cy = {'S': (124, 429, 357), 'N': (125, 436, 366), 'E': (153, 431, 365), 'NE': (181, 433, 370), 'SE': (128, 430, 355)}[vista]
    if vista in ('S', 'N'):
        forma(d, [(sx - 20, cy - 4), (sx + 20, cy - 4), (sx + 22, sy - 14), (sx + 26, sy), (sx - 26, sy), (sx - 22, sy - 14)], BOTA)
        forma(d, [(sx - 22, cy - 8), (sx + 22, cy - 8), (sx + 22, cy + 8), (sx - 22, cy + 8)], BOTA_LUZ, 3)
    else:
        punta = {'E': 1, 'SE': 1, 'NE': 1}[vista]
        largo = {'E': 40, 'SE': 26, 'NE': 30}[vista]
        forma(d, [(sx - 18, cy - 4), (sx + 18, cy - 4), (sx + 20, sy - 18), (sx + 18 + largo * punta * 0.5, sy - 16), (sx + 20 + largo * punta * 0.6, sy), (sx - 22, sy)], BOTA)
        forma(d, [(sx - 20, cy - 8), (sx + 20, cy - 8), (sx + 20, cy + 8), (sx - 20, cy + 8)], BOTA_LUZ, 3)
    return im


def manga():
    im, d = lienzo()
    # De la raíz (148, 214) hacia el codo (145, 251) y un puño que tapa la unión con la mano.
    forma(d, [(132, 196), (164, 196), (166, 262), (128, 262)], CAPA)
    d.polygon(pts([(154, 200), (162, 200), (164, 258), (152, 258)]), fill=CAPA_SOMBRA)
    forma(d, [(126, 254), (168, 254), (166, 270), (128, 270)], CAPA_LUZ, 3)
    return im


def mano():
    im, d = lienzo()
    # Antebrazo desde (154, 252) y mano redonda al final.
    forma(d, [(142, 240), (166, 240), (166, 296), (142, 296)], TUNICA, 3)
    elipse(d, 154, 306, 15, 16, PIEL)
    return im


def main(destino: Path):
    sal = destino / 'viajero'
    sal.mkdir(parents=True, exist_ok=True)
    for v in ('N', 'NE', 'E', 'SE', 'S'):
        guardar(cuerpo(v), sal / f'{v}-cuerpo.png')
        guardar(bota(v), sal / f'{v}-bota.png')
    guardar(manga(), sal / 'manga.png')
    guardar(mano(), sal / 'mano.png')
    shutil.copy(AQUI / 'rig.json', sal / 'rig.json')
    print('Piezas del Viajero en', sal)


if __name__ == '__main__':
    main(Path(sys.argv[1] if len(sys.argv) > 1 else 'piezas'))
