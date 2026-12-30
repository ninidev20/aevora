// El pueblo del molino en 3D: une el núcleo de siempre (mapa, rutas, movimiento, partida, guardado)
// con la escena y la interfaz. Primero se ve y se camina; lo demás llega sin detener el juego.
import { mount } from 'svelte';
import { AJUSTES, Caminante } from '../nucleo/movimiento';
import { casillaLibreCercana } from '../nucleo/rutas';
import type { Casilla } from '../nucleo/mapa';
import { LUGARES, opciones } from '../nucleo/partida';
import { agotada } from '../juego/adornos';
import { crearSesion } from '../juego/sesion';
import { almacenDelNavegador } from '../nucleo/guardado';
import { manadaPara, type Pelea } from '../nucleo/pelea';
import { crearCampo } from './campo';
import { crearCombate } from './combate';
import { crearEscena, type Figura } from './escena.js';
import { deMini, Minimapa } from './minimapa';
import { crearMundo } from './mundo.js';
import Pueblo from './Pueblo.svelte';
import { despertar, silenciar } from './sonido';
import { enClaro, enPrado, zonaDe } from './claro';
import { crearPasos } from './pasos';
import { altura, ANCLAS, H, W, type Sitio } from './trazado';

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
// Una partida guardada en medio del entrenamiento de antes sigue desde el sendero, sin perder nada.
if (sesion.estado.partida.combate) {
	sesion.actuar('Retirarse');
	sesion.cerrar();
}
const yo = new Caminante(mapa, sesion.casillaInicial);
yo.rumbo = -Math.PI / 2;
const escena = crearEscena(lienzo, mundo);
const mini = new Minimapa(mundo.textura, mundo.pueblo.cosas);
const reducido = matchMedia('(prefers-reduced-motion: reduce)');

// --- Traje y hora: preferencias sueltas -----------------------------------------------------------
const gustos = { traje: 0, ocaso: false, mudo: false };
try {
	const g = JSON.parse(almacen?.getItem('aevora.gustos') ?? '{}');
	if ([0, 1, 2].includes(g.traje)) gustos.traje = g.traje;
	gustos.ocaso = g.ocaso === true;
	gustos.mudo = g.mudo === true;
} catch {
	/* se queda lo de siempre */
}
function aplicarGustos() {
	escena.viajero.vestir(gustos.traje);
	escena.iluminar(gustos.ocaso);
	silenciar(gustos.mudo);
	try {
		almacen?.setItem('aevora.gustos', JSON.stringify(gustos));
	} catch {
		/* sin guardar */
	}
}
aplicarGustos();
const vestir = (v: number) => ((gustos.traje = v), aplicarGustos());
const callar = () => ((gustos.mudo = !gustos.mudo), aplicarGustos(), despertar(), gustos.mudo);
const cambiarHora = () => ((gustos.ocaso = !gustos.ocaso), aplicarGustos(), gustos.ocaso);

// --- Las peleas: la piedra en el sendero y la manada en el campo de flores ----------------------------
const campos = { arco: crearCampo(mapa, 'arco'), flores: crearCampo(mapa, 'flores') };
const piedra = escena.vecinos.find((v) => v.id === 'piedra')!;
/** Por dónde se entra a cada campo. */
const ENTRADA: Record<Sitio, [number, number]> = { arco: [38, 12], flores: [117, 26] };
const SALIDA: Record<Sitio, [number, number]> = { arco: ANCLAS.arco_pueblo, flores: [118, 24] };
/** Dónde espera cada una de la manada. */
const PUESTOS: [number, number][] = [[116, 30], [118, 30], [117, 32], [115, 32], [119, 32], [114, 30], [118, 33], [116, 33]];
const COMPANEROS = ['Suri', 'Tavo', 'Ilén', 'Bruna', 'Neo'];
const libreEn = (c: Pelea['seres'][number]) => (mapa.bloqueada(c.x, c.y) ? casillaLibreCercana(mapa, c.x, c.y) : ([c.x, c.y] as const));
const figuras = (p: Pelea): Record<string, Figura> =>
	Object.fromEntries(
		p.seres.map((s, i) => {
			if (s.id === 'yo') return [s.id, { figura: escena.viajero.figura, cuerpo: escena.viajero, x: yo.x, y: yo.y, h: altura(yo.x, yo.y) }];
			if (s.bando === 0) {
				// Los demás personajes llegan detrás de ti, cada uno con otro traje.
				const cuerpo = escena.companero(i, (gustos.traje + i) % 3);
				const [x, y] = [yo.x + (i % 2 ? -0.8 : 0.8), yo.y - 0.9 * Math.ceil(i / 2)];
				return [s.id, { figura: cuerpo.figura, cuerpo, x, y, h: altura(x, y) }];
			}
			const v = escena.criaturaDe(s.id);
			return [s.id, { figura: v.figura, x: v.x, y: v.y, h: altura(v.x, v.y) }];
		})
	);
