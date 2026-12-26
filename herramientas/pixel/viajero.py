"""El Viajero, dibujado píxel por píxel a su tamaño final (46 de alto): reposo, caminar y correr.

    python3 herramientas/pixel/viajero.py TIRAS.png        # todas las vistas y cuadros, para revisar

El modelo es la lámina 03 de Arais, pero aquí no se recorta ni se mueve ninguna imagen: cabezas y
botas son mapas de píxeles, y piernas, brazos, chaqueta y bufanda se trazan de nuevo en cada cuadro
según las poses de abajo. Cinco vistas dibujadas (S, SE, E, NE, N); las otras tres son su espejo.

Un paso tiene cuatro poses por pierna apoyada: contacto, bajada, cruce y subida. El pie apoyado
retrocede lo mismo que avanza el cuerpo (AVANCE), así no patina.
"""
import math
import sys
import numpy as np
from PIL import Image

c = lambda h: tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))
TINTA = c('3a2234')
PAL = {
    'x': TINTA, 'h': c('a4583a'), 'l': c('c97d52'), 'd': c('75392f'),
    's': c('fbcfa6'), 'S': c('e09c78'), 'b': c('96502f'), 'B': c('bf6f3c'), 'k': c('6b3429'), 'q': c('4f2b30'),
}
AZUL, AZUL_L, AZUL_O = c('4a6cb4'), c('6489cf'), c('34437c')
CREMA, CREMA_O = c('fbe8c6'), c('e6c49c')
PANT, PANT_L, PANT_O = c('62484e'), c('79595d'), c('4a333f')
ORO, ORO_L, ORO_O = c('f0b024'), c('ffd04a'), c('cf8420')
PIEL, PIEL_O, PIEL_L = PAL['s'], PAL['S'], c('eab48e')

COPA = """
........xxxxxxxx........
......xxhhhhhhhhxx......
....xxhhhhhhhhhhhhxx....
...xhhhhhhhhhhhhhhhhx...
..xhhhlllhhhhlllhhhhhx..
..xhhllllhhhllllhhhhhx..
.xhhhlllhhhhhllhhhhhhhx.
.xhhhhhhhhhhhhhhhhhhhhx.
"""
CABEZA = {
    'S': COPA + """
.xhhhhhhhhdhhhhhhhhhhhx.
.xhhdhhhdhdhhhdhhhdhhhx.
.xhhdhhddxddhhdxhhddhhx.
..xhdxsdssdssssdssxdhx..
..xdxssxxssssssxxssxdx..
..xdxssxxssssssxxssxdx..
...xxssxxssssssxxssxx...
....xsSssssssssssSsx....
....xxssssssssssssxx....
......xxSSSSSSSSxx......
""",
    'SE': COPA + """
.xhhhhhhhhhhdhhhhhhhhhx.
.xhhdhhhhdhhdhhhdhhhdhx.
.xhddhhdhxddhhhdxhhddhx.
..xhddhxdssdsssdsssxdx..
..xddhxSxssxxssssxxsx...
..xdddxssssxxssssxxsx...
...xdddxsssxxssssxxsx...
....xddxSssssssssssx....
.....xxxSssssssssssx....
.......xxSSSSSSSSxx.....
""",
    'E': """
........xxxxxxxxx.......
......xxhhhhhhhhhxx.....
....xxhhhhhhhhhhhhhx....
...xhhhhhhhhhhhhhhhhx...
..xhhhllllhhhhhlllhhhx..
..xhhllllhhhhhllllhhhx..
.xhhhlllhhhhhhhllhhhhhx.
.xhhhhhhhhhhhhhhhhhhhhx.
.xhhhhhhhhhhhhhdhhhhhhx.
.xdhhhhhhdhhhhhdhhhdhhx.
.xdhhhhhhdhhddhdhhxdhx..
..xdhhdhhddhxdssdssxdx..
..xddhddhdxSxsssxxssx...
..xdddddddxssssSxxssx...
...xdddddddxsssSxxssx...
....xdddddxdsssssssx....
.....xddxdxSsssssssx....
......xxxxxSSSSSSxx.....
""",
    'NE': COPA + """
.xhhhhhhhhhhhhhhhhhhhhx.
.xhhhhhhhhhhhhhhhhhhhhx.
.xhhhhhdhhhhhhdhhhhdhhx.
.xdhhhhdhhhdhhdhhhddhx..
..xdhhddhhddhddhhdxsSx..
..xddhdddhdddddhddxssx..
...xddddddddddddddxssx..
...xddxdddxddddxddxssx..
....xxddxddddxddxxsSx...
......xxddddddddxxx.....
""",
    'N': COPA + """
.xhhhhhhhhhhhhhhhhhhhhx.
.xhhhhhhhhhhhhhhhhhhhhx.
.xhhhhdhhhhhhhhhhdhhhhx.
.xdhhhdhhhdhhhdhhdhhhdx.
..xdhhddhhdhhhddhdhhdx..
..xddhddhddhhdddhddhdx..
...xdddddddhddddddhdx...
...xddxddddxdddxdddxx...
....xxxddxddddxddxxx....
......xxddddddddxx......
""",
}
# Parpadeo: qué filas y columnas de ojos se cierran en cada vista.
OJOS = {'S': ((7, 9), (15, 17)), 'SE': ((11, 13), (17, 19)), 'E': ((16, 18),)}

