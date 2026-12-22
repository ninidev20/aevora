// Dibujo del pueblo montado con el kit del molino (src/nucleo/pueblo.ts): casas, molino con su
// rueda, panadería, calle y obstáculos del claro, ordenados con los personajes por profundidad.
// Las imágenes se piden solo cuando su colocación entra en pantalla (regla de carga al instante);
// mientras llegan se dibuja la huella como una sombra en el suelo.
import { COLOCACIONES, huellaDe, MONTAJES, PIEZAS, type Colocacion, type Pieza } from '../nucleo/pueblo';
import { aPantalla, type Camara } from './iso';

const BASE = `${import.meta.env?.BASE_URL ?? '/aevora/'}sprites/molino/`;
const imagenes = new Map<string, HTMLImageElement | 'cargando' | 'error'>();
let alCargar: (() => void) | null = null;
/**
 * Las piezas se empiezan a pedir cuando ya se puede caminar y la interfaz llegó (main.ts), para no
 * quitarle red en una conexión lenta. Hasta entonces se ve el suelo plano y las sombras.
 */
let permitido = false;
export function permitirCargas(): void {
	permitido = true;
}

/** La imagen de una pieza si ya llegó; si no, la pide (una vez) y devuelve null. */
export function imagen(id: string): HTMLImageElement | null {
	const v = imagenes.get(id);
	if (v && v !== 'cargando' && v !== 'error') return v;
	if (!v && permitido && typeof Image !== 'undefined') {
		const p = PIEZAS[id];
		if (!p) return null;
		const im = new Image();
		im.decoding = 'async';
		imagenes.set(id, 'cargando');
		im.onload = () => {
			imagenes.set(id, im);
			alCargar?.();
		};
		im.onerror = () => imagenes.set(id, 'error');
		im.src = BASE + p.archivo;
	}
	return null;
}
/** Para medir: cuántas piezas del kit se pidieron y cuántas llegaron. */
export function estadoImagenes(): { pedidas: number; listas: number } {
	let listas = 0;
	for (const v of imagenes.values()) if (v !== 'cargando' && v !== 'error') listas++;
	return { pedidas: imagenes.size, listas };
}
export function avisarAlCargar(f: () => void): void {
	alCargar = f;
}

export interface Dibujo {
	clave: number;
	pintar: () => void;
}

/** Profundidad de lo colocado: la esquina de delante de su huella (como las cajas del arco). */
export function claveDe(c: Colocacion): number {
	const [a, b] = huellaDe(c.id);
	return c.i + a - 1 + (c.j + b - 1) + 1;
}

/**
 * Profundidad de un personaje junto a lo colocado: si está delante (al sur o al este de una
 * huella), se dibuja después aunque la esquina de delante de la huella quede más abajo.
 */
export function profundidadJunto(x: number, y: number, base: number): number {
	let k = base;
	for (const c of COLOCACIONES) {
		const [a, b] = huellaDe(c.id);
		if (x < c.i - 1 || y < c.j - 1 || x > c.i + a + 1 || y > c.j + b + 1) continue;
		const delante = (x >= c.i + a && y >= c.j - 0.5) || (y >= c.j + b && x >= c.i - 0.5);
		if (delante) k = Math.max(k, claveDe(c) + 0.01);
	}
	return k;
}

function capas(c: Colocacion): { id: string; dx: number; dy: number; giro: boolean }[] {
	const m = MONTAJES[c.id];
	if (!m) return [{ id: c.id, dx: 0, dy: 0, giro: false }];
	return m.capas.map((l) => ({ id: l.id, dx: l.desplazamiento[0], dy: l.desplazamiento[1], giro: !!l.giro }));
}

/** Rectángulo en pantalla (zoom aplicado) que ocupa una capa con su apoyo en (sx, sy). */
function rect(p: Pieza, sx: number, sy: number, z: number): [number, number, number, number] {
	return [sx - p.apoyo[0] * z, sy - p.apoyo[1] * z, p.ancho * z, p.alto * z];
}

