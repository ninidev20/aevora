// Escala del mundo del arco. El plano de Arais (datos/mundo-arco-01.json, 80 × 96) sigue siendo la
// fuente de verdad: sus coordenadas, misiones y sectores no cambian. El juego lo amplía al cargar
// para que el pueblo del molino pase de 24 × 24 a 76 × 76 casillas (unas 10 veces el área) y el
// resto del arco crezca en la misma proporción. Decisión de Ricardo del 2026-12-21 (Panamá):
// «Sí, 76 × 76».
//
// Cada casilla del plano se convierte en un bloque de 3 o 4 casillas por lado (factor 19/6): la
// casilla i del plano ocupa de floor(i·19/6) a floor((i+1)·19/6) − 1. Así un tramo de 24 casillas
// mide siempre 76, y caminos, canales y huellas conservan su forma y sus conexiones.
import type { Ancla, Casilla, DatosMundo } from './mapa';

export const ESCALA_NUM = 19;
export const ESCALA_DEN = 6;
/** Factor del plano al mundo (≈ 3,17). */
export const ESCALA = ESCALA_NUM / ESCALA_DEN;
/** Identifica la escala en el guardado: una posición guardada con otra escala no vale. */
export const MUNDO_ESCALA = `arco-01×${ESCALA_NUM}/${ESCALA_DEN}`;

/** Primera casilla del mundo que corresponde a la casilla i del plano. */
export const desde = (i: number): number => Math.floor((i * ESCALA_NUM) / ESCALA_DEN);
/** Casilla del plano que contiene la casilla j del mundo. */
export const delPlano = (j: number): number => Math.ceil(((j + 1) * ESCALA_DEN) / ESCALA_NUM) - 1;

/** Casilla central del bloque que ocupa una casilla del plano (siempre del mismo terreno). */
export function escalarCasilla(c: Casilla): Casilla {
	const centro = (i: number) => {
		const a = desde(i);
		const largo = desde(i + 1) - a;
		return a + Math.floor((largo - 1) / 2);
	};
	return [centro(c[0]), centro(c[1])];
}

/** Rectángulo del mundo [x0, y0, x1, y1] (inclusivo) que ocupa un rectángulo del plano. */
export function escalarRect(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
	return [desde(x0), desde(y0), desde(x1 + 1) - 1, desde(y1 + 1) - 1];
}

/** Ancla del mundo: su casilla central y el bloque entero en que cuenta como «estar ahí». */
export interface AnclaEscalada extends Ancla {
	/** Casilla del plano de Arais (la de mundo-arco-01.json). */
	plano: [number, number];
	/** Bloque [x0, y0, x1, y1] del mundo que ocupa la casilla del plano. */
	area: [number, number, number, number];
}

/**
 * Qué clase de huella es cada casilla bloqueada por un edificio, según la forma del grupo en el
 * plano: 'M' muro (una casilla de grueso), 'P' pieza pequeña (4 casillas o menos: el pozo, la
 * balanza), 'E' edificio. Sirve para darles altura distinta al dibujar.
 */
function tiposDeHuella(grid: string[], ancho: number, alto: number): string[][] {
	const tipo: string[][] = Array.from({ length: alto }, () => Array<string>(ancho).fill('.'));
	const visto = new Uint8Array(ancho * alto);
	for (let y = 0; y < alto; y++) {
		for (let x = 0; x < ancho; x++) {
			if (grid[y][x] !== '#' || visto[y * ancho + x]) continue;
			const pila: [number, number][] = [[x, y]];
			const grupo: [number, number][] = [];
			visto[y * ancho + x] = 1;
			while (pila.length) {
				const [a, b] = pila.pop()!;
				grupo.push([a, b]);
				for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
					const nx = a + dx;
					const ny = b + dy;
					if (nx < 0 || ny < 0 || nx >= ancho || ny >= alto || visto[ny * ancho + nx] || grid[ny][nx] !== '#') continue;
					visto[ny * ancho + nx] = 1;
					pila.push([nx, ny]);
				}
			}
			const xs = grupo.map((g) => g[0]);
			const ys = grupo.map((g) => g[1]);
			const w = Math.max(...xs) - Math.min(...xs) + 1;
			const h = Math.max(...ys) - Math.min(...ys) + 1;
			const t = Math.min(w, h) === 1 ? 'M' : grupo.length <= 4 ? 'P' : 'E';
			for (const [a, b] of grupo) tipo[b][a] = t;
		}
	}
	return tipo;
}

/** El arco ampliado: terreno, colisión, tipos de huella y anclas en coordenadas del mundo. */
export function escalarMundo(datos: DatosMundo): DatosMundo {
	const [ancho, alto] = datos.dimensions;
	const W = desde(ancho);
	const H = desde(alto);
	const tipos = tiposDeHuella(datos.collisionGrid, ancho, alto);
	const filas = (fuente: (x: number, y: number) => string): string[] => {
		const salida: string[] = [];
		for (let Y = 0; Y < H; Y++) {
			const y = delPlano(Y);
			let fila = '';
			for (let X = 0; X < W; X++) fila += fuente(delPlano(X), y);
			salida.push(fila);
		}
		return salida;
	};
	const markers: AnclaEscalada[] = datos.markers.map((m) => {
		const [x, y] = m.tile;
		return { ...m, tile: [...escalarCasilla([x, y])] as [number, number], plano: [x, y], area: escalarRect(x, y, x, y) };
	});
	return {
		...datos,
		dimensions: [W, H],
		terrain: filas((x, y) => datos.terrain[y][x]),
		collisionGrid: filas((x, y) => datos.collisionGrid[y][x]),
		tiposHuella: filas((x, y) => tipos[y][x]),
		markers
	};
}