# Botas: (mapa, columna del tobillo). Se apoyan por su fila de abajo.
BOTA = {
    'plana': ("""
xxxxxx....
xbBBbxxx..
xbbBBBBbx.
xkbbbbbbbx
xxxxxxxxxx
""", 3),
    'talon': ("""
.......xx.
xxxxx.xBbx
xbBBbxBbbx
xbbbBbbbx.
.xkkbbxx..
..xxxx....
""", 3),
    'punta': ("""
.xxxx.....
xbBBbx....
xbbBBbxx..
.xkbbbBbx.
..xxkbbbbx
....xxxxxx
""", 3),
    'colgada': (""".
.xxxx...
xbBBbx..
xkbBBbx.
.xkbbbx.
..xkbbbx
...xxkbx
.....xx.
""", 3),
    'frente': ("""
.xxxxx.
xbBBBbx
xbBBbbx
xkbbbkx
xxxxxxx
""", 3),
    'frente-atras': ("""
.xxxxx.
xbBBbbx
xkbbbkx
.xxxxx.
""", 3),
    'frente-alta': ("""
.xxxxx.
xbBBBbx
xBBBBbx
xbbbbbx
xqqqqqx
.xxxxx.
""", 3),
    'espalda': ("""
.xxxxx.
xbBBbbx
xbbbbkx
xkkkkkx
xxxxxxx
""", 3),
    'espalda-alta': ("""
.xxxxx.
xbbbbbx
xkbbbkx
xqqqqqx
xqqqqqx
.xxxxx.
""", 3),
    'diag': ("""
xxxxxx...
xbBBbxx..
xbBBBBbx.
xkbbBBbbx
.xxkbbbbx
...xxxxx.
""", 3),
    'diag-atras': ("""
..xxxxxx.
.xbBBbbxx
xbbBBBbbx
xkbbbbbxx
xxkkkxx..
.xxxx....
""", 4),
}


def mapa(t):
    f = [x for x in t.strip('\n').split('\n') if x.strip('.') or set(x) == {'.'}]
    f = [x for x in f if len(x) > 1]
    w = max(map(len, f))
    a = np.zeros((len(f), w, 4), 'uint8')
    for y, l in enumerate(f):
        for x, k in enumerate(l):
            if k != '.':
                a[y, x] = (*PAL[k], 255)
    return a


CABEZA = {k: mapa(v.replace('\n\n', '\n')) for k, v in CABEZA.items()}
BOTA = {k: (mapa(v), x) for k, (v, x) in BOTA.items()}

W, H = 64, 64
CX, SUELO = 32, 57  # columna del centro y última fila de la suela


class Lienzo:
    def __init__(self):
        self.a = np.zeros((H, W, 4), 'uint8')

    def poner(self, m, x, y):
        x, y = round(x), round(y)
        h, w = m.shape[:2]
        z = self.a[y : y + h, x : x + w]
        k = m[:, :, 3] > 0
        z[k] = m[k]

    def forma(self, masa, color, luz=None, sombra=None, borde=True):
        """Pinta una silueta con su contorno. luz y sombra son máscaras dentro de ella."""
        if borde:
            j = np.zeros_like(masa)
            for e, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
                j |= np.roll(masa, e, x)
            self.a[j & ~masa] = (*TINTA, 255)
        self.a[masa] = (*color, 255)
        for m, k in ((luz, 0), (sombra, 1)):
            if m is not None:
                q, col = m
                self.a[q & masa] = (*col, 255)


