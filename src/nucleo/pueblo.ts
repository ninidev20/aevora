// El pueblo del molino montado con el kit de Arais («Aevora-Molino-Kit», datos/molino-kit.json).
// Las cajas lisas del pueblo ampliado se cambian por casas, molino, panadería, calle y obstáculos
// del claro, cada uno con la huella que trae el kit. Las huellas viejas del pueblo (bloques de
// 10 × 10 que salían de ampliar el plano) se liberan y bloquea solo lo que se dibuja.
//
// Coordenadas del mundo ampliado (253 × 304). La colocación es propuesta de Klarihel: los
// edificios del plano de Arais quedan en su bloque, junto a sus anclas (Nela al pie del molino,
// el horno sobre su ancla, la casa B en su sitio), y se suman casas y objetos para que el pueblo
// de 76 × 76 no se vea vacío.
import kit from '../../datos/molino-kit.json';
import type { DatosMundo } from './mapa';
import { escalarRect } from './escala';

export interface Pieza {
	archivo: string;
	ancho: number;
	alto: number;
	apoyo: [number, number];
	huella: [number, number];
	bloquea: boolean;
	eje?: [number, number];
	pivote?: [number, number];
	matriz?: [number, number, number, number];
	mascara?: number;
}
export interface Capa {
	id: string;
	desplazamiento: [number, number];
	giro?: boolean;
}
export interface Montaje {
	huella: [number, number];
	bloquea: boolean;
	accesoRelativo?: [number, number];
	libres?: [number, number][];
	capas: Capa[];
}

export const PIEZAS = kit.piezas as unknown as Record<string, Pieza>;
export const MONTAJES = kit.montajes as unknown as Record<string, Montaje>;

/** Algo puesto en el pueblo: un montaje (casa, molino, panadería) o una pieza suelta. */
export interface Colocacion {
	id: string;
	/** Primera casilla de la huella (la de menor x e y). */
	i: number;
	j: number;
	/** Para la rueda del molino: gira cuando el agua vuelve (estado del mundo). */
	rueda?: boolean;
}

/** Huella [a, b] de lo colocado. */
export function huellaDe(id: string): [number, number] {
	return (MONTAJES[id] ?? PIEZAS[id]).huella;
}

/** Casillas que bloquea lo colocado (sin las libres del montaje). */
export function bloqueadas(c: Colocacion): [number, number][] {
	const m = MONTAJES[c.id];
	const p = PIEZAS[c.id];
	if (!(m ?? p).bloquea) return [];
	const [a, b] = huellaDe(c.id);
	const libres = new Set((m?.libres ?? []).map(([x, y]) => `${x},${y}`));
	const out: [number, number][] = [];
	for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) if (!libres.has(`${x},${y}`)) out.push([c.i + x, c.j + y]);
	return out;
}

/** El bloque del pueblo del molino en el mundo ampliado (24 × 24 desde 28,72 en el plano). */
export const PUEBLO = escalarRect(28, 72, 51, 95);

// Fila de muro de una casilla de grueso entre x0 y x1 (piezas de 3), en la fila y.
const muro = (x0: number, x1: number, y: number): Colocacion[] => {
	const out: Colocacion[] = [];
	for (let x = x0; x + 2 <= x1; x += 3) out.push({ id: 'muro-x', i: x, j: y });
	return out;
};

