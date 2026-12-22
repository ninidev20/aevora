// Suelo con textura del kit del molino: pasto, tierra y piedra, en rombos de 8 × 8 donde el
// material es parejo y de 1 × 1 con bordes que se desvanecen donde termina (máscara: 1 hacia −x,
// 2 hacia +x, 4 hacia −y, 8 hacia +y). Se pinta por sectores de 16 × 16 casillas en una capa
// guardada, una sola vez, y solo los sectores que entran en pantalla (carga al instante: hasta que
// llegan sus texturas se ve el color plano de siempre).
//
// Capas, de abajo arriba: agua del kit de la ribera (rombos de 8 × 8 con origen fijo del mundo,
// recortados por la silueta del agua), pasto en todo lo que no es agua, tierra en el sendero,
// piedra en las losas y, encima, la orilla de cada casilla de agua que toca tierra. El tablero de
// los puentes y los reflejos del agua se dibujan aparte (ribera.ts).
import type { Mapa } from '../nucleo/mapa';
import { PIEZAS } from '../nucleo/pueblo';
import { aguaDe, mascaraOrilla } from '../nucleo/ribera';
import { imagen } from './kit';
import { MEDIO_ALTO, MEDIO_ANCHO, aPantalla, type Camara } from './iso';

export const SECTOR = 16;
/** Resolución de la capa guardada respecto de zoom 1 (la cámara del celular anda por 0,6). */
const RES = 0.6;
/** Las orillas y los bordes salen un poco de su casilla. */
const MARGEN = 12;
const MAX_SECTORES = 48;

type Material = 'pasto' | 'tierra' | 'piedra';
const CAPAS: { m: Material; en: (t: string, agua: boolean) => boolean }[] = [
	{ m: 'pasto', en: (_t, agua) => !agua },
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

/** Texturas que pide un sector: las de sus materiales, la base del agua y sus orillas. */
const pedidos = new Map<string, string[]>();
function piezasDelSector(mapa: Mapa, sx: number, sy: number): string[] {
	const k = `${sx},${sy}`;
	const ya = pedidos.get(k);
	if (ya) return ya;
	const agua = aguaDe(mapa);
	const hay = new Set<Material>();
	const ids = new Set<string>();
	for (let y = sy * SECTOR; y < Math.min(mapa.alto, (sy + 1) * SECTOR); y++)
		for (let x = sx * SECTOR; x < Math.min(mapa.ancho, (sx + 1) * SECTOR); x++) {
			const t = mapa.terreno(x, y);
			const a = agua(x, y);
			for (const c of CAPAS) if (c.en(t, a)) hay.add(c.m);
			if (a || agua(x - 1, y) || agua(x + 1, y) || agua(x, y - 1) || agua(x, y + 1)) ids.add('rio-8');
			if (a) {
				const m = t === '~' ? mascaraOrilla(mapa, x, y) : 0;
				if (m) ids.add(`rio-b${m}`);
			}
		}
	for (const m of hay) for (const id of piezasDe(m)) ids.add(id);
	const out = [...ids];
	pedidos.set(k, out);
	return out;
}

/** Pide las texturas del sector; true si ya están todas. */
function listo(mapa: Mapa, sx: number, sy: number): boolean {
	let ok = true;
	for (const id of piezasDelSector(mapa, sx, sy)) if (!imagen(id)) ok = false;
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
	const poner = (id: string, cx: number, cy: number, crecer = 0) => {
		// (cx, cy): centro en casillas continuas. `crecer` agranda un poco la pieza (px) para que los
		// rombos vecinos se pisen y no quede costura.
		const p = PIEZAS[id];
		const im = imagen(id)!;
		const u = (cx - cy) * MEDIO_ANCHO - u0;
		const v = (cx + cy) * MEDIO_ALTO - v0;
		g.drawImage(im, u - p.apoyo[0] - crecer, v - p.apoyo[1] - crecer / 2, p.ancho + 2 * crecer, p.alto + crecer);
	};
	const agua = aguaDe(mapa);
	// Agua: la silueta de sus casillas (y de la tierra que las toca, donde el pasto se desvanece)
	// como recorte y, dentro, los rombos de 8 × 8 alineados con el mundo (así no se nota el corte
	// entre sectores).
	const mojada = (x: number, y: number) => agua(x, y) || agua(x - 1, y) || agua(x + 1, y) || agua(x, y - 1) || agua(x, y + 1);
	g.save();
	g.beginPath();
	const bloques = new Set<string>();
	for (let y = y0; y < y0 + SECTOR; y++)
		for (let x = x0; x < x0 + SECTOR; x++) {
			if (!mojada(x, y)) continue;
			const u = (x - y) * MEDIO_ANCHO - u0;
			const v = (x + y) * MEDIO_ALTO - v0;
			g.moveTo(u, v);
			g.lineTo(u + MEDIO_ANCHO, v + MEDIO_ALTO);
			g.lineTo(u, v + 2 * MEDIO_ALTO);
			g.lineTo(u - MEDIO_ANCHO, v + MEDIO_ALTO);
			g.closePath();
			bloques.add(`${x - (x % 8)},${y - (y % 8)}`);
		}
	if (bloques.size) {
		g.clip();
		// Color medio del agua del kit debajo: tapa la costura entre rombos al achicar la capa.
		g.fillStyle = '#31a4ac';
		g.fill();
		for (const b of bloques) {
			const [bx, by] = b.split(',').map(Number);
			poner('rio-8', bx + 4, by + 4, 4);
		}
	}
	g.restore();
	for (const { m, en } of CAPAS) {
		const es = (x: number, y: number) => (mapa.dentro(x, y) ? en(mapa.terreno(x, y), agua(x, y)) : true);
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
	// Orillas sobre el agua, donde toca tierra (guijarros y hierba del kit de la ribera).
	for (let y = y0; y < y0 + SECTOR; y++)
		for (let x = x0; x < x0 + SECTOR; x++) {
			if (!agua(x, y) || mapa.terreno(x, y) !== '~') continue;
			const m = mascaraOrilla(mapa, x, y);
			if (m) poner(`rio-b${m}`, x + 0.5, y + 0.5);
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
