// Dibujo provisional en canvas 2D: colores planos por terreno y cajas para huellas y roca. Solo se
// dibujan las casillas a la vista. El arte final cambiará el recurso de cada ID de terreno, no su
// posición ni su colisión.
import type { Mapa } from '../nucleo/mapa';
import type { Caminante, Orientacion } from '../nucleo/movimiento';
import { orientacionEnPantalla } from '../nucleo/movimiento';
import type { Punto } from '../nucleo/rutas';
import { aMundo, aPantalla, MEDIO_ALTO, MEDIO_ANCHO, type Camara } from './iso';
import type { Lugar } from './lugares';
import { AJUSTES_SPRITE, Andador, cargarHojaDespues, dibujarPose, hojaLista, type Vista } from './sprite';
import { capasListas, dibujarBase, estadoCapas, miraPara, profundidad, type Mira } from './avatar';
import { dibujosDelPueblo, profundidadJunto } from './kit';
import { dibujarSuelo, SECTOR, sectoresVisibles, tieneSector } from './suelo';
import { dibujarRiberaSuelo, dibujosRibera } from './ribera';

/** La hoja del Viajero (Kinetra). Vite cambia BASE_URL por /aevora/ al compilar. */
const URL_HOJA = `${import.meta.env.BASE_URL ?? '/aevora/'}sprites/viajero.webp`;
const andadores = new WeakMap<Caminante, Andador>();
/** Hacia qué lado mira cada personaje con la base B (solo tiene una vista, de tres cuartos). */
const miradas = new WeakMap<Caminante, { mira: Mira; vista?: Vista }>();

/** El lado al que mira la base B; se actualiza en cada cuadro con el rumbo al caminar. */
export function miraDe(c: Caminante): Mira {
	return miradas.get(c)?.mira ?? 1;
}
/** Fija el lado inicial (para personajes que empiezan quietos mirando a la izquierda). */
export function fijarMira(c: Caminante, mira: Mira): void {
	miradas.set(c, { mira });
}
function actualizarMira(c: Caminante): Mira {
	const previa = miradas.get(c) ?? { mira: 1 as Mira };
	if (c.estado !== 'caminando' || c.rapidez <= 0.05) return previa.mira;
	const nueva = miraPara(c.rumbo, previa.mira, previa.vista);
	miradas.set(c, nueva);
	return nueva.mira;
}

/** Cómo se ve quien juega: el Viajero animado o la base B estática (prueba). */
export type Apariencia = 'viajero' | 'base-b';

const SUELO: Record<string, [string, string]> = {
	'.': ['#79a85c', '#73a157'], // hierba
	',': ['#b3bd68', '#aab563'], // llanura
	':': ['#cfae74', '#c8a76d'], // sendero
	'+': ['#bdb6a6', '#b3ac9c'], // losa
	'~': ['#3f86b8', '#3a7eaf'], // canal
	'=': ['#94704a', '#8a6843'], // puente
	'^': ['#80776a', '#7a7164'] // roca (base)
};

export const ALTO_ROCA = 26;
/**
 * Alto de las huellas en px isométricos a zoom 1, por clase (escala.ts). Con el pueblo de 76 × 76
 * una persona mide unos 99 px (base B) y los edificios unas 2,4 veces eso; los muros llegan al
 * pecho y el pozo a la cintura.
 */
export const ALTO_HUELLA: Record<string, number> = { E: 240, M: 64, P: 44 };
export const ALTO_MAX = 240;
/** Color del techo de cada clase de huella (también en el minimapa). */
export const TECHO: Record<string, string> = { E: '#b5704f', P: '#9fa3a6', M: '#c4b79c' };
/** Opacidad de lo que tapa a quien juega (la misma que la zona de prueba). */
const TRANSPARENTE = 0.42;

/** Vector de pantalla para cada orientación (para la cara del personaje). */
const MIRA: Record<Orientacion, [number, number]> = {
	e: [1, 0], se: [0.71, 0.71], s: [0, 1], so: [-0.71, 0.71],
	o: [-1, 0], no: [-0.71, -0.71], n: [0, -1], ne: [0.71, -0.71]
};