YY, XX = np.mgrid[0:H, 0:W].astype(float)


def tramo(p, q, r0, r1):
    """Silueta de un tramo de brazo o pierna: de p a q, con media anchura r0 → r1."""
    (x0, y0), (x1, y1) = p, q
    dx, dy = x1 - x0, y1 - y0
    l = dx * dx + dy * dy or 1
    t = np.clip(((XX - x0) * dx + (YY - y0) * dy) / l, 0, 1)
    return np.hypot(XX - x0 - dx * t, YY - y0 - dy * t) <= r0 + (r1 - r0) * t


def filas(y0, izq, der):
    """Silueta por filas: columnas de izquierda a derecha, inclusive."""
    m = np.zeros((H, W), bool)
    for k, (a, b) in enumerate(zip(izq, der)):
        m[y0 + k, a : b + 1] = True
    return m


# ------------------------------------------------------------------------------------ poses
# Por fase de una pierna: 0 contacto, 1 bajada, 2 cruce (apoyada), 3 subida, 4 deja el suelo,
# 5 se recoge, 6 cruce (en el aire), 7 se estira. «ade» = avance del pie en fracción del paso;
# «alza» = píxeles sobre el suelo; «rod» = cuánto se adelanta la rodilla.
CAMINAR = dict(
    ade=[1, 0.5, 0, -0.5, -1, -0.78, 0.02, 0.78],
    alza=[0, 0, 0, 0, 1, 4, 4, 2],
    rod=[0.6, 1.8, 0.6, 0.4, 1.4, 3.0, 3.8, 2.0],
    bota=['talon', 'plana', 'plana', 'plana', 'punta', 'colgada', 'plana', 'talon'],
    bote=[0, 1, 0, -1],
    brazo=[-1, -0.7, 0, 0.7, 1, 0.7, 0, -0.7],
    incl=0,
)
CORRER = dict(
    ade=[0.72, 0.24, -0.24, -0.72, -1.1, -0.85, 0.15, 1.0],
    alza=[0, 0, 0, 1, 5, 8, 6, 3],
    rod=[2.2, 2.6, 1.2, 0.8, 1.6, 3.6, 5.4, 3.8],
    bota=['plana', 'plana', 'plana', 'punta', 'colgada', 'colgada', 'colgada', 'talon'],
    bote=[1, 2, 0, -2],
    brazo=[-1, -0.6, 0.1, 0.8, 1, 0.6, -0.1, -0.8],
    incl=2,
)
# Medio paso en pantalla (x, y) por vista: a dónde llega el pie de adelante.
PASO = {'caminar': {'E': (7, 0), 'SE': (5, 2.5), 'S': (0, 3), 'NE': (5, -2.5), 'N': (0, -3)}, 'correr': {'E': (10, 0), 'SE': (8, 4), 'S': (0, 6), 'NE': (8, -4), 'N': (0, -6)}}
# Avance por ciclo, en px de pantalla: lo que retrocede el pie apoyado en 8 cuadros.
AVANCE = {e: {v: math.hypot(*p) * (4 if e == 'caminar' else 0.96 / 2 * 8) for v, p in d.items()} for e, d in PASO.items()}
# Bufanda: cuánto baja (+) la mitad y la punta de la cola. Van con retraso respecto del cuerpo.
COLA = {'quieto': ([0] * 6, [0, 0, 1, 1, 1, 0]), 'caminar': ([0, 0, 1, 0], [0, -1, 0, 1]), 'correr': ([-1, 0, 1, 0], [-3, -2, 0, -1])}


