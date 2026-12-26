"""Saca de una lámina los píxeles que Arais dibujó, uno por uno, sin redibujar ni reducir.

La lámina es una imagen grande donde cada «píxel» del dibujo mide unos 12 px, con líneas que no caen
exactamente parejas. Aquí se buscan esas líneas (las que más cambian de color, a distancia parecida
entre sí) y cada celda toma el color que ocupa su centro.
"""
import numpy as np


def lineas(energia, paso, holgura=0.2):
    """Posiciones de las líneas de la rejilla: la cadena de saltos ≈ paso que pasa por más bordes."""
    n = len(energia)
    e = energia / (energia.max() or 1)
    e = np.maximum(e, np.maximum(np.roll(e, 1), np.roll(e, -1)) * 0.6)
    saltos = range(int(np.floor(paso * (1 - holgura))), int(np.ceil(paso * (1 + holgura))) + 1)
    mejor = e.copy()
    antes = np.full(n, -1)
    for x in range(n):
        for s in saltos:
            if x - s >= 0:
                v = mejor[x - s] + e[x] - 0.02 * (s - paso) ** 2
                if v > mejor[x] or antes[x] < 0:
                    mejor[x], antes[x] = v, x - s
    x = n - 1 - int(np.argmax(mejor[::-1][: int(paso) + 1]))
    out = [x]
    while antes[x] >= 0:
        x = antes[x]
        out.append(x)
    return np.array(out[::-1])


def sacar(rgb, paso):
    """rgb: recorte con fondo liso. Devuelve los píxeles (h, w, 4) y las líneas usadas."""
    a = np.pad(rgb.astype(float), ((20, 20), (20, 20), (0, 0)), mode='edge')
    fondo = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0)
    lx, ly = (lineas(np.where(d > 60, d, 0).sum(1 - eje), paso) for eje, d in ((1, np.pad(np.abs(np.diff(a, axis=1)).sum(2), ((0, 0), (0, 1)))), (0, np.pad(np.abs(np.diff(a, axis=0)).sum(2), ((0, 1), (0, 0))))))
    out = np.zeros((len(ly) - 1, len(lx) - 1, 4), 'uint8')
    for j in range(len(ly) - 1):
        for i in range(len(lx) - 1):
            h, w = ly[j + 1] - ly[j], lx[i + 1] - lx[i]
            c = a[ly[j] + 1 + h // 4 : ly[j + 1] + 1 - h // 4, lx[i] + 1 + w // 4 : lx[i + 1] + 1 - w // 4].reshape(-1, 3)
            m = np.median(c, 0)
            if np.linalg.norm(m - fondo) > 42:
                out[j, i] = (*m.round(), 255)
    v = out[:, :, 3] > 0
    ys, xs = np.nonzero(v.any(1))[0], np.nonzero(v.any(0))[0]
    return out[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1], (lx, ly)


def votar(rgb, lin, paleta):
    """Igual que sacar, pero cada celda elige por mayoría un color de la paleta (o el fondo).

    paleta: {letra: (r, g, b)}. Devuelve renglones de letras, con «.» donde no hay dibujo."""
    a = np.pad(rgb.astype(float), ((20, 20), (20, 20), (0, 0)), mode='edge')
    fondo = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0)
    letras = ['.', *paleta]
    colores = np.array([fondo, *paleta.values()], float)
    lx, ly = lin
    sale = []
    for j in range(len(ly) - 1):
        f = ''
        for i in range(len(lx) - 1):
            h, w = ly[j + 1] - ly[j], lx[i + 1] - lx[i]
            c = a[ly[j] + 1 + h // 5 : ly[j + 1] + 1 - h // 5, lx[i] + 1 + w // 5 : lx[i + 1] + 1 - w // 5].reshape(-1, 3)
            k = ((c[:, None] - colores[None]) ** 2).sum(2).argmin(1)
            f += letras[np.bincount(k, minlength=len(letras)).argmax()]
        sale.append(f)
    while not sale[0].strip('.'):
        sale.pop(0)
    while not sale[-1].strip('.'):
        sale.pop()
    x0 = min(len(f) - len(f.lstrip('.')) for f in sale)
    x1 = max(len(f.rstrip('.')) for f in sale)
    return [f[x0:x1] for f in sale]
