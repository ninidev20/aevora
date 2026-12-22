// Zona de prueba «De la fuente al claro» (paquete de Arais): un plano de 30 × 17 con alturas, la
// plaza arriba (nivel 1), una ladera con escalera, el arroyo con su puente y el claro de combate.
// Es reversible: se convierte al mismo Mapa del arco, así que rutas, colisiones y movimiento son
// los de siempre (A* en ocho direcciones sin cortar esquinas). Lo nuevo es la altura y el dibujo.
import datos from '../../datos/fuente-claro.json';
import { Mapa, type Casilla } from '../nucleo/mapa';

export interface Pieza {
	archivo: string;
	/** Ancho sugerido en px lógicos de Arais (casillas de 80 px). */
	ancho: number;
	/** Ancla normalizada [u, v] dentro de la imagen. */
	ancla: [number, number];
	/** Lo visible de la imagen [u0, v0, u1, v1], normalizado. */
	caja: [number, number, number, number];
	kib: number;
}

interface DatosZona {
	formato: string;
	nombre: string;
	dimensiones: [number, number];
	casilla: [number, number];
	subida: number;
	terreno: string[];
	altura: string[];
	paso: string[];
	piezas: Record<string, Pieza>;
	props: [string, number, number][];
	ruta: [number, number][];
	puerta: [number, number];
	claro: [number, number, number, number];
	plaza: Plano;
}

/**
 * Plano de la plaza de Arais (segundo paquete): solo dibujo, no toca paso, ruta, altura ni props.
 * x, y enteras son el centro de una casilla (para el juego, +0,5); los anchos están en px del
 * juego con zoom 1 (ya convertidos de 80 a 64); `fondo` va en px proyectados desde la casilla
 * (0, 0) a altura 0.
 */
export interface Plano {
	/** Ancho en px del juego y ancla [u, v] de las piezas que la plaza nueva cambia de tamaño. */
	escala: Record<string, [number, number, number]>;
	fondo: [string, number, number, number][];
	bordes: [string, number, number, number][];
	suelo: [string, number, number, number, boolean][];
	detalles: [string, number, number, number][];
	grupos: [string, number, number, number][];
	conservar: [string, number, number][];
}

export const ZONA = datos as unknown as DatosZona;
export const [ANCHO, ALTO] = ZONA.dimensiones;

/** px lógicos de Arais → px isométricos del juego (casillas de 80 → 64). */
export const ESCALA_ARAIS = 64 / ZONA.casilla[0];
/** Alto de un nivel en px isométricos del juego (64 de Arais × 0,8). */
export const SUBIDA = ZONA.subida * ESCALA_ARAIS;

export interface Prop {
	id: string;
	x: number;
	y: number;
}
export const PROPS: readonly Prop[] = ZONA.props.map(([id, x, y]) => ({ id, x, y }));

export const PLANO = ZONA.plaza;

export const INICIO: Casilla = ZONA.ruta[0];
export const PUERTA: Casilla = ZONA.puerta;
export const FUENTE: Casilla = [4, 11];

/** Convierte la zona al formato del arco: bloquea lo que `walk` dice que no se pisa. */
export function crearMapa(): Mapa {
	return new Mapa({
		format: 'aevora.arc-blockout.v1',
		dimensions: [ANCHO, ALTO],
		tileIds: { '+': 'plaza', '.': 'prado', '~': 'arroyo', '=': 'puente', e: 'escalera' },
		blockingTerrain: [],
		collisionGrid: ZONA.paso,
		terrain: ZONA.terreno,
		markers: [
			{ id: 'inicio', tile: [INICIO[0], INICIO[1]], kind: 'spawn', navigationRequiresQuest: false },
			{ id: 'puerta', tile: [PUERTA[0], PUERTA[1]], kind: 'interaction_anchor', navigationRequiresQuest: false }
		]
	});
}

export const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < ANCHO && y < ALTO;
export const terreno = (x: number, y: number) => (dentro(x, y) ? ZONA.terreno[y][x] : ' ');
/** Altura de una casilla en niveles (0 a 1, en cuartos). */
export const nivel = (x: number, y: number) => (dentro(x, y) ? Number(ZONA.altura[y][x]) / 4 : 0);

