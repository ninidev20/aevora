// El suelo en pixel art, hecho con código: cada píxel sabe en qué punto del mundo cae y toma su
// color de ahí. La losa sigue la cuadrícula de casillas y los jardines tienen canto, como en la
// lámina 02 de Arais; los senderos de tierra quedan irregulares.
// Se pinta en cuadros de 96 × 96 píxeles, solo lo que entra en pantalla y con un tope de tiempo por
// cuadro, para que se pueda caminar desde el primer instante.
import { azar, CAUCE, LIMITE, sueloEn, type Cosa, type Suelo } from './mundo';
import type { Mapa } from '../nucleo/mapa';

/** Media casilla en píxeles finales: rombo de 24 × 12. */
export const MW = 12;
export const MH = 6;
export const aIso = (x: number, y: number) => ({ u: (x - y) * MW, v: (x + y) * MH });
export const deIso = (u: number, v: number) => ({ x: (u / MW + v / MH) / 2, y: (v / MH - u / MW) / 2 });

export const LADO = 96;

type RGB = [number, number, number];
const c = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
// Colores de las láminas 02 y 10 de Arais.
const TINTA = c('371332');
const HIERBA = ['8fae3a', 'a3bd3f', 'afc643', 'bccd4b'].map(c);
const HIERBA_OSCURA = c('5f8433');
const BRIZNA = c('7c9c36');
const BRIZNA_CLARA = c('cdd860');
const TIERRA = ['e3ac73', 'eab97f', 'f1c68d'].map(c);
const TIERRA_BORDE = c('b98063');
const LOSA = ['f7cba6', 'fbd1ac', 'f9ceaa', 'f4c7a3'].map(c);
const JUNTA = c('cf9686');
const LOSA_LUZ = c('ffdfc0');
const AGUA = ['12a3b0', '1fb2bb', '35bfc5'].map(c);
const AGUA_HONDA = c('0d8d9f');
const ESPUMA = c('a8f0ee');
const MURETE = ['dca98d', 'c08d86', '8d6871'].map(c);
const LECHO = ['b3957f', 'c0a28a', 'a58673'].map(c);
const LECHO_HONDO = c('866a62');
const CANTO = c('ead0bb');
const mojado = (t: Suelo) => t === 'agua' || t === 'acequia';
const TABLA = ['d98a4b', 'e39955', 'cd7c43'].map(c);
const TABLA_JUNTA = c('874536');
const FLORES = ['fff6dd', 'ffd23f', 'fb8fb0', 'ffc0d2'].map(c);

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

