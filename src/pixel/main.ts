// El pueblo del molino en pixel art (pixel.html). No toca el juego de siempre: comparte el núcleo
// (mapa, rutas, movimiento, partida y guardado) y los paneles, y cambia el dibujo.
import { mount } from 'svelte';
import { AJUSTES, Caminante } from '../nucleo/movimiento';
import type { Casilla } from '../nucleo/mapa';
import { LUGARES, opciones } from '../nucleo/partida';
import { agotada } from '../juego/adornos';
import { crearSesion } from '../juego/sesion';
import { almacenDelNavegador } from '../nucleo/guardado';
import { deMini, Minimapa } from './minimapa';
import { alza, CLARO, crearMundo, LIMITE } from './mundo';
import Pueblo from './Pueblo.svelte';
import { aIso, deIso } from './suelo';
import { PASEO, TROTE } from './andar';
import { Escena, type Vista } from './escena';
import urlAtlas from './atlas.png?url';

const mundo = crearMundo();
const { mapa } = mundo;
// La muestra guarda aparte: no toca la partida del juego.
const real = almacenDelNavegador();
const almacen = real && { getItem: (k: string) => real.getItem(`pixel.${k}`), setItem: (k: string, v: string) => real.setItem(`pixel.${k}`, v) };
const sesion = crearSesion({ mapa, inicio: mapa.ancla('inicio').tile, almacen, caminar: (c) => caminarA(c) });
const yo = new Caminante(mapa, sesion.casillaInicial);
yo.rumbo = Math.PI / 4;
const escena = new Escena(mundo, yo);
const mini = new Minimapa(mapa);

const lienzo = document.querySelector<HTMLCanvasElement>('#pixel')!;
const ctx = lienzo.getContext('2d', { alpha: false })!;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const vista: Vista = { u: 0, v: 0, w: 1, h: 1 };
/** Píxeles de pantalla por píxel del arte: siempre entero. */
let escala = 1;
let ajuste = 0;
let dpr = 1;
const mirar = { u: 0, v: 0 };

function ajustar() {
	dpr = window.devicePixelRatio || 1;
	const W = Math.max(1, Math.round(window.innerWidth * dpr));
	const H = Math.max(1, Math.round(window.innerHeight * dpr));
	// En celular caben unas nueve casillas de ancho; en computadora, unas veinte.
	const base = Math.max(1, Math.round(Math.min(W, H) / (W < H ? 218 : 285)));
	escala = Math.max(1, Math.min(base + 3, base + ajuste));
	ajuste = escala - base;
	vista.w = Math.ceil(W / escala);
	vista.h = Math.ceil(H / escala);
	lienzo.width = vista.w;
	lienzo.height = vista.h;
	lienzo.style.width = `${(vista.w * escala) / dpr}px`;
	lienzo.style.height = `${(vista.h * escala) / dpr}px`;
}
const zoom = (d: number) => {
	ajuste += d;
	ajustar();
};
ajustar();
addEventListener('resize', ajustar);

const objetivo = () => {
	const p = aIso(yo.x, yo.y);
	// Con la tarjeta abierta, el personaje queda más arriba para que no lo tape.
	const { ancla, cerca, panel } = sesion.estado;
	const sube = cerca ? vista.h * 0.18 : ancla || panel === 'duelo' ? vista.h * 0.12 : 0;
	const a = aIso(LIMITE[0], LIMITE[3]);
	const b = aIso(LIMITE[2], LIMITE[1]);
	return { u: Math.max(a.u, Math.min(b.u, p.u + mirar.u)), v: p.v - 15 - alza(yo.x, yo.y) + mirar.v + sube };
};
Object.assign(vista, objetivo());

function caminarA(c: Casilla) {
	if (!sesion.puedeCaminar()) return;
	if (sesion.estado.cerca) sesion.mostrarCerca(false);
	mirar.u = 0;
	mirar.v = 0;
	const [x0, y0, x1, y1] = LIMITE;
	// Cerca va paseando; si queda lejos, trota.
	AJUSTES.velocidadMax = Math.hypot(c[0] - yo.x, c[1] - yo.y) > 7 ? TROTE : PASEO;
	yo.irA([Math.max(x0, Math.min(x1, c[0])), Math.max(y0, Math.min(y1, c[1]))]);
}
const enMundo = (cx: number, cy: number) => ({ u: (cx * dpr) / escala + Math.round(vista.u - vista.w / 2), v: (cy * dpr) / escala + Math.round(vista.v - vista.h / 2) });

