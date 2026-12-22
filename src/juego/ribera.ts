// Lo que se mueve o tiene alto en la ribera (kit de Arais «Aevora-Ribera-Kit»): los reflejos del
// agua, un cuadro a la vez con un reloj compartido, y los cuatro puentes (tablero a ras del suelo,
// baranda del fondo detrás de quien cruza y baranda del frente delante). La base del agua y sus
// orillas están en la capa guardada del suelo (suelo.ts). Solo se pide lo que entra en pantalla.
import type { Mapa } from '../nucleo/mapa';
import { PIEZAS } from '../nucleo/pueblo';
import { aguaDe, brillo, mascaraOrilla, piezasPuente, PUENTES, type PiezaPuente } from '../nucleo/ribera';
import { aIso, aPantalla, MEDIO_ALTO, MEDIO_ANCHO, type Camara } from './iso';
import { imagen, type Dibujo } from './kit';
import { SECTOR } from './suelo';

const ARMADOS = PUENTES.map((p) => ({ p, ...piezasPuente(p) }));

/** ¿Entra en pantalla el rectángulo del puente (con margen para barandas)? */
function puenteVisible(cam: Camara, n: number): boolean {
	const { p } = ARMADOS[n];
	const [a, b] = p.eje === 'x' ? [p.largo, p.ancho] : [p.ancho, p.largo];
	const esquinas = [aPantalla(cam, p.i, p.j), aPantalla(cam, p.i + a, p.j), aPantalla(cam, p.i, p.j + b), aPantalla(cam, p.i + a, p.j + b)];
	const m = 120 * cam.zoom;
	return Math.max(...esquinas.map((e) => e.x)) > -m && Math.min(...esquinas.map((e) => e.x)) < cam.ancho + m && Math.max(...esquinas.map((e) => e.y)) > -m && Math.min(...esquinas.map((e) => e.y)) < cam.alto + m;
}

function poner(ctx: CanvasRenderingContext2D, cam: Camara, pz: PiezaPuente, im: HTMLImageElement) {
	const p = PIEZAS[pz.id];
	const s = aPantalla(cam, pz.x, pz.y);
	const z = cam.zoom;
	ctx.drawImage(im, s.x - p.apoyo[0] * z, s.y - p.apoyo[1] * z, p.ancho * z, p.alto * z);
}

/** Silueta del agua quieta de cada sector (sin orilla), en px isométricos, para recortar los reflejos. */
const siluetas = new Map<string, { camino: Path2D; bloques: [number, number][] } | null>();
function silueta(mapa: Mapa, sx: number, sy: number) {
	const k = `${sx},${sy}`;
	if (siluetas.has(k)) return siluetas.get(k)!;
	const agua = aguaDe(mapa);
	const camino = new Path2D();
	const bloques = new Set<string>();
	for (let y = sy * SECTOR; y < (sy + 1) * SECTOR; y++)
		for (let x = sx * SECTOR; x < (sx + 1) * SECTOR; x++) {
			if (!agua(x, y) || mapa.terreno(x, y) !== '~' || mascaraOrilla(mapa, x, y)) continue;
			const p = aIso(x, y);
			camino.moveTo(p.x, p.y);
			camino.lineTo(p.x + MEDIO_ANCHO, p.y + MEDIO_ALTO);
			camino.lineTo(p.x, p.y + 2 * MEDIO_ALTO);
			camino.lineTo(p.x - MEDIO_ANCHO, p.y + MEDIO_ALTO);
			camino.closePath();
			bloques.add(`${x - (x % 8)},${y - (y % 8)}`);
		}
	const v = bloques.size ? { camino, bloques: [...bloques].map((b) => b.split(',').map(Number) as [number, number]) } : null;
	siluetas.set(k, v);
	return v;
}

/**
 * Suelo de la ribera que va sobre la capa guardada: reflejos del agua en los sectores ya pintados
 * (se omiten con movimiento reducido) y el tablero de los puentes.
 */
export function dibujarRiberaSuelo(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, pintados: Set<string>, tiempo: number, reducido: boolean): void {
	const z = cam.zoom;
	if (!reducido) {
		const id = brillo('rio-8', tiempo * 1000);
		const p = PIEZAS[id];
		const im = imagen(id);
		if (im)
			for (const k of pintados) {
				const [sx, sy] = k.split(',').map(Number);
				const s = silueta(mapa, sx, sy);
				if (!s) continue;
				ctx.save();
				ctx.translate(cam.ancho / 2 - cam.x * z, cam.alto / 2 - cam.y * z);
				ctx.scale(z, z);
				ctx.clip(s.camino);
				for (const [bx, by] of s.bloques) {
					const c = aIso(bx + 4, by + 4);
					ctx.drawImage(im, c.x - p.apoyo[0], c.y - p.apoyo[1], p.ancho, p.alto);
				}
				ctx.restore();
			}
	}
	ARMADOS.forEach((a, n) => {
		if (!puenteVisible(cam, n)) return;
		for (const pz of a.tablero) {
			const im = imagen(pz.id);
			if (im) poner(ctx, cam, pz, im);
		}
	});
}

/** Barandas y postes de los puentes que se ven, para ordenar con personajes y casas. */
export function dibujosRibera(ctx: CanvasRenderingContext2D, cam: Camara, cuerpo: [number, number, number, number], fondo: number): Dibujo[] {
	const out: Dibujo[] = [];
	const z = cam.zoom;
	const [bx, by, bw, bh] = cuerpo;
	ARMADOS.forEach((a, n) => {
		if (!puenteVisible(cam, n)) return;
		for (const [lista, extra] of [
			[a.fondo, 0],
			[a.frente, 0.5]
		] as const)
			for (const pz of lista) {
				const im = imagen(pz.id);
				if (!im) continue;
				const clave = pz.x + pz.y + extra;
				const p = PIEZAS[pz.id];
				const s = aPantalla(cam, pz.x, pz.y);
				const x = s.x - p.apoyo[0] * z;
				const y = s.y - p.apoyo[1] * z;
				const tapa = clave > fondo && x < bx + bw && x + p.ancho * z > bx && y < by + bh && y + p.alto * z > by;
				out.push({
					clave,
					pintar: () => {
						if (tapa) ctx.globalAlpha = 0.42;
						ctx.drawImage(im, x, y, p.ancho * z, p.alto * z);
						ctx.globalAlpha = 1;
					}
				});
			}
	});
	return out;
}
