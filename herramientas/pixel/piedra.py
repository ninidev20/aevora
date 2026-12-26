"""La piedra con cristales del sendero: los píxeles de la lámina 11 de Arais, y cómo se mueve.

QUIETO es su dibujo celda por celda (40 × 40, la cuadrícula real de esa pieza). La roca y su abertura
quedan intactas: solo se mueven las patas, el rebote, el parpadeo y el brillo que recorre los cristales.
Arais la dibujó de frente, así que camina de lado, como un cangrejo, sin darnos la espalda.
"""
import numpy as np
from PIL import Image

PAL = dict(a='ecd0b6', b='d7b5a0', c='b9e9f3', d='73c1e4', e='c59e92', f='b08884', g='4b8dc8', i='8c6675', j='71537c', k='61588f', l='3e408d', x='371332')
PAL = {k: tuple(int(v[n : n + 2], 16) for n in (0, 2, 4)) for k, v in PAL.items()}
QUIETO = """
...................xxxxxxxx...............
................xxxxaaaaaaaxx.............
.............xxxxaaaaaaaaaiix.............
.............xbxaaaaaaaaffiiix............
.............xbbbaaaaaaaffiiixx...........
...........xxxbbbiiiiiibbbiiiix...........
...........xabbbbijjjjjbbbbiiixxxx........
........xxxaaaaajjcccckjbbbiiiiiixxx......
.......xxaaaaaaajcccccgjjbaaabbbbbix......
......xxaaaaaajjcccccgggkjaaabbbbbixxx....
......xaaaaaajjkcccccggggkjjaabbbbiiixx...
....xxxbjjjjjjggggglgggggcccjjbbbiiiiix...
....xxbbjjcccgggggglggggccccddjjfiiiiix...
...xxxbbjjcccdgggggllgggddcddddjfiiiiix...
.xxxaaabjkggddggllllllllddddggjjfiiiiixx..
xxaaaaajjkggddlllllllllllddggggjfiiffffx..
xaaaajjjccggllllllllllllllggggkjaafffffxx.
xeejjkccccddlllaalllllllllggggkjaaafffffxx
xeejjccccdddlllaallllaallllgdddjjaaaafffix
xeejjdddgggglllaallllaalllccddddjbbbiiiiix
xeejjdddgggglllllllllaalllddcdddjeebiiiiix
xeefjjjkggggllllllllllllllddddkjjbeeiiiiix
xeeeaaajkkggcccclllllllllcccjjjbbeeeiiiiix
xxxeeebbjjcccccggglllllcccccjeeeebiiiiixx.
..xeeebbjjccccgggglllllccckkjeeeeeiiiiixx.
..xxefffjjdddggggggcccccccjieeeeiiiiiix...
...xefffjjkddgggggcccccjeeeeeeeeiiiixxx...
...xefffffjjjkkkkcccckjjeeeeeeeeiiiixx....
...xxxxfffiiiiiikccccjeeeeeiieeeiixxxx....
......xxxxxiiiiijjcccjeeeeeiiiiixxx.......
.......xxxxxxiiiijjjjjeeeiiiiiiixxx.......
.......xxxeexxxiiiieffeeiiiiiixxx.........
....xxxxaaaeeexxxxieffiiiiixxxxx..........
....xxaaaaaeeexx.xxxxxxxxxxfffxx..........
....xxiiiaaeexxx.......xxiffbbbxx.........
....xxxiiiieex..........xxbbbbbbx.........
......xxiiiixx.........xxbbbbbbbx.........
......xxxiiix..........xxbbbbbxxx.........
.......xxxxxx..........xxbbbbbx...........
.........................xxxxxx...........
""".strip('\n').split('\n')

