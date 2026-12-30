// El pueblo del molino en 3D: une el núcleo de siempre (mapa, rutas, movimiento, partida, guardado)
// con la escena y la interfaz. Primero se ve y se camina; lo demás llega sin detener el juego.
import { mount } from 'svelte';
import { AJUSTES, Caminante } from '../nucleo/movimiento';
import type { Casilla } from '../nucleo/mapa';
import { LUGARES, opciones } from '../nucleo/partida';
import { agotada } from '../juego/adornos';
import { crearSesion } from '../juego/sesion';
import { almacenDelNavegador } from '../nucleo/guardado';
import { crearEscena } from './escena.js';
import { deMini, Minimapa } from './minimapa';
import { crearMundo } from './mundo.js';
import Pueblo from './Pueblo.svelte';
import { altura, ANCLAS, CLARO, H, W } from './trazado';

const lienzo = document.querySelector<HTMLCanvasElement>('#pueblo')!;
const encima = document.querySelector<HTMLElement>('#encima')!;
const puede = !!document.createElement('canvas').getContext('webgl2');
if (!puede) {
	encima.innerHTML = '<p class="sin3d" role="alert">Este navegador no pudo abrir el pueblo en 3D (WebGL 2). Activa la aceleración gráfica o prueba con otro navegador.</p>';
	throw new Error('Sin WebGL 2');
}

const mundo = crearMundo();
const mapa = mundo.pueblo.mapa;
const real = almacenDelNavegador();
// Partida aparte: no toca la del juego en 2D.
const almacen = real && { getItem: (k: string) => real.getItem(`3d.${k}`), setItem: (k: string, v: string) => real.setItem(`3d.${k}`, v) };
const sesion = crearSesion({ mapa, inicio: ANCLAS.inicio, almacen, caminar: (c) => caminarA(c) });
const yo = new Caminante(mapa, sesion.casillaInicial);
yo.rumbo = -Math.PI / 2;
const escena = crearEscena(lienzo, mundo);
const mini = new Minimapa(mundo.textura, mundo.pueblo.cosas);
const reducido = matchMedia('(prefers-reduced-motion: reduce)');

// --- Traje y hora: preferencias sueltas -----------------------------------------------------------
const gustos = { traje: 0, ocaso: false };
try {
	const g = JSON.parse(almacen?.getItem('aevora.gustos') ?? '{}');
	if ([0, 1, 2].includes(g.traje)) gustos.traje = g.traje;
	gustos.ocaso = g.ocaso === true;
} catch {
	/* se queda lo de siempre */
}
function aplicarGustos() {
	escena.viajero.vestir(gustos.traje);
	escena.iluminar(gustos.ocaso);
	try {
		almacen?.setItem('aevora.gustos', JSON.stringify(gustos));
	} catch {
		/* sin guardar */
	}
}
aplicarGustos();
const vestir = (v: number) => ((gustos.traje = v), aplicarGustos());
const cambiarHora = () => ((gustos.ocaso = !gustos.ocaso), aplicarGustos(), gustos.ocaso);

// --- Tamaño: un punto del lienzo es un píxel del arte, agrandado por un número entero --------------
const ZOOMS = [1.7, 1.3, 1, 0.76, 0.58];
let nivelZoom = 2;
let mitad = 10;
let escala = 1;
let tope = 6;
function ajustar() {
	const dpr = window.devicePixelRatio || 1;
	const w = Math.max(1, Math.round(innerWidth * dpr));
	const h = Math.max(1, Math.round(innerHeight * dpr));
	escala = Math.max(1, Math.round(Math.max(w, h * 1.6) / 690));
	const ancho = Math.ceil(w / escala);
	const alto = Math.ceil(h / escala);
	lienzo.style.width = `${(ancho * escala) / dpr}px`;
	lienzo.style.height = `${(alto * escala) / dpr}px`;
	mitad = Math.min(11.4, (11 * ancho) / alto) * ZOOMS[nivelZoom];
	tope = (mitad * alto) / ancho;
	escena.medir(ancho, alto, mitad);
}
const zoom = (d: number) => {
	nivelZoom = Math.max(0, Math.min(ZOOMS.length - 1, nivelZoom + d));
	ajustar();
};
ajustar();
addEventListener('resize', ajustar);

// --- Cámara -------------------------------------------------------------------------------------------
const S = Math.sin(0.59);
const C = Math.cos(0.59);
const FONDO = 1.7;
const paneo = { x: 0, y: 0 };
const vista = { x: yo.x, y: yo.y, h: altura(yo.x, yo.y) + 1.2 };
function objetivo() {
	// Con una tarjeta abierta, quien juega queda en el centro de lo que se ve libre.
	const tarjeta = encima.querySelector<HTMLElement>('.abajo')?.offsetHeight ?? 0;
	const k = Math.max(0, Math.min(0.45, (tarjeta - 110) / innerHeight)) * tope * FONDO;
	return { x: Math.max(4, Math.min(W - 4, yo.x + paneo.x)) + S * k, y: Math.max(2, Math.min(H - 2, yo.y + paneo.y)) + C * k, h: altura(yo.x, yo.y) + 1.2 };
}
Object.assign(vista, objetivo());