export interface Alto {
	clave: number;
	pintar: () => void;
}

export interface Escena {
	mapa: Mapa;
	/** El personaje seleccionado: el que camina al tocar el suelo y sigue la cámara. */
	caminante: Caminante;
	/** Todos los personajes que se dibujan (el seleccionado incluido). */
	personajes: Caminante[];
	apariencia: Apariencia;
	lugares: Lugar[];
	tiempo: number;
	movimientoReducido: boolean;
	/** Señales y huellas de la sesión jugable (adornos.ts), ordenadas junto con casas y personajes. */
	adornos?: () => Alto[];
	/** El pueblo del kit del molino (kit.ts): ¿gira la rueda? Sin esto no se dibuja el kit. */
	ruedaGira?: () => boolean;
}

export function dibujar(ctx: CanvasRenderingContext2D, cam: Camara, e: Escena): void {
	const { mapa, caminante } = e;
	ctx.fillStyle = '#1d2a33';
	ctx.fillRect(0, 0, cam.ancho, cam.alto);

	// Casillas a la vista (con margen para cajas altas).
	const esquinas = [aMundo(cam, 0, 0), aMundo(cam, cam.ancho, 0), aMundo(cam, 0, cam.alto + ALTO_MAX * cam.zoom), aMundo(cam, cam.ancho, cam.alto + ALTO_MAX * cam.zoom)];
	const x0 = Math.max(0, Math.floor(Math.min(...esquinas.map((p) => p.x))) - 1);
	const x1 = Math.min(mapa.ancho - 1, Math.ceil(Math.max(...esquinas.map((p) => p.x))) + 1);
	const y0 = Math.max(0, Math.floor(Math.min(...esquinas.map((p) => p.y))) - 1);
	const y1 = Math.min(mapa.alto - 1, Math.ceil(Math.max(...esquinas.map((p) => p.y))) + 1);

	const z = cam.zoom;
	const hw = MEDIO_ANCHO * z;
	const hh = MEDIO_ALTO * z;
	const altos: Alto[] = [];
	// Lo que queda delante de quien juega y le tapa el cuerpo se dibuja transparente.
	const pies = aPantalla(cam, caminante.x, caminante.y);
	const fondo = profundidad(caminante);
	const tapa = (x: number, y: number, alto: number): boolean => {
		if (x + y + 1 <= fondo) return false;
		const n = aPantalla(cam, x, y);
		return n.x + hw > pies.x - 26 * z && n.x - hw < pies.x + 26 * z && n.y + hh * 2 > pies.y - 104 * z && n.y - alto * z < pies.y;
	};

	// 1. Suelo: color plano para lo que aún no tiene su sector con textura; después, encima, los
	// sectores con la textura del kit (suelo.ts, agua y orillas incluidas), los reflejos y el
	// tablero de los puentes (ribera.ts).
	const conKit = !!e.ruedaGira;
	for (let y = y0; y <= y1; y++) {
		for (let x = x0; x <= x1; x++) {
			const t = mapa.terreno(x, y);
			const p = aPantalla(cam, x, y); // esquina norte del rombo
			if (p.x < -hw * 2 || p.x > cam.ancho + hw * 2 || p.y < -hh * 4 || p.y > cam.alto + hh * 2) continue;
			const texturada = conKit && tieneSector(Math.floor(x / SECTOR), Math.floor(y / SECTOR));
			const par = (x + y) & 1;
			let color = (SUELO[t] ?? SUELO['.'])[par];
			if (t === '~' && !e.movimientoReducido) {
				const brillo = Math.sin(e.tiempo * 2 + x * 0.7 + y * 0.4) * 0.5 + 0.5;
				if (brillo > 0.8) color = '#4c95c7';
			}
			if (!texturada) {
				rombo(ctx, p.x, p.y, hw, hh, 0);
				ctx.fillStyle = color;
				ctx.fill();
			} else if (t === '~') {
				// Debajo del agua del kit, su color medio: tapa la costura entre sectores.
				rombo(ctx, p.x, p.y, hw, hh, 0);
				ctx.fillStyle = '#31a4ac';
				ctx.fill();
			}
			if (mapa.esHuella(x, y)) {
				const tipo = mapa.tipoHuella(x, y);
				if (tipo === 'K') continue; // lo dibuja el kit del molino
				const alto = ALTO_HUELLA[tipo] ?? ALTO_HUELLA.E;
				const alfa = tapa(x, y, alto) ? TRANSPARENTE : 1;
				const [c1, c2] = tipo === 'E' ? ['#d9c7a7', '#b49d7b'] : tipo === 'P' ? ['#7f8487', '#6b7073'] : ['#a99b7e', '#8f8268'];
				const cTapa = TECHO[tipo] ?? TECHO.E;
				altos.push({ clave: x + y + 1, pintar: () => caja(ctx, cam, mapa, x, y, alto, cTapa, c1, c2, true, alfa) });
			} else if (t === '^') {
				altos.push({ clave: x + y + 1, pintar: () => caja(ctx, cam, mapa, x, y, ALTO_ROCA, '#8d8577', '#6e665a', '#5d564c', false) });
			}
		}
	}

	if (conKit) dibujarRiberaSuelo(ctx, cam, mapa, dibujarSuelo(ctx, cam, mapa, sectoresVisibles(mapa, x0, y0, x1, y1)), e.tiempo, e.movimientoReducido);

	// 2. Destino y ruta pendiente, pintados sobre el suelo.
	if (caminante.destino) {
		const [dx, dy] = caminante.destino;
		const p = aPantalla(cam, dx, dy);
		const pulso = e.movimientoReducido ? 1 : 0.85 + Math.sin(e.tiempo * 6) * 0.15;
		rombo(ctx, p.x, p.y + hh * (1 - pulso), hw * pulso, hh * pulso, 0);
		ctx.strokeStyle = 'rgba(255,240,190,0.9)';
		ctx.lineWidth = 2;
		ctx.stroke();
	}
	puntosDeRuta(ctx, cam, caminante);
	if (e.apariencia === 'base-b' && e.personajes.length > 1) seleccion(ctx, cam, caminante);

	// 3. Anclas (todas visibles, con nombre solo los lugares públicos).
	const conNombre = new Set(e.lugares.map((l) => `${l.casilla[0]},${l.casilla[1]}`));
	for (const a of mapa.anclas) {
		const [ax, ay] = a.tile;
		if (ax < x0 || ax > x1 || ay < y0 || ay > y1) continue;
		const grande = conNombre.has(`${ax},${ay}`) || a.kind === 'spawn';
		altos.push({ clave: ax + ay + 1.01, pintar: () => estaca(ctx, cam, ax + 0.5, ay + 0.5, grande) });
	}
	for (const l of e.lugares) {
		const [lx, ly] = l.casilla;
		if (conNombre.has(`${lx},${ly}`) && !mapa.anclas.some((a) => a.tile[0] === lx && a.tile[1] === ly)) {
			altos.push({ clave: lx + ly + 1.01, pintar: () => estaca(ctx, cam, lx + 0.5, ly + 0.5, true) });
		}
	}

	if (e.adornos) altos.push(...e.adornos());
	if (e.ruedaGira) {
		const giro = e.ruedaGira();
		const cuerpo: [number, number, number, number] = [pies.x - 26 * z, pies.y - 104 * z, 52 * z, 104 * z];
		altos.push(...dibujosDelPueblo(ctx, cam, { ruedaGira: giro, tiempo: e.tiempo, reducido: e.movimientoReducido, cuerpo, fondo: profundidadJunto(caminante.x, caminante.y, fondo) }));
		altos.push(...dibujosRibera(ctx, cam, cuerpo, fondo));
	}

	// 4. Personajes, ordenados por la posición de los pies junto con cajas, estacas y el kit.
	for (const c of e.personajes) altos.push({ clave: e.ruedaGira ? profundidadJunto(c.x, c.y, profundidad(c)) : profundidad(c), pintar: () => personaje(ctx, cam, c, e) });
	altos.sort((a, b) => a.clave - b.clave);
	for (const a of altos) a.pintar();

	// 5. Nombres encima de todo.
	ctx.font = `600 ${Math.round(Math.max(11, 13 * Math.min(1.2, z)))}px system-ui, sans-serif`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'bottom';
	for (const l of e.lugares) {
		const p = aPantalla(cam, l.casilla[0] + 0.5, l.casilla[1] + 0.5);
		if (p.x < -80 || p.x > cam.ancho + 80 || p.y < -40 || p.y > cam.alto + 40) continue;
		const y = p.y - 30 * z;
		ctx.lineWidth = 3;
		ctx.strokeStyle = 'rgba(20,28,34,0.85)';
		ctx.strokeText(l.nombre, p.x, y);
		ctx.fillStyle = '#fff4d6';
		ctx.fillText(l.nombre, p.x, y);
	}
}

