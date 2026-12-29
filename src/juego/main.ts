// Arranque: todo lo jugable del arco viene en este único archivo (mapa incluido, unos KB
// comprimido), así que se puede caminar apenas carga la página. El arte (hoja del Viajero, capas de
// la base B, piezas de la zona de prueba) entra en segundo plano sin bloquear. La zona de prueba
// «De la fuente al claro» se carga aparte, solo si se abre.
import datos from '../../datos/mundo-arco-01.json';
import { Mapa, type Casilla, type DatosMundo } from '../nucleo/mapa';
import { escalarMundo } from '../nucleo/escala';
import { montarPueblo } from '../nucleo/pueblo';
import { permitirCargas } from './kit';
import { Caminante } from '../nucleo/movimiento';
import { alCambiarCarga, capasListas, cargarCapasDespues, estadoCapas, personajeEn } from './avatar';
import { ALTO_HUELLA, ALTO_MAX, ALTO_ROCA, dibujar, fijarMira, miraDe, TECHO, type Apariencia, type Escena } from './dibujo';
import { pintarFondo, proyeccion, type ProyeccionMini } from './minimapa';
import type { EscenaZona } from '../zona/dibujo-zona';
import { aIso, aMundo, aPantalla, type Camara } from './iso';
import { lugaresPublicos } from './lugares';
import { poblarPlaza } from './plaza';
import { adornos } from './adornos';
import { crearSesion } from './sesion';
import { empezoPartida } from './latido';
import { almacenDelNavegador } from '../nucleo/guardado';

/** El arco ampliado: el pueblo del molino mide 76 × 76 casillas (escala.ts). */
const mapa = new Mapa(montarPueblo(escalarMundo(datos as unknown as DatosMundo)));
const inicio = mapa.ancla('inicio').tile;
/**
 * La sesión jugable (horno, investigación, folio y sendero) con su guardado local. Se lee antes del
 * primer cuadro para aparecer donde se dejó la partida; su interfaz (Svelte) llega después.
 */
const sesion = crearSesion({ mapa, inicio, almacen: almacenDelNavegador(), caminar: (c) => caminarA(c) });
/** Quien juega. Con la base B se le suman cinco personajes en la plaza y se puede tocar a cualquiera. */
const principal = new Caminante(mapa, sesion.casillaInicial);
let caminante = principal; // el seleccionado
const plaza = poblarPlaza(mapa);
for (const p of plaza) fijarMira(p.caminante, p.mira);
const lugares = lugaresPublicos(mapa);

/**
 * Un mundo donde caminar: el arco 01 o la zona de prueba. Comparten controles, cámara, movimiento
 * y personaje; cambian el mapa, la altura del suelo, cómo se toca una casilla y el dibujo.
 */
interface Mundo {
	id: 'arco' | 'fuente-claro';
	mapa: Mapa;
	principal: Caminante;
	lugares: readonly { nombre: string; casilla: Casilla }[];
	/** Altura de los pies en px isométricos (zoom 1). */
	alza: (c: Caminante) => number;
	casillaEn: (sx: number, sy: number) => Casilla;
	destinoPara: (c: Casilla) => Casilla;
	pintar: () => void;
	colorMini: (x: number, y: number) => string;
	/** Alto de lo que hay en la casilla para el minimapa (px isométricos a zoom 1). */
	alturaMini: (x: number, y: number) => number;
}
const ARCO: Mundo = {
	id: 'arco',
	mapa,
	principal,
	lugares,
	alza: () => 0,
	casillaEn: (sx, sy) => {
		const w = aMundo(cam, sx, sy);
		return [Math.floor(w.x), Math.floor(w.y)];
	},
	destinoPara: (c) => c,
	pintar: () => dibujar(ctx, cam, escena),
	colorMini: (x, y) => {
		const color: Record<string, string> = { '.': '#79a85c', ',': '#b3bd68', ':': '#cfae74', '+': '#bdb6a6', '~': '#3f86b8', '=': '#94704a', '^': '#6e665a' };
		return mapa.esHuella(x, y) ? (TECHO[mapa.tipoHuella(x, y)] ?? TECHO.E) : (color[mapa.terreno(x, y)] ?? '#79a85c');
	},
	alturaMini: (x, y) => (mapa.esHuella(x, y) ? (ALTO_HUELLA[mapa.tipoHuella(x, y)] ?? ALTO_MAX) : mapa.terreno(x, y) === '^' ? ALTO_ROCA : 0)
};
let mundo: Mundo = ARCO;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');

