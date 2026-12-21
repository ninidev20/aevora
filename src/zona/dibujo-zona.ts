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
import {
	ALCANCE, alcance, ALTO, alturaEn, ANCHO, CLARO, enClaro, ESCALA_ARAIS, nivel, PROPS, PUERTA, SUBIDA, terreno, ZONA, type Prop
} from './zona';

export interface EscenaZona extends Pose {
	mapa: Mapa;
	caminante: Caminante;
	/** Ver las casillas (rojo: bloqueo; turquesa: claro), como en el visor de Arais. */
	casillas: boolean;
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
export function ordenDeCarga(desde: Casilla, ancho: number, alto: number, zoom: number): { orden: string[]; vista: Set<string> } {
	const cam: Camara = { x: 0, y: 0, zoom, ancho, alto };
	const c = isoZona(desde[0] + 0.5, desde[1] + 0.5, nivel(desde[0], desde[1]));
	cam.x = c.x;
	cam.y = c.y - 20;
	const enVista = (x: number, y: number) => {
		const p = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
		return p.x > 0 && p.x < ancho && p.y > 0 && p.y < alto;
	};
	const suelo = new Set<string>();
	for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) if (enVista(x, y)) suelo.add(parcheDe(x, y));
	const lejos = (p: Prop) => Math.hypot(p.x - desde[0], p.y - desde[1]);
	const cosas = [...DETALLES, ...PROPS].sort((a, b) => lejos(a) - lejos(b));
	const vista = new Set<string>(suelo);
	for (const p of cosas) if (enVista(p.x, p.y)) vista.add(p.id);
	const orden = [...suelo];
	for (const p of cosas) if (vista.has(p.id) && !orden.includes(p.id)) orden.push(p.id);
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

export function dibujarZona(ctx: CanvasRenderingContext2D, cam: Camara, e: EscenaZona): void {
	const z = cam.zoom;
	ctx.fillStyle = FONDO;
	ctx.fillRect(0, 0, cam.ancho, cam.alto);
	const hw = MEDIO_ANCHO * z;
	const hh = MEDIO_ALTO * z;
	const visible = (x: number, y: number, extra = 0) => {
		const p = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
		return p.x > -hw * 3 - extra && p.x < cam.ancho + hw * 3 + extra && p.y > -hh * 6 - extra && p.y < cam.alto + hh * 8 + extra;
	};

	// 1. Suelo continuo: caras de los desniveles y superficie, de atrás hacia delante.
	for (let s = 0; s <= ANCHO + ALTO - 2; s++) {
		for (let x = Math.max(0, s - ALTO + 1); x <= Math.min(ANCHO - 1, s); x++) {
			const y = s - x;
			if (!visible(x, y)) continue;
			const n = nivel(x, y);
			const c = enPantalla(cam, x + 0.5, y + 0.5, n); // centro de la superficie
			// Cara sur-oeste (hacia +y) y sur-este (hacia +x) si el vecino está más bajo o fuera.
			const abajoY = y + 1 < ALTO ? n - nivel(x, y + 1) : n + 0.35;
			const abajoX = x + 1 < ANCHO ? n - nivel(x + 1, y) : n + 0.35;
			const borde = y + 1 >= ALTO || x + 1 >= ANCHO;
			if (abajoY > 0) cara(ctx, c.x, c.y, hw, hh, abajoY * SUBIDA * z, -1, (borde && y + 1 >= ALTO ? BORDE : LADERA)[0]);
			if (abajoX > 0) cara(ctx, c.x, c.y, hw, hh, abajoX * SUBIDA * z, 1, (borde && x + 1 >= ANCHO ? BORDE : LADERA)[1]);
			rombo(ctx, c.x, c.y, hw + 0.6, hh + 0.3);
			ctx.fillStyle = BASE[terreno(x, y)] ?? BASE['.'];
			ctx.fill();
		}
	}

	// 2. Parches de terreno (decorativos): mezclan los bordes entre casillas.
	ctx.save();
	ctx.globalAlpha = 0.55;
	for (let s = 0; s <= ANCHO + ALTO - 2; s++) {
		for (let x = Math.max(0, s - ALTO + 1); x <= Math.min(ANCHO - 1, s); x++) {
			const y = s - x;
			if (!visible(x, y)) continue;
			const id = parcheDe(x, y);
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

	// 3. Detalles: escalera y puente, sobre el suelo y debajo de quien camina.
	for (const d of DETALLES) {
		const c = enPantalla(cam, d.x + 0.5, d.y + 0.5, nivel(d.x, d.y));
		pieza(ctx, d.id, c.x, c.y, z, 1);
	}

	// 4. Casillas: ocultas al explorar. En el claro se ven el alcance y los obstáculos.
	const [px, py] = e.caminante.casilla;
	const combate = enClaro(px, py);
	if (combate) superponerCombate(ctx, cam, e.mapa, [px, py]);
	if (e.casillas) superponerCasillas(ctx, cam, e.mapa);

	// 5. Destino y ruta pendiente sobre el suelo.
	marcarDestino(ctx, cam, e);

	// 6. Props y personaje, ordenados por la base de apoyo; lo que tapa al personaje se atenúa.
	const c = e.caminante;
	const alza = alzaDe(c);
	const pie = enPantalla(cam, c.x, c.y, alza / SUBIDA);
	const figura = figuraEnPantalla(pie.x, pie.y, z, c, e);
	const altos: Alto[] = [];
	for (const p of PROPS) {
		if (!visible(p.x, p.y, 200 * z)) continue;
		const img = imagenes.get(p.id);
		if (!img) continue;
		const base = enPantalla(cam, p.x + 0.5, p.y + 0.5, nivel(p.x, p.y));
		altos.push({ clave: p.x + p.y + 1, caja: cajaPieza(p.id, img, base.x, base.y, z), pintar: (alfa) => pieza(ctx, p.id, base.x, base.y, z, alfa) });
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

function medidaPieza(id: string, img: Imagen, z: number) {
	const p = ZONA.piezas[id];
	const w = p.ancho * ESCALA_ARAIS * z;
	return { w, h: (w * img.height) / img.width, u: p.ancla[0], v: p.ancla[1] };
}
/** Lo visible de una pieza en pantalla, sin el margen transparente de la imagen. */
function cajaPieza(id: string, img: Imagen, x: number, y: number, z: number): Rect {
	const m = medidaPieza(id, img, z);
	const [u0, v0, u1, v1] = ZONA.piezas[id].caja;
	const x0 = x - m.w * m.u;
	const y0 = y - m.h * m.v;
	return { x: x0 + u0 * m.w, y: y0 + v0 * m.h, ancho: (u1 - u0) * m.w, alto: (v1 - v0) * m.h };
}
function pieza(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, z: number, alfa: number) {
	const img = imagenes.get(id);
	if (!img) return;
	const m = medidaPieza(id, img, z);
	const previo = ctx.globalAlpha;
	ctx.globalAlpha = previo * alfa;
	ctx.drawImage(img, x - m.w * m.u, y - m.h * m.v, m.w, m.h);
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