function rombo(ctx: CanvasRenderingContext2D, nx: number, ny: number, hw: number, hh: number, alza: number) {
	ctx.beginPath();
	ctx.moveTo(nx, ny - alza);
	ctx.lineTo(nx + hw, ny + hh - alza);
	ctx.lineTo(nx, ny + hh * 2 - alza);
	ctx.lineTo(nx - hw, ny + hh - alza);
	ctx.closePath();
}

function caja(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, x: number, y: number, alto: number, tapa: string, lado1: string, lado2: string, casa: boolean, alfa = 1) {
	const z = cam.zoom;
	ctx.globalAlpha = alfa;
	const h = alto * z;
	const hw = MEDIO_ANCHO * z;
	const hh = MEDIO_ALTO * z;
	const n = aPantalla(cam, x, y);
	const mismo = (cx: number, cy: number) => (casa ? mapa.esHuella(cx, cy) && mapa.tipoHuella(cx, cy) === mapa.tipoHuella(x, y) : mapa.terreno(cx, cy) === '^' && !mapa.esHuella(cx, cy));
	// Cara sur-oeste (borde y+1): de la esquina oeste a la sur.
	if (!mismo(x, y + 1)) {
		ctx.beginPath();
		ctx.moveTo(n.x - hw, n.y + hh - h);
		ctx.lineTo(n.x, n.y + hh * 2 - h);
		ctx.lineTo(n.x, n.y + hh * 2);
		ctx.lineTo(n.x - hw, n.y + hh);
		ctx.closePath();
		ctx.fillStyle = lado1;
		ctx.fill();
	}
	// Cara sur-este (borde x+1): de la esquina sur a la este.
	if (!mismo(x + 1, y)) {
		ctx.beginPath();
		ctx.moveTo(n.x, n.y + hh * 2 - h);
		ctx.lineTo(n.x + hw, n.y + hh - h);
		ctx.lineTo(n.x + hw, n.y + hh);
		ctx.lineTo(n.x, n.y + hh * 2);
		ctx.closePath();
		ctx.fillStyle = lado2;
		ctx.fill();
	}
	rombo(ctx, n.x, n.y, hw, hh, h);
	ctx.fillStyle = tapa;
	ctx.fill();
	ctx.globalAlpha = 1;
}

