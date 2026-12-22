// La ribera del arco ampliado con el kit de Arais («Aevora-Ribera-Kit», datos/ribera-kit.json):
// dónde hay agua, cómo se arman los cuatro puentes y qué orilla lleva cada casilla de agua.
// Solo datos y reglas; el dibujo está en src/juego/ribera.ts.
//
// Coordenadas continuas del juego: la casilla (x, y) va de x a x + 1. El kit da los centros de
// casilla (i + u, j + v), así que aquí se les suma 0,5.
import ribera from '../../datos/ribera-kit.json';
import type { Mapa } from './mapa';

export interface Puente {
	i: number;
	j: number;
	largo: number;
	ancho: number;
	eje: 'x' | 'y';
}
export const PUENTES = ribera.enMapa.puentes as Puente[];

/** Una pieza del puente con el centro donde se proyecta (coordenadas continuas). */
export interface PiezaPuente {
	id: string;
	x: number;
	y: number;
}

/**
 * Las piezas de un puente (montaje.js de Arais): tablero con umbrales en las puntas, baranda y
 * postes del fondo (detrás de quien cruza) y del frente (delante).
 */
export function piezasPuente(p: Puente): { tablero: PiezaPuente[]; fondo: PiezaPuente[]; frente: PiezaPuente[] } {
	const { largo, ancho, eje, i, j } = p;
	const tablero: PiezaPuente[] = [];
	const fondo: PiezaPuente[] = [];
	const frente: PiezaPuente[] = [];
	const agregar = (lista: PiezaPuente[], id: string, u: number, v: number) =>
		lista.push({ id, x: i + (eje === 'x' ? u : v) + 0.5, y: j + (eje === 'x' ? v : u) + 0.5 });
	for (let u = 0; u < largo; u++) for (let v = 0; v < ancho; v++) agregar(tablero, `piso-${eje}-${1 + ((u + v * 2 + Math.floor(u / 4)) % 3)}`, u, v);
	for (let v = 0; v < ancho; v++) for (const u of [-0.5, largo - 0.5]) agregar(tablero, `umbral-${eje}`, u, v);
	for (const lista of [fondo, frente]) {
		const delante = lista === frente;
		const v = delante ? ancho - 1 : 0;
		for (let u = 0; u < largo; u++) agregar(lista, `baranda-${eje}-${delante ? 'frente' : 'fondo'}`, u, v);
		for (let u = 0; u <= largo; u++) {
			const fin = u === 0 || u === largo;
			if (fin || (u % 2 === 0 && u < largo - 1)) agregar(lista, fin ? 'pilar-remate' : 'pilar-tramo', u - 0.5, v + (delante ? 0.5 : -0.5));
		}
	}
	return { tablero, fondo, frente };
}

/** Casillas que cubre el tablero de un puente. */
export function casillasPuente(p: Puente): [number, number][] {
	const out: [number, number][] = [];
	for (let u = 0; u < p.largo; u++) for (let v = 0; v < p.ancho; v++) out.push(p.eje === 'x' ? [p.i + u, p.j + v] : [p.i + v, p.j + u]);
	return out;
}

const aguas = new WeakMap<Mapa, (x: number, y: number) => boolean>();
/**
 * ¿Hay agua en la casilla? El canal (~) y el tramo de puente (=) que pasa sobre él: el que tiene
 * canal en la misma columna justo antes o después del puente.
 */
export function aguaDe(mapa: Mapa): (x: number, y: number) => boolean {
	let f = aguas.get(mapa);
	if (f) return f;
	const sobreRio = new Set<string>();
	for (const p of PUENTES)
		for (const [x, y] of casillasPuente(p)) {
			const antes = p.eje === 'x' ? mapa.terreno(x, p.j - 1) : mapa.terreno(p.i - 1, y);
			const despues = p.eje === 'x' ? mapa.terreno(x, p.j + p.ancho) : mapa.terreno(p.i + p.ancho, y);
			if (antes === '~' || despues === '~') sobreRio.add(`${x},${y}`);
		}
	f = (x, y) => {
		if (!mapa.dentro(x, y)) return false;
		const t = mapa.terreno(x, y);
		return t === '~' || (t === '=' && sobreRio.has(`${x},${y}`));
	};
	aguas.set(mapa, f);
	return f;
}

/** Orilla de una casilla de agua: 1 hacia −x, 2 hacia +x, 4 hacia −y, 8 hacia +y donde hay tierra (el puente no cuenta). */
export function mascaraOrilla(mapa: Mapa, x: number, y: number): number {
	const agua = aguaDe(mapa);
	const tierra = (a: number, b: number) => mapa.dentro(a, b) && !agua(a, b) && mapa.terreno(a, b) !== '=';
	return (tierra(x - 1, y) ? 1 : 0) | (tierra(x + 1, y) ? 2 : 0) | (tierra(x, y - 1) ? 4 : 0) | (tierra(x, y + 1) ? 8 : 0);
}

/** El reflejo vigente de una base de agua (tres cuadros con un reloj compartido). */
export function brillo(base: string, ms: number): string {
	const a = (ribera.agua.animaciones as Record<string, { cuadros: string[]; ms: number }>)[base];
	return a.cuadros[Math.floor(ms / a.ms) % a.cuadros.length];
}
