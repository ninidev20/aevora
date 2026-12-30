// El pueblo del molino replanteado para 3D: alturas, río con cascada, orillas y rincones.
// Conserva lo que hace que sea Aevora (sus lugares, vecinos y misiones, con las mismas anclas del
// arco 01), pero no calca el plano original. El trazado es propuesta de Klarihel.
// Sin pantalla ni three.js: aquí solo se decide qué hay en cada casilla y por dónde se camina.
import { Mapa, type Ancla, type DatosMundo } from '../nucleo/mapa';

import { AGUA, azar, enTramos, HONDO, ruido, TERRAZA } from './base';
import { bosqueClaro, CENTRO, COSAS_CLARO, enPrado, nivelClaro, PASO, PRADO, RINCONES_CLARO, sueloClaro } from './claro';
export { AGUA, azar, HONDO, ruido, TERRAZA };

/** Ancho del pueblo; de ahí al este sigue la zona de la fuente al claro (claro.ts). */
export const PUEBLO = 78;
export const W = 136;
export const H = 74;
/** Centro del río en cada fila. */
export const rio = (y: number) => 13.8 + 1.8 * Math.sin((y - 30) / 9);
const MEDIO_RIO = 3.1;
/** Fila donde el río salta de la terraza. */
export const CASCADA = 24;
const enRio = (x: number, y: number) => Math.abs(x + 0.5 - rio(y + 0.5)) < MEDIO_RIO;

/** Dónde termina la terraza del norte según la columna. */
function borde(x: number): number {
	if (x < 9) return 26;
	if (x < 33) return CASCADA;
	if (x < 45) return 22;
	if (x < 59) return CASCADA;
	return 21;
}

export interface Escalera {
	x: number;
	y: number;
	a: number;
	b: number;
	/** Hacia dónde baja. */
	baja: 'sur' | 'este';
	de: number;
	a_: number;
}
export const ESCALERAS: readonly Escalera[] = [
	{ x: 36, y: 22, a: 5, b: 6, baja: 'sur', de: TERRAZA, a_: 0 },
	{ x: 4, y: 26, a: 3, b: 6, baja: 'sur', de: TERRAZA, a_: 0 },
	{ x: 60, y: 34, a: 4, b: 4, baja: 'este', de: 0, a_: HONDO },
	{ x: 61, y: 21, a: 3, b: 6, baja: 'sur', de: TERRAZA, a_: 0 },
	{ x: 98, y: 11, a: 6, b: 5, baja: 'este', de: TERRAZA, a_: 0 }
];
const escaleraEn = (x: number, y: number) => ESCALERAS.find((e) => x >= e.x && y >= e.y && x < e.x + e.a && y < e.y + e.b);

/** Altura de la casilla, sin contar escaleras, puentes ni agua. */
export function nivel(x: number, y: number): number {
	if (x >= PUEBLO + 2 || (x >= PUEBLO && y < 21)) return nivelClaro(x, y);
	if (y < borde(x)) return TERRAZA;
	// La hondonada del huerto, con el borde un poco irregular.
	const orilla = 60 + Math.round(1.6 * Math.sin(y / 5)) * (y < 33 || y > 39 ? 1 : 0);
	if (x >= Math.max(60, orilla) && y >= 30 && y < 60) return HONDO;
	return 0;
}

// --- Agua ------------------------------------------------------------------------------------
/** El canal de entrada: del río, por la terraza, hasta caer sobre la rueda. Seco hasta abrir la compuerta. */
export const ACEQUIA: readonly [number, number][] = [
	...Array.from({ length: 13 }, (_, k): [number, number] => [16 + k, 17]),
	...Array.from({ length: 6 }, (_, k): [number, number] => [28, 18 + k])
];
/** Bajo la rueda el agua vuelve al río bordeando el patio del molino. Siempre tiene agua. */
export const DESAGUE: readonly [number, number][] = [
	...Array.from({ length: 8 }, (_, k): [number, number] => [28, 24 + k]),
	...Array.from({ length: 8 }, (_, k): [number, number] => [29, 24 + k]),
	...Array.from({ length: 11 }, (_, k): [number, number] => [17 + k, 31]),
	...Array.from({ length: 11 }, (_, k): [number, number] => [17 + k, 30])
];
/** El estanque de la hondonada. */
const enEstanque = (x: number, y: number) => ((x + 0.5 - 68.5) / 3.4) ** 2 + ((y + 0.5 - 53.5) / 2.6) ** 2 < 1;

