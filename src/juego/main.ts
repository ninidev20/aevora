// Arranque: todo lo jugable viene en este único archivo (mapa incluido, unos KB comprimido), así que
// se puede caminar apenas carga la página. No hay arte pesado todavía; cuando llegue, entrará en
// segundo plano sin bloquear.
import datos from '../../datos/mundo-arco-01.json';
import { Mapa, type Casilla, type DatosMundo } from '../nucleo/mapa';
import { Caminante } from '../nucleo/movimiento';
import { alCambiarCarga, capasListas, cargarCapasDespues, estadoCapas, personajeEn } from './avatar';
import { dibujar, fijarMira, miraDe, type Apariencia, type Escena } from './dibujo';
import { aIso, aMundo, aPantalla, type Camara } from './iso';
import { lugaresPublicos } from './lugares';
import { poblarPlaza } from './plaza';

const mapa = new Mapa(datos as unknown as DatosMundo);
const inicio = mapa.ancla('inicio').tile;
/** Quien juega. Con la base B se le suman cinco personajes en la plaza y se puede tocar a cualquiera. */
const principal = new Caminante(mapa, inicio);
let caminante = principal; // el seleccionado
const plaza = poblarPlaza(mapa);
for (const p of plaza) fijarMira(p.caminante, p.mira);
const lugares = lugaresPublicos(mapa);
const reducido = matchMedia('(prefers-reduced-motion: reduce)');

const lienzo = document.querySelector<HTMLCanvasElement>('#juego')!;
const ctx = lienzo.getContext('2d', { alpha: false })!;
const mini = document.querySelector<HTMLCanvasElement>('#mini')!;
const posicion = document.querySelector<HTMLElement>('#posicion')!;
const botones = document.querySelector<HTMLElement>('#lugares')!;
const selector = document.querySelector<HTMLElement>('#avatar')!;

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
		cam.zoom = Math.max(0.6, Math.min(1.2, Math.min(cam.ancho, cam.alto) / 520));
		ajustar.hecho = true;
	}
}
ajustar.hecho = false;
ajustar();
addEventListener('resize', ajustar);

const objetivoCamara = () => {
	const p = aIso(caminante.x, caminante.y);
	return { x: p.x + mirar.x, y: p.y - 20 + mirar.y };
};
Object.assign(cam, objetivoCamara());

function caminarA(casilla: Casilla) {
	mirar.x = 0;
	mirar.y = 0;
	caminante.irA(casilla);
}

// --- Avatar: el Viajero animado o la base B (prueba) -----------------------------------------
const CARPETA_BASE_B = `${import.meta.env.BASE_URL ?? '/aevora/'}sprites/base-b/`;
const parametros = new URLSearchParams(location.search);
let apariencia: Apariencia = parametros.get('avatar') === 'base-b' ? 'base-b' : 'viajero';

function personajes(): Caminante[] {
	return apariencia === 'base-b' ? [principal, ...plaza.map((p) => p.caminante)] : [principal];
}

function elegirApariencia(a: Apariencia) {
	apariencia = a;
	escena.apariencia = a;
	escena.personajes = personajes();
	if (a === 'viajero') seleccionar(principal);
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
			b.title = estado === 'fallo' ? 'La base B no cargó: se sigue viendo el Viajero. Toca para reintentar.' : 'Vista de prueba: seis personajes en la plaza';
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
	if (apariencia !== 'base-b' || !capasListas()) return null;
	const lista = escena.personajes;
	const i = personajeEn(
		lista.map((c) => ({ ...aPantalla(cam, c.x, c.y), mundo: c, mira: miraDe(c) })),
		sx,
		sy,
		cam.zoom
	);
	return i < 0 ? null : lista[i];
}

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
	const w = aMundo(cam, ev.clientX, ev.clientY);
	caminarA([Math.floor(w.x), Math.floor(w.y)]);
};
lienzo.addEventListener('pointerup', soltar);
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
	if (!d) return;
	ev.preventDefault();
	const [x, y] = caminante.destino ?? caminante.casilla;
	if (!mapa.bloqueada(x + d[0], y + d[1])) caminarA([x + d[0], y + d[1]]);
});

// --- Botones «Ir a» ---------------------------------------------------------------------------
for (const l of lugares) {
	const b = document.createElement('button');
	b.type = 'button';
	b.textContent = l.nombre;
	b.addEventListener('click', () => caminarA(l.casilla));
	botones.append(b);
}

// --- Minimapa (vista desde arriba, se pinta una sola vez) ------------------------------------
const ESC = 1.25;
const base = document.createElement('canvas');
base.width = mapa.ancho;
base.height = mapa.alto;
{
	const b = base.getContext('2d')!;
	const color: Record<string, string> = { '.': '#79a85c', ',': '#b3bd68', ':': '#cfae74', '+': '#bdb6a6', '~': '#3f86b8', '=': '#94704a', '^': '#6e665a' };
	for (let y = 0; y < mapa.alto; y++) {
		for (let x = 0; x < mapa.ancho; x++) {
			b.fillStyle = mapa.esHuella(x, y) ? '#9b6b4f' : (color[mapa.terreno(x, y)] ?? '#79a85c');
			b.fillRect(x, y, 1, 1);
		}
	}
}
mini.width = Math.round(mapa.ancho * ESC * dpr);
mini.height = Math.round(mapa.alto * ESC * dpr);
const mctx = mini.getContext('2d')!;
mini.addEventListener('click', (ev) => {
	const r = mini.getBoundingClientRect();
	caminarA([Math.floor(((ev.clientX - r.left) / r.width) * mapa.ancho), Math.floor(((ev.clientY - r.top) / r.height) * mapa.alto)]);
});

function pintarMini() {
	const s = mini.width / mapa.ancho;
	mctx.imageSmoothingEnabled = false;
	mctx.drawImage(base, 0, 0, mini.width, mini.height);
	mctx.fillStyle = '#f2c14e';
	for (const l of lugares) mctx.fillRect((l.casilla[0] - 0.5) * s, (l.casilla[1] - 0.5) * s, 2 * s, 2 * s);
	mctx.fillStyle = '#fff4d6';
	for (const c of escena.personajes) {
		if (c === caminante) continue;
		mctx.beginPath();
		mctx.arc(c.x * s, c.y * s, 1.4 * s, 0, Math.PI * 2);
		mctx.fill();
	}
	if (caminante.destino) {
		mctx.strokeStyle = '#fff4d6';
		mctx.lineWidth = s * 0.8;
		mctx.strokeRect(caminante.destino[0] * s - s, caminante.destino[1] * s - s, 3 * s, 3 * s);
	}
	mctx.fillStyle = '#e94f37';
	mctx.beginPath();
	mctx.arc(caminante.x * s, caminante.y * s, 2.2 * s, 0, Math.PI * 2);
	mctx.fill();
}

// --- Bucle ------------------------------------------------------------------------------------
const escena: Escena = { mapa, caminante, personajes: personajes(), apariencia, lugares, tiempo: 0, movimientoReducido: reducido.matches };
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
	dibujar(ctx, cam, escena);
	pintarMini();
	const [cx, cy] = caminante.casilla;
	const texto = `${cx}, ${cy}`;
	if (texto !== ultimaCasilla) {
		posicion.textContent = texto;
		ultimaCasilla = texto;
	}
	requestAnimationFrame(cuadro);
}
cuadro.prev = 0;
requestAnimationFrame(cuadro);
pintarSelector();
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
	elegirApariencia
};
document.documentElement.dataset.listo = '1';
