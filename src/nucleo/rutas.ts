// Rutas sobre la cuadrícula: A* en ocho direcciones sin cortar esquinas (una diagonal solo vale si
// las dos casillas ortogonales que roza están libres) y un suavizado que deja tramos rectos solo
// cuando el cuerpo del personaje (un círculo de RADIO casillas) pasa sin rozar nada bloqueado.
import type { Casilla, Mapa } from './mapa';

export interface Punto {
	x: number;
	y: number;
}

/** Radio del cuerpo en casillas. Menor que 0,5 para que quepa por pasillos de una casilla. */
export const RADIO = 0.28;

const VECINOS: readonly (readonly [number, number])[] = [
	[1, 0], [-1, 0], [0, 1], [0, -1],
	[1, 1], [1, -1], [-1, 1], [-1, -1]
];

/** ¿Se puede dar un paso de (x,y) a (x+dx,y+dy)? Las diagonales no saltan por esquinas bloqueadas. */
export function pasoValido(mapa: Mapa, x: number, y: number, dx: number, dy: number): boolean {
	if (mapa.bloqueada(x + dx, y + dy)) return false;
	if (dx !== 0 && dy !== 0) {
		if (mapa.bloqueada(x + dx, y) || mapa.bloqueada(x, y + dy)) return false;
	}
	return true;
}

/** A* con montículo binario. Devuelve las casillas desde `desde` hasta `hasta`, o null. */
export function buscarRuta(mapa: Mapa, desde: Casilla, hasta: Casilla): Casilla[] | null {
	const [sx, sy] = desde;
	const [gx, gy] = hasta;
	if (mapa.bloqueada(sx, sy) || mapa.bloqueada(gx, gy)) return null;
	const W = mapa.ancho;
	const n = W * mapa.alto;
	const g = new Float64Array(n).fill(Infinity);
	const padre = new Int32Array(n).fill(-1);
	const cerrado = new Uint8Array(n);
	const h = (x: number, y: number) => {
		const ax = Math.abs(x - gx);
		const ay = Math.abs(y - gy);
		return Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);
	};
	// Montículo de índices ordenado por f; desempata hacia la casilla más cercana a la meta.
	const heap: number[] = [];
	const f = new Float64Array(n).fill(Infinity);
	const menor = (a: number, b: number) => f[a] < f[b] || (f[a] === f[b] && g[a] > g[b]);
	const subir = (i: number) => {
		while (i > 0) {
			const p = (i - 1) >> 1;
			if (!menor(heap[i], heap[p])) break;
			[heap[i], heap[p]] = [heap[p], heap[i]];
			i = p;
		}
	};
	const bajar = (i: number) => {
		for (;;) {
			const l = 2 * i + 1;
			const r = l + 1;
			let m = i;
			if (l < heap.length && menor(heap[l], heap[m])) m = l;
			if (r < heap.length && menor(heap[r], heap[m])) m = r;
			if (m === i) break;
			[heap[i], heap[m]] = [heap[m], heap[i]];
			i = m;
		}
	};
	const inicio = sy * W + sx;
	const meta = gy * W + gx;
	g[inicio] = 0;
	f[inicio] = h(sx, sy);
	heap.push(inicio);
	while (heap.length) {
		const actual = heap[0];
		const ultimo = heap.pop()!;
		if (heap.length) {
			heap[0] = ultimo;
			bajar(0);
		}
		if (cerrado[actual]) continue;
		cerrado[actual] = 1;
		if (actual === meta) break;
		const x = actual % W;
		const y = (actual - x) / W;
		for (const [dx, dy] of VECINOS) {
			if (!pasoValido(mapa, x, y, dx, dy)) continue;
			const v = (y + dy) * W + (x + dx);
			if (cerrado[v]) continue;
			const ng = g[actual] + (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1);
			if (ng < g[v]) {
				g[v] = ng;
				f[v] = ng + h(x + dx, y + dy);
				padre[v] = actual;
				heap.push(v);
				subir(heap.length - 1);
			}
		}
	}
	if (!cerrado[meta]) return null;
	const ruta: Casilla[] = [];
	for (let i = meta; i !== -1; i = padre[i]) ruta.push([i % W, Math.floor(i / W)]);
	return ruta.reverse();
}

/** ¿Toca el círculo de centro (px,py) y radio r alguna casilla bloqueada? */
export function chocaCirculo(mapa: Mapa, px: number, py: number, r = RADIO): boolean {
	const x0 = Math.floor(px - r);
	const x1 = Math.floor(px + r);
	const y0 = Math.floor(py - r);
	const y1 = Math.floor(py + r);
	for (let y = y0; y <= y1; y++) {
		for (let x = x0; x <= x1; x++) {
			if (!mapa.bloqueada(x, y)) continue;
			const cx = Math.max(x, Math.min(px, x + 1));
			const cy = Math.max(y, Math.min(py, y + 1));
			const dx = px - cx;
			const dy = py - cy;
			if (dx * dx + dy * dy < r * r - 1e-9) return true;
		}
	}
	return false;
}

/** ¿Pasa el cuerpo en línea recta de a hasta b sin rozar nada bloqueado? */
export function hayPaso(mapa: Mapa, a: Punto, b: Punto, r = RADIO): boolean {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const pasos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.05));
	for (let i = 0; i <= pasos; i++) {
		const t = i / pasos;
		if (chocaCirculo(mapa, a.x + dx * t, a.y + dy * t, r)) return false;
	}
	return true;
}

/** Centro de una casilla en coordenadas continuas. */
export const centro = ([x, y]: Casilla): Punto => ({ x: x + 0.5, y: y + 0.5 });

/**
 * Suaviza una ruta de casillas desde un punto continuo: junta tramos mientras haya paso recto.
 * El primer punto es `desde` tal cual; el resto son centros de casilla.
 */
export function suavizar(mapa: Mapa, desde: Punto, casillas: readonly Casilla[]): Punto[] {
	const puntos = casillas.map(centro);
	const salida: Punto[] = [desde];
	let ancla = desde;
	let i = 0;
	// Si ya estamos casi en el centro de la primera casilla, no hace falta pasar por él.
	if (puntos.length && Math.hypot(puntos[0].x - desde.x, puntos[0].y - desde.y) < 1e-6) i = 1;
	while (i < puntos.length) {
		let mejor = i;
		for (let j = puntos.length - 1; j > i; j--) {
			if (hayPaso(mapa, ancla, puntos[j])) {
				mejor = j;
				break;
			}
		}
		salida.push(puntos[mejor]);
		ancla = puntos[mejor];
		i = mejor + 1;
	}
	return salida;
}

/** La casilla libre más cercana a (x,y) dentro de un radio, para toques sobre agua o roca. */
export function casillaLibreCercana(mapa: Mapa, x: number, y: number, radio = 6): Casilla | null {
	let mejor: Casilla | null = null;
	let mejorD = Infinity;
	for (let dy = -radio; dy <= radio; dy++) {
		for (let dx = -radio; dx <= radio; dx++) {
			const cx = x + dx;
			const cy = y + dy;
			if (mapa.bloqueada(cx, cy)) continue;
			const d = dx * dx + dy * dy;
			if (d < mejorD) {
				mejorD = d;
				mejor = [cx, cy];
			}
		}
	}
	return mejor;
}