export type Clase = 'pasto' | 'tierra' | 'losa' | 'arena' | 'rio' | 'arroyo' | 'acequia' | 'desague' | 'estanque' | 'escalera';
const clave = (x: number, y: number) => y * 256 + x;
const enAcequia = new Set(ACEQUIA.map(([x, y]) => clave(x, y)));
const enDesague = new Set(DESAGUE.map(([x, y]) => clave(x, y)));

/** Puentes: [x, y, ancho, fondo] en casillas, y qué tipo es. Se cruzan de lado a lado. */
export interface Puente {
	tipo: 'piedra' | 'rojo' | 'madera' | 'tabla';
	x: number;
	y: number;
	a: number;
	b: number;
	/** Eje por el que se cruza. */
	eje: 'x' | 'y';
}
export const PUENTES: readonly Puente[] = [
	{ tipo: 'piedra', x: 10, y: 39, a: 10, b: 3, eje: 'x' },
	{ tipo: 'madera', x: 7, y: 9, a: 10, b: 3, eje: 'x' },
	{ tipo: 'rojo', x: 8, y: 58, a: 10, b: 3, eje: 'x' },
	{ tipo: 'piedra', x: 106, y: 12, a: 7, b: 3, eje: 'x' },
	{ tipo: 'madera', x: 100, y: 24, a: 9, b: 3, eje: 'x' },
	{ tipo: 'tabla', x: 93, y: 7, a: 2, b: 3, eje: 'y' },
	{ tipo: 'tabla', x: 22, y: 16, a: 2, b: 3, eje: 'y' },
	{ tipo: 'tabla', x: 23, y: 29, a: 2, b: 4, eje: 'y' }
];
export const puenteEn = (x: number, y: number) => PUENTES.find((p) => x >= p.x && y >= p.y && x < p.x + p.a && y < p.y + p.b);
/** Cuánto se arquea el tablero sobre la orilla. */
const arco = (p: Puente, x: number, y: number) => {
	const t = p.eje === 'x' ? (x - p.x) / p.a : (y - p.y) / p.b;
	const q = Math.max(0, 1 - (2 * t - 1) ** 2);
	return p.tipo === 'tabla' ? 0.2 * Math.min(1, q * 3) : 1.18 * q;
};

// --- Suelo -----------------------------------------------------------------------------------
export const PLAZA = { x: 38.5, y: 35.5, rx: 8.6, ry: 6.4 };
// Calles empedradas: [ax, ay, bx, by, medio ancho].
const CALLES = [
	[38.5, 27, 38.5, 74, 2.1],
	[38.5, 40.5, 20, 40.5, 1.6],
	[38.5, 35.8, 61, 35.8, 1.8],
	[38.5, 22, 38.5, 18, 2.1],
	[29.5, 28.5, 33, 32, 1.3]
] as const;
// Senderos de tierra.
const SENDEROS = [
	[38.5, 18, 38.5, 9, 1.8],
	[38.5, 9, 38.5, 7, 2.3],
	[38.5, 7, 41, 2, 1.5],
	[41, 2, 41, -20, 1.5],
	[38.5, 14.5, 26, 13.5, 1.2],
	[26, 13.5, 17, 11, 1.2],
	[17, 11, 16, 10.5, 1.4],
	[7, 10.5, 5.5, 13, 1.3],
	[5.5, 13, 5.5, 26, 1.2],
	[5.5, 32, 5.5, 40.5, 1.2],
	[10, 40.5, 5.5, 40.5, 1.5],
	[5.5, 40.5, 5.8, 59.5, 1.2],
	[5.8, 59.5, 8, 59.5, 1.3],
	[18, 59.5, 38, 59.5, 1.2],
	[38.5, 14.5, 62.5, 16.5, 1.3],
	[62.5, 16.5, 70, 15.6, 1.3],
	[70, 15.6, 80, 14, 1.3],
	[62.5, 16.5, 62.5, 21, 1.2],
	[62.5, 27, 58, 34, 1.3],
	[64, 36, 71, 36, 1.2],
	[68, 36, 68, 49, 1.1],
	[25, 14, 24.2, 24, 0.9],
	[24.2, 33, 28, 40, 1.2],
	[24, 28.6, 21.5, 26.5, 1.5],
	[26.5, 29, 20, 28.8, 0.9],
	[50.5, 9, 51, 15.5, 1.1],
	[22, 41, 21, 52, 1.1],
	[21, 52, 22, 59, 1.1],
	[33, 47.5, 38, 47.5, 1],
	[33, 56, 38, 56, 1],
	[44, 49.5, 38, 49.5, 1],
	[51, 45.5, 52, 37, 1.1],
	[44, 61, 38, 61, 1]
] as const;

