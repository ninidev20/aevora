"""Piezas PROVISIONALES en pixel art para la muestra de la plaza (src/pixel/).

Toma el arte que ya existe (kits de Arais y la hoja del Viajero) y lo pasa a píxeles de verdad: cada
celda de la rejilla toma el color que manda en ella, con paleta corta y contorno ciruela. Cuando
lleguen las láminas nuevas de Arais se cambia la fuente de cada pieza, no su nombre ni su apoyo.

    python3 herramientas/pixel/atlas.py [CARPETA_RIBERA]

Escribe src/pixel/atlas.png y src/pixel/atlas.json. Requiere Pillow y numpy.
La escala es la mitad exacta de la del juego: casilla de 32 × 16 en vez de 64 × 32.
"""
import json
import math
import os
import sys
import numpy as np
from PIL import Image, ImageEnhance

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
KIT = json.load(open(os.path.join(RAIZ, 'datos/molino-kit.json')))
P, M = KIT['piezas'], KIT['montajes']
R_KIT = os.path.join(RAIZ, 'public/sprites/molino/')
R_ZONA = os.path.join(RAIZ, 'public/sprites/fuente-claro/')
R_RIB = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/aevora/ribera-kit'
TINTA = (58, 34, 52)
ESC = 4  # px de trabajo por px de zoom 1; cada píxel final son 2 px de zoom 1.
PASO = ESC * 2


def montar(ids, angulo=None):
    """Compone un montaje o una pieza a ESC px por px de zoom 1. Devuelve (imagen, apoyo)."""
    W = 760 * ESC
    im = Image.new('RGBA', (W, W))
    ox, oy = 380 * ESC, 500 * ESC
    for id, dx, dy, giro in ids:
        p = P[id]
        s = Image.open(R_KIT + p['archivo']).convert('RGBA')
        if giro:
            m0, m1, m2, m3 = p['matriz']
            px, py = p.get('pivote', p['apoyo'])
            k = s.width / p['ancho']
            ca, sa = math.cos(angulo or 0), math.sin(angulo or 0)
            a, b = ESC * (m0 * ca + m2 * sa) / k, ESC * (m1 * ca + m3 * sa) / k
            c, d = ESC * (-m0 * sa + m2 * ca) / k, ESC * (-m1 * sa + m3 * ca) / k
            e, f = ox + ESC * dx - (a * px + c * py) * k, oy + ESC * dy - (b * px + d * py) * k
            D = a * d - b * c
            im.alpha_composite(s.transform((W, W), Image.Transform.AFFINE, (d / D, -c / D, (c * f - d * e) / D, -b / D, a / D, (b * e - a * f) / D), Image.Resampling.BICUBIC))
        else:
            s = s.resize((round(p['ancho'] * ESC), round(p['alto'] * ESC)), Image.Resampling.LANCZOS)
            im.alpha_composite(s, (round(ox + (dx - p['apoyo'][0]) * ESC), round(oy + (dy - p['apoyo'][1]) * ESC)))
    b = im.getbbox()
    return im.crop(b), (ox - b[0], oy - b[1])


def capas(id, sin_giro=False, solo_giro=False):
    if id not in M:
        return [(id, 0, 0, False)]
    return [(c['id'], *c['desplazamiento'], bool(c.get('giro'))) for c in M[id]['capas'] if not (sin_giro and c.get('giro')) and not (solo_giro and not c.get('giro'))]


def suelta(ruta, ancho, ax, ay):
    """Imagen suelta que en el juego mide `ancho` px finales, con apoyo en la fracción (ax, ay)."""
    s = Image.open(ruta).convert('RGBA')
    k = ancho * PASO / s.width
    s = s.resize((round(s.width * k), round(s.height * k)), Image.Resampling.LANCZOS)
    return s, (s.width * ax, s.height * ay)


