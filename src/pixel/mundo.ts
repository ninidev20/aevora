// La plaza del molino para la muestra en pixel art. Usa el mismo arco, la misma escala, las mismas
// anclas y el mismo movimiento del juego: solo cambian el dibujo y lo que se coloca encima.
// La colocación de casas, árboles y objetos es propuesta de Klarihel.
import datos from '../../datos/mundo-arco-01.json';
import kit from '../../datos/molino-kit.json';
import { escalarMundo } from '../nucleo/escala';
import { Mapa, type DatosMundo } from '../nucleo/mapa';

/** Lo que se puede recorrer en la muestra: [x0, y0, x1, y1], inclusivo. Alrededor hay bosque. */
export const LIMITE = [90, 246, 158, 302] as const;
/** Centro de la plaza (el pozo ocupa 127-128, 273-274). */
export const CENTRO = { x: 128, y: 274 };

/**
 * El canal de entrada del molino: sale de la compuerta, baja junto a la calle vieja y pasa bajo la
 * rueda. En la partida está seco hasta que se abre la compuerta. Se cruza por la pasarela.
 * El trazado es propuesta de Klarihel.
 */
export const ACEQUIA: readonly [number, number][] = [
	[102, 247],
	[103, 247],
	...Array.from({ length: 19 }, (_, k): [number, number] => [104, 247 + k]),
	...Array.from({ length: 8 }, (_, k): [number, number] => [105 + k, 265])
];
/** Por dónde corre el agua, de la compuerta a la rueda. */
export const CAUCE: readonly [number, number][] = [[102, 247.5], [104.5, 247.5], [104.5, 265.5], [113, 265.5]];
const enAcequia = new Set(ACEQUIA.map(([x, y]) => x * 4096 + y));
const enPasarela = (x: number, y: number) => x === 104 && (y === 250 || y === 251);

export interface Cosa {
	/** Pieza del atlas; «molino» y «baranda» tienen dibujo propio. */
	id: string;
	i: number;
	j: number;
	a: number;
	b: number;
	bloquea: boolean;
	/** Casillas de la huella que quedan libres, relativas a (i, j). */
	libres?: [number, number][];
	/** Corrimiento del dibujo en píxeles finales (árboles del bosque). */
	dx?: number;
	dy?: number;
	/** Forma de la sombra en el suelo. */
	sombra?: 'casa' | 'copa' | 'chica' | null;
}

const PIEZAS = kit.piezas as unknown as Record<string, { huella: [number, number] }>;
const MONTAJES = kit.montajes as unknown as Record<string, { huella: [number, number]; libres?: [number, number][] }>;
const COPAS = new Set(['cerezo', 'arbol-oro', 'manzano', 'pino']);
const CASAS = new Set(['casa-cal', 'casa-roble', 'casa-sillar', 'molino', 'panaderia']);
const PROPIAS: Record<string, [number, number]> = { molino: [4, 3], panaderia: [3, 4], horno: [2, 1], arco: [6, 1], banco: [1, 2], 'tronco-y': [1, 3], 'pozo-plaza': [2, 2], 'z-puesto': [2, 2] };

function cosa(id: string, i: number, j: number, extra: Partial<Cosa> = {}): Cosa {
	const [a, b] = PROPIAS[id] ?? (MONTAJES[id] ?? PIEZAS[id])?.huella ?? [1, 1];
	return { id, i, j, a, b, bloquea: true, libres: MONTAJES[id]?.libres, sombra: CASAS.has(id) ? 'casa' : COPAS.has(id) ? 'copa' : 'chica', ...extra };
}
/** Flores y hojas del suelo. Las matas de flores se rodean; helechos, pétalos y hojas se pisan. */
const flor = (id: string, i: number, j: number) => cosa(id, i, j, id === 'z-flores' ? {} : { bloquea: false, sombra: null });

const muro = (x0: number, n: number, y: number) => Array.from({ length: n }, (_, k) => cosa('muro-x', x0 + k * 3, y));

