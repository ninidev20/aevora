// El suelo en pixel art, hecho con código: cada píxel sabe en qué punto del mundo cae y toma su
// color de ahí. Por eso los bordes entre hierba, tierra y losa son irregulares y no se ve ninguna
// cuadrícula, aunque por debajo se siga caminando por casillas.
// Se pinta en cuadros de 96 × 96 píxeles, solo lo que entra en pantalla y con un tope de tiempo por
// cuadro, para que se pueda caminar desde el primer instante.
import { azar, CENTRO, LIMITE, RADIO, sueloEn, type Cosa, type Suelo } from './mundo';
import type { Mapa } from '../nucleo/mapa';

/** Media casilla en píxeles finales: rombo de 32 × 16. */
export const MW = 16;
export const MH = 8;
export const aIso = (x: number, y: number) => ({ u: (x - y) * MW, v: (x + y) * MH });
export const deIso = (u: number, v: number) => ({ x: (u / MW + v / MH) / 2, y: (v / MH - u / MW) / 2 });

export const LADO = 96;

type RGB = [number, number, number];
const c = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const HIERBA = ['7fa84f', '8ab356', '95bd5c', 'a3c765'].map(c);
const HIERBA_OSCURA = c('5f8a45');
const BRIZNA = c('6d9a49');
const BRIZNA_CLARA = c('b5d472');
const TIERRA = ['c79f6f', 'd0a979', 'd9b484'].map(c);
const TIERRA_BORDE = c('a67e58');
const LOSA = ['cdb99a', 'd6c3a4', 'dfcdaf', 'c6b093', 'd9c0a6'].map(c);
const JUNTA = c('a48d78');
const LOSA_LUZ = c('ebdcc0');
const AGUA = ['2b8a9c', '3298a8', '3aa7b3'].map(c);
const AGUA_HONDA = c('24758b');
const ESPUMA = c('8fdcd8');
const ORILLA = ['8c7058', '775c4b'].map(c);
const TABLA = ['b27a4c', 'bd8656', 'a66f45'].map(c);
const TABLA_JUNTA = c('74492f');
const FLORES = ['fff6dd', 'ffd96b', 'f59abc', 'cfa8ee'].map(c);

/** Ruido suave en [0, 1]. */
function ruido(x: number, y: number, s: number): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const fx = x - xi;
	const fy = y - yi;
	const sx = fx * fx * (3 - 2 * fx);
	const sy = fy * fy * (3 - 2 * fy);
	const a = azar(xi, yi, s);
	const b = azar(xi + 1, yi, s);
	const d = azar(xi, yi + 1, s);
	const e = azar(xi + 1, yi + 1, s);
	return a + (b - a) * sx + (d - a) * sy + (a - b - d + e) * sx * sy;
}

/** El suelo de un píxel: se busca un punto corrido por el ruido para que el borde no sea recto. */
function sueloPixel(mapa: Mapa, u: number, v: number): Suelo {
	const p = deIso(u + 0.5, v + 0.5);
	const duro = sueloEn(mapa, p.x, p.y);
	if (duro === 'agua' || duro === 'puente') return duro;
	const n = ruido(u / 9, v / 5, 11) - 0.5;
	const m = ruido(u / 4, v / 2.5, 12) - 0.5;
	const s = sueloEn(mapa, p.x + n * 1.1 + m * 0.4, p.y + n * 0.9 - m * 0.4);
	return s === 'agua' || s === 'puente' ? duro : s;
}

/** Losa a la que pertenece un punto: anillos en la plaza y piedras desparejas en las calles. */
function losa(x: number, y: number): number {
	const dx = x - CENTRO.x;
	const dy = y - CENTRO.y;
	const r = Math.hypot(dx, dy);
	if (r < RADIO - 0.7) {
		const anillo = Math.floor(r / 1.15);
		const n = Math.max(6, Math.round((anillo + 0.5) * 5.4));
		return anillo * 97 + Math.floor((Math.atan2(dy, dx) / (2 * Math.PI) + 0.5) * n + (anillo % 2) * 0.5) + 1e5;
	}
	const fila = Math.floor(y * 1.25);
	const corre = azar(fila, 0, 21) * 1.4;
	return fila * 1009 + Math.floor((x + corre) / 1.3);
}

interface Sombra {
	c: Cosa;
	u: number;
	v: number;
}

export class SueloPixel {
	private cuadros = new Map<string, HTMLCanvasElement>();
	private sombras: Sombra[];
	hechos = 0;

	constructor(
		private readonly mapa: Mapa,
		cosas: readonly Cosa[]
	) {
		this.sombras = cosas.filter((k) => k.sombra).map((k) => ({ c: k, ...aIso(k.i + k.a / 2, k.j + k.b / 2) }));
	}

