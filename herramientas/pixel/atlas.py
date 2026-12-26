"""Pasa las láminas de Arais (Aevora, estilo C) a píxeles de verdad: src/pixel/atlas.png y atlas.json.

    python3 herramientas/pixel/atlas.py CARPETA_DE_LAMINAS

La carpeta es Aevora-Arte-C.zip ya abierto: las láminas y recortes.json. No está en el repo por su
peso; el original se guarda en RS Brain. Requiere Pillow, numpy y scipy.

Las láminas son arte conceptual y su grano varía, así que cada píxel final toma el color que manda en
su celda. Casilla de 32 × 16, adulto de 46. El apoyo de cada pieza es el centro de su huella.
"""
import json
import math
import os
import sys
import numpy as np
from PIL import Image, ImageEnhance
from scipy import ndimage

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TINTA = (58, 34, 52)


def leer(carpeta):
    """Todas las piezas de las láminas, sin el fondo lila. {id: imagen RGBA}"""
    d = {}
    for l in json.load(open(os.path.join(carpeta, 'recortes.json')))['laminas']:
        if l['archivo'].startswith('01') or not l['piezas']:
            continue
        a = np.asarray(Image.open(os.path.join(carpeta, l['archivo'])).convert('RGB')).astype(float)
        for p in l['piezas']:
            r = a[p['y'] : p['y'] + p['h'], p['x'] : p['x'] + p['w']]
            borde = np.concatenate([r[0], r[-1], r[:, 0], r[:, -1]])
            fondo = np.median(borde, 0)
            lleno = np.linalg.norm(r - fondo, axis=2) > 42
            # Se queda la figura y lo que cuelga de ella; las motas del fondo se van.
            n, cuantos = ndimage.label(lleno)
            t = ndimage.sum(lleno, n, range(1, cuantos + 1))
            lleno = np.isin(n, [i + 1 for i in range(cuantos) if t[i] > max(t) * 0.02])
            im = Image.fromarray(np.dstack([r, lleno * 255]).astype('uint8'), 'RGBA')
            d[p['id']] = im.crop(im.getbbox())
    return d


def base(im):
    """Punto más bajo de la figura (x, y) y ancho de su base, en px de la lámina."""
    a = np.asarray(im)[:, :, 3] > 0
    h = a.shape[0]
    xs = np.nonzero(a[int(h * 0.985) :].any(0))[0]
    pie = np.nonzero(a[int(h * 0.88) :].any(0))[0]
    return (xs[0] + xs[-1]) / 2, h, (pie[0] + pie[-1]) / 2, pie[-1] - pie[0]


def enderezar(im, tramo, remates=True):
    """Inclina una pieza larga (cerca, muro, arco) para que sus extremos caigan en la casilla: 2 a 1."""
    a = np.asarray(im)[:, :, 3] > 0
    W, H = im.size
    n = int(W * 0.16)
    # Se mide de remate a remate; el arco, de pie a pie.
    q = 0 if remates else -1
    y0 = np.nonzero(a[:, :n].any(1))[0][q]
    y1 = np.nonzero(a[:, -n:].any(1))[0][q]
    k = tramo * 0.5 - (y1 - y0) / (W - n)
    m = math.ceil(abs(k) * W / 2) + 2
    s = im.transform((W, H + m * 2), Image.Transform.AFFINE, (1, 0, 0, -k, 1, k * W / 2 - m), Image.Resampling.NEAREST)
    return s.crop(s.getbbox())


def voltear(x):
    im, (px, py) = x
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT), [im.width - 1 - px, py]