export const COLOCACIONES: readonly Colocacion[] = [
	// Edificios del plano, junto a sus anclas.
	{ id: 'molino-activo', i: 109, j: 262, rueda: true }, // Nela, el patio y el corredor al pie (y 266-271)
	{ id: 'panaderia-horno', i: 145, j: 270 }, // el horno queda justo al norte de su ancla (146, 276)
	{ id: 'casa-sillar', i: 142, j: 255 }, // casa B, puerta al este
	{ id: 'casa-cal', i: 107, j: 236 }, // casa A, puerta al sur
	{ id: 'casa-roble', i: 111, j: 239 },
	// Casas nuevas para llenar el pueblo ampliado (propuesta).
	{ id: 'casa-roble', i: 150, j: 255 },
	{ id: 'casa-sillar', i: 134, j: 235 },
	{ id: 'casa-cal', i: 150, j: 282 },
	// Muros del pueblo (antes 1 casilla del plano, 3 del mundo): una fila de piezas de muro.
	...muro(104, 118, 248),
	...muro(133, 156, 248),
	// Calle y plaza.
	{ id: 'farol', i: 119, j: 292 },
	{ id: 'farol', i: 133, j: 292 },
	{ id: 'farol', i: 119, j: 300 },
	{ id: 'farol', i: 133, j: 300 },
	{ id: 'farol-flor', i: 115, j: 276 },
	{ id: 'farol-flor', i: 137, j: 276 },
	{ id: 'banco-plaza', i: 124, j: 279 },
	{ id: 'banco-plaza', i: 132, j: 279 },
	{ id: 'maceta-plaza', i: 125, j: 272 },
	{ id: 'maceta-plaza', i: 132, j: 272 },
	{ id: 'arbol-oro', i: 136, j: 268 },
	{ id: 'cerezo', i: 114, j: 283 },
	{ id: 'manzano', i: 104, j: 240 },
	{ id: 'manzano', i: 156, j: 262 },
	{ id: 'cerezo', i: 139, j: 283 },
	{ id: 'carreta', i: 102, j: 256 },
	{ id: 'barril', i: 106, j: 257 },
	{ id: 'barril', i: 107, j: 258 },
	{ id: 'cajas-plaza', i: 150, j: 272 },
	{ id: 'barril', i: 149, j: 270 },
	{ id: 'banco', i: 141, j: 279 },
	{ id: 'maceta', i: 141, j: 258 },
	{ id: 'cerca-x', i: 146, j: 260 },
	{ id: 'cerca-y', i: 148, j: 255 },
	// Obstáculos del claro de entrenamiento, al norte del arco (dejan libre el duelo en x 122-126).
	{ id: 'roca', i: 115, j: 242 },
	{ id: 'tronco-x', i: 128, j: 240 },
	{ id: 'tocon', i: 120, j: 238 },
	{ id: 'monolito', i: 131, j: 244 },
	{ id: 'caja', i: 119, j: 245 },
	{ id: 'muro-y', i: 135, j: 240 },
	{ id: 'tronco-y', i: 113, j: 230 }
];

/** La rueda del molino: casillas que bloquea al oeste del molino (su huella de 1 × 3). */
export function casillasRueda(c: Colocacion): [number, number][] {
	return [0, 1, 2].map((k) => [c.i - 1, c.j + k] as [number, number]);
}

/** El pozo del plano, 2 × 2 en el centro de su bloque (40-41, 86-87 en el plano). */
export const POZO = { i: 127, j: 273, a: 2, b: 2 };

/**
 * Pone el pueblo montado sobre el arco ampliado: libera las huellas viejas del bloque del pueblo
 * y bloquea las del kit ('K') y el pozo ('P'). Lo de fuera del pueblo no cambia.
 */
export function montarPueblo(datos: DatosMundo, colocaciones: readonly Colocacion[] = COLOCACIONES): DatosMundo {
	const [W, H] = datos.dimensions;
	const col = datos.collisionGrid.map((f) => f.split(''));
	const tipos = (datos.tiposHuella ?? datos.collisionGrid.map((f) => f.replace(/#/g, 'E'))).map((f) => f.split(''));
	const [x0, y0, x1, y1] = PUEBLO;
	for (let y = y0; y <= y1; y++)
		for (let x = x0; x <= x1; x++)
			if (col[y][x] === '#') {
				col[y][x] = '.';
				tipos[y][x] = '.';
			}
	const poner = (x: number, y: number, t: string) => {
		if (x < 0 || y < 0 || x >= W || y >= H) throw new Error(`Fuera del mapa: ${x},${y}`);
		col[y][x] = '#';
		tipos[y][x] = t;
	};
	for (const c of colocaciones) {
		for (const [x, y] of bloqueadas(c)) poner(x, y, 'K');
		if (c.rueda) for (const [x, y] of casillasRueda(c)) poner(x, y, 'K');
	}
	for (let y = 0; y < POZO.b; y++) for (let x = 0; x < POZO.a; x++) poner(POZO.i + x, POZO.j + y, 'P');
	return { ...datos, collisionGrid: col.map((f) => f.join('')), tiposHuella: tipos.map((f) => f.join('')) };
}