const lienzo = document.querySelector<HTMLCanvasElement>('#juego')!;
const ctx = lienzo.getContext('2d', { alpha: false })!;
const mini = document.querySelector<HTMLCanvasElement>('#mini')!;
const posicion = document.querySelector<HTMLElement>('#posicion')!;
const donde = document.querySelector<HTMLElement>('#donde')!;
const botones = document.querySelector<HTMLElement>('#lugares')!;
const cambioZona = document.querySelector<HTMLButtonElement>('#zona')!;
const verCasillas = document.querySelector<HTMLButtonElement>('#casillas')!;
const verPlaza = document.querySelector<HTMLButtonElement>('#plaza')!;
const selector = document.querySelector<HTMLElement>('#avatar')!;
/** La interfaz de la sesión (acciones, «Cerca de aquí», diario) es del arco: en la zona de prueba se oculta. */
const capaInterfaz = document.querySelector<HTMLElement>('#interfaz')!;

const cam: Camara = { x: 0, y: 0, zoom: 1, ancho: 1, alto: 1 };
const ZOOM_MIN = 0.45;
const ZOOM_MAX = 2;
let dpr = 1;
/** Desplazamiento manual de la vista (al arrastrar); vuelve a cero al caminar. */
const mirar = { x: 0, y: 0 };

function ajustar() {
	dpr = Math.min(2, window.devicePixelRatio || 1);
	cam.ancho = window.innerWidth;
	cam.alto = window.innerHeight;
	lienzo.width = Math.round(cam.ancho * dpr);
	lienzo.height = Math.round(cam.alto * dpr);
	if (!ajustar.hecho) {
		// Más abierta que antes en celular (unas 10 casillas de ancho a 390 px) para ver el pueblo.
		cam.zoom = Math.max(0.55, Math.min(1.1, Math.min(cam.ancho, cam.alto) / 640));
		ajustar.hecho = true;
	}
}
ajustar.hecho = false;
ajustar();
addEventListener('resize', ajustar);

/** Con la tarjeta de acciones o el sendero abajo, el personaje se ve más arriba para que no lo tapen. */
const subirPorTarjeta = () => (mundo === ARCO && (sesion.estado.ancla !== null || sesion.estado.panel === 'duelo') ? Math.min(150, cam.alto * 0.2) / cam.zoom : 0);
const objetivoCamara = () => {
	const p = aIso(caminante.x, caminante.y);
	return { x: p.x + mirar.x, y: p.y - 20 - mundo.alza(caminante) + mirar.y + subirPorTarjeta() };
};
Object.assign(cam, objetivoCamara());

function caminarA(casilla: Casilla) {
	// Con un panel abierto (diario, folio, sendero) no se aceptan órdenes de caminar en el arco.
	if (mundo === ARCO && !sesion.puedeCaminar()) return;
	mirar.x = 0;
	mirar.y = 0;
	caminante.irA(mundo.destinoPara(casilla));
}

// --- Avatar: el Viajero animado o la base B (prueba) -----------------------------------------
const CARPETA_BASE_B = `${import.meta.env.BASE_URL ?? '/aevora/'}sprites/base-b/`;
const parametros = new URLSearchParams(location.search);
/** Se abrió directo en la zona de prueba: hasta que llegue su código no se dibuja el arco. */
let abriendoZona = parametros.get('zona') === 'fuente-claro';
// La zona de prueba usa la base B (encargo de Arais), salvo que se pida el Viajero.
let apariencia: Apariencia = parametros.get('avatar') === 'base-b' || (abriendoZona && parametros.get('avatar') !== 'viajero') ? 'base-b' : 'viajero';

