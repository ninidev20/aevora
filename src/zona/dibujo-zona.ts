// Dibujo de la zona «De la fuente al claro» en canvas 2D, con la misma cámara del arco.
// Orden (como pide Arais): suelo continuo, detalles (escalera y puente), luego props y personajes
// ordenados por su base de apoyo. Las copas y tejados que tapan al personaje se atenúan. Las
// casillas no se ven al explorar; en el claro aparecen el alcance y los obstáculos.
//
// Proyección de Arais: u = 40(x − y), v = 20(x + y) − 64z, con casillas de 80 px. El juego usa
// casillas de 64 px, así que todo se dibuja a 0,8: u = 32(x − y), v = 16(x + y) − 51,2z.
import type { Casilla, Mapa } from '../nucleo/mapa';
import type { Caminante } from '../nucleo/movimiento';
import type { Punto } from '../nucleo/rutas';
import { AJUSTES_AVATAR, cajaEnPantalla, capasListas, type Rect } from '../juego/avatar';
import { miraDe, personaje, type Pose } from '../juego/dibujo';
import { aPantalla, MEDIO_ALTO, MEDIO_ANCHO, type Camara } from '../juego/iso';
import { alturaAdorno, anchoNuevo, BORDES, DETALLES_SUELO, FONDO as BOSQUE, GRUPOS, MANCHAS, propsPlazaNueva, SUELO, type Adorno } from './adornos';
import {
	ALCANCE, alcance, ALTO, alturaEn, ANCHO, CLARO, enClaro, ESCALA_ARAIS, nivel, PROPS, PUERTA, SUBIDA, terreno, ZONA, type Prop
} from './zona';

export interface EscenaZona extends Pose {
	mapa: Mapa;
	caminante: Caminante;
	/** Ver las casillas (rojo: bloqueo; turquesa: claro), como en el visor de Arais. */
	casillas: boolean;
	/** La plaza de Arais (bordes, suelo, relleno y escala nueva) o el montaje anterior. */
	plaza: 'nueva' | 'anterior';
	/** Casilla bajo el ratón (sin botón): se marca para leer la cuadrícula y los obstáculos. */
	cursor?: Casilla | null;
}

const BASE: Record<string, string> = { '+': '#d9bf96', '.': '#8fb35c', '~': '#3f9aa8', '=': '#8fb35c', e: '#a99a72' };
/** Caras de los desniveles: ladera con vegetación y, en los bordes del plano, tierra. */
const LADERA = ['#7f8f4b', '#6c7b3f'];
const BORDE = ['#6f5a43', '#5b4936'];
const FONDO = '#1f3a3a';

// --- Piezas (carga en segundo plano, primero lo visible) ------------------------------------
type Imagen = CanvasImageSource & { width: number; height: number };
const imagenes = new Map<string, Imagen>();
const pedidas = new Set<string>();
export const medidas: { pieza: string; kib: number; ms: number; tanda: 1 | 2 }[] = [];
/** Primera tanda: lo que se ve en la pantalla inicial; segunda: el resto del campo. */

export const piezaLista = (id: string) => imagenes.get(id) ?? null;
/** Para pruebas o para inyectar piezas ya cargadas. */
export function usarPieza(id: string, img: Imagen | null): void {
	if (img) imagenes.set(id, img);
	else imagenes.delete(id);
}

/** Qué piezas usa cada casilla del suelo (el parche) y cada detalle. */
export function parcheDe(x: number, y: number): string {
	const t = terreno(x, y);
	if (t === '+') return 'losa';
	if (t === '~') return 'rio';
	if (t === '=') return 'agua';
	if (y === ZONA.ruta[0][1] && x >= 13) return 'senda';
	return hash(x, y) % 11 === 0 ? 'margaritas' : 'prado';
}
export const DETALLES: readonly Prop[] = [
	{ id: 'escalera', x: 12, y: 8 },
	{ id: 'puente', x: 16, y: 8 }
];

/**
 * Orden de carga desde la casilla `desde` con una vista de `ancho` × `alto` px: primero los
 * parches del suelo que se ven, luego las piezas que se ven de la más cercana a la más lejana y al
 * final el resto (el campo). `vista` son las de la pantalla inicial (la primera tanda).
 */