def pixelar(im, ap, paso=PASO, colores=20, contorno=True, sat=1.05, cont=1.05, oscuro=0.45, limpiar=True):
    ax, ay = ap
    W, H = im.size
    x0, y0 = ax - math.ceil(ax / paso) * paso, ay - math.ceil(ay / paso) * paso
    w, h = math.ceil((W - x0) / paso), math.ceil((H - y0) / paso)
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(sat)).enhance(cont)
    a, al = np.asarray(rgb).astype(float), np.asarray(im)[:, :, 3] / 255
    ok = al > 0.5
    q = Image.fromarray(a[ok].astype('uint8').reshape(-1, 1, 3)).quantize(colores, method=Image.Quantize.MEDIANCUT, kmeans=3)
    pal = np.array(q.getpalette()[: colores * 3]).reshape(-1, 3).astype(float)
    n = len(pal)
    ys, xs = np.nonzero(ok)
    ind = np.concatenate([((a[ys[i : i + 200000], xs[i : i + 200000]][:, None] - pal[None]) ** 2).sum(2).argmin(1) for i in range(0, len(ys), 200000)])
    celda = (np.floor((ys - y0) / paso).astype(int)) * w + np.floor((xs - x0) / paso).astype(int)
    cuenta = np.bincount(celda * n + ind, minlength=w * h * n).reshape(h * w, n).astype(float)
    total = cuenta.sum(1)
    luz = pal @ [0.3, 0.59, 0.11]
    osc = luz < 62
    parte = cuenta[:, osc].sum(1) / np.maximum(total, 1)
    v = cuenta.copy()
    v[np.ix_(parte > oscuro, ~osc)] = 0
    v[:, osc] *= np.where(parte > oscuro, 1, 0.7)[:, None]
    sale = np.where(total >= paso * paso * 0.45, v.argmax(1), -1).reshape(h, w)
    if limpiar:
        # Un píxel suelto que se parece a sus vecinos toma el color de ellos.
        b = np.pad(sale, 1, constant_values=-1)
        vec = np.stack([np.roll(b, 1, 0), np.roll(b, -1, 0), np.roll(b, 1, 1), np.roll(b, -1, 1)])[:, 1:-1, 1:-1]
        for j, i in zip(*np.nonzero((sale >= 0) & ~(vec == sale).any(0))):
            t = [k for k in vec[:, j, i] if k >= 0]
            if t:
                m = max(set(t), key=t.count)
                if t.count(m) >= 2 and np.linalg.norm(pal[m] - pal[sale[j, i]]) < 70:
                    sale[j, i] = m
    out = np.zeros((h, w, 4), 'uint8')
    out[sale >= 0, :3] = pal[sale[sale >= 0]].round()
    out[sale >= 0, 3] = 255
    px, py = round((ax - x0) / paso), round((ay - y0) / paso)
    if contorno:
        out = np.pad(out, ((1, 1), (1, 1), (0, 0)))
        lleno = out[:, :, 3] > 0
        junto = np.zeros_like(lleno)
        for e, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            junto |= np.roll(lleno, e, x)
        out[junto & ~lleno] = (*TINTA, 255)
        px, py = px + 1, py + 1
    f = Image.fromarray(out, 'RGBA')
    b = f.getbbox()
    return f.crop(b), [px - b[0], py - b[1]]


def piezas():
    d = {}
    for id, k in dict(
        [('casa-cal', 24), ('casa-sillar', 22), ('casa-roble', 24), ('panaderia-horno', 28), ('arbol-oro', 12), ('cerezo', 12), ('manzano', 13), ('banco-plaza', 9), ('banco', 9),
         ('barril', 8), ('cajas-plaza', 9), ('carreta', 12), ('cerca-x', 9), ('cerca-y', 9), ('farol', 11), ('farol-flor', 12), ('maceta', 11), ('maceta-plaza', 11), ('muro-x', 12), ('muro-y', 12),
         ('roca', 11), ('tocon', 9), ('tronco-x', 10), ('caja', 8), ('monolito', 11)]
    ).items():
        d[id] = pixelar(*montar(capas(id)), colores=k)
    d['molino'] = pixelar(*montar(capas('molino-activo', sin_giro=True)), colores=26)
    # La rueda tiene ocho rayos: seis cuadros cubren un octavo de vuelta.
    for i in range(6):
        d[f'rueda-{i}'] = pixelar(*montar(capas('molino-activo', solo_giro=True), i / 6 * math.pi / 4), colores=9)
    for q in ('nela', 'galo'):
        for v in ('se', 'e', 'ne', 'so', 'o', 'no'):
            d[f'{q}-{v}'] = pixelar(*montar([(f'{q}-{v}', 0, 0, False)]), colores=12, sat=1.12, cont=1.1)
    for id, w, ax, ay, k in (
        ('arbol', 88, 0.5, 0.87, 12), ('azalea', 32, 0.5, 0.86, 9), ('hortensia', 24, 0.5, 0.86, 11), ('boj', 24, 0.5, 0.86, 8), ('flores', 28, 0.5, 0.75, 9), ('helecho', 22, 0.5, 0.8, 8),
        ('piedras', 34, 0.5, 0.72, 10), ('saliente', 50, 0.5, 0.75, 14), ('puesto', 84, 0.55, 0.8, 18), ('cartel', 66, 0.5, 0.86, 11), ('recodo', 60, 0.5, 0.65, 14)):
        d[f'z-{id}'] = pixelar(*suelta(f'{R_ZONA}{id}.webp', w, ax, ay), colores=k)
    for id, w in (('petalos', 20), ('hojas', 20)):
        d[f'z-{id}'] = pixelar(*suelta(f'{R_ZONA}{id}.webp', w, 0.5, 0.5), colores=4, contorno=False, limpiar=False)
    if os.path.isdir(R_RIB):
        rib = json.load(open(R_RIB + '/piezas.json'))['piezas']
        for id, k in (('pozo-plaza', 18), ('baranda-x-fondo', 8), ('baranda-x-frente', 8), ('pilar-remate', 7)):
            p = rib[id]
            d[id] = pixelar(*suelta(f"{R_RIB}/{p['archivo']}", p['ancho'] / 2, p['apoyo'][0] / p['ancho'], p['apoyo'][1] / p['alto']), colores=k)
    return d


