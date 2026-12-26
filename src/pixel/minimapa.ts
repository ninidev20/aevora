// El minimapa del pueblo en pixel art: el mismo rombo de la cámara, un píxel por casilla. Muestra
// calles, agua, techos y copas, lo que se ve en pantalla y dónde hay algo que hacer.
import { azar, COSAS, LIMITE, PUENTE, sueloEn, type Suelo } from './mundo';
import type { Mapa } from '../nucleo/mapa';

const [X0, Y0, X1, Y1] = LIMITE;
const N = X1 - X0 + 1;
const M = Y1 - Y0 + 1;
/** Sitio arriba para los techos del borde norte. */
const CIELO = 6;
export const ANCHO = N + M;
export const ALTO = (N + M) / 2 + CIELO + 2;

const SUELOS: Record<Suelo, string> = { pasto: '#a3bd3f', tierra: '#e3ac73', piedra: '#fbd1ac', agua: '#1fb2bb', puente: '#d98a4b', acequia: '#a58673' };
const TECHOS: Record<string, string> = { molino: '#4a68c8', panaderia: '#4a68c8', 'casa-cal': '#4a68c8', 'casa-roble': '#3d8a66', 'casa-sillar': '#e0703c' };
const COPAS: Record<string, [string, string]> = { cerezo: ['#fb8fb0', '#c94f7c'], 'arbol-oro': ['#f7b731', '#c47a24'], manzano: ['#5d8f2f', '#3d6a33'], pino: ['#3f7a45', '#28543f'] };

export const aMini = (x: number, y: number) => ({ u: x - X0 - (y - Y0) + M, v: (x - X0 + y - Y0) / 2 + CIELO });
export const deMini = (u: number, v: number) => {
	const d = u - M;
	const s = (v - CIELO) * 2;
	return { x: (s + d) / 2 + X0, y: (s - d) / 2 + Y0 };
};

export class Minimapa {
	private base: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D | null = null;

	constructor(mapa: Mapa) {
		this.base = document.createElement('canvas');
		this.base.width = ANCHO;
		this.base.height = ALTO;
		const g = this.base.getContext('2d')!;
		const punto = (u: number, v: number, w: number, h: number, color: string) => {
			g.fillStyle = color;
			g.fillRect(Math.round(u), Math.round(v), w, h);
		};
		for (let v = 0; v < ALTO; v++)
			for (let u = 0; u < ANCHO; u++) {
				const p = deMini(u + 0.5, v + 0.5);
				const x = Math.floor(p.x);
				const y = Math.floor(p.y);
				if (x < X0 || y < Y0 || x > X1 || y > Y1) continue;
				const s = sueloEn(mapa, x + 0.5, y + 0.5);
				punto(u, v, 1, 1, s === 'pasto' && azar(x, y, 5) > 0.8 ? '#8fae3a' : SUELOS[s]);
			}
		for (let x = PUENTE.i; x < PUENTE.i + PUENTE.a; x++) {
			const p = aMini(x + 0.5, PUENTE.j + 1.5);
			punto(p.u - 1, p.v - 2, 2, 3, '#ffdfc0');
			punto(p.u - 1, p.v + 1, 2, 1, '#b98063');
		}
		const altas = COSAS.filter((c) => TECHOS[c.id] || COPAS[c.id] || c.id === 'muro-x').sort((a, b) => a.i + a.j - b.i - b.j);
		for (const c of altas) {
			const p = aMini(c.i + c.a / 2, c.j + c.b / 2);
			if (TECHOS[c.id]) {
				punto(p.u - 3, p.v - 5, 6, 7, '#371332');
				punto(p.u - 2, p.v - 4, 4, 3, TECHOS[c.id]);
				punto(p.u - 2, p.v - 1, 4, 2, '#f7e3c0');
			} else if (COPAS[c.id]) {
				punto(p.u - 1, p.v - 3, 3, 2, COPAS[c.id][0]);
				punto(p.u - 1, p.v - 1, 3, 1, COPAS[c.id][1]);
			} else for (let k = 0; k < 3; k++) {
				const q = aMini(c.i + k + 0.5, c.j + 0.5);
				punto(q.u - 1, q.v - 2, 2, 1, '#ead0bb');
				punto(q.u - 1, q.v - 1, 2, 1, '#8d6871');
			}
		}
	}

	montar(lienzo: HTMLCanvasElement): void {
		lienzo.width = ANCHO;
		lienzo.height = ALTO;
		this.ctx = lienzo.getContext('2d');
	}

	dibujar(yo: { x: number; y: number; destino: readonly [number, number] | null }, vista: { u: number; v: number; w: number; h: number }, senales: readonly { x: number; y: number }[], t: number): void {
		const g = this.ctx;
		if (!g) return;
		g.clearRect(0, 0, ANCHO, ALTO);
		g.drawImage(this.base, 0, 0);
		const marca = (x: number, y: number, r: number, color: string) => {
			const p = aMini(x, y);
			const u = Math.round(p.u);
			const v = Math.round(p.v);
			g.fillStyle = '#371332';
			g.fillRect(u - r - 1, v - r - 1, r * 2 + 3, r * 2 + 3);
			g.fillStyle = color;
			g.fillRect(u - r, v - r, r * 2 + 1, r * 2 + 1);
		};
		for (const s of senales) marca(s.x, s.y, 0, '#7ff5e4');
		// Lo que se ve en pantalla: 12 px del arte por casilla de lado a lado, 12 de arriba abajo.
		const c = { u: vista.u / 12 - (X0 - Y0) + M, v: vista.v / 12 - (X0 + Y0) / 2 + CIELO };
		const w = Math.round(vista.w / 12);
		const h = Math.round(vista.h / 12);
		const u = Math.round(c.u - w / 2);
		const v = Math.round(c.v - h / 2);
		g.fillStyle = '#fff6e0';
		for (const [a, b, e, f] of [[u, v, w, 1], [u, v + h, w + 1, 1], [u, v, 1, h], [u + w, v, 1, h]]) g.fillRect(a, b, e, f);
		if (yo.destino) marca(yo.destino[0] + 0.5, yo.destino[1] + 0.5, 0, '#fff1c4');
		marca(yo.x, yo.y, 1, Math.floor(t * 2.5) % 2 ? '#ffd23f' : '#f0503c');
	}
}