function estaca(ctx: CanvasRenderingContext2D, cam: Camara, x: number, y: number, grande: boolean) {
	const z = cam.zoom;
	const p = aPantalla(cam, x, y);
	const alto = (grande ? 22 : 12) * z;
	const r = (grande ? 5 : 3.2) * z;
	ctx.strokeStyle = grande ? '#5a3d22' : 'rgba(70,50,30,0.8)';
	ctx.lineWidth = Math.max(1, 2 * z);
	ctx.beginPath();
	ctx.moveTo(p.x, p.y);
	ctx.lineTo(p.x, p.y - alto);
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(p.x, p.y - alto - r);
	ctx.lineTo(p.x + r, p.y - alto);
	ctx.lineTo(p.x, p.y - alto + r);
	ctx.lineTo(p.x - r, p.y - alto);
	ctx.closePath();
	ctx.fillStyle = grande ? '#f2c14e' : '#e9dcae';
	ctx.fill();
}

function puntosDeRuta(ctx: CanvasRenderingContext2D, cam: Camara, c: Caminante) {
	if (!c.ruta.length) return;
	ctx.fillStyle = 'rgba(255,240,190,0.55)';
	let previo: Punto = { x: c.x, y: c.y };
	let acumulado = 0.6;
	for (const p of c.ruta) {
		const d = Math.hypot(p.x - previo.x, p.y - previo.y);
		while (acumulado < d) {
			const t = acumulado / d;
			const s = aPantalla(cam, previo.x + (p.x - previo.x) * t, previo.y + (p.y - previo.y) * t);
			ctx.beginPath();
			ctx.ellipse(s.x, s.y, 2.6 * cam.zoom, 1.3 * cam.zoom, 0, 0, Math.PI * 2);
			ctx.fill();
			acumulado += 0.6;
		}
		acumulado -= d;
		previo = p;
	}
}