function personajes(): Caminante[] {
	if (mundo !== ARCO) return [mundo.principal];
	return apariencia === 'base-b' ? [principal, ...plaza.map((p) => p.caminante)] : [principal];
}

function elegirApariencia(a: Apariencia) {
	apariencia = a;
	escena.apariencia = a;
	escena.personajes = personajes();
	if (a === 'viajero') seleccionar(mundo.principal);
	else cargarCapasDespues(CARPETA_BASE_B);
	const url = new URL(location.href);
	if (a === 'base-b') url.searchParams.set('avatar', 'base-b');
	else url.searchParams.delete('avatar');
	history.replaceState(null, '', url);
	pintarSelector();
}

function seleccionar(c: Caminante) {
	if (c === caminante) return;
	caminante = c;
	escena.caminante = c;
	mirar.x = 0;
	mirar.y = 0;
}

function pintarSelector() {
	const estado = estadoCapas();
	for (const b of selector.querySelectorAll<HTMLButtonElement>('button')) {
		const a = b.dataset.avatar as Apariencia;
		b.setAttribute('aria-pressed', String(a === apariencia));
		if (a === 'base-b') {
			b.textContent = estado === 'esperando' && apariencia === 'base-b' ? 'Base B…' : 'Base B';
			b.title = estado === 'fallo' ? 'La base B no cargó: se sigue viendo el Viajero. Toca para reintentar.' : 'Base B de Arais (vista de prueba)';
			b.classList.toggle('fallo', estado === 'fallo');
		}
	}
}
selector.addEventListener('click', (ev) => {
	const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-avatar]');
	if (b) elegirApariencia(b.dataset.avatar as Apariencia);
});
alCambiarCarga(pintarSelector);

/** El personaje bajo un toque, si la base B ya está dibujada. */
function tocado(sx: number, sy: number): Caminante | null {
	if (mundo !== ARCO || apariencia !== 'base-b' || !capasListas()) return null;
	const lista = escena.personajes;
	const i = personajeEn(
		lista.map((c) => ({ ...aPantalla(cam, c.x, c.y), mundo: c, mira: miraDe(c) })),
		sx,
		sy,
		cam.zoom
	);
	return i < 0 ? null : lista[i];
}

// Aquí no hay botón de jugar: la partida empieza con el primer toque o la primera tecla.
let empezo = false;
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!empezo) empezoPartida(); empezo = true; }, { capture: true, passive: true });

// --- Toque, clic, arrastre y pellizco -------------------------------------------------------
const punteros = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number }>();
let pellizco: { d: number; zoom: number } | null = null;
let arrastro = false;

lienzo.addEventListener('pointerdown', (ev) => {
	lienzo.setPointerCapture(ev.pointerId);
	punteros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t0: performance.now() });
	if (punteros.size === 1) arrastro = false;
	if (punteros.size === 2) {
		const [a, b] = [...punteros.values()];
		pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: cam.zoom };
		arrastro = true;
	}
});

lienzo.addEventListener('pointermove', (ev) => {
	const p = punteros.get(ev.pointerId);
	// Ratón sin botón en la zona de prueba: marca la casilla (se lee la cuadrícula y lo que bloquea).
	if (escenaZona) escenaZona.cursor = !p && ev.pointerType === 'mouse' && mundo !== ARCO ? mundo.casillaEn(ev.clientX, ev.clientY) : null;
	if (!p) return;
	const dx = ev.clientX - p.x;
	const dy = ev.clientY - p.y;
	p.x = ev.clientX;
	p.y = ev.clientY;
	if (pellizco && punteros.size === 2) {
		const [a, b] = [...punteros.values()];
		const d = Math.hypot(a.x - b.x, a.y - b.y);
		cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (pellizco.zoom * d) / pellizco.d));
		return;
	}
	if (Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) > 10) arrastro = true;
	if (arrastro) {
		mirar.x -= dx / cam.zoom;
		mirar.y -= dy / cam.zoom;
		cam.x -= dx / cam.zoom;
		cam.y -= dy / cam.zoom;
	}
});

