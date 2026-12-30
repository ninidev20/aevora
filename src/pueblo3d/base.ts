// Medidas y números al azar que comparten el pueblo y la zona de la fuente al claro.
/** Altura de la terraza del norte y de la hondonada del huerto, en casillas. */
export const TERRAZA = 2.4;
export const HONDO = -1.6;
/** Cuánto baja el agua respecto a su orilla. */
export const AGUA = 0.55;

/** Números al azar que siempre dan lo mismo para la misma casilla. */
export function azar(x: number, y: number, s = 0): number {
	let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Ruido suave entre 0 y 1. */
export function ruido(x: number, y: number, s = 0): number {
	const i = Math.floor(x);
	const j = Math.floor(y);
	const u = (x - i) * (x - i) * (3 - 2 * (x - i));
	const v = (y - j) * (y - j) * (3 - 2 * (y - j));
	const a = azar(i, j, s) + (azar(i + 1, j, s) - azar(i, j, s)) * u;
	const b = azar(i, j + 1, s) + (azar(i + 1, j + 1, s) - azar(i, j + 1, s)) * u;
	return a + (b - a) * v;
}

/** Distancia de un punto a un tramo recto. */
export function aTramo(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
	const dx = bx - ax;
	const dy = by - ay;
	const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
	// Raíz a mano: `Math.hypot` es mucho más lenta y esto se llama cientos de miles de veces al abrir.
	const px = x - ax - dx * t;
	const py = y - ay - dy * t;
	return Math.sqrt(px * px + py * py);
}

type Tramo = readonly [ax: number, ay: number, bx: number, by: number, radio: number];
/** ¿Pasa por aquí alguno de estos caminos? Descarta primero por caja: se pregunta cientos de miles de veces al abrir. */
export function enTramos(lista: readonly Tramo[]): (x: number, y: number, mas?: number) => boolean {
	const d = new Float64Array(lista.length * 9);
	lista.forEach(([ax, ay, bx, by, r], i) => d.set([ax, ay, bx - ax, by - ay, r, Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.min(ay, by) - r, Math.max(ay, by) + r], i * 9));
	return (x, y, mas = 0) => {
		for (let i = 0; i < d.length; i += 9) {
			if (x < d[i + 5] - mas || x > d[i + 6] + mas || y < d[i + 7] - mas || y > d[i + 8] + mas) continue;
			const [dx, dy] = [d[i + 2], d[i + 3]];
			const [px, py] = [x - d[i], y - d[i + 1]];
			const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
			const [qx, qy] = [px - dx * t, py - dy * t];
			const r = d[i + 4] + mas;
			if (r > 0 && qx * qx + qy * qy < r * r) return true;
		}
		return false;
	};
}