const combate = crearCombate({
	escena: Object.create(escena.pelea, { abrir: { value: (c: unknown, p: Pelea, aviso: (a: Record<string, unknown>) => void) => escena.pelea.abrir(c, p, aviso, figuras(p)) } }),
	almacen,
	pantalla: (x, y, alto) => pantallaDe(x, y, alto),
	sobre: (id) => {
		const a = escena.pelea.actores[id];
		return a ? pantallaDe(a.x, a.y, a.h - altura(a.x, a.y) + a.alto + 0.35) : null;
	},
	alComer: () => sesion.anotar((p) => void p.pan--),
	alGanar: (c) => {
		if (c.sitio !== 'arco') return;
		sesion.anotar((p) => {
			p.victorias++;
			if (!p.diario.includes('duelo')) p.diario.push('duelo');
		});
	},
	alCerrar: (p) => {
		// Quien quedó sobre una peña baja a la casilla libre más cercana.
		for (const s of p.seres) {
			const [x, y] = libreEn(s) ?? SALIDA[enPelea.sitio];
			const v = s.id === 'yo' ? yo : s.bando === 1 ? escena.criaturaDe(s.id) : null;
			if (v) [v.x, v.y] = [x + 0.5, y + 0.5];
			if (v && v !== yo) (v as { espera: number }).espera = 4;
		}
		yo.detener();
		ajustar();
	}
});
/** Empieza donde cada quien está y camina a su puesto: nadie salta de un lado a otro. */
let entrando = false;
const enPelea: { sitio: Sitio; personas: number } = { sitio: 'arco', personas: 1 };
function pelear(sitio: Sitio = enPelea.sitio, personas = sitio === enPelea.sitio ? enPelea.personas : 1) {
	if (combate.vista || entrando) return;
	despertar();
	Object.assign(enPelea, { sitio, personas });
	if (sesion.estado.cerca) sesion.mostrarCerca(false);
	paneo.x = paneo.y = 0;
	AJUSTES.velocidadMax = 4.4;
	entrando = true;
	yo.irA(ENTRADA[sitio]);
}
function entrar() {
	entrando = false;
	const { sitio, personas } = enPelea;
	const campo = campos[sitio];
	const c = yo.casilla;
	if (campo.nivel(...c) === null) return;
	const libres = campo.casillas.filter((q) => campo.nivel(...q) === 0);
	const tomadas = new Set<string>();
	/** La casilla libre más cercana a un punto, sin repetir, y a `lejos` de quien entra. */
	const tomar = (q: readonly [number, number], lejos = 0) => {
		const d = (m: readonly [number, number]) => Math.hypot(m[0] - q[0], m[1] - q[1]);
		const m = libres.filter((k) => !tomadas.has(String(k)) && Math.hypot(k[0] - c[0], k[1] - c[1]) >= lejos).sort((a, b) => d(a) - d(b))[0];
		tomadas.add(String(m));
		return m as [number, number];
	};
	const grupo = Array.from({ length: personas }, (_, i) => ({ id: i ? `yo-${i + 1}` : 'yo', nombre: i ? COMPANEROS[i - 1] : 'Tú', en: tomar(i ? [c[0] + (i % 2 ? -2 : 2) * Math.ceil(i / 2), c[1]] : c) }));
	const rivales = sitio === 'arco' ? [{ clase: 'piedra' as const, en: tomar([Math.floor(piedra.x), Math.floor(piedra.y)], 3) }] : manadaPara(personas).map((clase, i) => ({ clase, en: tomar(PUESTOS[i], 3) }));
	const { pan, victorias } = sesion.estado.partida;
	yo.detener();
	yo.rapidez = 0;
	combate.abrir({ campo, grupo, rivales, pan, victorias });
	ajustar();
}

