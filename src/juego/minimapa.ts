// Minimapa isométrico: el mundo con la misma proyección 2:1 que la cámara, achicado. El norte, las
// casas y los caminos quedan donde se ven en el juego, y lo que muestra la pantalla es un
// rectángulo dentro del rombo. Pedido de Ricardo: «el mini mapa no tiene sentido q se vea así
// cuando el mundo es isométrico».
//
// En el minimapa, una casilla (x, y) del mundo cae en U = x − y + alto, V = (x + y) / 2 (en
// unidades de casilla) multiplicadas por `f` píxeles. El mundo entero es un rombo de
// (ancho + alto) · f por (ancho + alto) · f / 2.
import { MEDIO_ANCHO, type Camara } from './iso';

export interface ProyeccionMini {
	/** Píxeles del minimapa por unidad de casilla. */
	f: number;
	ancho: number;
	alto: number;
	/** De una posición del mundo (casillas, continua) a píxeles del minimapa. */
	aMini: (x: number, y: number) => { x: number; y: number };
	/** De píxeles del minimapa a la posición del mundo (puede quedar fuera del mapa). */
	deMini: (px: number, py: number) => { x: number; y: number };
	/** Rectángulo [x, y, ancho, alto] del minimapa que corresponde a lo que muestra la cámara. */
	vista: (cam: Camara) => [number, number, number, number];
}

/**
 * Proyección para un mapa de `w` × `h` casillas en un minimapa de `anchoPx` píxeles de ancho.
 * `altoMax` (px isométricos a zoom 1) deja sitio arriba para lo más alto del borde norte.
 */
export function proyeccion(w: number, h: number, anchoPx: number, altoMax = 0): ProyeccionMini {
	const f = anchoPx / (w + h);
	const arriba = Math.ceil((altoMax / MEDIO_ANCHO) * f);
	return {
		f,
		ancho: anchoPx,
		alto: arriba + Math.ceil(((w + h) / 2) * f),
		aMini: (x, y) => ({ x: (x - y + h) * f, y: arriba + ((x + y) / 2) * f }),
		deMini: (px, py) => {
			const U = px / f - h;
			const V = (py - arriba) / f;
			return { x: V + U / 2, y: V - U / 2 };
		},
		vista: (cam) => {
			// La cámara usa píxeles isométricos: u = 32 (x − y), v = 16 (x + y) = 32 · V.
			const cx = (cam.x / MEDIO_ANCHO + h) * f;
			const cy = arriba + (cam.y / MEDIO_ANCHO) * f;
			const w2 = (cam.ancho / cam.zoom / MEDIO_ANCHO) * f;
			const h2 = (cam.alto / cam.zoom / MEDIO_ANCHO) * f;
			return [cx - w2 / 2, cy - h2 / 2, w2, h2];
		}
	};
}

export interface FuenteMini {
	ancho: number;
	alto: number;
	/** Color #rrggbb del suelo (o del techo, si es huella). */
	color: (x: number, y: number) => string;
	/** Alto de lo que hay en la casilla, en píxeles isométricos a zoom 1 (0 si es suelo). */
	altura: (x: number, y: number) => number;
}

export interface Imagen {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

const rgb = (c: string): [number, number, number] => {
	const v = parseInt(c.slice(1), 16);
	return [v >> 16, (v >> 8) & 255, v & 255];
};
const oscurecer = ([r, g, b]: [number, number, number], k: number): [number, number, number] => [r * k, g * k, b * k];

/**
 * Pinta el fondo del minimapa: el suelo de cada píxel (la casilla que cae debajo) y los
 * edificios levantados con su alto, techo arriba y fachada oscurecida, en el orden de la cámara
 * (lo de más abajo tapa a lo de más arriba). Fuera del rombo queda transparente.
 */
export function pintarFondo(img: Imagen, p: ProyeccionMini, m: FuenteMini): void {
	const { width: W, height: H, data } = img;
	const cache = new Map<string, [number, number, number]>();
	const color = (c: string) => {
		let v = cache.get(c);
		if (!v) cache.set(c, (v = rgb(c)));
		return v;
	};
	const poner = (px: number, py: number, c: readonly number[], a = 255) => {
		if (py < 0 || py >= H) return;
		const i = (py * W + px) * 4;
		data[i] = c[0];
		data[i + 1] = c[1];
		data[i + 2] = c[2];
		data[i + 3] = a;
	};
	// 1. Suelo: cada píxel toma la casilla que tiene debajo.
	const casilla = new Int32Array(W * H).fill(-1);
	for (let py = 0; py < H; py++) {
		for (let px = 0; px < W; px++) {
			const w = p.deMini(px + 0.5, py + 0.5);
			const x = Math.floor(w.x);
			const y = Math.floor(w.y);
			if (x < 0 || y < 0 || x >= m.ancho || y >= m.alto) continue;
			casilla[py * W + px] = y * m.ancho + x;
			poner(px, py, color(m.color(x, y)));
		}
	}
	// 2. Lo alto, columna por columna de arriba abajo: fachada hasta el pie y techo encima.
	for (let px = 0; px < W; px++) {
		for (let py = 0; py < H; py++) {
			const k = casilla[py * W + px];
			if (k < 0) continue;
			const x = k % m.ancho;
			const y = (k - x) / m.ancho;
			const alto = m.altura(x, y);
			if (alto <= 0) continue;
			const sube = Math.max(1, Math.round((alto / MEDIO_ANCHO) * p.f));
			const techo = color(m.color(x, y));
			const fachada = oscurecer(techo, 0.62);
			for (let j = 0; j < sube; j++) poner(px, py - j, fachada);
			poner(px, py - sube, techo);
		}
	}
}