def dibujar(estado, vista, n):
    P = {'caminar': CAMINAR, 'correr': CORRER}.get(estado)
    L = Lienzo()
    lado = vista in ('E', 'SE', 'NE')
    fx, fy = PASO[estado][vista] if P else (0, 0)
    respira = 0 if P else [0, 0, 1, 1, 1, 0][n]
    bote = P['bote'][n % 4] if P else 0
    incl = (P['incl'] if P else 0) * (1 if vista == 'E' else 0.75 if lado else 0)
    cx = CX
    cad = SUELO - 13 + bote  # cadera
    hom = SUELO - 24 + bote + respira  # hombros
    # Separación de las caderas en pantalla: pierna 0 = cercana (o la de la izquierda).
    sep = {'E': ((0, 1), (0, 0)), 'SE': ((-3, 1), (3, -1)), 'NE': ((3, 1), (-3, -1)), 'S': ((-4, 0), (4, 0)), 'N': ((-4, 0), (4, 0))}[vista]

    def pierna(k):
        ox, oy = sep[k]
        lejos = (lado and k == 1)
        col, luz, som = (PANT_O, PANT, PANT_O) if lejos else (PANT, PANT_L, PANT_O)
        if P:
            f = (n + 4 * k) % 8
            ade, alza, rod, bota = P['ade'][f], P['alza'][f], P['rod'][f], P['bota'][f]
        else:
            f, ade, alza, rod, bota = 2, (0.12 if vista == 'E' and k else 0), 0, 0, 'plana'
        px, py = cx + ox + fx * ade, SUELO + oy * (1 if not P or lado else 0) + fy * ade
        if P and vista in ('S', 'N'):  # de frente la zancada se ve corta: el pie sube menos
            alza *= 0.6
        if vista == 'E':
            py = SUELO - (1 if k and not P else 0)
            px += -1 if not k else (3 if not P else 0)
        elif vista in ('S', 'N'):
            px += (0.6 if k == 0 else -0.6) * (1 if P and alza else 0)
        # Tobillo y rodilla.
        if vista in ('S', 'N'):
            bota = {'S': 'frente', 'N': 'espalda'}[vista]
            atras = f in (4, 5)
            if vista == 'S' and P:
                bota = 'frente-atras' if atras else 'frente-alta' if f in (6, 7) else 'frente'
            if vista == 'N' and P:
                bota = 'espalda-alta' if f in (4, 5, 6) else 'espalda'
        elif vista != 'E' and bota == 'plana':
            bota = 'diag' if vista == 'SE' else 'diag-atras'
        m, tob = BOTA[bota]
        alto = m.shape[0]
        tx, ty = px, py - alza - alto + 1
        hx, hy = cx + ox * (1 if not lado else 0.75) + incl * 0.2, cad + oy * 0.5
        if vista in ('S', 'N'):
            rx, ry = (hx + tx) / 2 + (-0.4 if k == 0 else 0.4) * (rod > 2), (hy + ty) / 2 - (rod > 2) * 0.5
        else:
            d = 1 if fx >= 0 else -1
            rx, ry = (hx + tx) / 2 + rod * d * (1 if vista == 'E' else 0.75), (hy + ty) / 2 - rod * 0.12
        masa = tramo((hx, hy), (rx, ry), 2.5, 2.3) | tramo((rx, ry), (tx, ty), 2.3, 1.9)
        centro = np.where(YY < ry, hx + (rx - hx) * np.clip((YY - hy) / max(ry - hy, 1), 0, 1), rx + (tx - rx) * np.clip((YY - ry) / max(ty - ry, 1), 0, 1))
        L.forma(masa, col, (XX < centro - 0.6, luz), (XX > centro + 1.1, som))
        if lejos:
            m = m.copy()
            z = (m[:, :, 3] > 0) & ~(m[:, :, :3] == TINTA).all(2)
            m[z, :3] = (m[z, :3] * 0.8).astype('uint8')
        if vista in ('S', 'N') and k == 1:
            m = m[:, ::-1]
        L.poner(m, round(tx) - (tob if not (vista in ('S', 'N') and k == 1) else m.shape[1] - 1 - tob), round(py - alza) - alto + 1)

    def brazo(k, delante=True):
        """k = 0 el cercano (o el izquierdo en pantalla). Va al revés que la pierna de su lado."""
        f = (n + 4 * k) % 8
        s = P['brazo'][f] if P else 0
        corre = estado == 'correr'
        lejos = lado and k == 1
        if vista in ('S', 'N'):
            q = -1 if k == 0 else 1
            hx, hy = cx + q * 6.5, hom + 3
            ad = s if vista == 'S' else s  # adelante > 0
            if corre:
                mx, my = hx + q * (1.2 - ad * 1.6), hom + (8 - ad * 2 if vista == 'S' else 8 - ad * 1.5)
                ex, ey = hx + q * 1.8, hom + 7
            else:
                # Hacia la cámara el brazo baja y se cierra; hacia atrás sube y se abre.
                hacia = ad if vista == 'S' else -ad
                mx, my = hx + q * (1 - hacia * 0.9), hom + 10 + hacia * 1.1 + (0 if P else 0)
                ex, ey = hx + q * 1.3, hom + 6.5
        else:
            dy = {'E': 0, 'SE': 0.35, 'NE': -0.35}[vista]
            ox = {'E': (0, 1), 'SE': (-5.5, 5.5), 'NE': (5.5, -5)}[vista][k]
            hx, hy = cx + ox + incl * 0.7, hom + 3 + (0.5 if k == 0 and vista != 'E' else 0)
            amp = (7 if corre else 5) * (1 if vista == 'E' else 0.72)
            mx, my = hx + s * amp, hom + 10 + s * amp * dy - abs(s) * 1.3
            ex, ey = (hx + mx) / 2 - 0.8, hom + 6.8
            if corre:  # codo doblado en ángulo
                ex, ey = hx + s * 3.4 - 1.6, hom + 7
                mx, my = ex + 3.6 + max(0, s) * 1.2, ey + 1.8 - max(0, s) * 4 + min(0, s) * -1
        col, luz = (AZUL_O, AZUL_O) if lejos else (AZUL, AZUL_L)
        puno = 0.62
        qx, qy = ex + (mx - ex) * puno, ey + (my - ey) * puno
        manga = tramo((hx, hy), (ex, ey), 1.9, 1.8) | tramo((ex, ey), (qx, qy), 1.8, 1.7)
        lx, ly = mx - ex, my - ey
        ll = math.hypot(lx, ly) or 1
        fin = ((XX - ex) * lx + (YY - ey) * ly) / ll > ll * puno + 0.3
        L.forma(manga, col, ((XX < hx - 0.4) & (YY < ey), luz), (fin, AZUL_O))
        # La mano: cuatro píxeles de lado sin esquinas, pegada al puño.
        ux, uy = round(mx + lx / ll * 0.9), round(my + ly / ll * 0.9)
        mano = (XX >= ux - 2) & (XX <= ux + 1) & (YY >= uy - 1) & (YY <= uy + 1)
        mano |= (XX >= ux - 1) & (XX <= ux) & (YY == uy + 2)
        L.forma(mano, PIEL_L if lejos else PIEL, None, ((YY >= uy + 1) & (XX >= ux), PIEL_O))

    def torso():
        y = round(hom)
        if vista in ('S', 'N'):
            g = 0
            if P:  # los hombros giran contra las caderas
                g = [1, 1, 0, -1, -1, -1, 0, 1][n] * (1 if vista == 'S' else -1)
            izq = [cx - 5, cx - 6] + [cx - 6] * 9
            der = [cx + 4, cx + 5] + [cx + 5] * 9
            m = filas(y + 1, izq, der)
            L.forma(m, AZUL, ((XX == cx - 6) | (YY == y + 2), AZUL_L), (YY >= y + 11, AZUL_O))
            if vista == 'S':
                a = cx - 3 + g
                L.a[y + 2 : y + 12, a : a + 5] = (*CREMA, 255)
                L.a[y + 2 : y + 12, a + 4] = (*CREMA_O, 255)
                for x in (a - 1, a + 5):
                    L.a[y + 2 : y + 12, x] = (*AZUL_O, 255)
            else:
                L.a[y + 5 : y + 11, cx - 1 + g] = (*AZUL_O, 255)
        elif vista == 'E':
            i = round(incl)
            izq = [cx - 3 + i, cx - 4 + i] + [cx - 4 + round(i * (1 - k / 9)) for k in range(9)]
            der = [cx + 3 + i, cx + 3 + i] + [cx + 4 + round(i * (1 - k / 9)) for k in range(9)]
            m = filas(y + 1, izq, der)
            ord_ = np.array([0] * (y + 1) + der + [0] * (H - y - 1 - len(der)))[:, None]
            L.forma(m, AZUL, (YY == y + 2, AZUL_L), (YY >= y + 11, AZUL_O))
            L.a[m & (XX >= ord_ - 1)] = (*CREMA, 255)
            L.a[m & (XX == ord_ - 2)] = (*AZUL_O, 255)
        else:
            i = round(incl)
            izq = [cx - 5 + i, cx - 6 + i] + [cx - 6 + round(i * (1 - k / 9)) for k in range(9)]
            der = [cx + 4 + i, cx + 5 + i] + [cx + 5 + round(i * (1 - k / 9)) for k in range(9)]
            m = filas(y + 1, izq, der)
            ord_ = np.array([0] * (y + 1) + izq + [0] * (H - y - 1 - len(izq)))[:, None]
            L.forma(m, AZUL, (((XX == ord_) | (YY == y + 2)), AZUL_L), (YY >= y + 11, AZUL_O))
            if vista == 'SE':
                L.a[m & (XX >= ord_ + 5) & (XX <= ord_ + 9)] = (*CREMA, 255)
                L.a[m & (XX == ord_ + 9)] = (*CREMA_O, 255)
                L.a[m & ((XX == ord_ + 4) | (XX == ord_ + 10))] = (*AZUL_O, 255)
            else:
                L.a[m & (XX == ord_ + 7) & (YY > y + 4)] = (*AZUL_O, 255)

    def bufanda():
        y = round(hom)
        i = round(incl)
        a, b = COLA[estado]
        q = n % len(a)
        vuela = {'quieto': 0, 'caminar': 1, 'correr': 3}[estado]
        x0 = cx - 5 + i
        m1 = (x0 - 4.5 - vuela * 0.4, y + 3.2 + a[q] - vuela * 0.4 - respira * 0.5)
        m2 = (x0 - 10 - vuela, y + 5.6 + b[q] - vuela * 0.9)
        cola = tramo((x0, y - 0.3), m1, 1.7, 1.8) | tramo(m1, m2, 1.9, 2.3)
        vec = sum(np.roll(cola, e, x).astype(int) for e, x in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
        cola &= vec > 1
        L.forma(cola, ORO, None, (np.roll(cola, -1, 0) & ~np.roll(cola, -2, 0) | (cola & ~np.roll(cola, -1, 0)), ORO_O))
        anc = 5 if vista == 'E' else 6
        izq = [cx - anc + 1 + i, cx - anc + i, cx - anc + i, cx - anc + 1 + i]
        der = [cx + anc - 2 + i, cx + anc - 1 + i, cx + anc - 1 + i, cx + anc - 2 + i]
        m = filas(y - 2, izq, der)
        L.forma(m, ORO, ((YY == y - 2) | ((YY == y - 1) & (XX < cx + i - 1)), ORO_L), (YY == y + 1, ORO_O))

    def cabeza():
        m = CABEZA[vista]
        if estado == 'quieto' and n == 5 and vista in OJOS:
            m = m.copy()
            for x0, x1 in OJOS[vista]:
                m[12:14, x0:x1] = (*PIEL, 255)
        L.poner(m, cx - 12 + round(incl * 1.4), round(hom) - 20)

    # De atrás hacia adelante.
    if vista == 'E':
        brazo(1); pierna(1); pierna(0); torso(); cabeza(); bufanda(); brazo(0)
    elif vista == 'SE':
        brazo(1); pierna(1); pierna(0); torso(); cabeza(); bufanda(); brazo(0)
    elif vista == 'NE':
        brazo(1); pierna(1); pierna(0); torso(); bufanda(); brazo(0); cabeza()
    elif vista == 'S':
        for k in sorted((0, 1), key=lambda k: P['ade'][(n + 4 * k) % 8] if P else 0): pierna(k)
        torso(); cabeza(); bufanda(); brazo(0); brazo(1)
    else:
        for k in sorted((0, 1), key=lambda k: -P['ade'][(n + 4 * k) % 8] if P else 0): pierna(k)
        brazo(0); brazo(1); torso(); bufanda(); cabeza()
    return Image.fromarray(L.a, 'RGBA'), [CX, SUELO - 2]


CUADROS = {'quieto': 6, 'caminar': 8, 'correr': 8}
VISTAS = ('S', 'SE', 'E', 'NE', 'N')


def tira(z=4, estados=('quieto', 'caminar', 'correr'), vistas=VISTAS, fondo=(163, 189, 63, 255)):
    w, h = 44, 58
    o = Image.new('RGBA', (w * 8, h * len(vistas) * len(estados)), fondo)
    for j, (e, v) in enumerate((e, v) for e in estados for v in vistas):
        for i in range(CUADROS[e]):
            im, _ = dibujar(e, v, i)
            o.alpha_composite(im.crop((CX - 24, 6, CX + 20, 6 + h)), (i * w, j * h))
    return o.resize((o.width * z, o.height * z), 0)


def espejo(x):
    im, (px, py) = x
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT), [im.width - 1 - px, py]


