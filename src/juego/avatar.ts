// Base B de Arais: plantilla estática de tres cuartos en seis capas que comparten un lienzo de
// 330 × 685 px con los pies en (165, 640). Se dibuja capa por capa en el orden de avatar-b.json.
// Todavía no hay fotogramas de reposo, caminar ni correr: la figura se desliza con el mismo
// movimiento del Viajero y solo se voltea al cambiar de lado. Las capas (unos 30 KiB) se piden
// cuando quien juega elige la base B; hasta entonces, y si fallan, se dibuja el Viajero.
import datos from './avatar-b.json';
import { vistaPara, type Vista } from './sprite';

interface DatosAvatar {
	id: string;
	size: [number, number];
	anchor: [number, number];
	pose: string;
	layers: string[];
	slots: string[];
}
export const BASE_B = datos as DatosAvatar;

export const AJUSTES_AVATAR = {
	/**
	 * Alto del lienzo completo (685 px) en pantalla con zoom 1. Medido en referencias/plaza.png:
	 * una casilla mide 151 px de ancho y de la coronilla al centro de la casilla hay 219 px. Con
	 * casillas de 64 px, de la coronilla (y = 11) al ancla (y = 640) caben 64 × 219 / 151 ≈ 93 px,
	 * así que el lienzo mide 93 × 685 / 629 ≈ 101 px. La figura visible queda en unos 99 px, la
	 * altura de los aldeanos de la plaza (el Viajero mide 62).
	 */
	altoLienzo: 101,
	/** Margen en px de pantalla alrededor de la figura para tocarla con el dedo. */
	margenToque: 8
};

/**
 * Caja visible de las seis capas juntas [x0, y0, x1, y1] en px del lienzo. La imprime
 * herramientas/base-b/convertir.py.
 */
export const CAJA_VISIBLE = [37, 11, 297, 684] as const;

// --- Ranuras de equipo ---------------------------------------------------------------------
// Doce ranuras según avatar-b.json, separadas de las capas gráficas: una ranura guarda qué objeto
// lleva el personaje; las capas solo dicen cómo se dibuja el cuerpo. Guantes, botas y hombreras
// son un solo objeto por par. Aún no hay objetos ni capas de equipo.
export const RANURAS = [
	'casco', 'pechera', 'hombreras', 'guantes', 'cinturon', 'pantalones',
	'botas', 'capa', 'armaPrincipal', 'armaSecundaria', 'amuleto', 'anillo'
] as const;
export type Ranura = (typeof RANURAS)[number];
/** Objeto puesto en cada ranura (por id); una ranura vacía no aparece. */
export type Equipo = Partial<Record<Ranura, string>>;

export function ponerObjeto(equipo: Equipo, ranura: Ranura, objeto: string | null): Equipo {
	const nuevo = { ...equipo };
	if (objeto) nuevo[ranura] = objeto;
	else delete nuevo[ranura];
	return nuevo;
}

// --- Colocación ----------------------------------------------------------------------------
/** Escala del lienzo de 685 px en pantalla: s = altura deseada / 685. */
export const escalaBase = (zoom: number) => (AJUSTES_AVATAR.altoLienzo * zoom) / BASE_B.size[1];

export interface Rect {
	x: number;
	y: number;
	ancho: number;
	alto: number;
}

/** Dónde se dibuja cada capa para que los pies queden en (x, y): desde (x − 165s, y − 640s). */
export function colocar(x: number, y: number, zoom: number): Rect {
	const s = escalaBase(zoom);
	const [w, h] = BASE_B.size;
	const [ax, ay] = BASE_B.anchor;
	return { x: x - ax * s, y: y - ay * s, ancho: w * s, alto: h * s };
}

/**
 * Caja de la figura en pantalla con los pies en (x, y). Volteada (mira = −1) se refleja sobre la
 * vertical de los pies, así que los pies no se mueven al girar.
 */
export function cajaEnPantalla(x: number, y: number, zoom: number, mira: Mira): Rect {
	const s = escalaBase(zoom);
	const [ax, ay] = BASE_B.anchor;
	const [x0, y0, x1, y1] = CAJA_VISIBLE;
	const izq = mira === 1 ? x0 - ax : ax - x1;
	const der = mira === 1 ? x1 - ax : ax - x0;
	return { x: x + izq * s, y: y + (y0 - ay) * s, ancho: (der - izq) * s, alto: (y1 - y0) * s };
}

// --- Hacia dónde mira ----------------------------------------------------------------------
/** 1: como en el dibujo (de tres cuartos hacia la derecha de quien mira). −1: volteada. */
export type Mira = 1 | -1;