export function ordenDeCarga(desde: Casilla, ancho: number, alto: number, zoom: number, plaza: 'nueva' | 'anterior' = 'nueva'): { orden: string[]; vista: Set<string> } {
	const cam: Camara = { x: 0, y: 0, zoom, ancho, alto };
	const c = isoZona(desde[0] + 0.5, desde[1] + 0.5, nivel(desde[0], desde[1]));
	cam.x = c.x;
	cam.y = c.y - 20;
	const nueva = plaza === 'nueva';
	const enVista = (x: number, y: number, z: number) => {
		const p = enPantalla(cam, x, y, z);
		return p.x > 0 && p.x < ancho && p.y > 0 && p.y < alto;
	};
	// Suelo primero: parches de las casillas a la vista y, en la plaza nueva, el prado de
	// alrededor y las variantes del suelo de la plaza que se ven.
	const suelo = new Set<string>(nueva ? ['prado'] : []);
	for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) if (enVista(x + 0.5, y + 0.5, nivel(x, y))) suelo.add(parcheDe(x, y));
	if (nueva) for (const a of SUELO) if (enVista(a.x, a.y, 1)) suelo.add(a.id);
	// Después, lo que se ve de lo más cercano a lo más lejano (props, grupos, taludes, hojas).
	const cosas: { id: string; x: number; y: number; z: number }[] = [
		...DETALLES.map((d) => ({ id: d.id, x: d.x + 0.5, y: d.y + 0.5, z: nivel(d.x, d.y) })),
		...(nueva
			? [...propsPlazaNueva(), ...GRUPOS, ...BORDES, ...DETALLES_SUELO].map((a) => ({ id: a.id, x: a.x, y: a.y, z: alturaAdorno(a.x) }))
			: PROPS.map((p) => ({ id: p.id, x: p.x + 0.5, y: p.y + 0.5, z: nivel(p.x, p.y) })))
	];
	const lejos = (p: { x: number; y: number }) => Math.hypot(p.x - desde[0] - 0.5, p.y - desde[1] - 0.5);
	cosas.sort((a, b) => lejos(a) - lejos(b));
	const vista = new Set<string>(suelo);
	for (const p of cosas) if (enVista(p.x, p.y, p.z)) vista.add(p.id);
	const orden = [...suelo];
	for (const p of cosas) if (vista.has(p.id) && !orden.includes(p.id)) orden.push(p.id);
	// Al final, el resto del campo y el bosque de fondo.
	for (const id of Object.keys(ZONA.piezas)) if (!orden.includes(id)) orden.push(id);
	return { orden, vista };
}

/**
 * Pide las piezas en `orden`, de a cuatro, sin bloquear: se camina desde el primer cuadro y el
 * suelo se ve con su color hasta que llega cada parche. Avisa al terminar la primera tanda.
 */
export function cargarPiezas(carpeta: string, orden: string[], vista: Set<string>, alPrimeraTanda?: () => void): Promise<void> {
	const cola = orden.filter((id) => !pedidas.has(id));
	let faltanVista = cola.filter((id) => vista.has(id)).length;
	if (!faltanVista) alPrimeraTanda?.();
	const una = (id: string): Promise<void> => {
		pedidas.add(id);
		const t0 = performance.now();
		const img = new Image();
		img.decoding = 'async';
		img.src = carpeta + ZONA.piezas[id].archivo;
		return img
			.decode()
			.then(
				() => {
					imagenes.set(id, img);
					medidas.push({ pieza: id, kib: ZONA.piezas[id].kib, ms: Math.round(performance.now() - t0), tanda: vista.has(id) ? 1 : 2 });
				},
				() => void pedidas.delete(id) // si falla, se puede volver a pedir; el suelo sigue con su color
			)
			.then(() => {
				if (vista.has(id) && --faltanVista === 0) alPrimeraTanda?.();
			});
	};
	const trabajador = async () => {
		for (let id = cola.shift(); id; id = cola.shift()) await una(id);
	};
	return Promise.all([trabajador(), trabajador(), trabajador(), trabajador()]).then(() => undefined);
}

// --- Proyección -----------------------------------------------------------------------------
/** Posición isométrica (px del juego, zoom 1) de un punto con altura en niveles. */
export function isoZona(x: number, y: number, z: number) {
	return { x: (x - y) * MEDIO_ANCHO, y: (x + y) * MEDIO_ALTO - z * SUBIDA };
}
export function enPantalla(cam: Camara, x: number, y: number, z: number) {
	const p = aPantalla(cam, x, y);
	p.y -= z * SUBIDA * cam.zoom;
	return p;
}