/** Rombo turquesa bajo los pies del personaje seleccionado (como en referencias/plaza.png). */
function seleccion(ctx: CanvasRenderingContext2D, cam: Camara, c: Caminante) {
	const z = cam.zoom;
	const p = aPantalla(cam, c.x, c.y);
	const hw = MEDIO_ANCHO * z * 0.62;
	const hh = MEDIO_ALTO * z * 0.62;
	rombo(ctx, p.x, p.y - hh, hw, hh, 0);
	ctx.strokeStyle = 'rgba(64, 224, 208, 0.35)';
	ctx.lineWidth = Math.max(4, 6 * z);
	ctx.stroke();
	ctx.lineWidth = Math.max(1.5, 2 * z);
	ctx.strokeStyle = '#7ff5e4';
	ctx.stroke();
}

/** Lo que hace falta para dibujar a un personaje (en el arco o en una zona con alturas). */
export type Pose = Pick<Escena, 'tiempo' | 'apariencia' | 'movimientoReducido'>;

/** Los pies en pantalla, subidos `alza` px isométricos (zoom 1) si el suelo tiene altura. */
function piesEn(cam: Camara, c: Caminante, alza: number) {
	const p = aPantalla(cam, c.x, c.y);
	p.y -= alza * cam.zoom;
	return p;
}

/**
 * Dibuja a un personaje con los pies en su posición: la base B si se eligió y ya cargó; si no, el
 * Viajero animado o, mientras carga su hoja, el caminante de formas simples.
 */