/** Lo que va por casillas enteras (agua, losa, tablas, canal), ya resuelto; el resto dice «pasto». */
const casillas = new Map<number, Suelo>();
function fijo(mapa: Mapa, x: number, y: number): Suelo {
	const k = x * 4096 + y;
	let v = casillas.get(k);
	if (v === undefined) {
		v = sueloEn(mapa, x + 0.5, y + 0.5);
		casillas.set(k, (v = v === 'tierra' ? 'pasto' : v));
	}
	return v;
}
/** El suelo de un píxel. La losa va por casillas enteras, como en la lámina; la tierra, irregular. */
function sueloPixel(mapa: Mapa, u: number, v: number): Suelo {
	const p = deIso(u + 0.5, v + 0.5);
	const cx = Math.floor(p.x);
	const cy = Math.floor(p.y);
	const t = fijo(mapa, cx, cy);
	if (t !== 'pasto') return t;
	const n = ruido(u / 9, v / 5, 11) - 0.5;
	const m = ruido(u / 4, v / 2.5, 12) - 0.5;
	return sueloEn(mapa, p.x + n * 0.9 + m * 0.3, p.y + n * 0.7 - m * 0.3) === 'tierra' ? 'tierra' : 'pasto';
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
	/** ¿Corre agua por el canal de entrada del molino? */
	private corre = false;
	/** Cuadros donde se ve el canal de entrada, y los que hay que volver a pintar. */
	private conAcequia = new Set<string>();
	private viejos = new Set<string>();

	constructor(
		private readonly mapa: Mapa,
		cosas: readonly Cosa[]
	) {
		this.sombras = cosas.filter((k) => k.sombra).map((k) => ({ c: k, ...aIso(k.i + k.a / 2, k.j + k.b / 2) }));
	}

	/** Abre o cierra el paso del agua. Lo ya pintado se queda a la vista hasta que esté lo nuevo. */
	agua(corre: boolean): void {
		if (corre === this.corre) return;
		this.corre = corre;
		for (const k of this.conAcequia) if (this.cuadros.has(k)) this.viejos.add(k);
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
				const dx = (u - s.u - 8 - (k.dx ?? 0)) / 30;
				const dy = (v - s.v - 2 - (k.dy ?? 0)) / 14;
				const d = dx * dx + dy * dy;
				if (d < 1 && ruido(u / 5, v / 3, 31) > d * 0.95 - 0.18) return 1;
			} else {
				const r = 5 + k.a * 3.5;
				const dx = (u - s.u - 2) / (r + 2);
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
		const tipo: Suelo[] = new Array(W * (LADO + M + 4));
		const T = (i: number, j: number) => tipo[(j + M) * W + i + 1];
		for (let j = -M; j <= LADO + 3; j++) for (let i = -1; i <= LADO; i++) tipo[(j + M) * W + i + 1] = sueloPixel(this.mapa, u0 + i, v0 + j);
		const cerca = this.sombras.filter((s) => s.u > u0 - 90 && s.u < u0 + LADO + 90 && s.v > v0 - 60 && s.v < v0 + LADO + 60);
		for (let j = 0; j < LADO; j++)
			for (let i = 0; i < LADO; i++) {
				const u = u0 + i;
				const v = v0 + j;
				const { x, y } = deIso(u + 0.5, v + 0.5);
				const t = T(i, j);
				const arriba = T(i, j - 1);
				let k: RGB;
				if (t === 'acequia') {
					// Canal angosto de piedra: la pared de atrás y, abajo, el lecho seco o el agua.
					this.conAcequia.add(`${cu},${cv}`);
					let alto = 0;
					for (let n = 1; n <= 4 && !alto; n++) if (T(i, j - n) !== 'acequia') alto = n;
					const n = ruido(u / 9, v / 5, 17);
					if (alto && T(i, j - alto) === 'agua') k = TINTA;
					else if (alto === 1 || T(i, j + 1) !== 'acequia') k = TINTA;
					else if (alto && alto < 4) k = Math.floor(u / 9) !== Math.floor((u - 1) / 9) ? MURETE[2] : MURETE[alto === 2 ? 0 : 1];
					else if (this.corre) k = alto === 4 ? AGUA_HONDA : AGUA[n < 0.4 ? 0 : n < 0.7 ? 1 : 2];
					else k = alto === 4 || azar(u >> 1, v, 18) > 0.93 ? LECHO_HONDO : LECHO[n < 0.35 ? 0 : n < 0.7 ? 1 : 2];
				} else if (t === 'agua') {
					// La orilla de arriba es un murete de piedra que baja al agua.
					let alto = 0;
					for (let n = 1; n <= M; n++)
						if (T(i, j - n) !== 'agua') {
							alto = n;
							break;
						}
					const puente = alto && T(i, j - alto) === 'puente';
					const abajo = T(i, j + 1) !== 'agua';
					if (abajo || alto === 1) k = TINTA;
					else if (puente) k = AGUA_HONDA;
					else if (alto && alto <= 5) k = Math.floor(u / 9) !== Math.floor((u - 1) / 9) ? MURETE[2] : MURETE[alto === 2 ? 0 : alto < 5 ? 1 : 2];
					else if (alto === 6) k = TINTA;
					else if (alto === 7) k = ESPUMA;
					else {
						const n = ruido(u / 22 + 40, v / 7, 5);
						k = n < 0.3 ? AGUA_HONDA : AGUA[n < 0.52 ? 0 : n < 0.76 ? 1 : 2];
					}
				} else if (t === 'puente') {
					const tabla = Math.floor(x * 2);
					const veta = azar(tabla, Math.floor(y * 3), 61);
					if (arriba !== 'puente' || T(i, j + 1) !== 'puente') k = TINTA;
					else k = Math.floor(deIso(u + 0.5, v - 0.5).x * 2) !== tabla ? TABLA_JUNTA : TABLA[Math.floor(veta * 3)];
				} else if (t === 'piedra') {
					// Una losa por casilla: la cuadrícula del dibujo es la misma por la que se camina.
					const p1 = deIso(u + 0.5, v - 0.5);
					const p3 = deIso(u + 0.5, v - 1.5);
					const cx = Math.floor(x);
					const cy = Math.floor(y);
					const otra = (q: { x: number; y: number }) => Math.floor(q.x) !== cx || Math.floor(q.y) !== cy;
					if (otra(p1)) k = JUNTA;
					else if (otra(p3)) k = LOSA_LUZ;
					else k = azar(u, v, 71) > 0.992 ? JUNTA : LOSA[Math.floor(azar(cx, cy, 7) * LOSA.length)];
				} else if (t === 'tierra') {
					const n = ruido(u / 16, v / 8, 15);
					const g1 = azar(u, v, 16);
					k = arriba === 'pasto' ? TIERRA_BORDE : g1 > 0.988 ? TIERRA_BORDE : g1 < 0.012 ? LOSA_LUZ : TIERRA[n < 0.36 ? 0 : n < 0.68 ? 1 : 2];
				} else {
					// El jardín es un cantero: contorno ciruela y un canto verde oscuro hacia la losa.
					const duro = (q: Suelo) => q === 'piedra' || q === 'puente';
					const b1 = T(i, j + 1);
					if (duro(b1) || duro(arriba)) k = TINTA;
					else if (duro(T(i, j + 2)) || duro(T(i, j + 3)) || (duro(T(i, j + 4)) && azar(Math.floor(u / 3), 0, 8) > 0.5)) k = HIERBA_OSCURA;
					else k = this.hierba(u, v, b1 !== 'pasto');
				}
				// El canto de piedra que bordea el agua, de los dos lados.
				if (t === 'pasto' || t === 'tierra') {
					let q = 0;
					for (let n = 1; n <= 3 && !q; n++) if (mojado(T(i, j - n)) || mojado(T(i, j + n))) q = n;
					if (q) k = q === 3 ? TINTA : Math.floor(u / 11) !== Math.floor((u - 1) / 11) ? MURETE[2] : q === 2 && mojado(T(i, j - 2)) ? MURETE[1] : CANTO;
				}
				let [r, gg, b] = k;
				if (!mojado(t) && this.sombra(cerca, x, y, u, v)) {
					r *= 0.76;
					gg *= 0.72;
					b *= 0.84;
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
				const k = `${cu},${cv}`;
				const q = this.cuadros.get(k);
				if (q) ctx.drawImage(q, cu * LADO - u, cv * LADO - v);
				if (!q || this.viejos.has(k)) faltan.push([cu, cv, Math.hypot((cu + 0.5) * LADO - u - w / 2, (cv + 0.5) * LADO - v - h / 2)]);
			}
		if (!faltan.length) return true;
		faltan.sort((a, b) => a[2] - b[2]);
		const t0 = performance.now();
		for (const [cu, cv] of faltan) {
			if (performance.now() - t0 > presupuesto) return false;
			const q = this.pintar(cu, cv);
			this.cuadros.set(`${cu},${cv}`, q);
			this.viejos.delete(`${cu},${cv}`);
			ctx.drawImage(q, cu * LADO - u, cv * LADO - v);
		}
		if (this.cuadros.size > 260) for (const k of [...this.cuadros.keys()].slice(0, 60)) this.cuadros.delete(k);
		return true;
	}

	/** Reflejos que corren por el canal: rayitas claras que aparecen y se apagan. */
	reflejos(ctx: CanvasRenderingContext2D, u: number, v: number, w: number, h: number, t: number): void {
		ctx.fillStyle = '#d7fbfb';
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

	/** El agua que baja por el canal de entrada: rayitas claras que siguen el cauce hasta la rueda. */
	corriente(ctx: CanvasRenderingContext2D, u: number, v: number, t: number): void {
		if (!this.corre) return;
		const tramos = CAUCE.slice(1).map((b, i) => ({ a: CAUCE[i], b, l: Math.abs(b[0] - CAUCE[i][0]) + Math.abs(b[1] - CAUCE[i][1]) }));
		const total = tramos.reduce((s, q) => s + q.l, 0);
		for (let n = 0; n < 34; n++) {
			let s = (t * 2.6 + (n * total) / 34 + azar(n, 0, 85)) % total;
			let q = tramos[0];
			for (q of tramos) {
				if (s < q.l) break;
				s -= q.l;
			}
			const x = q.a[0] + ((q.b[0] - q.a[0]) * s) / q.l;
			const y = q.a[1] + ((q.b[1] - q.a[1]) * s) / q.l;
			if (y > 249.7 && y < 252.3) continue;
			const p = aIso(x, y);
			const pu = Math.round(p.u) - u;
			const pv = Math.round(p.v + 1 + azar(n, 1, 86) * 2) - v;
			ctx.fillStyle = n % 3 ? '#a8f0ee' : '#e9fffb';
			// Dos escalones de 2 × 1: la rayita sigue la inclinación de la casilla.
			const baja = q.b[1] === q.a[1] ? 1 : -1;
			ctx.fillRect(pu, pv, 2, 1);
			ctx.fillRect(pu + 2, pv + baja, 2, 1);
		}
	}
}