const pisable = (x: number, y: number) => dentro(x, y) && ZONA.paso[y][x] === '.';
const esEscalera = (x: number, y: number) => terreno(x, y) === 'e' && pisable(x, y);

/**
 * Altura bajo los pies en (x, y) continuos. En plaza, prado y puente es la de la casilla. Entre el
 * centro de una casilla de escalera y el de su vecina pisable se interpola en línea recta, así que
 * al andar se baja suave, sin escalones (también al entrar y salir de la escalera).
 */
export function alturaEn(x: number, y: number): number {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	// A lo largo de x (la escalera de esta zona baja de oeste a este).
	const i = Math.floor(x - 0.5);
	if ((esEscalera(i, cy) && pisable(i + 1, cy)) || (esEscalera(i + 1, cy) && pisable(i, cy))) {
		const f = x - 0.5 - i;
		return nivel(i, cy) + (nivel(i + 1, cy) - nivel(i, cy)) * f;
	}
	// A lo largo de y, por si una escalera baja de norte a sur.
	const k = Math.floor(y - 0.5);
	if ((esEscalera(cx, k) && pisable(cx, k + 1)) || (esEscalera(cx, k + 1) && pisable(cx, k))) {
		const f = y - 0.5 - k;
		return nivel(cx, k) + (nivel(cx, k + 1) - nivel(cx, k)) * f;
	}
	return nivel(cx, cy);
}

// --- Lugares y destinos ---------------------------------------------------------------------
export interface LugarZona {
	id: string;
	nombre: string;
	casilla: Casilla;
}
export const LUGARES_ZONA: readonly LugarZona[] = [
	{ id: 'inicio', nombre: 'Inicio', casilla: INICIO },
	{ id: 'puerta', nombre: 'Puerta', casilla: PUERTA },
	{ id: 'fuente', nombre: 'Fuente', casilla: [4, 13] },
	{ id: 'escalera', nombre: 'Escalera', casilla: [12, 8] },
	{ id: 'puente', nombre: 'Puente', casilla: [16, 8] },
	{ id: 'claro', nombre: 'Claro', casilla: ZONA.ruta[ZONA.ruta.length - 1] }
];

/** Casillas de la casa (huella de 3 × 3 alrededor de su prop): tocarla lleva a la puerta. */
const CASA = PROPS.find((p) => p.id === 'casa')!;
export const esCasa = (x: number, y: number) => Math.abs(x - CASA.x) <= 1 && Math.abs(y - CASA.y) <= 1;

/** A dónde caminar al tocar una casilla: la casa lleva a su puerta; lo demás, a la casilla. */
export const destinoPara = (c: Casilla): Casilla => (esCasa(c[0], c[1]) ? PUERTA : c);

// --- Claro de combate -----------------------------------------------------------------------
export const CLARO = ZONA.claro;
export const enClaro = (x: number, y: number) => x >= CLARO[0] && x <= CLARO[2] && y >= CLARO[1] && y <= CLARO[3];
/** Pasos por turno que se muestran como alcance (propuesta para la prueba). */
export const ALCANCE = 4;

/**
 * Casillas a las que se llega en `pasos` movimientos cardinales sin salir del claro ni pisar
 * obstáculos. Devuelve casilla → pasos.
 */
export function alcance(mapa: Mapa, desde: Casilla, pasos = ALCANCE): Map<string, number> {
	const vistos = new Map<string, number>([[`${desde[0]},${desde[1]}`, 0]]);
	let borde: Casilla[] = [desde];
	for (let d = 1; d <= pasos; d++) {
		const siguiente: Casilla[] = [];
		for (const [x, y] of borde) {
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
				const nx = x + dx;
				const ny = y + dy;
				const k = `${nx},${ny}`;
				if (vistos.has(k) || !enClaro(nx, ny) || mapa.bloqueada(nx, ny)) continue;
				vistos.set(k, d);
				siguiente.push([nx, ny]);
			}
		}
		borde = siguiente;
	}
	return vistos;
}