/**
 * La casilla bajo un punto de la pantalla, teniendo en cuenta la altura: se prueban las casillas
 * de delante hacia atrás y gana la primera cuya superficie contiene el punto.
 */
export function casillaEnPantalla(cam: Camara, sx: number, sy: number): Casilla {
	const ix = (sx - cam.ancho / 2) / cam.zoom + cam.x;
	const iyBase = (sy - cam.alto / 2) / cam.zoom + cam.y;
	for (let s = ANCHO + ALTO - 2; s >= 0; s--) {
		for (let x = Math.min(ANCHO - 1, s); x >= 0 && s - x < ALTO; x--) {
			const y = s - x;
			const iy = iyBase + nivel(x, y) * SUBIDA;
			const a = ix / MEDIO_ANCHO;
			const b = iy / MEDIO_ALTO;
			if (Math.floor((a + b) / 2) === x && Math.floor((b - a) / 2) === y) return [x, y];
		}
	}
	const a = ix / MEDIO_ANCHO;
	const b = iyBase / MEDIO_ALTO;
	return [Math.floor((a + b) / 2), Math.floor((b - a) / 2)];
}

/** Altura del personaje en px isométricos (zoom 1), para la cámara y el dibujo. */
export const alzaDe = (c: { x: number; y: number }) => alturaEn(c.x, c.y) * SUBIDA;

// --- Dibujo ---------------------------------------------------------------------------------
interface Alto {
	clave: number;
	pintar: (alfa: number) => void;
	caja?: Rect;
}

// --- Capa guardada de lo estático ------------------------------------------------------------
// Pintar el suelo, la plaza y el fondo cuesta unos cientos de dibujos: se guardan en un lienzo algo
// más grande que la pantalla y en cada cuadro solo se copia. Se rehace al moverse lejos, al cambiar
// el zoom (cuando se queda quieto), al llegar piezas nuevas o al cambiar de plaza.
const MARGEN_CAPA = 0.45;
let capa: { lienzo: HTMLCanvasElement | OffscreenCanvas; cam: Camara; dpr: number; firma: string } | null = null;
let zoomQuieto = { zoom: 0, desde: 0 };