// --- Toque, ratón, arrastre y pellizco -------------------------------------------------------
const dedos = new Map<number, { x: number; y: number; x0: number; y0: number }>();
let arrastro = false;
let pellizco = 0;
// La app que muestra la página puede quedarse con el arrastre: aquí se reclama para el juego.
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
		if (d > pellizco * 1.3 || d < pellizco / 1.3) {
			zoom(d > pellizco ? 1 : -1);
			pellizco = d;
		}
		return;
	}
	if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10) arrastro = true;
	if (arrastro) {
		const k = dpr / escala;
		mirar.u -= dx * k;
		mirar.v -= dy * k;
		vista.u -= dx * k;
		vista.v -= dy * k;
	}
});
const soltar = (ev: PointerEvent) => {
	const p = dedos.get(ev.pointerId);
	dedos.delete(ev.pointerId);
	if (!p || arrastro || ev.type === 'pointercancel') return;
	const m = enMundo(ev.clientX, ev.clientY);
	const ancla = escena.tocado(m.u, m.v);
	if (ancla) return caminarA(mapa.ancla(ancla).tile);
	const w = deIso(m.u, m.v);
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
// Teclado: las flechas y WASD van en la dirección que se ve en pantalla.
const teclas = new Set<string>();
const DIR: Record<string, [number, number]> = { arrowup: [-1, -1], w: [-1, -1], arrowdown: [1, 1], s: [1, 1], arrowleft: [-1, 1], a: [-1, 1], arrowright: [1, -1], d: [1, -1] };
addEventListener('keydown', (ev: KeyboardEvent) => {
	const k = ev.key.toLowerCase();
	if (!DIR[k]) return;
	ev.preventDefault();
	teclas.add(k);
});
addEventListener('keyup', (ev: KeyboardEvent) => teclas.delete(ev.key.toLowerCase()));
addEventListener('blur', () => teclas.clear());
function conTeclas() {
	if (!teclas.size) return;
	let dx = 0;
	let dy = 0;
	for (const k of teclas) {
		dx += DIR[k][0];
		dy += DIR[k][1];
	}
	if (!dx && !dy) return;
	const [x, y] = yo.casilla;
	const p: Casilla = [x + Math.sign(dx), y + Math.sign(dy)];
	if (yo.destino && yo.ruta.length > 1) return;
	for (const c of [p, [x + Math.sign(dx), y], [x, y + Math.sign(dy)]] as Casilla[]) {
		if ((c[0] !== x || c[1] !== y) && !mapa.bloqueada(c[0], c[1])) {
			// Un paso más largo si hay sitio, para que no frene en cada casilla.
			const l: Casilla = [c[0] * 2 - x, c[1] * 2 - y];
			caminarA(mapa.bloqueada(l[0], l[1]) ? c : l);
			return;
		}
	}
}

// --- Bucle ------------------------------------------------------------------------------------
const medidas = { primerCuadro: 0, piezas: 0, sueloCompleto: 0, cuadros: 0 };
let antes = performance.now();
let t = 0;
let peleaba = false;
function cuadro(ahora: number) {
	const dt = Math.min(0.25, Math.max(0, (ahora - antes) / 1000));
	antes = ahora;
	t += dt;
	conTeclas();
	for (let r = dt; r > 1e-6; r -= 1 / 60) yo.avanzar(Math.min(1 / 60, r));
	if (yo.estado === 'caminando' && !dedos.size) {
		mirar.u *= 0.9;
		mirar.v *= 0.9;
	}
	const o = objetivo();
	if (!dedos.size) {
		const k = 1 - Math.exp(-dt * 9);
		vista.u += (o.u - vista.u) * k;
		vista.v += (o.v - vista.v) * k;
	}
	const p = sesion.estado.partida;
	const senales = LUGARES.filter((id) => id !== sesion.estado.ancla && !agotada(p, id) && (opciones(p, id).length > 0 || id === 'mesa_molino') && !p.combate);
	// El entrenamiento es en el claro, con la piedra enfrente.
	if (p.combate && !peleaba) yo.irA([...CLARO]);
	peleaba = p.combate;
	const hechos = escena.suelo.hechos;
	escena.dibujar(ctx, vista, t, dt, p, senales, reducido.matches, medidas.cuadros === 0 ? 40 : 9);
	mini.dibujar(yo, vista, senales.map((id) => escena.lugar(id)), t);
	medidas.cuadros++;
	if (!medidas.primerCuadro) medidas.primerCuadro = performance.now();
	if (!medidas.sueloCompleto && hechos === escena.suelo.hechos && medidas.cuadros > 1) medidas.sueloCompleto = performance.now();
	sesion.cuadro(yo, true);
	requestAnimationFrame(cuadro);
}
requestAnimationFrame(cuadro);
const irEnMini = (u: number, v: number) => {
	const p = deMini(u, v);
	if (p.x >= LIMITE[0] && p.y >= LIMITE[1] && p.x <= LIMITE[2] + 1 && p.y <= LIMITE[3] + 1) caminarA([Math.floor(p.x), Math.floor(p.y)]);
};
mount(Pueblo, { target: document.querySelector<HTMLElement>('#encima')!, props: { sesion, zoom, mini, irEnMini } });

const im = new Image();
im.onload = () => {
	escena.usarAtlas(im);
	medidas.piezas = performance.now();
};
im.src = urlAtlas;

// Para las pruebas en navegador.
(window as unknown as { muestra: unknown }).muestra = {
	mapa,
	yo,
	vista,
	medidas,
	sesion,
	vecinos: escena.vecinos,
	get escala() {
		return escala;
	},
	pantallaDe(x: number, y: number) {
		const q = aIso(x + 0.5, y + 0.5);
		return { x: ((q.u - Math.round(vista.u - vista.w / 2)) * escala) / dpr, y: ((q.v - Math.round(vista.v - vista.h / 2)) * escala) / dpr };
	},
	caminarA
};
document.documentElement.dataset.listo = '1';
