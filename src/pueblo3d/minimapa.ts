// El minimapa: el mismo suelo pintado del mundo, visto con el giro y la inclinación de la cámara.
import { altura, PUENTES, W, H, nivel, TERRAZA, HONDO, type Cosa } from './trazado';
import { MARGEN, ANCHO, ALTO } from './terreno.js';

const GIRO = 0.59;
const S = Math.sin(GIRO);
const C = Math.cos(GIRO);
const APLASTA = 0.588;
/** Píxeles por casilla. */
const E = 2;
export const MINI_W = Math.ceil((W * C + H * S) * E) + 2;
export const MINI_H = Math.ceil((W * S + H * C) * APLASTA * E) + 12;
export const aMini = (x: number, y: number) => ({ u: (x * C - (y - H) * S) * E + 1, v: (x * S + y * C) * APLASTA * E + 8 - altura(Math.max(0, x), Math.max(0, y)) * 1.4 });
export function deMini(u: number, v: number) {
	const a = (u - 1) / E - H * S;
	const b = (v - 8) / (E * APLASTA);
	return { x: a * C + b * S, y: b * C - a * S };
}
const TECHOS: Record<string, string> = { 'casa-roja': '#c74633', 'casa-azul': '#3164ac', 'casa-jade': '#468768', 'casa-violeta': '#8060b5', tienda: '#26575a', panaderia: '#26575a', molino: '#3164ac' };
const COPAS: Record<string, string> = { cerezo: '#ef7a9f', otono: '#ffb521', manzano: '#5f9a4f', roble: '#5f9a4f', pino: '#2f6f63' };

export class Minimapa {
	private base = document.createElement('canvas');
	private ctx: CanvasRenderingContext2D | null = null;

	constructor(textura: { image: { data: Uint8Array; width: number; height: number } }, cosas: readonly Cosa[]) {
		this.base.width = MINI_W;
		this.base.height = MINI_H;
		const g = this.base.getContext('2d')!;
		const im = g.createImageData(MINI_W, MINI_H);
		const t = textura.image;
		for (let v = 0; v < MINI_H; v++)
			for (let u = 0; u < MINI_W; u++) {
				// Se prueba primero la terraza (sube) y luego lo llano y la hondonada.
				for (const n of [TERRAZA, 0, HONDO]) {
					const p = deMini(u + 0.5, v + 0.5 + n * 1.4);
					if (p.x < 0 || p.y < 0 || p.x >= W || p.y >= H || nivel(Math.floor(p.x), Math.floor(p.y)) !== n) continue;
					const q = (Math.floor(((p.y + MARGEN) / ALTO) * t.height) * t.width + Math.floor(((p.x + MARGEN) / ANCHO) * t.width)) * 4;
					for (let k = 0; k < 4; k++) im.data[(v * MINI_W + u) * 4 + k] = t.data[q + k];
					break;
				}
				const o = (v * MINI_W + u) * 4;
				// Los cortes de piedra quedan a la vista entre un nivel y otro.
				const p = deMini(u + 0.5, v + 0.5);
				if (!im.data[o + 3] && p.x > 0 && p.y > 0 && p.x < W && p.y < H) im.data.set([125, 118, 133, 255], o);
			}
		g.putImageData(im, 0, 0);
		const caja = (u: number, v: number, w: number, h: number, color: string) => {
			g.fillStyle = color;
			g.fillRect(Math.round(u), Math.round(v), w, h);
		};
		for (const p of PUENTES) {
			if (p.tipo === 'tabla') continue;
			for (let k = 0; k <= p.a * 2; k++) {
				const q = aMini(p.x + k / 2, p.y + 1.5);
				caja(q.u - 1, q.v + 0, 2, 4, p.tipo === 'piedra' ? '#ead3a7' : p.tipo === 'rojo' ? '#c74633' : '#b46940');
			}
		}
		const altas = cosas.filter((c) => (TECHOS[c.id] || COPAS[c.id]) && c.x > 0 && c.y > 0 && c.x < W && c.y < H).sort((a, b) => a.x * S + a.y * C - b.x * S - b.y * C);
		for (const c of altas) {
			const p = aMini(c.x, c.y);
			if (TECHOS[c.id]) {
				caja(p.u - 5, p.v - 8, 10, 11, '#2b2740');
				caja(p.u - 4, p.v - 7, 8, 5, TECHOS[c.id]);
				caja(p.u - 4, p.v - 2, 8, 4, '#ffe6af');
			} else {
				caja(p.u - 2, p.v - 5, 4, 4, COPAS[c.id]);
				caja(p.u - 1, p.v - 1, 2, 1, '#824534');
			}
		}
	}

	montar(lienzo: HTMLCanvasElement): void {
		lienzo.width = MINI_W;
		lienzo.height = MINI_H;
		this.ctx = lienzo.getContext('2d');
	}

	dibujar(yo: { x: number; y: number; destino: readonly [number, number] | null }, centro: { x: number; y: number }, mitad: { w: number; h: number }, senales: readonly { x: number; y: number }[], t: number): void {
		const g = this.ctx;
		if (!g) return;
		g.clearRect(0, 0, MINI_W, MINI_H);
		g.drawImage(this.base, 0, 0);
		const marca = (x: number, y: number, r: number, color: string) => {
			const p = aMini(x, y);
			const [u, v] = [Math.round(p.u), Math.round(p.v)];
			g.fillStyle = '#2b2740';
			g.fillRect(u - r - 1, v - r - 1, r * 2 + 2, r * 2 + 2);
			g.fillStyle = color;
			g.fillRect(u - r, v - r, r * 2, r * 2);
		};
		for (const s of senales) marca(s.x, s.y, 1, '#7ff5e4');
		const c = aMini(centro.x, centro.y);
		const [w, h] = [Math.round(mitad.w * E), Math.round(mitad.h * E)];
		g.strokeStyle = '#fff6e0';
		g.lineWidth = 1;
		g.strokeRect(Math.round(c.u) - w + 0.5, Math.round(c.v) - h + 0.5, w * 2, h * 2);
		if (yo.destino) marca(yo.destino[0] + 0.5, yo.destino[1] + 0.5, 1, '#fff1c4');
		marca(yo.x, yo.y, 2, Math.floor(t * 2.5) % 2 ? '#ffd23f' : '#ff7567');
	}
}