/** Qué suelo se ve en un punto (continuo). Es solo dibujo. */
const enCalle = enTramos(CALLES);
const enSendero = enTramos(SENDEROS);
/** Lo ya mirado en el centro de cada casilla: el mapa, el terreno y las hierbas preguntan lo mismo. */
const vistos: (Clase | undefined)[] = [];
export function suelo(x: number, y: number): Clase {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	if (x - cx !== 0.5 || y - cy !== 0.5) return mirarSuelo(x, y);
	return (vistos[(cy + 64) * 512 + cx + 64] ??= mirarSuelo(x, y));
}
function mirarSuelo(x: number, y: number): Clase {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	if (x >= PUEBLO) return escaleraEn(cx, cy) ? 'escalera' : sueloClaro(x, y);
	if (enRio(cx, cy)) return 'rio';
	if (enDesague.has(clave(cx, cy))) return 'desague';
	if (enAcequia.has(clave(cx, cy))) return 'acequia';
	if (enEstanque(cx, cy)) return 'estanque';
	if (escaleraEn(cx, cy)) return 'escalera';
	const m = (ruido(x * 1.3, y * 1.3, 7) - 0.5) * 0.5;
	const p = ((x - PLAZA.x) / PLAZA.rx) ** 2 + ((y - PLAZA.y) / PLAZA.ry) ** 2;
	if (p < 1) return 'losa';
	if (enCalle(x, y)) return 'losa';
	if (enSendero(x, y, m)) return 'tierra';
	const d = Math.abs(x - rio(y)) - MEDIO_RIO;
	if (d < 0.9 + m && nivel(cx, cy) === 0) return 'arena';
	if (((x - 68.5) / 4.6) ** 2 + ((y - 53.5) / 3.6) ** 2 < 1 + m * 0.4) return 'arena';
	return 'pasto';
}

/** Altura de los pies en un punto: nivel, escaleras y puentes. */
export function altura(x: number, y: number): number {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	const e = escaleraEn(cx, cy);
	if (e) {
		const t = e.baja === 'sur' ? (y - e.y) / e.b : (x - e.x) / e.a;
		return e.de + (e.a_ - e.de) * Math.max(0, Math.min(1, t));
	}
	const p = puenteEn(cx, cy);
	const n = cy > 3 && cy < 14 ? PENAS.find((q) => q[0] === cx && q[1] === cy) : undefined;
	return nivel(cx, cy) + (p ? arco(p, x, y) : 0) + (n ? n[2] * PENA : 0);
}
export const esAgua = (c: Clase) => c === 'rio' || c === 'arroyo' || c === 'desague' || c === 'estanque' || c === 'acequia';