ESPEJO = {'SE': 'SW', 'E': 'W', 'NE': 'NW'}


def piezas():
    """Todos los cuadros para el atlas: {'v-caminar-SE-3': (imagen, [apoyo x, apoyo y])}."""
    d = {}
    for e, n in CUADROS.items():
        for v in VISTAS:
            for i in range(n):
                im, (px, py) = dibujar(e, v, i)
                b = im.getbbox()
                x = im.crop(b), [px - b[0], py - b[1]]
                d[f'v-{e}-{v}-{i}'] = x
                if v in ESPEJO:
                    d[f'v-{e}-{ESPEJO[v]}-{i}'] = espejo(x)
    return d


def giro(estado, z=5, ms=70):
    """GIF de las ocho direcciones con el suelo corriendo debajo, para ver que el pie no patina."""
    ROSA = (('NW', 'N', 'NE'), ('W', None, 'E'), ('SW', 'S', 'SE'))
    w, h = 56, 62
    cuadros = []
    for t in range(8 * 3):
        o = Image.new('RGBA', (w * 3, h * 3), (163, 189, 63, 255))
        for j, f in enumerate(ROSA):
            for i, v in enumerate(f):
                celda = Image.new('RGBA', (w, h), (163, 189, 63, 255) if (i + j) % 2 else (175, 198, 67, 255))
                base = v and {b: a for a, b in ESPEJO.items()}.get(v, v)
                q = -1 if base != v else 1
                if v:
                    px, py = (k * (4 if estado == 'caminar' else 3.84) for k in PASO[estado][base])
                    l = math.hypot(px, py)
                    a = np.array(celda)
                    for m in range(-9, 10):
                        for s in range(-9, 10):
                            for g in (0, 0.5):
                                # Matitas que se repiten cada ciclo y avanzan un octavo por cuadro.
                                x = w / 2 + q * (px * (m + g - t / 8) - py / l * (s * 13 + g * 13))
                                y = 40 + py * (m + g - t / 8) + px / l * (s * 13 + g * 13)
                                for ex, ey in ((0, 0), (0, 1), (2, 0), (1, 1)):
                                    X, Y = int(x) + ex, int(y) + ey
                                    if 0 <= X < w and 0 <= Y < h:
                                        a[Y, X] = (95, 132, 51, 255)
                    celda = Image.fromarray(a, 'RGBA')
                    im, (cx, cy) = dibujar(estado, base, t % 8)
                    if q < 0:
                        im, (cx, cy) = espejo((im, (cx, cy)))
                else:
                    im, (cx, cy) = dibujar('quieto', 'S', (0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 0, 0, 0, 0, 5, 5, 0)[t])
                hoja = Image.new('RGBA', (w, h))
                hoja.paste(im, (w // 2 - cx, 54 - cy))
                celda.alpha_composite(hoja)
                o.paste(celda, (i * w, j * h))
        cuadros.append(o.convert('RGB').resize((o.width * z, o.height * z), 0))
    pal = cuadros[0].quantize(64)
    return [q.quantize(palette=pal, dither=0) for q in cuadros], ms


if __name__ == '__main__':
    tira().save(sys.argv[1])
    for e in ('caminar', 'correr'):
        g, ms = giro(e)
        g[0].save(sys.argv[1].replace('.png', f'-{e}.gif'), save_all=True, append_images=g[1:], duration=ms, loop=0, disposal=1)