	/** 0 = a pleno sol; 1 = en sombra. La luz entra por arriba a la izquierda. */
	private sombra(cerca: Sombra[], x: number, y: number, u: number, v: number): number {
		for (const s of cerca) {
			const k = s.c;
			if (k.sombra === 'casa') {
				// La casa proyecta su sombra hacia la derecha de la pantalla.
				const largo = 2.1;
				const t = x - (k.i + k.a);
				if (t >= -k.a && t < largo && y >= k.j - Math.max(0, t) * 0.55 && y < k.j + k.b - Math.max(0, t) * 0.55) return 1;
			} else if (k.sombra === 'copa') {
				const dx = (u - s.u - 10 - (k.dx ?? 0)) / 40;
				const dy = (v - s.v - 3 - (k.dy ?? 0)) / 18;
				const d = dx * dx + dy * dy;
				if (d < 1 && ruido(u / 5, v / 3, 31) > d * 0.95 - 0.18) return 1;
			} else {
				const r = 6 + k.a * 5;
				const dx = (u - s.u - 3) / (r + 3);
				const dy = (v - s.v - 1) / (r * 0.5);
				if (dx * dx + dy * dy < 1) return 1;
			}
		}
		return 0;
	}

	private pintar(cu: number, cv: number): HTMLCanvasElement {
		const lienzo = document.createElement('canvas');
		lienzo.width = LADO;
		lienzo.height = LADO;
		const g = lienzo.getContext('2d')!;
		const img = g.createImageData(LADO, LADO);
		const d = img.data;
		const u0 = cu * LADO;
		const v0 = cv * LADO;
		// Un píxel de margen para comparar con los vecinos.
		const M = 7;
		const W = LADO + 2;
		const tipo: Suelo[] = new Array(W * (LADO + M + 1));
		const T = (i: number, j: number) => tipo[(j + M) * W + i + 1];
		for (let j = -M; j <= LADO; j++) for (let i = -1; i <= LADO; i++) tipo[(j + M) * W + i + 1] = sueloPixel(this.mapa, u0 + i, v0 + j);
		const cerca = this.sombras.filter((s) => s.u > u0 - 90 && s.u < u0 + LADO + 90 && s.v > v0 - 60 && s.v < v0 + LADO + 60);
		for (let j = 0; j < LADO; j++)
			for (let i = 0; i < LADO; i++) {
				const u = u0 + i;
				const v = v0 + j;
				const { x, y } = deIso(u + 0.5, v + 0.5);
				const t = T(i, j);
				const arriba = T(i, j - 1);
				let k: RGB;
				if (t === 'agua') {
					// La orilla de arriba se ve como un corte de tierra.
					let alto = 0;
					for (let n = 1; n <= M; n++)
						if (T(i, j - n) !== 'agua') {
							alto = n;
							break;
						}
					const puente = alto && T(i, j - alto) === 'puente';
					if (alto && alto <= 4 && !puente) k = ORILLA[alto > 2 ? 1 : 0];
					else if (alto === 5 && !puente) k = ESPUMA;
					else if (puente) k = AGUA_HONDA;
					else if (T(i - 1, j) !== 'agua' || T(i + 1, j) !== 'agua' || T(i, j + 1) !== 'agua') k = ESPUMA;
					else {
						const n = ruido(u / 22 + 40, v / 7, 5);
						k = n < 0.34 ? AGUA_HONDA : AGUA[n < 0.55 ? 0 : n < 0.76 ? 1 : 2];
					}
				} else if (t === 'puente') {
					const tabla = Math.floor(x * 2);
					const veta = azar(tabla, Math.floor(y * 3), 61);
					k = Math.floor(deIso(u + 0.5, v - 0.5).x * 2) !== tabla ? TABLA_JUNTA : TABLA[Math.floor(veta * 3)];
				} else if (t === 'piedra') {
					const id = losa(x, y);
					const p1 = deIso(u + 0.5, v - 0.5);
					const p2 = deIso(u - 0.5, v + 0.5);
					const p3 = deIso(u + 0.5, v - 1.5);
					const tono = LOSA[Math.floor(azar(id, 3, 7) * LOSA.length)];
					const gasto = azar(u, v, 71);
					if (arriba !== 'piedra' || T(i, j + 1) !== 'piedra' || T(i - 1, j) !== 'piedra' || T(i + 1, j) !== 'piedra') k = JUNTA;
					else if (losa(p1.x, p1.y) !== id || losa(p2.x, p2.y) !== id) k = azar(Math.floor(u / 3), Math.floor(v / 2), 9) > 0.82 ? BRIZNA : JUNTA;
					else if (losa(p3.x, p3.y) !== id) k = LOSA_LUZ;
					else k = gasto > 0.985 ? JUNTA : gasto < 0.02 ? LOSA_LUZ : tono;
				} else if (t === 'tierra') {
					const n = ruido(u / 16, v / 8, 15);
					const g1 = azar(u, v, 16);
					k = arriba === 'pasto' ? TIERRA_BORDE : g1 > 0.986 ? TIERRA_BORDE : g1 < 0.012 ? LOSA_LUZ : TIERRA[n < 0.36 ? 0 : n < 0.68 ? 1 : 2];
				} else {
					k = this.hierba(u, v, T(i, j + 1) !== 'pasto');
				}
				let [r, gg, b] = k;
				if (t !== 'agua' && this.sombra(cerca, x, y, u, v)) {
					r *= 0.7;
					gg *= 0.72;
					b *= 0.86;
				}
				// Fuera de lo que se recorre, el bosque se va oscureciendo.
				const lejos = Math.max(LIMITE[0] - x, x - LIMITE[2] - 1, LIMITE[1] - y, y - LIMITE[3] - 1);
				if (lejos > 0) {
					const f = 1 - Math.min(0.45, Math.floor(lejos / 2) * 0.09);
					r *= f;
					gg *= f;
					b *= Math.min(1, f + 0.1);
				}
				const q = (j * LADO + i) * 4;
				d[q] = r;
				d[q + 1] = gg;
				d[q + 2] = b;
				d[q + 3] = 255;
			}
		g.putImageData(img, 0, 0);
		this.hechos++;
		return lienzo;
	}