export function personaje(ctx: CanvasRenderingContext2D, cam: Camara, c: Caminante, e: Pose, alza = 0) {
	// El andador sigue al caminante desde el primer cuadro, aunque la hoja aún no haya llegado.
	let andador = andadores.get(c);
	if (!andador) andadores.set(c, (andador = new Andador(c)));
	const pose = andador.actualizar(c, e.tiempo);
	const mira = actualizarMira(c);
	const capas = e.apariencia === 'base-b' ? capasListas() : null;
	if (capas) {
		// Base B: mientras no lleguen sus capas, o si fallan, se sigue dibujando el Viajero.
		const z = cam.zoom;
		const pie = piesEn(cam, c, alza);
		// La sombra crece con la figura (99 px de alto frente a los 62 del Viajero).
		ctx.fillStyle = 'rgba(0,0,0,0.28)';
		ctx.beginPath();
		ctx.ellipse(pie.x, pie.y, 16 * z, 7 * z, 0, 0, Math.PI * 2);
		ctx.fill();
		dibujarBase(ctx, capas, pie.x, pie.y, z, mira);
		return;
	}
	const img = hojaLista();
	if (!img) {
		// Con la base B elegida no se pide la hoja del Viajero (162 KiB) salvo que la base falle.
		if (e.apariencia === 'viajero' || estadoCapas() === 'fallo') cargarHojaDespues(URL_HOJA);
		caminanteProvisional(ctx, cam, c, e, alza);
		return;
	}
	const z = cam.zoom;
	const pie = piesEn(cam, c, alza); // los pies quedan donde se dibujaba el caminante
	ctx.fillStyle = 'rgba(0,0,0,0.28)';
	ctx.beginPath();
	ctx.ellipse(pie.x, pie.y, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
	ctx.fill();
	const sale = andador.saliente;
	if (sale) {
		const t = Math.max(0, sale.resta) / AJUSTES_SPRITE.fundido;
		dibujarPose(ctx, img, pose, pie.x, pie.y, z, 1 - t * 0.5);
		dibujarPose(ctx, img, sale.pose, pie.x, pie.y, z, t);
	} else dibujarPose(ctx, img, pose, pie.x, pie.y, z);
}

/** El caminante de formas simples: se ve mientras carga la hoja o si no carga. */
function caminanteProvisional(ctx: CanvasRenderingContext2D, cam: Camara, c: Caminante, e: Pose, alza: number) {
	const z = cam.zoom;
	const pie = piesEn(cam, c, alza); // el anclaje es el punto de los pies
	const mira = MIRA[orientacionEnPantalla(c.rumbo)];
	const caminando = c.rapidez > 0.05;
	const fase = c.recorrido * Math.PI * 1.7;
	const bote = caminando && !e.movimientoReducido ? Math.abs(Math.sin(fase)) * 2.5 * z : 0;

	// Sombra fija en el suelo.
	ctx.fillStyle = 'rgba(0,0,0,0.28)';
	ctx.beginPath();
	ctx.ellipse(pie.x, pie.y, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
	ctx.fill();

	// Pies que se alternan al caminar.
	const paso = caminando ? Math.sin(fase) * 3 * z : 0;
	ctx.fillStyle = '#3b2a20';
	for (const lado of [-1, 1]) {
		ctx.beginPath();
		ctx.ellipse(pie.x + lado * 4 * z + mira[0] * paso * lado, pie.y - 1 * z + mira[1] * paso * lado * 0.5, 3 * z, 2 * z, 0, 0, Math.PI * 2);
		ctx.fill();
	}

	// Cuerpo (capa) y cabeza.
	const by = pie.y - 4 * z - bote;
	ctx.fillStyle = '#3d6e8f';
	ctx.beginPath();
	ctx.moveTo(pie.x - 8 * z, by);
	ctx.quadraticCurveTo(pie.x - 9 * z, by - 22 * z, pie.x, by - 24 * z);
	ctx.quadraticCurveTo(pie.x + 9 * z, by - 22 * z, pie.x + 8 * z, by);
	ctx.closePath();
	ctx.fill();
	const cx = pie.x;
	const cy = by - 29 * z;
	ctx.fillStyle = '#f0c9a0';
	ctx.beginPath();
	ctx.arc(cx, cy, 7 * z, 0, Math.PI * 2);
	ctx.fill();
	// Cabello y cara: la cara apunta a una de ocho orientaciones.
	ctx.fillStyle = '#5b3a28';
	ctx.beginPath();
	ctx.arc(cx - mira[0] * 2 * z, cy - mira[1] * 1.5 * z - 2 * z, 7 * z, Math.PI, Math.PI * 2);
	ctx.fill();
	if (mira[1] > -0.5) {
		ctx.fillStyle = '#2a1d16';
		for (const lado of [-1, 1]) {
			const ox = mira[0] * 3.2 * z + lado * 2.4 * z * (1 - Math.abs(mira[0]) * 0.6);
			ctx.beginPath();
			ctx.arc(cx + ox, cy + 1 * z + mira[1] * 1.5 * z, 1.1 * z, 0, Math.PI * 2);
			ctx.fill();
		}
	}
}