export const COSAS: readonly Cosa[] = [
	// Edificios junto a sus anclas (Nela al pie del molino, el horno frente a la panadería).
	cosa('molino', 109, 262),
	cosa('panaderia', 145, 270),
	cosa('horno', 143, 274),
	cosa('casa-cal', 133, 257),
	cosa('casa-roble', 140, 257),
	cosa('casa-sillar', 113, 286),
	cosa('casa-cal', 134, 286),
	cosa('casa-roble', 147, 284),
	cosa('casa-sillar', 113, 253),
	// Plaza.
	cosa('pozo-plaza', 127, 273),
	cosa('z-puesto', 134, 268),
	cosa('carreta', 139, 271),
	cosa('maceta-plaza', 125, 271),
	cosa('maceta', 130, 271),
	cosa('maceta', 125, 276),
	cosa('maceta-plaza', 130, 276),
	cosa('banco-plaza', 122, 268),
	cosa('banco', 131, 280),
	cosa('banco', 121, 279),
	cosa('farol', 121, 267),
	cosa('farol-flor', 131, 266),
	cosa('farol', 120, 277),
	cosa('farol', 124, 284),
	// Calles.
	cosa('farol', 123, 256),
	cosa('farol-flor', 129, 262),
	cosa('farol-flor', 123, 290),
	cosa('farol', 129, 296),
	cosa('farol', 151, 280),
	cosa('farol-flor', 121, 248),
	cosa('farol-flor', 131, 248),
	cosa('z-cartel', 122, 264),
	cosa('barril', 149, 271),
	cosa('barril', 149, 272),
	cosa('cajas-plaza', 150, 274),
	cosa('barril', 113, 260),
	cosa('maceta-blanca', 117, 271),
	cosa('banco', 138, 274),
	// Muro del pueblo, con la entrada al norte.
	...muro(106, 5, 248),
	...muro(133, 8, 248),
	cosa('arco', 123, 248, { libres: [[1, 0], [2, 0], [3, 0], [4, 0]], sombra: null }),
	// Árboles.
	cosa('arbol-oro', 139, 251),
	cosa('cerezo', 139, 282),
	cosa('cerezo', 112, 277),
	cosa('manzano', 106, 273),
	cosa('manzano', 151, 265),
	cosa('pino', 152, 260),
	cosa('cerezo', 105, 257),
	cosa('arbol-oro', 131, 291),
	cosa('manzano', 111, 251),
	cosa('cerezo', 131, 253),
	cosa('manzano', 139, 298),
	cosa('arbol-oro', 156, 287),
	cosa('pino', 108, 295),
	cosa('cerezo', 104, 289),
	cosa('arbol-oro', 154, 257),
	cosa('pino', 144, 252),
	cosa('manzano', 92, 262),
	cosa('pino', 92, 292),
	cosa('arbol-oro', 92, 272),
	// Huerto y rincones.
	cosa('cerca-x', 144, 266),
	cosa('cerca-x', 146, 266),
	cosa('cerca-x', 148, 266),
	cosa('cerca-x', 104, 278),
	cosa('cerca-x', 106, 278),
	cosa('cerca-x', 108, 278),
	cosa('tocon', 109, 292),
	cosa('tronco-y', 146, 294),
	cosa('roca', 104, 299),
	cosa('roca', 156, 280),
	cosa('z-bayas', 117, 299),
	cosa('z-piedras', 134, 298),
	cosa('z-piedras', 102, 262),
	// La baranda y la compuerta del canal son anclas del capítulo I.
	cosa('cerca-x', 110, 272),
	cosa('compuerta', 101, 247, { sombra: null }),
	// Matas (se rodean) y flores bajas (se pisan).
	...([['z-azalea', 118, 264], ['z-boj', 116, 262], ['z-azalea', 137, 260], ['z-boj', 132, 260], ['z-boj', 139, 260], ['z-azalea', 144, 259], ['z-hortensia', 143, 270], ['z-azalea', 117, 282], ['z-boj', 118, 289], ['z-azalea', 112, 290], ['z-hortensia', 138, 288], ['z-azalea', 132, 287], ['z-boj', 129, 287], ['z-azalea', 123, 286], ['z-azalea', 144, 283], ['z-boj', 151, 286], ['z-azalea', 122, 252], ['z-boj', 130, 256], ['z-azalea', 130, 259], ['z-boj', 107, 260], ['z-azalea', 103, 254], ['z-boj', 103, 270], ['z-boj', 119, 285]] as [string, number, number][]).map((m) => cosa(...m)),
	...([['z-flores', 121, 285], ['z-helecho', 117, 275], ['z-flores', 116, 277], ['z-flores', 138, 266], ['z-helecho', 136, 263], ['z-flores', 131, 261], ['z-flores', 122, 260], ['z-helecho', 140, 284], ['z-flores', 137, 283], ['z-flores', 131, 294], ['z-helecho', 120, 296], ['z-flores', 109, 274], ['z-flores', 104, 275], ['z-helecho', 148, 263], ['z-flores', 150, 267], ['z-flores', 153, 266], ['z-petalos', 119, 275], ['z-petalos', 116, 272], ['z-petalos', 140, 284], ['z-petalos', 137, 281], ['z-hojas', 141, 252], ['z-hojas', 138, 253], ['z-hojas', 132, 293], ['z-petalos', 107, 258], ['z-petalos', 132, 255]] as [string, number, number][]).map((m) => flor(...m))
];