const soltar = (ev: PointerEvent) => {
	const p = punteros.get(ev.pointerId);
	punteros.delete(ev.pointerId);
	if (punteros.size < 2) pellizco = null;
	if (!p || arrastro || ev.type === 'pointercancel') return;
	const otro = tocado(ev.clientX, ev.clientY);
	if (otro) {
		seleccionar(otro);
		return;
	}
	caminarA(mundo.casillaEn(ev.clientX, ev.clientY));
};
lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointerleave', () => escenaZona && (escenaZona.cursor = null));
lienzo.addEventListener('pointercancel', soltar);
lienzo.addEventListener(
	'wheel',
	(ev) => {
		ev.preventDefault();
		cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom * Math.exp(-ev.deltaY * 0.0015)));
	},
	{ passive: false }
);
lienzo.addEventListener('contextmenu', (ev) => ev.preventDefault());

// Teclado: flechas o WASD mueven una casilla (sirve para probar en escritorio).
addEventListener('keydown', (ev: KeyboardEvent) => {
	const dir: Record<string, [number, number]> = {
		ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
		ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0]
	};
	const d = dir[ev.key];
	if (!d || (mundo === ARCO && !sesion.puedeCaminar())) return;
	if ((ev.target as HTMLElement | null)?.closest?.('input, textarea, select')) return;
	ev.preventDefault();
	const [x, y] = caminante.destino ?? caminante.casilla;
	if (!mundo.mapa.bloqueada(x + d[0], y + d[1])) caminarA([x + d[0], y + d[1]]);
});

// --- Botones «Ir a» ---------------------------------------------------------------------------
function ponerLugares() {
	botones.replaceChildren(
		...mundo.lugares.map((l) => {
			const b = document.createElement('button');
			b.type = 'button';
			b.textContent = l.nombre;
			b.addEventListener('click', () => caminarA(l.casilla));
			return b;
		})
	);
}

// --- Minimapa isométrico (minimapa.ts): el mundo con la proyección de la cámara, achicado ------
/**
 * Ancho del minimapa en px de CSS: 160 si cabe junto al panel de arriba (a 390 px), menos en
 * pantallas angostas. El alto sale de la proyección: la mitad, más el margen para lo alto.
 */
const anchoMini = () => Math.round(Math.max(100, Math.min(160, window.innerWidth - 228)));
/** Borde del panel alrededor del rombo, en px de CSS. */
const BORDE_MINI = 6;
const base = document.createElement('canvas');
const mctx = mini.getContext('2d')!;
let pm: ProyeccionMini = proyeccion(1, 1, 1);
function prepararMini() {
	const m = mundo.mapa;
	const ancho = anchoMini();
	const borde = Math.round(BORDE_MINI * dpr);
	pm = proyeccion(m.ancho, m.alto, Math.round((ancho - 2 * BORDE_MINI) * dpr), mundo.id === 'arco' ? ALTO_MAX : 90);
	base.width = pm.ancho;
	base.height = pm.alto;
	mini.dataset.borde = String(borde);
	const b = base.getContext('2d')!;
	const img = b.createImageData(pm.ancho, pm.alto);
	pintarFondo(img, pm, { ancho: m.ancho, alto: m.alto, color: mundo.colorMini, altura: mundo.alturaMini });
	b.putImageData(img, 0, 0);
	mini.width = pm.ancho + 2 * borde;
	mini.height = pm.alto + 2 * borde;
	mini.style.width = `${ancho}px`;
	mini.style.height = `${Math.round(mini.height / dpr)}px`;
}
mini.addEventListener('click', (ev) => {
	const r = mini.getBoundingClientRect();
	const borde = Number(mini.dataset.borde ?? 0);
	const w = pm.deMini(((ev.clientX - r.left) / r.width) * mini.width - borde, ((ev.clientY - r.top) / r.height) * mini.height - borde);
	const x = Math.floor(w.x);
	const y = Math.floor(w.y);
	// Fuera del rombo no hay mundo: el toque no hace nada.
	if (mundo.mapa.dentro(x, y)) caminarA([x, y]);
});
// Al girar el celular cambia el ancho que hay para el minimapa.
addEventListener('resize', () => prepararMini());