const HACIA_DERECHA: ReadonlySet<Vista> = new Set(['NE', 'E', 'SE']);
const HACIA_IZQUIERDA: ReadonlySet<Vista> = new Set(['NW', 'W', 'SW']);

/**
 * Con una sola vista, la base solo puede mirar a la derecha o, volteada, a la izquierda. Al ir
 * derecho hacia arriba o abajo de la pantalla conserva el lado que tenía (sin parpadeo).
 */
export function miraPara(rumbo: number, previa: Mira, vistaPrevia?: Vista): { mira: Mira; vista: Vista } {
	const vista = vistaPara(rumbo, vistaPrevia);
	if (HACIA_DERECHA.has(vista)) return { mira: 1, vista };
	if (HACIA_IZQUIERDA.has(vista)) return { mira: -1, vista };
	return { mira: previa, vista };
}

// --- Orden de dibujo y selección ------------------------------------------------------------
/** Clave de profundidad por la posición de los pies (la misma regla que casas y estacas). */
export const profundidad = (p: { x: number; y: number }) => p.x + p.y + 0.02;

export interface Tocable {
	/** Pies en pantalla. */
	x: number;
	y: number;
	/** Pies en el mundo (para ordenar). */
	mundo: { x: number; y: number };
	mira: Mira;
}

/**
 * El personaje que hay bajo un toque o clic: el que está más al frente entre los que cubren el
 * punto (con un margen para el dedo). −1 si ninguno.
 */
export function personajeEn(lista: readonly Tocable[], px: number, py: number, zoom: number): number {
	const m = AJUSTES_AVATAR.margenToque;
	let elegido = -1;
	for (let i = 0; i < lista.length; i++) {
		const t = lista[i];
		const r = cajaEnPantalla(t.x, t.y, zoom, t.mira);
		if (px < r.x - m || px > r.x + r.ancho + m || py < r.y - m || py > r.y + r.alto + m) continue;
		if (elegido < 0 || profundidad(t.mundo) >= profundidad(lista[elegido].mundo)) elegido = i;
	}
	return elegido;
}

// --- Carga de las capas (en segundo plano) --------------------------------------------------
type Capa = CanvasImageSource & { width: number; height: number };
let capas: Capa[] | null = null;
let carga: 'nada' | 'esperando' | 'lista' | 'fallo' = 'nada';
const avisos = new Set<() => void>();

export const capasListas = () => capas;
export const estadoCapas = () => carga;
/** Avisa cuando la carga termina (bien o mal). Devuelve la función para dejar de escuchar. */
export function alCambiarCarga(f: () => void): () => void {
	avisos.add(f);
	return () => avisos.delete(f);
}
const avisar = () => avisos.forEach((f) => f());

/** Para pruebas o para inyectar capas ya cargadas (en el orden de BASE_B.layers). */
export function usarCapas(lista: Capa[] | null, estado: 'lista' | 'fallo' | 'nada' = lista ? 'lista' : 'nada'): void {
	capas = lista;
	carga = estado;
	avisar();
}

/**
 * Pide las seis capas cuando el navegador esté libre. Si alguna falla se queda el Viajero; no se
 * dibuja nunca una base a medias.
 */
export function cargarCapasDespues(carpeta: string, abrir: (url: string) => Promise<Capa> = abrirImagen): void {
	if (carga === 'esperando' || carga === 'lista') return;
	carga = 'esperando';
	avisar();
	const empezar = () => {
		Promise.all(BASE_B.layers.map((n) => abrir(`${carpeta}${n}.webp`))).then(
			(lista) => usarCapas(lista, 'lista'),
			() => usarCapas(null, 'fallo')
		);
	};
	const ocio = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
	if (ocio) ocio(empezar, { timeout: 600 });
	else setTimeout(empezar, 0);
}

function abrirImagen(url: string): Promise<Capa> {
	if (typeof Image === 'undefined') return Promise.reject(new Error('sin Image'));
	const img = new Image();
	img.decoding = 'async';
	img.src = url;
	return img.decode().then(() => img);
}

// --- Dibujo --------------------------------------------------------------------------------
/** Dibuja la base con los pies en (x, y), capa por capa en el orden de avatar-b.json. */
export function dibujarBase(ctx: CanvasRenderingContext2D, lista: readonly Capa[], x: number, y: number, zoom: number, mira: Mira): void {
	const r = colocar(0, 0, zoom);
	ctx.save();
	ctx.translate(x, y);
	if (mira === -1) ctx.scale(-1, 1); // se refleja sobre la vertical de los pies
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	for (const capa of lista) ctx.drawImage(capa, r.x, r.y, r.ancho, r.alto);
	ctx.restore();
}