// --- Lo que se coloca encima -------------------------------------------------------------------
export interface Cosa {
	/** Modelo: los de Arais por nombre, o una pieza nueva (piezas.js). */
	id: string;
	/** Centro en casillas. */
	x: number;
	y: number;
	/** Escala sobre la medida base del modelo. */
	s: number;
	giro: number;
	/** Media huella que bloquea [a lo ancho, a lo hondo], ya girada. */
	w: number;
	d: number;
	/** Altura extra sobre el suelo. */
	alto?: number;
}
const G = Math.PI / 2;
/** [media huella x, media huella z] de cada modelo sin girar. */
const HUELLA: Record<string, [number, number]> = {
	'casa-roja': [2.1, 1.5], 'casa-azul': [2.1, 1.5], 'casa-jade': [2.1, 1.5], 'casa-violeta': [2.1, 1.5], tienda: [2.1, 1.9], panaderia: [2.1, 1.9], molino: [1.5, 1.5], horno: [1, 0.9],
	'fuente-cristal': [1.6, 1.6], pozo: [1.1, 1.1], 'fuente-flor': [1.2, 1.2],
	farol: [0.3, 0.3], 'farol-cristal': [0.3, 0.3], 'farol-bandera': [0.3, 0.3],
	banco: [1.3, 0.4], barriles: [0.9, 0.6], carreta: [1.2, 0.9], cofre: [0.9, 0.6], cartel: [0.3, 0.3], macetas: [0.9, 0.45], mesa: [0.8, 0.5], armas: [1.2, 0.3],
	roble: [0.45, 0.45], otono: [0.45, 0.45], pino: [0.45, 0.45], cerezo: [0.45, 0.45], manzano: [0.45, 0.45],
	roca: [0.6, 0.5], tocon: [0.35, 0.35], bote: [0, 0], muelle: [0, 0], baranda: [1.2, 0.2], compuerta: [0, 0], cajas: [0.8, 0.6], tendedero: [1.5, 0.2], pilar: [0.5, 0.5], flores: [0, 0], calabazas: [0.7, 0.5], huerta: [1.9, 1.1], espantapajaros: [0.3, 0.3],
	surtidor: [1.9, 1.9], forja: [2.3, 1.7], yunque: [0.5, 0.4], puesto: [1.5, 0.9], runa: [0.55, 0.4], piedras: [0.75, 0.6], colmenas: [1.3, 0.5]
};
function cosa(id: string, x: number, y: number, giro = 0, s = 1, alto = 0): Cosa {
	const [w, d] = HUELLA[id] ?? [0, 0];
	const de = Math.abs(Math.sin(giro)) > 0.7;
	return { id, x, y, s, giro, w: (de ? d : w) * s, d: (de ? w : d) * s, alto };
}