def viajero():
    """La hoja del Viajero (celdas de 62 × 106, figura de unos 92 px) a la mitad: 46 px de alto."""
    meta = json.load(open(os.path.join(RAIZ, 'src/juego/viajero.json')))
    hoja = Image.open(os.path.join(RAIZ, 'public/sprites/viajero.webp')).convert('RGBA')
    cw, ch = meta['celda']
    ax, ay = meta['ancla']
    d = {}
    for est, n in (('quieto', 1), ('caminar', 8), ('correr', 8)):
        for v, info in meta['estados'][est]['direcciones'].items():
            for i in range(n):
                c = hoja.crop((i * cw, info['fila'] * ch, (i + 1) * cw, (info['fila'] + 1) * ch)).resize((cw * 4, ch * 4), Image.Resampling.LANCZOS)
                d[f'v-{est}-{v}-{i}'] = (c, (ax * 4, ay * 4))
    # Una sola paleta para todos los cuadros: así los colores no bailan al caminar.
    tira = Image.new('RGBA', (cw * 4 * 5, ch * 4))
    for i, v in enumerate(('N', 'NE', 'E', 'SE', 'S')):
        tira.paste(d[f'v-quieto-{v}-0'][0], (i * cw * 4, 0))
    return {k: pixelar(*x, paso=8, colores=15, oscuro=0.6, sat=1.15, cont=1.05) for k, x in d.items()}


def empacar(d, ancho=512):
    orden = sorted(d, key=lambda k: -d[k][0].height)
    x = y = alto = 0
    pos = {}
    for k in orden:
        s = d[k][0]
        if x + s.width > ancho:
            x, y, alto = 0, y + alto, 0
        pos[k] = (x, y)
        x, alto = x + s.width, max(alto, s.height)
    im = Image.new('RGBA', (ancho, y + alto))
    for k, p in pos.items():
        im.paste(d[k][0], p)
    return im, {k: [*pos[k], *d[k][0].size, *d[k][1]] for k in sorted(d)}


def a_paleta(im, n=160):
    """PNG con paleta única y un índice transparente."""
    a = np.asarray(im)
    lleno = a[:, :, 3] > 0
    q = Image.fromarray(a[lleno][:, :3].reshape(-1, 1, 3)).quantize(n, method=Image.Quantize.MEDIANCUT, kmeans=4)
    ind = np.full(lleno.shape, 0, 'uint8')
    ind[lleno] = np.asarray(q).ravel() + 1
    s = Image.fromarray(ind, 'P')
    s.putpalette([0, 0, 0] + q.getpalette()[: n * 3])
    s.info['transparency'] = 0
    return s


if __name__ == '__main__':
    d = {**piezas(), **viajero()}
    im, sitio = empacar(d)
    os.makedirs(os.path.join(RAIZ, 'src/pixel'), exist_ok=True)
    f = os.path.join(RAIZ, 'src/pixel/atlas.png')
    a_paleta(im).save(f, optimize=True, transparency=0)
    json.dump(sitio, open(os.path.join(RAIZ, 'src/pixel/atlas.json'), 'w'), separators=(',', ':'))
    print(len(d), 'piezas', im.size, os.path.getsize(f) // 1024, 'KiB')