/** Números al azar que siempre dan lo mismo para la misma casilla. */
export function azar(x: number, y: number, s = 0): number {
	let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const enCamino = (x: number, y: number) => (x > 122 && x < 130) || (y > 276 && y < 287 && x < 104);

/** El bosque que cierra la muestra: árboles fuera del límite, sin tapar el canal ni los caminos. */
export function bosque(terreno: (x: number, y: number) => string): Cosa[] {
	const [x0, y0, x1, y1] = LIMITE;
	const out: Cosa[] = [];
	const especies = ['pino', 'arbol-oro', 'pino', 'manzano', 'pino', 'pino', 'cerezo', 'manzano', 'pino'];
	for (let y = y0 - 21; y <= y1 + 22; y += 3)
		for (let x = x0 - 21; x <= x1 + 22; x += 3) {
			const i = x + Math.floor(azar(x, y, 1) * 2);
			const j = y + Math.floor(azar(x, y, 2) * 2);
			const fuera = i < x0 || i > x1 || j < y0 - 1 || j > y1;
			if (!fuera || terreno(i, j) === '~' || terreno(i - 1, j) === '~' || terreno(i + 1, j) === '~' || terreno(i, j) === '=') continue;
			if (enCamino(i, j)) continue;
			out.push({ id: especies[Math.floor(azar(x, y, 3) * especies.length)], i, j, a: 1, b: 1, bloquea: true, sombra: 'copa', dx: Math.floor(azar(x, y, 4) * 9) - 4, dy: Math.floor(azar(x, y, 5) * 5) - 2 });
		}
	return out;
}

/** ¿Queda detrás de una casa? Una mata ahí asomaría por encima del techo. */
function trasCasa(x: number, y: number): boolean {
	return COSAS.some((c) => {
		if (c.sombra !== 'casa') return false;
		const du = (x + 0.5 - y - 0.5 - (c.i + c.a / 2 - c.j - c.b / 2)) * 16;
		const dv = (x + y + 1 - (c.i + c.a / 2 + c.j + c.b / 2)) * 8;
		return Math.abs(du) < 74 && dv < 0 && dv > -120;
	});
}
const MATAS = new Set(['z-azalea', 'z-boj', 'z-hortensia', 'z-flores', 'z-helecho', 'z-bayas', 'z-petalos', 'z-hojas', 'tocon']);

export interface MundoPixel {
	mapa: Mapa;
	cosas: Cosa[];
}

export function crearMundo(): MundoPixel {
	const d = escalarMundo(datos as unknown as DatosMundo);
	const [W, H] = d.dimensions;
	const [x0, y0, x1, y1] = LIMITE;
	// Se liberan las huellas viejas y bloquea solo lo que se dibuja, como en el pueblo del kit.
	const col = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x < x0 || x > x1 || y < y0 || y > y1 ? '#' : '.')));
	const bloquear = (c: Cosa) => {
		if (!c.bloquea) return;
		const libres = new Set((c.libres ?? []).map(([x, y]) => `${x},${y}`));
		for (let y = 0; y < c.b; y++) for (let x = 0; x < c.a; x++) if (!libres.has(`${x},${y}`)) col[c.j + y][c.i + x] = '#';
	};
	const armar = () => new Mapa({ ...d, collisionGrid: col.map((f) => f.join('')), tiposHuella: undefined });
	const puestas = COSAS.filter((c) => !MATAS.has(c.id) || !trasCasa(c.i, c.j));
	puestas.forEach(bloquear);
	for (const [x, y] of ACEQUIA) if (!enPasarela(x, y)) col[y][x] = '#';
	const mapa = armar();
	// Matas y helechos sueltos en la hierba, lejos de los caminos y de las anclas.
	const verde = (x: number, y: number) => sueloEn(mapa, x, y) === 'pasto';
	const matas: Cosa[] = [];
	for (let y = y0; y <= y1; y++)
		for (let x = x0; x <= x1; x++) {
			const h = azar(x, y, 91);
			if (h > 0.035 || mapa.bloqueada(x, y) || trasCasa(x, y) || !verde(x + 0.5, y + 0.5) || !verde(x - 0.5, y - 0.5) || !verde(x + 1.5, y + 1.5)) continue;
			if (d.markers.some((m) => Math.abs(m.tile[0] - x) < 3 && Math.abs(m.tile[1] - y) < 3)) continue;
			// Junto al canal crecen juncos.
			const ribera = [-2, -1, 1, 2].some((k) => mapa.terreno(x + k, y) === '~');
			matas.push(flor(ribera ? 'z-junco' : h < 0.02 ? 'z-flores' : 'z-helecho', x, y));
		}
	matas.forEach(bloquear);
	const final = armar();
	return { mapa: final, cosas: [...puestas, ...matas, ...bosque((x, y) => final.terreno(x, y))] };
}

