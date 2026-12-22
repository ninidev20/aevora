// Suelo con textura del kit del molino: pasto, tierra y piedra, en rombos de 8 × 8 donde el
// material es parejo y de 1 × 1 con bordes que se desvanecen donde termina (máscara: 1 hacia −x,
// 2 hacia +x, 4 hacia −y, 8 hacia +y). Se pinta por sectores de 16 × 16 casillas en una capa
// guardada, una sola vez, y solo los sectores que entran en pantalla (carga al instante: hasta que
// llegan sus texturas se ve el color plano de siempre).
//
// Capas, de abajo arriba: pasto en todo lo que no es agua ni puente, tierra en el sendero, piedra
// en las losas. El agua y el puente siguen con su color plano por debajo.
import type { Mapa } from '../nucleo/mapa';
import { PIEZAS } from '../nucleo/pueblo';
import { imagen } from './kit';
import { MEDIO_ALTO, MEDIO_ANCHO, aPantalla, type Camara } from './iso';

export const SECTOR = 16;
/** Resolución de la capa guardada respecto de zoom 1 (la cámara del celular anda por 0,6). */
const RES = 0.6;
const MARGEN = 8;
const MAX_SECTORES = 48;

type Material = 'pasto' | 'tierra' | 'piedra';
const CAPAS: { m: Material; en: (t: string) => boolean }[] = [
	{ m: 'pasto', en: (t) => t !== '~' && t !== '=' },
	{ m: 'tierra', en: (t) => t === ':' },
	{ m: 'piedra', en: (t) => t === '+' }
];
const piezasDe = (m: Material) => [`${m}-8`, `${m}-1`, ...Array.from({ length: 15 }, (_, i) => `${m}-b${i + 1}`)];

interface Sector {
	lienzo: HTMLCanvasElement;
	/** Esquina del lienzo en px isométricos (zoom 1). */
	u0: number;
	v0: number;
	usado: number;
}
const sectores = new Map<string, Sector>();
let usoActual = 0;

/** Materiales que aparecen en un sector (para saber qué texturas pedir). */
function materiales(mapa: Mapa, sx: number, sy: number): Material[] {
	const hay = new Set<Material>();
	for (let y = sy * SECTOR; y < Math.min(mapa.alto, (sy + 1) * SECTOR); y++)
		for (let x = sx * SECTOR; x < Math.min(mapa.ancho, (sx + 1) * SECTOR); x++) {
			const t = mapa.terreno(x, y);
			for (const c of CAPAS) if (c.en(t)) hay.add(c.m);
		}
	return [...hay];
}

/** Pide las texturas del sector; true si ya están todas. */
function listo(mapa: Mapa, sx: number, sy: number): boolean {
	let ok = true;
	for (const m of materiales(mapa, sx, sy)) for (const id of piezasDe(m)) if (!imagen(id)) ok = false;
	return ok;
}