function pintarMini() {
	const u = 1.6 * dpr; // tamaño de las marcas en px del lienzo
	const borde = Number(mini.dataset.borde ?? 0);
	mctx.setTransform(1, 0, 0, 1, 0, 0);
	mctx.clearRect(0, 0, mini.width, mini.height);
	// Panel oscuro como el de arriba a la izquierda, para que el rombo se lea sobre cualquier suelo.
	mctx.fillStyle = 'rgba(20, 28, 34, 0.88)';
	mctx.beginPath();
	mctx.roundRect(0, 0, mini.width, mini.height, 12 * dpr);
	mctx.fill();
	mctx.translate(borde, borde);
	mctx.save();
	mctx.beginPath();
	mctx.rect(0, 0, pm.ancho, pm.alto);
	mctx.clip();
	mctx.imageSmoothingEnabled = false;
	mctx.drawImage(base, 0, 0);
	// Lo que muestra la pantalla.
	const [vx, vy, vw, vh] = pm.vista(cam);
	mctx.strokeStyle = 'rgba(255,244,214,0.85)';
	mctx.lineWidth = dpr;
	mctx.strokeRect(vx, vy, vw, vh);
	mctx.fillStyle = '#f2c14e';
	for (const l of mundo.lugares) {
		const p = pm.aMini(l.casilla[0] + 0.5, l.casilla[1] + 0.5);
		mctx.beginPath();
		mctx.moveTo(p.x, p.y - u * 1.3);
		mctx.lineTo(p.x + u * 1.3, p.y);
		mctx.lineTo(p.x, p.y + u * 1.3);
		mctx.lineTo(p.x - u * 1.3, p.y);
		mctx.fill();
	}
	mctx.fillStyle = '#fff4d6';
	for (const c of escena.personajes) {
		if (c === caminante) continue;
		const p = pm.aMini(c.x, c.y);
		mctx.beginPath();
		mctx.arc(p.x, p.y, u * 0.8, 0, Math.PI * 2);
		mctx.fill();
	}
	if (caminante.destino) {
		const p = pm.aMini(caminante.destino[0] + 0.5, caminante.destino[1] + 0.5);
		mctx.strokeStyle = '#fff4d6';
		mctx.lineWidth = dpr;
		mctx.beginPath();
		mctx.arc(p.x, p.y, u * 1.6, 0, Math.PI * 2);
		mctx.stroke();
	}
	const p = pm.aMini(caminante.x, caminante.y);
	mctx.fillStyle = '#e94f37';
	mctx.strokeStyle = '#1d2a33';
	mctx.lineWidth = dpr;
	mctx.beginPath();
	mctx.arc(p.x, p.y, u * 1.4, 0, Math.PI * 2);
	mctx.fill();
	mctx.stroke();
	mctx.restore();
}

// --- Zona de prueba «De la fuente al claro» (se carga aparte, solo si se abre) ---------------
const CARPETA_ZONA = `${import.meta.env.BASE_URL ?? '/aevora/'}sprites/fuente-claro/`;
let zona: Mundo | null = null;
let escenaZona: EscenaZona | null = null;
const medicion: { pedida?: number; caminable?: number; primeraTanda?: number; todo?: number; piezas?: unknown } = {};