/** Distancia de un punto a un tramo. */
function aTramo(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
	const dx = bx - ax;
	const dy = by - ay;
	const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
	return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}
// Losa: rectángulos de casillas [x0, y0, x1, y1), con bordes rectos como en la lámina 02.
const LOSAS = [
	[120, 266, 133, 282], // plaza
	[133, 269, 136, 280],
	[124, 226, 129, 266], // calle del norte
	[124, 282, 129, 324], // calle del sur
	[136, 275, 153, 280], // calle de la panadería
	[102, 279, 120, 284], // calle del puente
	[113, 266, 120, 269], // entrada del molino
	[113, 262, 116, 266]
] as const;
// Senderos de tierra: [ax, ay, bx, by, medio ancho].
const SENDAS = [
	[113, 267.5, 106, 267.5, 1.3],
	[115, 262, 118, 260.5, 1.3],
	[118, 260.5, 103, 251, 1.2],
	[103, 251, 102.5, 247.5, 1.3],
	[134.5, 261, 130, 266, 1.2],
	[141.5, 261, 135, 262, 1.1],
	[117, 287.5, 121, 282, 1.1],
	[135.5, 290, 128, 289, 1.1],
	[148.5, 288, 144, 281, 1.1],
	[60, 281.5, 91, 281.5, 2.2],
	[116.5, 254.5, 118, 260, 1]
] as const;

export type Suelo = 'pasto' | 'tierra' | 'piedra' | 'agua' | 'puente' | 'acequia';
/** Qué suelo se ve en un punto (continuo). Es solo dibujo: no cambia por dónde se camina. */
export function sueloEn(mapa: Mapa, x: number, y: number): Suelo {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	const t = mapa.terreno(cx, cy);
	if (t === '~') return 'agua';
	if (t === '=' || enPasarela(cx, cy)) return 'puente';
	if (enAcequia.has(cx * 4096 + cy)) return 'acequia';
	for (const [ax, ay, bx, by] of LOSAS) if (cx >= ax && cx < bx && cy >= ay && cy < by) return 'piedra';
	for (const [ax, ay, bx, by, r] of SENDAS) if (aTramo(x, y, ax, ay, bx, by) < r) return 'tierra';
	return 'pasto';
}