def pixelar(im, ap, paso, colores, contorno=False, sat=1.0, cont=1.0, oscuro=0.42, limpiar=True, paleta=None):
    ax, ay = ap
    W, H = im.size
    x0, y0 = ax - math.ceil(ax / paso) * paso, ay - math.ceil(ay / paso) * paso
    w, h = math.ceil((W - x0) / paso), math.ceil((H - y0) / paso)
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(sat)).enhance(cont)
    a, al = np.asarray(rgb).astype(float), np.asarray(im)[:, :, 3] / 255
    ok = al > 0.5
    q = paleta or Image.fromarray(a[ok].astype('uint8').reshape(-1, 1, 3)).quantize(colores, method=Image.Quantize.MEDIANCUT, kmeans=3)
    colores = min(colores, len(q.getpalette()) // 3)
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
    # Puntas sueltas del contorno: quedan al dividir una línea que no calza con la rejilla.
    for _ in range(2):
        b = np.pad(sale >= 0, 1)
        vec = sum(np.roll(b, e, x)[1:-1, 1:-1].astype(int) for e, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
        sale[(vec <= 1)] = -1
    pal[luz < 56] = TINTA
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



def piezas(L):
    d = {}

    def chica(nombre, id, alto, colores, **k):
        """De una casilla: se apoya en el centro de su base."""
        im = L[id]
        paso = im.height / alto
        _, h, cx, ancho = base(im)
        d[nombre] = pixelar(im, (cx, h - ancho / 4), paso, colores, **k)

    def edificio(nombre, id, alto, a, b, colores):
        """La esquina de abajo de la pared cae en la esquina de abajo de la huella."""
        im = L[id]
        paso = im.height / alto
        x, h, _, _ = base(im)
        d[nombre] = pixelar(im, (x - (a - b) * 8 * paso, h - ((a + b) * 4 - 2) * paso), paso, colores)

    def ancha(nombre, im, ancho, a, b, colores):
        """De varias casillas, centrada en su huella."""
        paso = im.width / ancho
        d[nombre] = pixelar(im, (im.width / 2, im.height - (a + b) * 4 * paso), paso, colores)

    edificio('casa-cal', 'casa-azul', 126, 3, 3, 40)
    edificio('casa-sillar', 'casa-cobre', 124, 3, 3, 40)
    edificio('casa-roble', 'casa-jade', 140, 3, 3, 40)
    edificio('panaderia', 'panaderia', 130, 3, 4, 40)
    edificio('molino', 'molino', 134, 4, 3, 40)
    for q in ('apagado', 'encendido'):
        ancha(f'horno-{q}', L[f'horno-{q}'], 42, 2, 1, 20)
    ancha('pozo-plaza', L['pozo'], 64, 2, 2, 24)
    ancha('z-puesto', L['puesto'], 72, 2, 2, 26)
    ancha('carreta', L['carreta'], 66, 3, 2, 18)
    ancha('cajas-plaza', L['cajas'], 46, 2, 1, 14)
    ancha('banco-plaza', L['banco-SO'], 48, 2, 1, 14)
    ancha('banco', L['banco-SE'], 48, 1, 2, 14)
    ancha('cerca-x', enderezar(L['cerca-SE'], 1), 41, 2, 1, 12)
    ancha('cerca-y', enderezar(L['cerca-NE'], -1), 41, 1, 2, 12)
    ancha('muro-x', enderezar(L['muro-SE'], 1), 62, 3, 1, 14)
    ancha('muro-y', enderezar(L['muro-NE'], -1), 62, 1, 3, 14)
    ancha('arco', enderezar(L['arco'], 1, remates=False), 122, 6, 1, 18)
    ancha('roca', L['roca-grande'], 50, 2, 2, 12)
    ancha('tronco-y', L['tronco'], 54, 1, 3, 16)
    for nombre, id, alto, k in (
        ('farol', 'farol', 68, 20), ('maceta-plaza', 'maceta-rosa', 27, 14), ('maceta', 'maceta-amarilla', 27, 14), ('maceta-blanca', 'maceta-blanca', 27, 14),
        ('barril', 'barril', 31, 14), ('tocon', 'tocon', 25, 12), ('z-cartel', 'letrero', 54, 14),
        ('cerezo', 'cerezo', 105, 14), ('arbol-oro', 'dorado', 100, 14), ('manzano', 'manzano', 100, 16), ('pino', 'pino', 108, 14),
        ('z-boj', 'arbusto', 23, 9), ('z-bayas', 'bayas', 26, 13), ('z-azalea', 'flores-rosa', 23, 13), ('z-flores', 'flores-amarillas', 20, 13), ('z-hortensia', 'flores-blancas', 22, 12),
        ('z-helecho', 'pasto', 20, 7), ('z-junco', 'junco', 32, 12), ('z-piedras', 'roca-A', 15, 7), ('z-piedra', 'roca-B', 14, 7)):
        chica(nombre, id, alto, k)
    # Los árboles se apoyan en el tronco, no en la copa.
    d['farol-flor'] = voltear(d['farol'])

    # Pétalos y hojas caídas: motas sueltas, siempre las mismas.
    al = np.random.default_rng(7)
    for id, tonos in (('petalos', ((255, 176, 200), (251, 143, 176), (255, 214, 226))), ('hojas', ((247, 183, 49), (222, 130, 36), (255, 214, 107)))):
        a = np.zeros((12, 22, 4), 'uint8')
        for _ in range(11):
            x, y = al.integers(0, 20), al.integers(0, 12)
            a[y, x : x + al.integers(1, 3)] = (*tonos[al.integers(0, 3)], 255)
        d[f'z-{id}'] = Image.fromarray(a, 'RGBA'), [11, 6]

    # La rueda mira de frente en la lámina: se acuesta sobre la pared izquierda del molino. Ocho
    # rayos, así que seis cuadros cubren un octavo de vuelta. Va dos veces para darle grosor.
    r = L['rueda']
    lado = 470
    lona = Image.new('RGBA', (lado, lado))
    lona.paste(r, ((lado - r.width) // 2, (lado - r.height) // 2))
    paso = r.height / 62
    k = 0.84
    for i in range(6):
        g = lona.rotate(-i / 6 * 45, Image.Resampling.BICUBIC)
        s = g.transform((lado, lado), Image.Transform.AFFINE, (1 / k, 0, lado / 2 - lado / 2 / k, -0.5 / k * 0.72, 1, lado / 4 / k * 0.72), Image.Resampling.BICUBIC)
        # El canto: solo el aro, con una paleta clara y un hueco oscuro por turnos.
        yy, xx = np.mgrid[0:lado, 0:lado] - lado / 2 + 0.5
        aro = np.hypot(xx, yy)
        turno = np.floor((np.arctan2(yy, xx) / (2 * math.pi) + 1 + i / 6 / 8) * 16) % 2
        c = np.where(turno[:, :, None] == 0, (190, 112, 58), (112, 60, 48))
        canto = Image.fromarray(np.dstack([c, np.where((aro < r.height * 0.495) & (aro > r.height * 0.4), 255, 0)]).astype('uint8'), 'RGBA')
        oscura = canto.transform((lado, lado), Image.Transform.AFFINE, (1 / k, 0, lado / 2 - lado / 2 / k, -0.5 / k * 0.72, 1, lado / 4 / k * 0.72), Image.Resampling.NEAREST)
        t = Image.new('RGBA', (lado + 90, lado + 60))
        for n in range(9, 0, -1):
            t.alpha_composite(oscura, (round(n * paso), round(45 - n * paso * 0.5)))
        t.alpha_composite(s, (0, 45))
        a = np.array(t)
        a[:, :, 3] = np.where(a[:, :, 3] > 127, 255, 0)
        d[f'rueda-{i}'] = pixelar(Image.fromarray(a, 'RGBA'), (lado / 2, lado / 2 + 45), paso, 12, contorno=True)
    return d


def persona(vistas, alto, colores):
    """Vistas de una persona con la misma escala y la misma paleta, apoyadas entre los pies."""
    tira = Image.new('RGBA', (sum(v.width for v in vistas.values()), max(v.height for v in vistas.values())))
    x = 0
    for v in vistas.values():
        tira.paste(v, (x, 0))
        x += v.width
    a = np.asarray(tira)
    pal = Image.fromarray(a[a[:, :, 3] > 0][:, :3].reshape(-1, 1, 3)).quantize(colores, method=Image.Quantize.MEDIANCUT, kmeans=3)
    paso = np.mean([v.height for v in vistas.values()]) / alto
    out = {}
    for id, v in vistas.items():
        _, h, cx, _ = base(v)
        out[id] = pixelar(v, (cx, h - 3 * paso), paso, colores, paleta=pal)
    return out


# Dónde se separan las piernas en cada vista quieta (columna), y las manos: (x0, x1, fase).
PIERNAS = {'S': 16, 'SE': 17, 'E': None, 'NE': 15, 'N': 15}
MANOS = {'S': ((6, 11, 0.5), (22, 27, 0)), 'N': ((5, 10, 0), (20, 26, 0.5)), 'E': ((11, 16, 0.5),), 'SE': ((8, 13, 0.5),), 'NE': ((5, 9, 0.5),)}
CADERA = 33


def paso_de(im, vista, fase, corre):
    """Un cuadro de caminar o correr a partir de la vista quieta: mueve piernas, manos y bufanda."""
    M = 10
    a = np.pad(np.asarray(im), ((M, M), (M, M), (0, 0)))
    H, W, _ = a.shape
    sale = np.zeros_like(a)
    zanco = {'E': 5, 'SE': 4, 'NE': 4}.get(vista, 0) * (1.5 if corre else 1)
    hondo = {'S': 2, 'SE': 1.4, 'NE': -1.4, 'N': -2}.get(vista, 0)
    alza = 5 if corre else 3
    cadera = CADERA + M
    pie = H - M - cadera
    bote = round(abs(math.sin(fase * 2 * math.pi)) * -1 + 1) * (2 if corre else 1)
    yy, xx = np.mgrid[cadera - bote : H, 0:W]
    t = np.clip((yy - cadera) / pie, 0, 1)
    corte = PIERNAS[vista]

    def pierna(f, x0, x1, oscura):
        adelante, sube = math.sin(f * 2 * math.pi), max(0, math.cos(f * 2 * math.pi))
        sx = np.rint(xx - adelante * zanco * t).astype(int)
        sy = np.rint(yy + bote * (1 - t) - (adelante * hondo - sube * alza) * t).astype(int)
        ok = (sx >= x0) & (sx < x1) & (sy >= cadera) & (sy < H)
        c = a[np.clip(sy, 0, H - 1), np.clip(sx, 0, W - 1)].copy()
        ok &= c[:, :, 3] > 0
        if oscura:
            c[:, :, :3] = np.where((c[:, :, :3] == TINTA).all(2)[:, :, None], c[:, :, :3], (c[:, :, :3] * 0.72).astype('uint8'))
        sale[cadera - bote :][ok] = c[ok]

    if corte is None:
        pierna(fase + 0.5, 0, W, True)
        pierna(fase, 0, W, False)
    else:
        # La pierna de atrás primero.
        lados = [(fase + 0.5, 0, corte + M), (fase, corte + M, W)]
        for l in lados if vista != 'NE' else lados[::-1]:
            pierna(*l, False)
    cuerpo = a.copy()
    cuerpo[cadera + 1 :] = 0
    # Las manos van al revés que las piernas.
    for x0, x1, f in MANOS[vista]:
        m = math.sin((fase + f) * 2 * math.pi)
        dx, dy = (round(m * (3 if corre else 2)), 0) if vista == 'E' else (0, round(m * 1.2))
        z = (slice(28 + M, 33 + M), slice(x0 + M, x1 + M))
        mano = cuerpo[z].copy()
        if vista == 'E':
            cuerpo[z][mano[:, :, 3] > 0] = (*TINTA, 255)
        else:
            cuerpo[z] = 0 if x0 < 11 or x0 > 19 else cuerpo[z]
            if dy < 0:
                cuerpo[28 + M, x0 + M : x1 + M] = mano[0]
        d = cuerpo[28 + M + dy : 33 + M + dy, x0 + M + dx : x1 + M + dx]
        d[mano[:, :, 3] > 0] = mano[mano[:, :, 3] > 0]
        if dy > 0:
            cuerpo[28 + M, x0 + M : x1 + M] = mano[0]
    # La punta de la bufanda ondea.
    onda = round(math.sin(fase * 4 * math.pi) * (1.4 if corre else 0.8))
    z = (slice(20 + M, 29 + M), slice(M, 7 + M))
    tela = cuerpo[z].copy()
    cuerpo[z] = 0
    d = cuerpo[20 + M + onda : 29 + M + onda, M : 7 + M]
    d[tela[:, :, 3] > 0] = tela[tela[:, :, 3] > 0]
    lado = 1 if corre and vista in ('E', 'SE', 'NE') else 0
    c = np.roll(cuerpo, (-bote, lado), (0, 1))
    sale[c[:, :, 3] > 0] = c[c[:, :, 3] > 0]
    return Image.fromarray(sale, 'RGBA'), M


def viajero(v):
    d = {}
    for e, n in (('quieto', 1), ('caminar', 8), ('correr', 8)):
        for a, b in (('S', None), ('SE', 'SW'), ('E', 'W'), ('NE', 'NW'), ('N', None)):
            im, (px, py) = v[a]
            for i in range(n):
                if e == 'quieto':
                    x = v[a]
                else:
                    f, m = paso_de(im, a, i / 8, e == 'correr')
                    c = f.getbbox()
                    x = f.crop(c), [px + m - c[0], py + m - c[1]]
                d[f'v-{e}-{a}-{i}'] = x
                if b:
                    d[f'v-{e}-{b}-{i}'] = voltear(x)
    return d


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
    L = leer(sys.argv[1])
    d = piezas(L)
    for q, alto in (('nela', 47), ('galo', 49)):
        for v, x in persona({v: L[f'{q}-{v}'] for v in ('SE', 'E', 'NE')}, alto, 18).items():
            d[f'{q}-{v.lower()}'] = x
            d[f"{q}-{v.lower().replace('e', 'o')}"] = voltear(x)
    d.update(viajero(persona({v: L[f'viajero-{v}'] for v in ('S', 'SE', 'E', 'NE', 'N')}, 46, 16)))
    im, sitio = empacar(d)
    f = os.path.join(RAIZ, 'src/pixel/atlas.png')
    a_paleta(im).save(f, optimize=True, transparency=0)
    json.dump(sitio, open(os.path.join(RAIZ, 'src/pixel/atlas.json'), 'w'), separators=(',', ':'))
    print(len(d), 'piezas', im.size, os.path.getsize(f) // 1024, 'KiB')