// --- Practicar pasos en el claro de las runas ------------------------------------------------------------
const pasos = crearPasos({
	bloqueada: (x, y) => mapa.bloqueada(x, y) || !enClaro(x, y),
	yo: () => yo.casilla,
	quieto: () => yo.estado === 'reposo',
	mover: (c) => {
		AJUSTES.velocidadMax = 4.4;
		paneo.x = paneo.y = 0;
		yo.irA(c);
	},
	marcar: (l) => escena.marcarPasos(l)
});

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
	// Peleando entra todo el campo de lado a lado.
	mitad = combate.vista ? Math.max(6.4, (7.6 * ancho) / alto) * [1.3, 1.15, 1, 0.85, 0.7][nivelZoom] : Math.min(11.4, (11 * ancho) / alto) * ZOOMS[nivelZoom];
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
	if (combate.vista) {
		// Entre el centro del campo y donde está la acción, por encima de los botones.
		const { foco } = escena.pelea.camara;
		const { centro, suelo } = campos[enPelea.sitio];
		const abajo = encima.querySelector<HTMLElement>('.mando')?.offsetHeight ?? 0;
		const k = Math.max(0, Math.min(0.5, (abajo - 76) / innerHeight)) * tope * FONDO;
		const [x, y] = foco ? [centro[0] + (foco[0] - centro[0]) * 0.8, centro[1] + (foco[1] - centro[1]) * 0.8] : centro;
		return { x: x + paneo.x + S * k, y: y + paneo.y + C * k, h: suelo + 0.9 };
	}
	// Con una tarjeta abierta, quien juega queda en el centro de lo que se ve libre.
	const tarjeta = encima.querySelector<HTMLElement>('.abajo')?.offsetHeight ?? 0;
	const k = Math.max(0, Math.min(0.45, (tarjeta - 110) / innerHeight)) * tope * FONDO;
	return { x: Math.max(4, Math.min(W - 4, yo.x + paneo.x)) + S * k, y: Math.max(2, Math.min(H - 2, yo.y + paneo.y)) + C * k, h: altura(yo.x, yo.y) + 1.2 };
}
Object.assign(vista, objetivo());