function caminarA(c: Casilla) {
	if (!sesion.puedeCaminar()) return;
	if (sesion.estado.cerca) sesion.mostrarCerca(false);
	paneo.x = paneo.y = 0;
	AJUSTES.velocidadMax = Math.hypot(c[0] - yo.x, c[1] - yo.y) > 6 ? 4.4 : 2.9;
	yo.irA([Math.max(0, Math.min(W - 1, c[0])), Math.max(0, Math.min(H - 1, c[1]))]);
}
const deToque = (cx: number, cy: number) => {
	const r = lienzo.getBoundingClientRect();
	return { nx: ((cx - r.left) / r.width) * 2 - 1, ny: 1 - ((cy - r.top) / r.height) * 2 };
};

// --- Toque, ratón, arrastre y pellizco ------------------------------------------------------------------
const dedos = new Map<number, { x: number; y: number; x0: number; y0: number }>();
let arrastro = false;
let pellizco = 0;
for (const ev of ['touchstart', 'touchmove'] as const) lienzo.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
lienzo.addEventListener('pointerdown', (ev) => {
	try {
		lienzo.setPointerCapture(ev.pointerId);
	} catch {
		/* el puntero ya se soltó */
	}
	dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY });
	if (dedos.size === 1) arrastro = false;
	if (dedos.size === 2) {
		const [a, b] = [...dedos.values()];
		pellizco = Math.hypot(a.x - b.x, a.y - b.y);
		arrastro = true;
	}
});
lienzo.addEventListener('pointermove', (ev) => {
	const p = dedos.get(ev.pointerId);
	if (!p) return;
	const dx = ev.clientX - p.x;
	const dy = ev.clientY - p.y;
	p.x = ev.clientX;
	p.y = ev.clientY;
	if (dedos.size === 2) {
		const [a, b] = [...dedos.values()];
		const d = Math.hypot(a.x - b.x, a.y - b.y);
		if (d > pellizco * 1.25 || d < pellizco / 1.25) {
			zoom(d > pellizco ? 1 : -1);
			pellizco = d;
		}
		return;
	}
	if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10) arrastro = true;
	if (!arrastro) return;
	const k = (mitad * 2) / innerWidth;
	const lado = -dx * k;
	const fondo = -dy * k * FONDO;
	const mx = lado * C + fondo * S;
	const my = -lado * S + fondo * C;
	paneo.x += mx;
	paneo.y += my;
	vista.x += mx;
	vista.y += my;
});
const soltar = (ev: PointerEvent) => {
	const p = dedos.get(ev.pointerId);
	dedos.delete(ev.pointerId);
	if (!p || arrastro || ev.type === 'pointercancel') return;
	const { nx, ny } = deToque(ev.clientX, ev.clientY);
	// ¿Se tocó a un vecino?
	for (const v of escena.vecinos) {
		const q = escena.enPantalla(v.x, v.y, 1);
		if (Math.abs(q.x - nx) * mitad < 0.95 && Math.abs(q.y - ny) * tope < 1.15) {
			if (v.id === 'nela' || v.id === 'galo') return caminarA(ANCLAS[v.id]);
			if (v.id === 'piedra') return caminarA(ANCLAS.arco_pueblo);
			break;
		}
	}
	const w = escena.tocar(nx, ny);
	caminarA([Math.floor(w.x), Math.floor(w.y)]);
};
lienzo.addEventListener('pointerup', soltar);
lienzo.addEventListener('pointercancel', soltar);
let giro = 0;
lienzo.addEventListener(
	'wheel',
	(ev) => {
		ev.preventDefault();
		giro += ev.deltaY;
		if (Math.abs(giro) > 90) {
			zoom(giro < 0 ? 1 : -1);
			giro = 0;
		}
	},
	{ passive: false }
);
lienzo.addEventListener('contextmenu', (ev) => ev.preventDefault());
// Las teclas van por posición (como en un teclado de Estados Unidos), en la dirección que se ve.
const teclas = new Set<string>();
const DIR: Record<string, [number, number]> = { ArrowUp: [-1, -1], KeyW: [-1, -1], ArrowDown: [1, 1], KeyS: [1, 1], ArrowLeft: [-1, 1], KeyA: [-1, 1], ArrowRight: [1, -1], KeyD: [1, -1] };
addEventListener('keydown', (ev: KeyboardEvent) => {
	if (!DIR[ev.code] || ev.ctrlKey || ev.metaKey || ev.altKey || !sesion.puedeCaminar()) return;
	ev.preventDefault();
	teclas.add(ev.code);
});
addEventListener('keyup', (ev: KeyboardEvent) => teclas.delete(ev.code));
addEventListener('blur', () => teclas.clear());
function conTeclas() {
	if (!teclas.size) return;
	let dx = 0;
	let dy = 0;
	for (const k of teclas) {
		dx += DIR[k][0];
		dy += DIR[k][1];
	}
	if ((!dx && !dy) || (yo.destino && yo.ruta.length > 1)) return;
	const [x, y] = yo.casilla;
	const p: Casilla = [x + Math.sign(dx), y + Math.sign(dy)];
	for (const c of [p, [x + Math.sign(dx), y], [x, y + Math.sign(dy)]] as Casilla[]) {
		if ((c[0] !== x || c[1] !== y) && !mapa.bloqueada(c[0], c[1])) {
			const l: Casilla = [c[0] * 2 - x, c[1] * 2 - y];
			caminarA(mapa.bloqueada(l[0], l[1]) ? c : l);
			AJUSTES.velocidadMax = 3.8;
			return;
		}
	}
}