function pintarSector(mapa: Mapa, sx: number, sy: number): Sector {
	const x0 = sx * SECTOR;
	const y0 = sy * SECTOR;
	const u0 = (x0 - (y0 + SECTOR)) * MEDIO_ANCHO - MARGEN;
	const v0 = (x0 + y0) * MEDIO_ALTO - MARGEN;
	const ancho = SECTOR * 2 * MEDIO_ANCHO + 2 * MARGEN;
	const alto = SECTOR * 2 * MEDIO_ALTO + 2 * MARGEN;
	const lienzo = document.createElement('canvas');
	lienzo.width = Math.ceil(ancho * RES);
	lienzo.height = Math.ceil(alto * RES);
	const g = lienzo.getContext('2d')!;
	g.scale(RES, RES);
	const dentro = (x: number, y: number) => x >= x0 && y >= y0 && x < x0 + SECTOR && y < y0 + SECTOR && mapa.dentro(x, y);
	const poner = (id: string, cx: number, cy: number) => {
		// (cx, cy): centro en casillas continuas.
		const p = PIEZAS[id];
		const im = imagen(id)!;
		const u = (cx - cy) * MEDIO_ANCHO - u0;
		const v = (cx + cy) * MEDIO_ALTO - v0;
		g.drawImage(im, u - p.apoyo[0], v - p.apoyo[1], p.ancho, p.alto);
	};
	for (const { m, en } of CAPAS) {
		const es = (x: number, y: number) => (mapa.dentro(x, y) ? en(mapa.terreno(x, y)) : true);
		const borde = (x: number, y: number) => (es(x - 1, y) ? 0 : 1) | (es(x + 1, y) ? 0 : 2) | (es(x, y - 1) ? 0 : 4) | (es(x, y + 1) ? 0 : 8);
		for (let by = y0; by < y0 + SECTOR; by += 8)
			for (let bx = x0; bx < x0 + SECTOR; bx += 8) {
				// Un rombo de 8 × 8 si todo el bloque es de este material y sin orillas.
				let lleno = true;
				for (let y = by; y < by + 8 && lleno; y++) for (let x = bx; x < bx + 8 && lleno; x++) if (!dentro(x, y) || !es(x, y) || borde(x, y)) lleno = false;
				if (lleno) {
					poner(`${m}-8`, bx + 4, by + 4);
					continue;
				}
				for (let y = by; y < by + 8; y++)
					for (let x = bx; x < bx + 8; x++) {
						if (!dentro(x, y) || !es(x, y)) continue;
						const k = borde(x, y);
						poner(k ? `${m}-b${k}` : `${m}-1`, x + 0.5, y + 0.5);
					}
			}
	}
	return { lienzo, u0, v0, usado: usoActual };
}

/** ¿El sector ya tiene su capa con textura? */
export const tieneSector = (sx: number, sy: number): boolean => sectores.has(`${sx},${sy}`);

/** Sectores que tocan la pantalla. */
export function sectoresVisibles(mapa: Mapa, x0: number, y0: number, x1: number, y1: number): [number, number][] {
	const out: [number, number][] = [];
	for (let sy = Math.max(0, Math.floor(y0 / SECTOR)); sy <= Math.min(Math.floor((mapa.alto - 1) / SECTOR), Math.floor(y1 / SECTOR)); sy++)
		for (let sx = Math.max(0, Math.floor(x0 / SECTOR)); sx <= Math.min(Math.floor((mapa.ancho - 1) / SECTOR), Math.floor(x1 / SECTOR)); sx++) out.push([sx, sy]);
	return out;
}

/**
 * Dibuja los sectores listos de lo que se ve y devuelve cuáles quedaron pintados (sus casillas
 * no necesitan el color plano). Arma como mucho dos sectores nuevos por cuadro.
 */
export function dibujarSuelo(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, visibles: [number, number][]): Set<string> {
	usoActual++;
	let nuevos = 0;
	const pintados = new Set<string>();
	for (const [sx, sy] of visibles) {
		const k = `${sx},${sy}`;
		let s = sectores.get(k);
		if (!s && nuevos < 2 && listo(mapa, sx, sy)) {
			s = pintarSector(mapa, sx, sy);
			sectores.set(k, s);
			nuevos++;
		}
		if (!s) continue;
		s.usado = usoActual;
		const p = aPantalla(cam, 0, 0);
		const z = cam.zoom;
		ctx.drawImage(s.lienzo, p.x + s.u0 * z, p.y + s.v0 * z, (s.lienzo.width / RES) * z, (s.lienzo.height / RES) * z);
		pintados.add(k);
	}
	if (sectores.size > MAX_SECTORES) {
		const viejos = [...sectores.entries()].sort((a, b) => a[1].usado - b[1].usado);
		for (const [k] of viejos.slice(0, sectores.size - MAX_SECTORES)) sectores.delete(k);
	}
	return pintados;
}