export const COSAS: readonly Cosa[] = [
	// El molino, al pie de la terraza: el canal cae sobre su rueda.
	cosa('molino', 25.6, 26.1),
	cosa('compuerta', 17.5, 17.5, G),
	cosa('mesa', 31.8, 29.4),
	cosa('barriles', 19.6, 25.3),
	cosa('cofre', 19.4, 27.6, G, 0.8), // caja de servicio
	cosa('baranda', 21.4, 29.4),
	cosa('farol', 26.6, 33.4),
	// Plaza.
	cosa('fuente-cristal', PLAZA.x, PLAZA.y, 0, 1.25),
	cosa('banco', 33.2, 32.4, 0.5),
	cosa('banco', 43.8, 32.4, -0.5),
	cosa('banco', 34, 39.6, Math.PI + 0.35),
	cosa('farol-cristal', 31.4, 36.5),
	cosa('farol-cristal', 45.9, 33.1),
	cosa('farol-cristal', 35.2, 42.2),
	cosa('farol-cristal', 42, 42.2),
	cosa('macetas', 35, 28.6),
	cosa('macetas', 42.4, 28.6),
	cosa('carreta', 44.4, 39.2, -0.35),
	cosa('cartel', 32.7, 41.9),
	// Panadería, al este de la plaza.
	cosa('panaderia', 51, 30.2),
	cosa('horno', 55.4, 30.9),
	cosa('cajas', 47.8, 31.2),
	cosa('farol', 57.6, 33.2),
	cosa('banco', 48.6, 38.6, Math.PI),
	cosa('macetas', 54.2, 38.4),
	// Casas del sur, a los lados de la calle.
	cosa('casa-azul', 32, 46.6, G),
	cosa('casa-roja', 31.6, 54.6, G),
	cosa('casa-jade', 31.4, 63.4, G),
	cosa('tienda', 45.6, 46.6),
	cosa('casa-violeta', 46.4, 57.6),
	cosa('casa-roja', 53.4, 43),
	cosa('casa-azul', 53, 63),
	cosa('farol-bandera', 35.4, 50.4),
	cosa('farol-bandera', 41.6, 53),
	cosa('farol-bandera', 35.4, 65),
	cosa('farol-bandera', 41.6, 65),
	cosa('banco', 42.8, 62.6, Math.PI + G),
	cosa('macetas', 41.8, 45.6, G),
	cosa('barriles', 49.9, 45.4),
	cosa('pozo', 27, 50.6, 0, 1.05),
	cosa('banco', 27, 47.6),
	cosa('tendedero', 49.5, 52),
	cosa('calabazas', 50.4, 56.2),
	cosa('huerta', 54.4, 48.6),
	cosa('huerta', 54.4, 52.4),
	cosa('espantapajaros', 52, 50.4, 0.3),
	// La orilla del río.
	cosa('muelle', 18.2, 51.5),
	cosa('bote', 15.3, 54.2, 0.25),
	cosa('barriles', 21.9, 49.4, 0, 0.8),
	cosa('banco', 20.6, 45.3, G),
	cosa('farol', 20.6, 43, Math.PI),
	cosa('farol', 20.6, 37.8, Math.PI),
	// Terraza del norte: el arco, el sendero y el barrio alto.
	cosa('farol-bandera', 34.6, 20.4),
	cosa('farol-bandera', 42.4, 20.4),
	cosa('armas', 42.6, 9.4),
	cosa('cartel', 41, 16.7),
	cosa('huerta', 56, 16.6),
	cosa('banco', 34.6, 9.6, G),
	cosa('casa-violeta', 30.2, 9.4),
	cosa('casa-roja', 47.6, 11.6),
	cosa('casa-azul', 55.4, 11.8),
	cosa('casa-jade', 51.2, 5.4),
	cosa('fuente-flor', 51.4, 17.7),
	cosa('banco', 53.8, 19.2, -0.4),
	cosa('farol-cristal', 47.6, 18.9),
	cosa('macetas', 45, 14.2),
	cosa('farol', 27.2, 11.6),
	cosa('banco', 19.6, 21.6, 0.3),
	cosa('farol', 26, 21.6, Math.PI),
	cosa('farol', 58.8, 19.4),
	// Hondonada del huerto.
	cosa('casa-jade', 70.6, 32.6),
	cosa('farol', 66.6, 34),
	cosa('carreta', 65.6, 38.8, 0.5),
	cosa('cajas', 73.6, 34.8),
	...[63.8, 71.6, 74.6].flatMap((x) => [40.6, 44.2, 47.8].map((y, k) => cosa('manzano', x + (k % 2) * 0.5, y, x + y, 0.92))),
	cosa('banco', 64.4, 51.6, G),
	cosa('farol-cristal', 64.2, 55.3),
	// La otra orilla y el mirador.
	cosa('casa-roja', 5.4, 46.8),
	cosa('farol', 8.6, 43, 0),
	cosa('barriles', 9, 49.2, 0, 0.8),
	cosa('tendedero', 5.6, 52.4),
	cosa('banco', 8.3, 20.6, G),
	cosa('farol', 8.6, 23.4),
	cosa('farol', 8, 13.6),
	cosa('banco', 6.2, 62.6, Math.PI),
	// Árboles con nombre propio en la composición.
	cosa('cerezo', 29.8, 37.4, 1, 1.15),
	cosa('cerezo', 47.4, 41.6, 2, 1.05),
	cosa('cerezo', 24.4, 44, 0.4, 1.1),
	cosa('cerezo', 20.6, 34.6, 0.4, 1),
	cosa('roble', 47.2, 27.2, 3, 1.15),
	cosa('roble', 34.2, 25.2, 1.2, 0.95),
	cosa('otono', 43.6, 25, 0.5, 1),
	cosa('otono', 57.2, 41.4, 0.5, 1.1),
	cosa('roble', 56.6, 51, 2, 1.2),
	cosa('otono', 27, 59, 4, 1.1),
	cosa('cerezo', 42.6, 59, 4, 0.95),
	cosa('roble', 25, 65, 2.2, 1.25),
	cosa('pino', 20.4, 8, 1, 1.15),
	cosa('pino', 23.6, 9.4, 2, 1),
	cosa('otono', 22, 20.6, 1.4, 0.95),
	cosa('roble', 32.6, 18.6, 1.4, 1.05),
	cosa('cerezo', 44.8, 19.4, 1, 1),
	cosa('otono', 58.6, 14.6, 1, 1.1),
	cosa('cerezo', 57, 6.6, 5, 1.1),
	cosa('roble', 45.2, 5.4, 5, 1.15),
	cosa('pino', 34, 6.6, 5, 1.2),
	cosa('cerezo', 72.6, 57.4, 5, 1.1),
	cosa('roble', 65.4, 32.2, 5, 0.95),
	cosa('otono', 4, 36.4, 5, 1.05),
	cosa('roble', 3.6, 55.6, 5, 1.1),
	cosa('cerezo', 3.4, 19, 5, 1.05),
	cosa('pino', 3.6, 8.4, 5, 1.1),
	cosa('roca', 35, 14.6, 0.6),
	cosa('roca', 42.6, 13.4, 2),
	cosa('tocon', 34.4, 12),
	cosa('tocon', 57.8, 47.4),
	cosa('roca', 20.4, 56.4, 1),
	cosa('roca', 9.4, 34.6, 2.2),
	cosa('roca', 72.8, 51.4, 2.2),
	...COSAS_CLARO.map((c) => cosa(...c))
];