// --- Bucle ------------------------------------------------------------------------------------------------
const medidas = { primerCuadro: 0, completo: 0, cuadros: 0, ms: 0 };
const ALTOS: Record<string, number> = { nela: 2.75, galo: 2.75, horno: 3.1 };
let antes = performance.now();
let t = 0;
let peleaba = false;
function cuadro(ahora: number) {
	requestAnimationFrame(cuadro);
	const moviendo = yo.estado === 'caminando' || dedos.size > 0;
	// Quieto basta con 30 cuadros por segundo: menos calor y más batería.
	if (medidas.completo && !moviendo && ahora - antes < 30) return;
	const dt = Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
	antes = ahora;
	t += dt;
	const ini = performance.now();
	conTeclas();
	for (let r = dt; r > 1e-6; r -= 1 / 60) yo.avanzar(Math.min(1 / 60, r));
	const o = objetivo();
	if (!dedos.size) {
		const k = 1 - Math.exp(-dt * 7);
		vista.x += (o.x - vista.x) * k;
		vista.y += (o.y - vista.y) * k;
	}
	vista.h += (o.h - vista.h) * (1 - Math.exp(-dt * 5));
	escena.mirar(vista.x, vista.y, vista.h);
	if (!medidas.cuadros) escena.empezar(140);
	else if (!escena.listos) escena.seguir(9);
	const p = sesion.estado.partida;
	// El entrenamiento es en el claro, con la piedra enfrente.
	if (p.combate && !peleaba) yo.irA([...CLARO]);
	peleaba = p.combate;
	const senales = p.combate ? [] : LUGARES.filter((id) => id !== sesion.estado.ancla && !agotada(p, id) && (opciones(p, id).length > 0 || id === 'mesa_molino')).map((id) => {
		const v = escena.vecinos.find((q) => q.id === id);
		const [x, y] = ANCLAS[id];
		return v ? { x: v.x, y: v.y, alto: ALTOS[id] } : { x: x + 0.5, y: y + 0.5, alto: 0.95 };
	});
	escena.cuadro(reducido.matches ? Math.min(dt, 0.004) : dt, yo, p, senales);
	mini.dibujar(yo, vista, { w: mitad, h: tope }, senales, t);
	sesion.cuadro(yo, true);
	medidas.cuadros++;
	medidas.ms += (performance.now() - ini - medidas.ms) * 0.05;
	if (!medidas.primerCuadro) medidas.primerCuadro = performance.now();
	if (!medidas.completo && escena.listos) medidas.completo = performance.now();
}
const irEnMini = (u: number, v: number) => {
	const p = deMini(u, v);
	if (p.x >= 0 && p.y >= 0 && p.x < W && p.y < H) caminarA([Math.floor(p.x), Math.floor(p.y)]);
};
cuadro(performance.now());
mount(Pueblo, { target: encima, props: { sesion, zoom, mini, irEnMini, vestir, cambiarHora, gustos: { ...gustos }, ir: (c: Casilla) => caminarA(c) } });

// Para las pruebas en navegador.
(window as unknown as { muestra: unknown }).muestra = {
	mapa,
	yo,
	vista,
	medidas,
	sesion,
	escena,
	vecinos: escena.vecinos,
	zoom: () => nivelZoom,
	pantallaDe(x: number, y: number, h = 0) {
		const q = escena.enPantalla(x, y, h);
		const r = lienzo.getBoundingClientRect();
		return { x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height };
	},
	caminarA
};
document.documentElement.dataset.listo = '1';