async function abrirZona(): Promise<Mundo> {
	if (zona) return zona;
	medicion.pedida = performance.now();
	const z = await import('../zona/mundo');
	const ez: EscenaZona = { mapa: z.mapa, caminante: z.principal, tiempo: 0, apariencia, movimientoReducido: reducido.matches, casillas: false, plaza: parametros.get('plaza') === 'anterior' ? 'anterior' : 'nueva' };
	escenaZona = ez;
	zona = {
		id: 'fuente-claro',
		mapa: z.mapa,
		principal: z.principal,
		lugares: z.lugares,
		alza: (c) => z.alzaDe(c),
		casillaEn: (sx, sy) => z.casillaEnPantalla(cam, sx, sy),
		destinoPara: z.destinoPara,
		pintar: () => {
			ez.tiempo = escena.tiempo;
			ez.apariencia = apariencia;
			ez.movimientoReducido = escena.movimientoReducido;
			z.dibujarZona(ctx, cam, ez);
		},
		colorMini: z.colorMini,
		alturaMini: (x, y) => (z.mapa.esHuella(x, y) && z.colorMini(x, y) === '#9b6b4f' ? 90 : 0)
	};
	medicion.piezas = z.medidas;
	void z.cargar(CARPETA_ZONA, cam, z.principal.casilla, ez.plaza, () => (medicion.primeraTanda ??= performance.now())).then(() => (medicion.todo = performance.now()));
	return zona;
}

async function irAMundo(id: Mundo['id']) {
	const destino = id === 'arco' ? ARCO : await abrirZona();
	mundo = destino;
	abriendoZona = false;
	caminante = destino.principal;
	escena.caminante = destino === ARCO ? principal : caminante;
	escena.personajes = personajes();
	if (destino !== ARCO && apariencia === 'viajero' && !parametros.has('avatar')) elegirApariencia('base-b');
	mirar.x = 0;
	mirar.y = 0;
	Object.assign(cam, objetivoCamara());
	ponerLugares();
	prepararMini();
	cambioZona.textContent = destino === ARCO ? 'Zona: fuente → claro' : 'Volver al arco 01';
	donde.textContent = destino === ARCO ? 'Arco 01 · prototipo' : 'Zona de prueba';
	cambioZona.setAttribute('aria-pressed', String(destino !== ARCO));
	capaInterfaz.hidden = destino !== ARCO;
	if (destino !== ARCO) {
		sesion.mostrarCerca(false);
		if (sesion.estado.panel) sesion.cerrar();
	}
	verCasillas.hidden = destino === ARCO;
	verPlaza.hidden = destino === ARCO;
	pintarBotonPlaza();
	const url = new URL(location.href);
	if (destino === ARCO) url.searchParams.delete('zona');
	else url.searchParams.set('zona', 'fuente-claro');
	history.replaceState(null, '', url);
}
cambioZona.addEventListener('click', () => irAMundo(mundo === ARCO ? 'fuente-claro' : 'arco').catch(() => (cambioZona.textContent = 'La zona no cargó: tocar para reintentar')));
/** Comparar la plaza nueva de Arais con el montaje anterior (prueba reversible). */
function pintarBotonPlaza() {
	const anterior = escenaZona?.plaza === 'anterior';
	verPlaza.textContent = anterior ? 'Ver plaza nueva' : 'Ver plaza anterior';
	verPlaza.setAttribute('aria-pressed', String(anterior));
}
verPlaza.addEventListener('click', () => {
	if (!escenaZona) return;
	escenaZona.plaza = escenaZona.plaza === 'nueva' ? 'anterior' : 'nueva';
	const url = new URL(location.href);
	if (escenaZona.plaza === 'anterior') url.searchParams.set('plaza', 'anterior');
	else url.searchParams.delete('plaza');
	history.replaceState(null, '', url);
	pintarBotonPlaza();
});
verCasillas.addEventListener('click', () => {
	if (!escenaZona) return;
	escenaZona.casillas = !escenaZona.casillas;
	verCasillas.setAttribute('aria-pressed', String(escenaZona.casillas));
});

// --- Bucle ------------------------------------------------------------------------------------
const escena: Escena = {
	mapa,
	caminante,
	personajes: personajes(),
	apariencia,
	lugares,
	tiempo: 0,
	movimientoReducido: reducido.matches,
	adornos: () => adornos(ctx, cam, mapa, { partida: sesion.estado.partida, tiempo: escena.tiempo, reducido: escena.movimientoReducido, ancla: sesion.estado.ancla, jugador: { x: caminante.x, y: caminante.y } }),
	// El molino del kit: la rueda gira cuando el agua volvió (la misma señal que la compuerta).
	ruedaGira: () => sesion.estado.partida.diario.includes('molino')
};
reducido.addEventListener('change', () => (escena.movimientoReducido = reducido.matches));
let antes = performance.now();
let ultimaCasilla = '';