function caminarA(c: Casilla) {
	if (!sesion.puedeCaminar() || combate.vista) return;
	pasos.salir();
	entrando = false;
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
	if (combate.vista) {
		// Tocar el cuerpo de alguien vale por su casilla; si hay dos encimados, el de más cerca del dedo.
		const cuerpo = combate.vista.p.seres
			.filter((s) => s.bando === 1 && s.vida > 0)
			.map((s) => ({ s, q: escena.enPantalla(s.x + 0.5, s.y + 0.5, escena.pelea.actores[s.id].alto * 0.5) }))
			.map(({ s, q }) => ({ s, dx: Math.abs(q.x - nx) * mitad, dy: Math.abs(q.y - ny) * tope, alto: escena.pelea.actores[s.id].alto }))
			.filter((q) => q.dx < q.alto * 0.42 && q.dy < q.alto * 0.52)
			.sort((a, b) => a.dx + a.dy - b.dx - b.dy)[0]?.s;
		const w = escena.tocar(nx, ny);
		const [x, y] = cuerpo ? [cuerpo.x, cuerpo.y] : [Math.floor(w.x), Math.floor(w.y)];
		if (combate.tocar(x, y)) dispatchEvent(new CustomEvent('ficha', { detail: combate.vista?.p.seres.find((s) => s.bando === 1 && s.x === x && s.y === y)?.id ?? 'piedra' }));
		return;
	}
	if (pasos.vista.turno) {
		const w = escena.tocar(nx, ny);
		pasos.tocar(Math.floor(w.x), Math.floor(w.y));
		return;
	}
	// ¿Se tocó a un vecino?
	for (const v of escena.vecinos) {
		const q = escena.enPantalla(v.x, v.y, 1);
		if (Math.abs(q.x - nx) * mitad < 0.95 && Math.abs(q.y - ny) * tope < 1.15) {
			if (v.id === 'nela' || v.id === 'galo') return caminarA(ANCLAS[v.id]);
			if (v.id === 'piedra') return caminarA(ANCLAS.arco_pueblo);
			if (/^(tortuga|polilla)/.test(v.id)) return caminarA(ENTRADA.flores);
			break;
		}
	}
	const w = escena.tocar(nx, ny);
	caminarA([Math.floor(w.x), Math.floor(w.y)]);
};
lienzo.addEventListener('pointermove', (ev) => {
	if (!combate.vista || ev.pointerType !== 'mouse' || ev.buttons) return;
	const { nx, ny } = deToque(ev.clientX, ev.clientY);
	const w = escena.tocar(nx, ny);
	combate.senalar(Math.floor(w.x), Math.floor(w.y));
});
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
/** Peleando: por posición de tecla, un paso por casilla (W arriba, S abajo, A y D a los lados). */
const PASO: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
function teclaDePelea(ev: KeyboardEvent) {
	const v = combate.vista;
	// Con una ficha abierta, o con un botón elegido con Tab, el teclado es de la interfaz.
	if (!v || v.fin || ev.ctrlKey || ev.metaKey || ev.altKey || encima.querySelector('[role=dialog]')) return false;
	if (ev.code === 'Space' && document.activeElement?.matches('button:focus-visible')) return false;
	const n = /^(?:Digit|Numpad)([1-6])$/.exec(ev.code);
	if (PASO[ev.code]) combate.paso(...PASO[ev.code]);
	else if (n) combate.elegir(v.orden[Number(n[1]) - 1]);
	else if (ev.code === 'KeyQ') combate.ordenar({ t: 'cubrirse' });
	else if (ev.code === 'KeyE') combate.ordenar({ t: 'pan' });
	else if (ev.code === 'KeyR') combate.ordenar({ t: 'pocion' });
	else if (ev.code === 'KeyF') dispatchEvent(new CustomEvent('ficha', { detail: v.blanco ?? combate.cercano() }));
	else if (ev.code === 'Tab' && v.previas.length > 1) combate.apuntarA();
	else if (ev.code === 'Space') v.hab ? combate.elegir(v.hab) : v.girando ? combate.quedar(null) : combate.girar();
	else return false;
	ev.preventDefault();
	return true;
}
addEventListener('keydown', (ev: KeyboardEvent) => {
	if (combate.vista) return void teclaDePelea(ev);
	if (pasos.vista.turno && PASO[ev.code]) {
		const [x, y] = yo.casilla;
		pasos.tocar(x + PASO[ev.code][0], y + PASO[ev.code][1]);
		return void ev.preventDefault();
	}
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
/** Para fotografiar un instante en las pruebas. */
const pausa = { quieto: false };
function cuadro(ahora: number) {
	requestAnimationFrame(cuadro);
	if (pausa.quieto) return void (antes = ahora);
	const moviendo = yo.estado === 'caminando' || dedos.size > 0 || !!combate.vista;
	// Quieto basta con 30 cuadros por segundo: menos calor y más batería.
	if (medidas.completo && !moviendo && ahora - antes < 30) return;
	const dt = Math.min(0.1, Math.max(0, (ahora - antes) / 1000));
	antes = ahora;
	t += dt;
	const ini = performance.now();
	if (!combate.vista && !pasos.vista.turno) conTeclas();
	if (entrando && yo.estado === 'reposo') entrar();
	combate.cuadro(dt);
	escena.pelea.reducir(reducido.matches);
	if (!combate.vista) for (let r = dt; r > 1e-6; r -= 1 / 60) yo.avanzar(Math.min(1 / 60, r));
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
	const senales = combate.vista ? [] : LUGARES.filter((id) => id !== sesion.estado.ancla && !agotada(p, id) && (opciones(p, id).length > 0 || id === 'mesa_molino')).map((id) => {
		const v = escena.vecinos.find((q) => q.id === id);
		const [x, y] = ANCLAS[id];
		return v ? { x: v.x, y: v.y, alto: ALTOS[id] } : { x: x + 0.5, y: y + 0.5, alto: 0.95 };
	});
	escena.cuadro(reducido.matches ? Math.min(dt, 0.004) : dt, yo, p, senales);
	const zona = zonaDe(yo.x);
	pasos.cuadro(zona, enClaro(...yo.casilla) && yo.estado === 'reposo', enPrado(...yo.casilla) && yo.estado === 'reposo' && !entrando);
	mini.dibujar(zona, yo, vista, { w: mitad, h: tope }, senales, t);
	sesion.cuadro(yo, !combate.vista);
	medidas.cuadros++;
	medidas.ms += (performance.now() - ini - medidas.ms) * 0.05;
	if (!medidas.primerCuadro) medidas.primerCuadro = performance.now();
	if (!medidas.completo && escena.listos) medidas.completo = performance.now();
}
const irEnMini = (u: number, v: number) => {
	const p = deMini(zonaDe(yo.x), u, v);
	if (p.x >= 0 && p.y >= 0 && p.x < W && p.y < H) caminarA([Math.floor(p.x), Math.floor(p.y)]);
};
function pantallaDe(x: number, y: number, h = 0) {
	const q = escena.enPantalla(x, y, h);
	const r = lienzo.getBoundingClientRect();
	return { x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height };
}
cuadro(performance.now());
mount(Pueblo, { target: encima, props: { sesion, zoom, mini, irEnMini, vestir, cambiarHora, callar, combate, pelear, pasos, gustos: { ...gustos }, ir: (c: Casilla) => caminarA(c) } });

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
	pantallaDe,
	pausa,
	pasos,
	combate,
	campos,
	get campo() {
		return campos[enPelea.sitio];
	},
	pelear,
	caminarA
};
document.documentElement.dataset.listo = '1';