function nuevoLienzo(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
	if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

function dibujarCapaBaja(ctx: CanvasRenderingContext2D, cam: Camara, nueva: boolean): void {
	const dpr = Math.min(2, ctx.getTransform().a || 1);
	const firma = `${nueva}|${imagenes.size}|${dpr}`;
	const ahora = typeof performance !== 'undefined' ? performance.now() : 0;
	if (cam.zoom !== zoomQuieto.zoom) zoomQuieto = { zoom: cam.zoom, desde: ahora };
	const c = capa;
	const mismoZoom = c && Math.abs(c.cam.zoom - cam.zoom) < 1e-6;
	const dx = c ? (c.cam.x - cam.x) * cam.zoom : 0;
	const dy = c ? (c.cam.y - cam.y) * cam.zoom : 0;
	const cerca = c && Math.abs(dx) < cam.ancho * MARGEN_CAPA * 0.9 && Math.abs(dy) < cam.alto * MARGEN_CAPA * 0.9;
	const zoomEnMovimiento = ahora - zoomQuieto.desde < 180;
	const vale = c && c.firma === firma && c.cam.ancho === cam.ancho * (1 + 2 * MARGEN_CAPA) && cerca && (mismoZoom || zoomEnMovimiento);
	if (!vale) {
		const camC: Camara = { ...cam, ancho: cam.ancho * (1 + 2 * MARGEN_CAPA), alto: cam.alto * (1 + 2 * MARGEN_CAPA) };
		const w = Math.ceil(camC.ancho * dpr);
		const h = Math.ceil(camC.alto * dpr);
		const lienzo = c && c.lienzo.width === w && c.lienzo.height === h ? c.lienzo : nuevoLienzo(w, h);
		const g = lienzo.getContext('2d') as CanvasRenderingContext2D | null;
		if (!g) return capaBaja(ctx, cam, nueva); // sin lienzo aparte: se pinta directo
		g.setTransform(dpr, 0, 0, dpr, 0, 0);
		capaBaja(g, camC, nueva);
		capa = { lienzo, cam: camC, dpr, firma };
	}
	// Copia con el desplazamiento (y, mientras cambia el zoom, la escala) de la cámara actual.
	const k = cam.zoom / capa!.cam.zoom;
	const cx = cam.ancho / 2 + (capa!.cam.x - cam.x) * cam.zoom;
	const cy = cam.alto / 2 + (capa!.cam.y - cam.y) * cam.zoom;
	ctx.drawImage(capa!.lienzo as CanvasImageSource, cx - (capa!.cam.ancho / 2) * k, cy - (capa!.cam.alto / 2) * k, capa!.cam.ancho * k, capa!.cam.alto * k);
}

export function dibujarZona(ctx: CanvasRenderingContext2D, cam: Camara, e: EscenaZona): void {
	const z = cam.zoom;
	const nueva = e.plaza === 'nueva';
	ctx.fillStyle = nueva ? CESPED : FONDO;
	ctx.fillRect(0, 0, cam.ancho, cam.alto);
	dibujarCapaBaja(ctx, cam, nueva);

	// 4. Casillas: ocultas al explorar. En el claro se ven el alcance y los obstáculos.
	const [px, py] = e.caminante.casilla;
	const combate = enClaro(px, py);
	if (combate) superponerCombate(ctx, cam, e.mapa, [px, py]);
	if (e.casillas) superponerCasillas(ctx, cam, e.mapa);

	// 5. Destino y ruta pendiente sobre el suelo; la casilla bajo el ratón (roja si no se pisa).
	marcarDestino(ctx, cam, e);
	if (e.cursor) marcarCursor(ctx, cam, e.mapa, e.cursor);

	// 6. Props, grupos y personaje, ordenados por la base de apoyo; lo que tapa al personaje se
	// atenúa. Los props (casa, fuente...) bloquean casillas; los grupos de la plaza nueva no.
	const c = e.caminante;
	const alza = alzaDe(c);
	const pie = enPantalla(cam, c.x, c.y, alza / SUBIDA);
	const figura = figuraEnPantalla(pie.x, pie.y, z, c, e);
	const cosas: Adorno[] = nueva
		? [...propsPlazaNueva(), ...GRUPOS]
		: PROPS.map((p) => ({ id: p.id, x: p.x + 0.5, y: p.y + 0.5, ancho: 0 }));
	const altos: Alto[] = [];
	for (const a of cosas) {
		const img = imagenes.get(a.id);
		if (!img) continue;
		const base = enPantalla(cam, a.x, a.y, nueva ? alturaAdorno(a.x) : nivel(Math.floor(a.x), Math.floor(a.y)));
		const caja = cajaPieza(a.id, img, base.x, base.y, z, a.ancho || undefined, a.ancla);
		if (caja.x > cam.ancho || caja.x + caja.ancho < 0 || caja.y > cam.alto || caja.y + caja.alto < -40) continue;
		if (nueva && a.ancho) {
			// Sombra de contacto antes de los objetos (como el visor de Arais).
			const w = a.ancho * z;
			mancha(ctx, base.x - w * 0.065, base.y - w * 0.038, w * 0.55, w * 0.205, 0.54);
		}
		altos.push({ clave: a.x + a.y, caja, pintar: (alfa) => pieza(ctx, a.id, base.x, base.y, z, alfa, a.ancho || undefined, a.ancla, a.voltea) });
	}
	const clavePersonaje = c.x + c.y + 0.02;
	altos.push({ clave: clavePersonaje, pintar: () => personaje(ctx, cam, c, e, alza) });
	altos.sort((a, b) => a.clave - b.clave);
	// Se atenúa lo que está delante y cubre el pecho del personaje (no basta con rozarlo).
	const pecho = { x: pie.x - 2, y: figura.y + figura.alto * 0.35, ancho: 4, alto: figura.alto * 0.3 };
	for (const a of altos) {
		const tapa = a.caja && a.clave > clavePersonaje && cruza(a.caja, pecho);
		a.pintar(tapa ? 0.42 : 1);
	}

	// 7. Letreros: la puerta al llegar y el claro en combate.
	const enPuerta = Math.floor(c.x) === PUERTA[0] && Math.floor(c.y) === PUERTA[1] && c.estado === 'reposo';
	if (enPuerta) letrero(ctx, pie.x, figura.y - 8 * z, 'Puerta de la casa', z);
	if (combate) letrero(ctx, cam.ancho / 2, cam.alto - 74, `Claro de combate · alcance ${ALCANCE} casillas`, 1);
}

// --- Plaza nueva de Arais: adornos (no cambian el movimiento) -----------------------------
const CESPED = '#809944';

/** Prado alrededor del tablero y bosque de fondo, alineados con el mundo (no se deslizan). */
function fondoNuevo(ctx: CanvasRenderingContext2D, cam: Camara) {
	const z = cam.zoom;
	const prado = imagenes.get('prado');
	if (prado) {
		// Parches de 213 px cada 124 × 51 px del juego, como el visor (con fila alterna corrida).
		const origen = isoZona(0.5, 0.5, 0);
		const ix0 = cam.x - cam.ancho / 2 / z - origen.x;
		const iy0 = cam.y - cam.alto / 2 / z - origen.y;
		const w = 213 * z;
		const h = (w * prado.height) / prado.width;
		for (let v = Math.floor(iy0 / 51 - 2) * 51; v < iy0 + cam.alto / z + 102; v += 51) {
			const corre = (Math.round(v / 51) & 1) === 0 ? 60 : 0;
			for (let u = Math.floor(ix0 / 124 - 2) * 124; u < ix0 + cam.ancho / z + 248; u += 124) {
				const sx = (u + corre + origen.x - cam.x) * z + cam.ancho / 2;
				const sy = (v + origen.y - cam.y) * z + cam.alto / 2;
				ctx.drawImage(prado, sx - w / 2, sy - h / 2, w, h);
			}
		}
	}
	for (const [id, u, v, ancho] of BOSQUE) {
		const p = enPantalla(cam, 0.5, 0.5, 0);
		pieza(ctx, id, p.x + u * z, p.y + v * z, z, 1, ancho, [0.5, 0.88], u % 3 === 0);
	}
}

/** Suelo de la plaza recortado a su borde, sombras de contacto, hojas y taludes. */
function adornosBajos(ctx: CanvasRenderingContext2D, cam: Camara) {
	const z = cam.zoom;
	const esquina = (x: number, y: number) => enPantalla(cam, x, y, 1);
	ctx.save();
	ctx.beginPath();
	for (const [x, y] of [[0, 0], [11, 0], [11, 17], [0, 17]] as const) {
		const p = esquina(x, y);
		ctx.lineTo(p.x, p.y);
	}
	ctx.closePath();
	ctx.clip();
	for (const a of SUELO) {
		const p = enPantalla(cam, a.x, a.y, alturaAdorno(a.x));
		pieza(ctx, a.id, p.x, p.y, z, 1, a.ancho, [0.5, 0.5], a.voltea);
	}
	// Losa muy tenue encima, para que las variantes no se lean como cuadros sueltos.
	for (let x = 0; x < 11; x++) {
		for (let y = 0; y < ALTO; y++) {
			const p = enPantalla(cam, x + 0.5, y + 0.5, 1);
			pieza(ctx, 'losa', p.x, p.y, z, 0.085, 117, [0.5, 0.5], (x * 91 + y * 473) % 7 < 3);
		}
	}
	for (const [x, y] of MANCHAS) {
		const p = enPantalla(cam, x + 0.5, y + 0.5, 1);
		mancha(ctx, p.x, p.y, 145 * z, 88 * z, 0.24);
	}
	ctx.restore();
	for (const a of DETALLES_SUELO) {
		const p = enPantalla(cam, a.x, a.y, alturaAdorno(a.x));
		pieza(ctx, a.id, p.x, p.y, z, 1, a.ancho, [0.5, 0.5]);
	}
	for (const a of BORDES) {
		const p = enPantalla(cam, a.x, a.y, alturaAdorno(a.x));
		if (a.y > 16.5) {
			p.y += 11 * z;
			p.x -= 3 * z;
		}
		mancha(ctx, p.x + 3 * z, p.y + 16 * z, a.ancho * 0.57 * z, a.ancho * 0.25 * z, 0.52);
		pieza(ctx, a.id, p.x, p.y, z, 1, a.ancho);
	}
}

/** Sombra suave: un degradado radial pintado una vez y copiado a escala (mucho más barato). */
let sombra: HTMLCanvasElement | OffscreenCanvas | null = null;
function sprSombra() {
	if (sombra) return sombra;
	const lado = 64;
	sombra = nuevoLienzo(lado, lado);
	const g = sombra.getContext('2d') as CanvasRenderingContext2D;
	const r = g.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
	r.addColorStop(0, 'rgba(56,34,40,1)');
	r.addColorStop(1, 'rgba(49,28,61,0)');
	g.fillStyle = r;
	g.fillRect(0, 0, lado, lado);
	return sombra;
}

/** Sombra suave de radio w × h px centrada en (x, y). */
function mancha(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alfa: number) {
	if (x + w < 0 || x - w > ctx.canvas.width || y + h < 0 || y - h > ctx.canvas.height) return;
	const previo = ctx.globalAlpha;
	ctx.globalAlpha = previo * alfa;
	ctx.drawImage(sprSombra() as CanvasImageSource, x - w, y - h, 2 * w, 2 * h);
	ctx.globalAlpha = previo;
}

/**
 * Lo que no se mueve, debajo de quien camina: fondo, suelo, caras, parches, plaza (suelo, sombras,
 * hojas, taludes), escalera y puente. Se pinta en una capa guardada (ver `capa`), no en cada cuadro.
 */
function capaBaja(ctx: CanvasRenderingContext2D, cam: Camara, nueva: boolean): void {
	const z = cam.zoom;
	ctx.fillStyle = nueva ? CESPED : FONDO;
	ctx.fillRect(0, 0, cam.ancho, cam.alto);
	const hw = MEDIO_ANCHO * z;
	const hh = MEDIO_ALTO * z;
	const visible = (x: number, y: number, extra = 0) => {
		const p = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
		return p.x > -hw * 3 - extra && p.x < cam.ancho + hw * 3 + extra && p.y > -hh * 6 - extra && p.y < cam.alto + hh * 8 + extra;
	};

	// 0. Plaza nueva: prado y bosque de fondo alrededor del tablero (solo dibujo, fuera del mapa).
	if (nueva) fondoNuevo(ctx, cam);

	// 1. Suelo continuo: caras de los desniveles y superficie, de atrás hacia delante. En la plaza
	// nueva no hay caras de tierra en el borde del tablero: lo rodean prado y taludes.
	for (let s = 0; s <= ANCHO + ALTO - 2; s++) {
		for (let x = Math.max(0, s - ALTO + 1); x <= Math.min(ANCHO - 1, s); x++) {
			const y = s - x;
			if (!visible(x, y)) continue;
			const n = nivel(x, y);
			const c = enPantalla(cam, x + 0.5, y + 0.5, n); // centro de la superficie
			// Cara sur-oeste (hacia +y) y sur-este (hacia +x) si el vecino está más bajo o fuera.
			const abajoY = y + 1 < ALTO ? n - nivel(x, y + 1) : nueva ? 0 : n + 0.35;
			const abajoX = x + 1 < ANCHO ? n - nivel(x + 1, y) : nueva ? 0 : n + 0.35;
			const borde = y + 1 >= ALTO || x + 1 >= ANCHO;
			if (abajoY > 0) cara(ctx, c.x, c.y, hw, hh, abajoY * SUBIDA * z, -1, (borde && y + 1 >= ALTO ? BORDE : LADERA)[0]);
			if (abajoX > 0) cara(ctx, c.x, c.y, hw, hh, abajoX * SUBIDA * z, 1, (borde && x + 1 >= ANCHO ? BORDE : LADERA)[1]);
			rombo(ctx, c.x, c.y, hw + 0.6, hh + 0.3);
			ctx.fillStyle = BASE[terreno(x, y)] ?? BASE['.'];
			ctx.fill();
		}
	}

	// 2. Parches de terreno (decorativos): mezclan los bordes entre casillas. En la plaza nueva la
	// losa la ponen las variantes grandes de abajo.
	ctx.save();
	ctx.globalAlpha = nueva ? 0.86 : 0.55;
	for (let s = 0; s <= ANCHO + ALTO - 2; s++) {
		for (let x = Math.max(0, s - ALTO + 1); x <= Math.min(ANCHO - 1, s); x++) {
			const y = s - x;
			if (!visible(x, y)) continue;
			const id = parcheDe(x, y);
			if (nueva && id === 'losa') continue;
			const img = imagenes.get(id);
			if (!img) continue;
			const c = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
			const w = 104 * ESCALA_ARAIS * z; // como el visor: un poco más que la casilla
			const h = (w * img.height) / img.width;
			const voltea = id !== 'rio' && id !== 'senda' && hash(x, y) & 1; // arroyo y senda conservan su dirección
			ctx.save();
			ctx.translate(c.x, c.y);
			if (voltea) ctx.scale(-1, 1);
			ctx.drawImage(img, -w / 2, -h / 2, w, h);
			ctx.restore();
		}
	}
	ctx.restore();

	// 2b. Plaza nueva: suelo de la plaza, sombras, hojas y taludes (adornos bajos).
	if (nueva) adornosBajos(ctx, cam);

	// 3. Detalles: escalera y puente, sobre el suelo (y los taludes) y debajo de quien camina.
	for (const d of DETALLES) {
		const c = enPantalla(cam, d.x + 0.5, d.y + 0.5, nivel(d.x, d.y));
		const ancho = nueva ? anchoNuevo(d.id) : undefined;
		pieza(ctx, d.id, c.x, c.y, z, 1, ancho);
	}
}

function hash(x: number, y: number): number {
	let h = (x * 374761393 + y * 668265263) | 0;
	h = (h ^ (h >>> 13)) * 1274126177;
	return (h ^ (h >>> 16)) >>> 0;
}

function rombo(ctx: CanvasRenderingContext2D, cx: number, cy: number, hw: number, hh: number) {
	ctx.beginPath();
	ctx.moveTo(cx, cy - hh);
	ctx.lineTo(cx + hw, cy);
	ctx.lineTo(cx, cy + hh);
	ctx.lineTo(cx - hw, cy);
	ctx.closePath();
}

/** Cara vertical bajo el borde sur-oeste (lado −1) o sur-este (lado 1) de una casilla. */
function cara(ctx: CanvasRenderingContext2D, cx: number, cy: number, hw: number, hh: number, alto: number, lado: -1 | 1, color: string) {
	ctx.beginPath();
	ctx.moveTo(cx + lado * hw, cy);
	ctx.lineTo(cx, cy + hh);
	ctx.lineTo(cx, cy + hh + alto);
	ctx.lineTo(cx + lado * hw, cy + alto);
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.fill();
}

/**
 * Medidas de una pieza en pantalla. `ancho` (px del juego) y `ancla` sustituyen a los de la pieza
 * cuando la plaza nueva la cambia de tamaño; sin ellos se usa el ancho de Arais × 0,8.
 */
function medidaPieza(id: string, img: Imagen, z: number, ancho?: number, ancla?: [number, number]) {
	const p = ZONA.piezas[id];
	const w = (ancho ?? p.ancho * ESCALA_ARAIS) * z;
	const [u, v] = ancla ?? p.ancla;
	return { w, h: (w * img.height) / img.width, u, v };
}
/** Lo visible de una pieza en pantalla, sin el margen transparente de la imagen. */
function cajaPieza(id: string, img: Imagen, x: number, y: number, z: number, ancho?: number, ancla?: [number, number]): Rect {
	const m = medidaPieza(id, img, z, ancho, ancla);
	const [u0, v0, u1, v1] = ZONA.piezas[id].caja;
	const x0 = x - m.w * m.u;
	const y0 = y - m.h * m.v;
	return { x: x0 + u0 * m.w, y: y0 + v0 * m.h, ancho: (u1 - u0) * m.w, alto: (v1 - v0) * m.h };
}
function pieza(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, z: number, alfa: number, ancho?: number, ancla?: [number, number], voltea = false) {
	const img = imagenes.get(id);
	if (!img) return;
	const m = medidaPieza(id, img, z, ancho, ancla);
	const x0 = x - m.w * m.u;
	const y0 = y - m.h * m.v;
	if (x0 > ctx.canvas.width || x0 + m.w < 0 || y0 > ctx.canvas.height || y0 + m.h < 0) return;
	const previo = ctx.globalAlpha;
	ctx.globalAlpha = previo * alfa;
	if (voltea) {
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(-1, 1);
		ctx.drawImage(img, -m.w * m.u, -m.h * m.v, m.w, m.h);
		ctx.restore();
	} else ctx.drawImage(img, x0, y0, m.w, m.h);
	ctx.globalAlpha = previo;
}

/** La caja del personaje en pantalla (para saber si una copa o un tejado lo tapa). */
export function figuraEnPantalla(x: number, y: number, z: number, c: Caminante, e: Pose): Rect {
	if (e.apariencia === 'base-b' && capasListas()) return cajaEnPantalla(x, y, z, miraDe(c));
	const alto = 62 * z; // el Viajero
	return { x: x - 18 * z, y: y - alto, ancho: 36 * z, alto };
}
const cruza = (a: Rect, b: Rect) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;

function superponerCombate(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, desde: Casilla) {
	const z = cam.zoom;
	const llega = alcance(mapa, desde);
	for (let y = CLARO[1]; y <= CLARO[3]; y++) {
		for (let x = CLARO[0]; x <= CLARO[2]; x++) {
			const c = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
			rombo(ctx, c.x, c.y, MEDIO_ANCHO * z * 0.94, MEDIO_ALTO * z * 0.94);
			if (mapa.bloqueada(x, y)) {
				ctx.fillStyle = 'rgba(200, 40, 55, 0.42)';
				ctx.fill();
			} else if (llega.has(`${x},${y}`)) {
				ctx.fillStyle = 'rgba(64, 224, 208, 0.28)';
				ctx.fill();
			}
			ctx.strokeStyle = 'rgba(127, 245, 228, 0.55)';
			ctx.lineWidth = Math.max(1, 1.2 * z);
			ctx.stroke();
		}
	}
}

function superponerCasillas(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa) {
	const z = cam.zoom;
	for (let y = 0; y < ALTO; y++) {
		for (let x = 0; x < ANCHO; x++) {
			const c = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
			rombo(ctx, c.x, c.y, MEDIO_ANCHO * z, MEDIO_ALTO * z);
			ctx.fillStyle = mapa.bloqueada(x, y) ? 'rgba(180, 32, 48, 0.4)' : enClaro(x, y) ? 'rgba(0, 255, 238, 0.22)' : 'rgba(255, 255, 255, 0.05)';
			ctx.fill();
			ctx.strokeStyle = 'rgba(25, 54, 64, 0.5)';
			ctx.lineWidth = 1;
			ctx.stroke();
		}
	}
}

function marcarDestino(ctx: CanvasRenderingContext2D, cam: Camara, e: EscenaZona) {
	const c = e.caminante;
	const z = cam.zoom;
	if (c.destino) {
		const [dx, dy] = c.destino;
		const p = enPantalla(cam, dx + 0.5, dy + 0.5, nivel(dx, dy));
		const pulso = e.movimientoReducido ? 1 : 0.85 + Math.sin(e.tiempo * 6) * 0.15;
		rombo(ctx, p.x, p.y, MEDIO_ANCHO * z * pulso, MEDIO_ALTO * z * pulso);
		ctx.strokeStyle = 'rgba(255,240,190,0.9)';
		ctx.lineWidth = 2;
		ctx.stroke();
	}
	if (!c.ruta.length) return;
	ctx.fillStyle = 'rgba(255,240,190,0.6)';
	let previo: Punto = { x: c.x, y: c.y };
	let acumulado = 0.6;
	for (const p of c.ruta) {
		const d = Math.hypot(p.x - previo.x, p.y - previo.y);
		while (acumulado < d) {
			const t = acumulado / d;
			const x = previo.x + (p.x - previo.x) * t;
			const y = previo.y + (p.y - previo.y) * t;
			const s = enPantalla(cam, x, y, alturaEn(x, y));
			ctx.beginPath();
			ctx.ellipse(s.x, s.y, 2.6 * z, 1.3 * z, 0, 0, Math.PI * 2);
			ctx.fill();
			acumulado += 0.6;
		}
		acumulado -= d;
		previo = p;
	}
}

function marcarCursor(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, [x, y]: Casilla) {
	if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO) return;
	const z = cam.zoom;
	const c = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
	const bloqueada = mapa.bloqueada(x, y);
	rombo(ctx, c.x, c.y, MEDIO_ANCHO * z * 0.96, MEDIO_ALTO * z * 0.96);
	ctx.fillStyle = bloqueada ? 'rgba(200, 40, 55, 0.28)' : 'rgba(255, 244, 214, 0.16)';
	ctx.fill();
	ctx.lineWidth = Math.max(1.5, 2 * z);
	ctx.strokeStyle = bloqueada ? 'rgba(230, 70, 80, 0.9)' : 'rgba(255, 244, 214, 0.85)';
	ctx.stroke();
}

function letrero(ctx: CanvasRenderingContext2D, x: number, y: number, texto: string, z: number) {
	ctx.font = `600 ${Math.round(Math.max(12, 13 * Math.min(1.2, z)))}px system-ui, sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'bottom';
	ctx.lineWidth = 3;
	ctx.strokeStyle = 'rgba(20,28,34,0.85)';
	ctx.strokeText(texto, x, y);
	ctx.fillStyle = '#fff4d6';
	ctx.fillText(texto, x, y);
}

/** Para la prueba: cuánto mide la base B aquí frente a una casilla (debe ser como en la plaza). */
export const altoBaseEnCasillas = () => (AJUSTES_AVATAR.altoLienzo * (629 / 685)) / (MEDIO_ANCHO * 2);