function cuadro(ahora: number) {
	// Paso fijo de 1/60 s: el mismo movimiento que prueban las pruebas automáticas.
	let dt = Math.min(0.25, (ahora - antes) / 1000);
	antes = ahora;
	escena.tiempo += dt;
	while (dt > 1e-6) {
		const paso = Math.min(1 / 60, dt);
		for (const c of escena.personajes) c.avanzar(paso);
		dt -= paso;
	}
	if (caminante.estado === 'caminando' && !punteros.size) {
		mirar.x *= 0.9;
		mirar.y *= 0.9;
	}
	const obj = objetivoCamara();
	const k = 1 - Math.exp(-((ahora - (cuadro.prev || ahora)) / 1000) * 7);
	cuadro.prev = ahora;
	if (!punteros.size) {
		cam.x += (obj.x - cam.x) * k;
		cam.y += (obj.y - cam.y) * k;
	}
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	if (abriendoZona && mundo === ARCO) {
		ctx.fillStyle = '#1f3a3a';
		ctx.fillRect(0, 0, cam.ancho, cam.alto);
	} else mundo.pintar();
	if (mundo !== ARCO && medicion.pedida !== undefined && medicion.caminable === undefined) medicion.caminable = performance.now();
	pintarMini();
	sesion.cuadro(caminante, mundo === ARCO && caminante === principal);
	const [cx, cy] = caminante.casilla;
	const texto = `${cx}, ${cy}`;
	if (texto !== ultimaCasilla) {
		posicion.textContent = texto;
		ultimaCasilla = texto;
	}
	requestAnimationFrame(cuadro);
}
cuadro.prev = 0;
ponerLugares();
prepararMini();
// Si el código de la zona no llega, se queda en el arco (nunca una pantalla vacía).
if (abriendoZona) irAMundo('fuente-claro').catch(() => (abriendoZona = false));
requestAnimationFrame(cuadro);
pintarSelector();
// La interfaz (acciones, diario, folio y sendero) llega cuando ya se puede caminar.
const medicionInterfaz: { pedida?: number; lista?: number; fallo?: string } = {};
function montarInterfaz(intento = 0) {
	medicionInterfaz.pedida ??= performance.now();
	import('../interfaz/montar')
		.then((m) => {
			m.montar(document.querySelector<HTMLElement>('#interfaz')!, sesion);
			medicionInterfaz.lista = performance.now();
			permitirCargas();
		})
		.catch((err) => {
			medicionInterfaz.fallo = String(err);
			if (intento < 2) setTimeout(() => montarInterfaz(intento + 1), 1500 * (intento + 1));
			else permitirCargas();
		});
}
requestAnimationFrame(() => requestAnimationFrame(() => montarInterfaz()));
if (apariencia === 'base-b') cargarCapasDespues(CARPETA_BASE_B);

// Señal para la prueba en navegador y para medir el tiempo hasta poder jugar.
(window as unknown as { aevora: unknown }).aevora = {
	mapa,
	cam,
	listo: performance.now(),
	get caminante() {
		return caminante;
	},
	get personajes() {
		return escena.personajes;
	},
	get mundo() {
		return mundo.id;
	},
	get mapaActual() {
		return mundo.mapa;
	},
	/** ms desde que empezó a cargar la página: pedida la zona, se puede caminar, primeras piezas, todo. */
	medicion,
	medicionInterfaz,
	sesion,
	elegirApariencia,
	irAMundo,
	/** Dónde se ve en pantalla el centro de una casilla del mundo actual (para pruebas). */
	pantallaDe(x: number, y: number) {
		const p = aPantalla(cam, x + 0.5, y + 0.5);
		const falso = { x: x + 0.5, y: y + 0.5 } as Caminante;
		return { x: p.x, y: p.y - mundo.alza(falso) * cam.zoom };
	}
};
document.documentElement.dataset.listo = '1';