/** El gran arco del sendero: pilares y hueco. */
export const ARCO = { x: 38.5, y: 19.2 };
/** Donde se entrena: el claro del sendero. La piedra queda al norte. */
export const CLARO: readonly [number, number] = [38, 9];

/** Alto de un nivel de peña y dónde están: [x, y, nivel]. Solo se suben peleando. */
export const PENA = 0.72;
export const PENAS: readonly (readonly [number, number, number])[] = [[36, 10, 1], [35, 10, 2], [35, 11, 1], [40, 6, 1], [41, 6, 2], [41, 5, 1], [41, 12, 1]];
/** El campo de la pelea alrededor del claro: de aquí a aquí, sin las esquinas. */
export const CAMPO = { x0: 34, y0: 4, x1: 42, y1: 13 };
export const enCampo = (x: number, y: number) => {
	const { x0, y0, x1, y1 } = CAMPO;
	if (x < x0 || y < y0 || x > x1 || y > y1) return false;
	return Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) > 1;
};

/** Los dos sitios donde se pelea, en el mismo mapa por el que se camina. */
export const SITIOS = {
	arco: { ...CAMPO, dentro: enCampo, penas: PENAS, suelo: TERRAZA },
	flores: { ...PRADO, dentro: enPrado, penas: [] as typeof PENAS, suelo: 0 }
};
export type Sitio = keyof typeof SITIOS;

/** Las anclas del arco 01 que se usan en el pueblo, en su sitio nuevo. */
export const ANCLAS: Record<string, [number, number]> = {
	inicio: [38, 66],
	nela: [30, 30],
	patio_bruma: [26, 28],
	corredor_seco: [22, 25],
	baranda: [21, 28],
	caja_servicio: [20, 27],
	galo: [24, 14],
	pasarela_molino: [22, 15],
	compuerta_vieja: [17, 16],
	horno: [55, 32],
	mesa_molino: [32, 30],
	arco_pueblo: [38, 17]
};
/** Rincones con nombre para «Ir a…». */
export const RINCONES: readonly { id: string; nombre: string; tile: [number, number] }[] = [
	{ id: 'plaza', nombre: 'Plaza del cristal', tile: [36, 38] },
	{ id: 'mercado', nombre: 'Tienda', tile: [44, 49] },
	{ id: 'muelle', nombre: 'Muelle', tile: [19, 51] },
	{ id: 'mirador', nombre: 'Mirador', tile: [7, 20] },
	{ id: 'barrio', nombre: 'Barrio alto', tile: [49, 15] },
	{ id: 'huerto', nombre: 'Huerto', tile: [68, 41] },
	{ id: 'estanque', nombre: 'Estanque', tile: [66, 50] },
	...RINCONES_CLARO
];

// --- Bosque y hierbas ----------------------------------------------------------------------------
/** Hasta dónde llega el bosque dentro del mapa; por ahí no se pasa. */
function enBosque(x: number, y: number): boolean {
	const m = (ruido(x / 3, y / 3, 21) - 0.5) * 2;
	if (x > 70 && x < 84 && Math.abs(y + 0.5 - PASO.y) < 2.9) return false;
	if (x >= PUEBLO) return bosqueClaro(x, y, m);
	if (Math.abs(x + 0.5 - 38.5) < 4 && y > 60) return y > 71;
	if (Math.abs(x + 0.5 - 41) < 4 && y < 8) return y < 2;
	// El rincón del nordeste, tras la escalera, es puro monte.
	if (x > 65 && y > 19 && y < 29) return true;
	return x < 1.6 + m || y < 1.8 + m || x > PUEBLO - 2.4 - m || y > H - 4.4 - m;
}