# Las patas, completas por arriba para que asomen al moverse. (mapa, columna, renglón)
PATA = {
    'izq': (""".....xxxxxxx.
...xxbeeeeex.
xxxxaaaaeeex.
xxaaaaaaeeexx
xxiiiaaaeexxx
xxxxiiiieex..
..xxiiiixx...
..xxiiiix....
...xxxxxx....""", 4, 30),
    'der': (""".xxxxxxxx..
.xffffffx..
xxffffffxx.
xxiffbbbxx.
.xxbbbbbbx.
xxbbbbbbbx.
xxbbbbbxx..
xxbbbbbx...
..xxxxx....""", 23, 31),
}
W, H = 52, 50
OX, OY = 6, 8
# Brillo: qué tan claro queda cada tono de cristal cuando le pasa la luz por encima.
BRILLO = {'g': 'd', 'k': 'g', 'd': 'c', 'c': None}
BLANCO = (238, 253, 255)
AVANCE = 10
CUADROS = {'quieto': 6, 'caminar': 8}


def cuerpo():
    """La roca sin patas: cierra por abajo con su propio contorno."""
    f = [list(r) for r in QUIETO[:34]]
    for y, x0, x1 in ((31, 13, 40), (32, 15, 29), (33, 17, 27)):
        f[y] = [k if x0 <= x < x1 else '.' for x, k in enumerate(f[y])]
    f[31][12] = f[32][14] = f[32][15] = 'x'
    return f


def dibujar(estado, n):
    a = np.zeros((H, W, 4), 'uint8')

    def punto(x, y, k):
        a[OY + y, OX + x] = (*(PAL[k] if isinstance(k, str) else k), 255)

    f = cuerpo()
    cristal = lambda x, y: f[y][x] in 'cdgk' and 5 < y < 31
    ojos = [(x, y) for y in range(16, 22) for x in range(12, 24) if f[y][x] == 'a']
    for x, y in ojos:
        f[y][x] = 'l'
    bajo = 0
    sube = {'izq': 0, 'der': 0}
    va = {'izq': 0, 'der': 0}
    luz = None
    if estado == 'quieto':
        # 0 quieta; 1 respira; 2 parpadea; 3, 4 y 5 la luz cruza los cristales.
        bajo = 1 if n == 1 else 0
        luz = {3: 26, 4: 38, 5: 50}.get(n)
    else:
        # Cada pata: apoyada retrocede cuatro cuadros, luego se levanta y pasa adelante.
        dx = [2, 1, -1, -2, -2, -1, 1, 2]
        dy = [0, 0, 0, 0, 1, 3, 3, 1]
        for pata, k in (('izq', n), ('der', (n + 4) % 8)):
            va[pata], sube[pata] = dx[k], dy[k]
        bajo = [1, 0, -1, -1, 1, 0, -1, -1][n]
        luz = 14 + n * 8
    for pata, (t, x0, y0) in PATA.items():
        for j, r in enumerate(t.split('\n')):
            for i, k in enumerate(r):
                if k != '.':
                    punto(x0 + i + va[pata], y0 + j - sube[pata], k)
    # Al caminar se mece: la mitad de arriba se inclina hacia la pata que apoya.
    mece = 0 if estado == 'quieto' else [0, 1, 1, 0, 0, -1, -1, 0][n]
    for y, r in enumerate(f):
        s = mece if y < 15 else 0
        for x, k in enumerate(r):
            if k == '.':
                continue
            if luz is not None and cristal(x, y) and abs(x + y - luz) < 3 and k in BRILLO:
                k = BRILLO[k] or BLANCO
            punto(x + s, y + bajo, k)
    for x, y in ojos:
        if estado == 'quieto' and n == 2 and (x, y + 1) in ojos:
            continue
        punto(x, y + bajo, 'a')
    return Image.fromarray(a, 'RGBA'), [OX + 19, OY + 36]


def piezas():
    d = {}
    for e, m in CUADROS.items():
        for i in range(m):
            im, (px, py) = dibujar(e, i)
            b = im.getbbox()
            d[f'piedra-{e}-{i}'] = im.crop(b), [px - b[0], py - b[1]]
    return d