export interface ContextoKit {
	/** La rueda del molino gira (el agua volvió). */
	ruedaGira: boolean;
	tiempo: number;
	reducido: boolean;
	/** Cuerpo de quien juega en pantalla [x, y, ancho, alto] y su profundidad, para atenuar lo que lo tapa. */
	cuerpo: [number, number, number, number];
	fondo: number;
}

/** Lo colocado que se ve en pantalla, listo para ordenar con casas, adornos y personajes. */
export function dibujosDelPueblo(ctx: CanvasRenderingContext2D, cam: Camara, k: ContextoKit): Dibujo[] {
	const z = cam.zoom;
	const out: Dibujo[] = [];
	const [bx, by, bw, bh] = k.cuerpo;
	for (const c of COLOCACIONES) {
		const [a, b] = huellaDe(c.id);
		const centro = aPantalla(cam, c.i + a / 2, c.j + b / 2);
		// Fuera de pantalla con margen para lo alto: ni se dibuja ni se pide.
		if (centro.x < -320 * z || centro.x > cam.ancho + 320 * z || centro.y < -80 * z || centro.y > cam.alto + 320 * z) continue;
		const lista = capas(c);
		const ims = lista.map((l) => imagen(l.id));
		const clave = claveDe(c);
		let tapa = false;
		if (clave > k.fondo) {
			for (const l of lista) {
				const [x, y, w, h] = rect(PIEZAS[l.id], centro.x + l.dx * z, centro.y + l.dy * z, z);
				if (x < bx + bw && x + w > bx && y < by + bh && y + h > by) tapa = true;
			}
		}
		const listo = ims.every((im) => im);
		out.push({
			clave,
			pintar: () => {
				if (!listo) return sombra(ctx, cam, c.i, c.j, a, b);
				ctx.save();
				if (tapa) ctx.globalAlpha = 0.42;
				lista.forEach((l, n) => {
					const p = PIEZAS[l.id];
					const im = ims[n]!;
					const sx = centro.x + l.dx * z;
					const sy = centro.y + l.dy * z;
					if (l.giro && p.matriz) {
						// La rueda: al eje, inclinada como la pared y girando con el agua.
						const angulo = c.rueda && k.ruedaGira && !k.reducido ? k.tiempo * 1.4 : 0.35;
						ctx.save();
						ctx.translate(sx, sy);
						ctx.scale(z, z);
						const [m0, m1, m2, m3] = p.matriz;
						ctx.transform(m0, m1, m2, m3, 0, 0);
						ctx.rotate(angulo);
						const piv = p.pivote ?? p.apoyo;
						ctx.drawImage(im, -piv[0], -piv[1], p.ancho, p.alto);
						ctx.restore();
					} else {
						ctx.drawImage(im, ...rect(p, sx, sy, z));
					}
				});
				ctx.restore();
			}
		});
	}
	return out;
}

/** Mientras llega la imagen: la huella como una sombra en el suelo, para que se vea lo que bloquea. */
function sombra(ctx: CanvasRenderingContext2D, cam: Camara, i: number, j: number, a: number, b: number) {
	const n = aPantalla(cam, i, j);
	const e = aPantalla(cam, i + a, j);
	const s = aPantalla(cam, i + a, j + b);
	const o = aPantalla(cam, i, j + b);
	ctx.beginPath();
	ctx.moveTo(n.x, n.y);
	ctx.lineTo(e.x, e.y);
	ctx.lineTo(s.x, s.y);
	ctx.lineTo(o.x, o.y);
	ctx.closePath();
	ctx.fillStyle = 'rgba(40, 32, 24, 0.28)';
	ctx.fill();
}

/** Nela y Galo del kit (100 px, como la base B), mirando hacia quien juega. */
export function aldeano(quien: 'nela' | 'galo', dx: number, dy: number): HTMLImageElement | null {
	// Dirección de pantalla hacia quien juega: este u oeste, y arriba, al medio o abajo.
	const lado = dx >= 0 ? 'e' : 'o';
	const v = dy < -0.35 ? 'n' : dy > 0.35 ? 's' : '';
	const dir = v ? `${v}${lado}` : lado;
	return imagen(`${quien}-${dir}`);
}