	private hierba(u: number, v: number, orilla: boolean): RGB {
		if (orilla) return HIERBA_OSCURA;
		// Matitas: en cada celda de 7 × 5 puede haber una brizna o una flor de tres píxeles.
		const ci = Math.floor(u / 7);
		const cj = Math.floor(v / 5);
		const h = azar(ci, cj, 41);
		const ox = Math.floor(azar(ci, cj, 42) * 4) + 1;
		const oy = Math.floor(azar(ci, cj, 43) * 2) + 1;
		const a = u - ci * 7 - ox;
		const e = v - cj * 5 - oy;
		const prado = ruido(u / 70, v / 36, 44);
		if (h > 0.62 && h < 0.8 && ((a === 0 && e >= 0 && e < 2) || (a === 2 && e === 0) || (a === 1 && e === 1))) return BRIZNA;
		if (h >= 0.8 && h < 0.87 && ((a === 0 && e === 0) || (a === 1 && e === 1))) return BRIZNA_CLARA;
		if (prado > 0.47 && h >= 0.87) {
			const f = FLORES[Math.floor(ruido(u / 60, v / 30, 45) * 3.99)];
			if (e === 0 && (a === 0 || a === 1)) return f;
			if (e === 1 && a === 0) return HIERBA_OSCURA;
		}
		const n = ruido(u / 26, v / 13, 46) * 0.75 + ruido(u / 7, v / 4, 47) * 0.25;
		return HIERBA[n < 0.33 ? 0 : n < 0.5 ? 1 : n < 0.68 ? 2 : 3];
	}

	/**
	 * Dibuja el suelo que cabe en un lienzo de w × h con la esquina en (u, v). Lo que falta se pinta
	 * del centro hacia afuera mientras quede tiempo; el resto queda verde liso un instante.
	 */
	dibujar(ctx: CanvasRenderingContext2D, u: number, v: number, w: number, h: number, presupuesto: number): boolean {
		const faltan: [number, number, number][] = [];
		for (let cv = Math.floor(v / LADO); cv * LADO < v + h; cv++)
			for (let cu = Math.floor(u / LADO); cu * LADO < u + w; cu++) {
				const q = this.cuadros.get(`${cu},${cv}`);
				if (q) ctx.drawImage(q, cu * LADO - u, cv * LADO - v);
				else faltan.push([cu, cv, Math.hypot((cu + 0.5) * LADO - u - w / 2, (cv + 0.5) * LADO - v - h / 2)]);
			}
		if (!faltan.length) return true;
		faltan.sort((a, b) => a[2] - b[2]);
		const t0 = performance.now();
		for (const [cu, cv] of faltan) {
			if (performance.now() - t0 > presupuesto) return false;
			const q = this.pintar(cu, cv);
			this.cuadros.set(`${cu},${cv}`, q);
			ctx.drawImage(q, cu * LADO - u, cv * LADO - v);
		}
		if (this.cuadros.size > 260) for (const k of [...this.cuadros.keys()].slice(0, 60)) this.cuadros.delete(k);
		return true;
	}

	/** Reflejos que corren por el canal: rayitas claras que aparecen y se apagan. */
	reflejos(ctx: CanvasRenderingContext2D, u: number, v: number, w: number, h: number, t: number): void {
		ctx.fillStyle = '#a9e8e2';
		for (let cj = Math.floor(v / 9); cj * 9 < v + h; cj++)
			for (let ci = Math.floor(u / 17); ci * 17 < u + w; ci++) {
				const a = azar(ci, cj, 81);
				if (a < 0.45) continue;
				const fase = (t * 0.35 + azar(ci, cj, 82)) % 1;
				if (fase > 0.55) continue;
				const pu = ci * 17 + Math.floor(azar(ci, cj, 83) * 12) - Math.floor(fase * 6);
				const pv = cj * 9 + Math.floor(azar(ci, cj, 84) * 7) + Math.floor(fase * 3);
				const largo = 2 + Math.floor(Math.sin((fase / 0.55) * Math.PI) * 5);
				const es = (x: number, y: number) => {
					const p = deIso(x + 0.5, y + 0.5);
					return this.mapa.terreno(Math.floor(p.x), Math.floor(p.y)) === '~';
				};
				if (!es(pu - 4, pv) || !es(pu + largo + 4, pv) || !es(pu, pv - 8)) continue;
				ctx.fillRect(pu - u, pv - v, largo, 1);
			}
	}
}