export interface Pueblo {
	mapa: Mapa;
	cosas: Cosa[];
	/** Casillas con el canto de un desnivel: por ahí va la cerca. [x, y, lado] */
	cantos: [number, number, 'n' | 's' | 'e' | 'o'][];
}

export function crearPueblo(): Pueblo {
	const col = Array.from({ length: H }, () => new Uint8Array(W));
	const terreno: string[] = [];
	const cantos: Pueblo['cantos'] = [];
	const paso = (x: number, y: number) => !!escaleraEn(x, y) || !!puenteEn(x, y);
	for (let y = 0; y < H; y++) {
		let fila = '';
		for (let x = 0; x < W; x++) {
			const c = suelo(x + 0.5, y + 0.5);
			const agua = esAgua(c) && !puenteEn(x, y);
			fila += agua ? '~' : c === 'losa' || c === 'escalera' ? '+' : c === 'tierra' ? ':' : puenteEn(x, y) ? '=' : '.';
			if (enBosque(x, y)) col[y][x] = 1;
		}
		terreno.push(fila);
	}
	const h = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? null : nivel(x, y));
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			const mio = nivel(x, y);
			for (const [dx, dy, lado] of [[0, -1, 'n'], [0, 1, 's'], [1, 0, 'e'], [-1, 0, 'o']] as const) {
				const otro = h(x + dx, y + dy);
				if (otro === null || otro >= mio) continue;
				if (escaleraEn(x + dx, y + dy) || escaleraEn(x, y)) continue;
				// El canto de arriba se cierra: no se salta.
				col[y][x] = 1;
				if (!esAgua(suelo(x + 0.5, y + 0.5))) cantos.push([x, y, lado]);
				if (!esAgua(suelo(x + dx + 0.5, y + dy + 0.5))) col[y + dy][x + dx] = 1;
			}
		}
	// Las escaleras y los puentes se cierran por los lados.
	for (const e of ESCALERAS) {
		for (let k = 0; k < (e.baja === 'sur' ? e.b : e.a); k++) {
			const lados = e.baja === 'sur' ? [[e.x - 1, e.y + k], [e.x + e.a, e.y + k]] : [[e.x + k, e.y - 1], [e.x + k, e.y + e.b]];
			for (const [x, y] of lados) if (nivel(x, y) !== TERRAZA || e.baja === 'este') col[y][x] = 1;
		}
	}
	for (const p of PUENTES) {
		if (p.tipo === 'tabla') continue;
		// Solo se camina por el medio del tablero.
		for (let k = 0; k < p.a; k++) for (const y of [p.y, p.y + p.b - 1]) col[y][p.x + k] = 1;
	}
	const bloquear = (c: Cosa) => {
		if (!c.w) return;
		for (let y = Math.floor(c.y - c.d); y <= c.y + c.d; y++)
			for (let x = Math.floor(c.x - c.w); x <= c.x + c.w; x++) {
				if (x < 0 || y < 0 || x >= W || y >= H) continue;
				// Bloquea si la huella pisa el corazón de la casilla.
				const dx = Math.max(0, Math.abs(x + 0.5 - c.x) - c.w);
				const dy = Math.max(0, Math.abs(y + 0.5 - c.y) - c.d);
				if (dx < 0.25 && dy < 0.25) col[y][x] = 1;
			}
	};
	COSAS.forEach(bloquear);
	for (const s of [-1, 1]) bloquear({ id: '', x: PASO.x, y: PASO.y + s * 2.7, s: 1, giro: 0, w: 0.4, d: 0.4 });
	for (const s of [-1, 1]) bloquear({ id: '', x: ARCO.x + s * 2.6, y: ARCO.y, s: 1, giro: 0, w: 0.5, d: 0.5 });
	for (const [x, y] of PENAS) col[y][x] = 1;
	// El muelle se camina sobre el agua.
	for (let y = 51; y <= 52; y++) for (let x = 16; x <= 18; x++) terreno[y] = terreno[y].slice(0, x) + '=' + terreno[y].slice(x + 1);

	const libre = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !col[y][x] && terreno[y][x] === '.' && suelo(x + 0.5, y + 0.5) === 'pasto';
	const anclas = Object.values(ANCLAS).concat(RINCONES.map((r) => r.tile), [[...CLARO] as [number, number]]);
	// El claro de las runas queda despejado: ahí se practica.
	const despejado = (x: number, y: number) => Math.hypot(x - CENTRO.x, y - CENTRO.y) > 9.5;
	const lejosDeAnclas = (x: number, y: number, r: number) => anclas.every(([a, b]) => Math.hypot(a - x, b - y) > r);
	const lejosDe = (x: number, y: number, r: number, l: readonly Cosa[]) => l.every((c) => Math.max(Math.abs(c.x - x) - c.w, Math.abs(c.y - y) - c.d) > r);
	// Delante de una puerta no se planta nada.
	const tapa = (x: number, y: number) => COSAS.some((c) => /casa|tienda|pana|molino|horno|forja|puesto/.test(c.id) && Math.abs(x - c.x) < 3 && y > c.y && y < c.y + 5);
	const mas: Cosa[] = [];
	const especies = ['roble', 'pino', 'roble', 'otono', 'pino', 'cerezo', 'roble', 'pino'];
	// Arboledas dentro del pueblo: pocas, en los claros grandes.
	for (let y = 3; y < H - 3; y++)
		for (let x = 3; x < W - 3; x++) {
			if (azar(x, y, 31) > 0.045 + 0.16 * Math.max(0, ruido(x / 6, y / 6, 33) - 0.55)) continue;
			if (!libre(x, y) || !libre(x + 1, y) || !libre(x, y + 1) || !libre(x - 1, y) || !libre(x, y - 1) || tapa(x, y) || !despejado(x, y) || !lejosDeAnclas(x, y, 3)) continue;
			if (!lejosDe(x + 0.5, y + 0.5, 1.9, [...COSAS, ...mas])) continue;
			mas.push(cosa(especies[Math.floor(azar(x, y, 34) * 8)], x + 0.5, y + 0.5, azar(x, y, 35) * 6, 0.82 + azar(x, y, 36) * 0.4));
		}
	mas.forEach(bloquear);
	// El bosque que rodea el pueblo.
	const fondo: Cosa[] = [];
	const grandes = COSAS.filter((c) => /casa|forja/.test(c.id));
	for (let y = -17; y < H + 13; y += 2.3)
		for (let x = -15; x < W + 15; x += 2.3) {
			const px = x + azar(x * 10, y * 10, 41) * 1.5;
			const py = y + azar(x * 10, y * 10, 42) * 1.5;
			const cx = Math.floor(px);
			const cy = Math.floor(py);
			const dentro = px > 0 && py > 0 && px < W && py < H;
			if (dentro && !enBosque(cx, cy)) continue;
			if (Math.abs(px - rio(py)) < 4.4 || Math.abs(px - 38.5) < 3.4 && py > 40 || Math.abs(px - 41) < 2.8 && py < 10) continue;
			// Delante del arco de glicinas no se planta nada alto: se ve por dónde se pasa.
			if (px > 71 && px < 87 && py > 15 && py < 21.5) continue;
			// Al este ninguna copa se mete en una casa o en la forja.
			if (px > PUEBLO && !lejosDe(px, py, 2, grandes)) continue;
			const especie = ['pino', 'roble', 'pino', 'pino', 'otono', 'roble', 'pino', 'roble', 'pino', 'cerezo', 'roble', 'pino'][Math.floor(azar(cx, cy, 43) * 12)];
			fondo.push({ ...cosa(especie, px, py, azar(cx, cy, 44) * 6, 1 + azar(cx, cy, 45) * 0.45), id: `${especie}-lejos`, w: 0, d: 0 });
		}
	const markers: Ancla[] = Object.entries(ANCLAS).map(([id, tile]) => ({ id, tile, kind: 'lugar', navigationRequiresQuest: false }));
	const datos: DatosMundo = {
		format: 'aevora.arc-blockout.v1',
		dimensions: [W, H],
		tileIds: {},
		blockingTerrain: ['~'],
		collisionGrid: col.map((f) => [...f].map((v) => (v ? '#' : '.')).join('')),
		terrain: terreno,
		markers
	};
	return { mapa: new Mapa(datos), cosas: [...COSAS, ...mas, ...fondo], cantos };
}
