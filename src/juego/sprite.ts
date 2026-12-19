// El Viajero animado: elige una de las ocho vistas de Kinetra según la dirección en pantalla y
// acompasa los pasos con la distancia recorrida, así los pies no patinan. Solo lee al caminante;
// no cambia su movimiento. La hoja (unos 160 KiB) se carga después de que ya se puede jugar; hasta
// entonces, y si falla, se sigue dibujando el caminante provisional.
import datos from './viajero.json';
import { aIso } from './iso';

export type Andar = 'quieto' | 'caminar' | 'correr';
export const VISTAS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
export type Vista = (typeof VISTAS)[number];

export const AJUSTES_SPRITE = {
	/** Alto de la figura en pantalla (de los pies a la coronilla) con zoom 1, en px. */
	altoEnPantalla: 62,
	/** Casillas por segundo desde las que trota (ciclo «correr» de Kinetra). */
	correrDesde: 1.9,
	/** Casillas por segundo por debajo de las cuales vuelve a caminar. */
	caminarHasta: 1.5,
	/** Segundos de fundido al empezar a andar o al quedarse quieto. */
	fundido: 0.14,
	/** Radianes de margen antes de cambiar de vista (evita parpadeo en el borde). */
	margenVista: 0.1
};

interface DatosHoja {
	celda: [number, number];
	ancla: [number, number];
	escalaKinetra: number;
	altoFigura: number;
	estados: Record<Andar, { ms: number; direcciones: Record<Vista, { fila: number; avance: [number, number] }> }>;
}
export const HOJA = datos as unknown as DatosHoja;

/** Píxeles de pantalla (zoom 1) por píxel de la celda de Kinetra. */
export const escalaFigura = () => AJUSTES_SPRITE.altoEnPantalla / HOJA.altoFigura;

/** Ángulo en pantalla hacia el que avanza cada vista de Kinetra. */
const ANGULO = Object.fromEntries(
	VISTAS.map((v) => {
		const [x, y] = HOJA.estados.caminar.direcciones[v].avance;
		return [v, Math.atan2(y, x)];
	})
) as Record<Vista, number>;

const distanciaAngular = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Ángulo en pantalla de un rumbo del mundo (proyección isométrica 2:1). */
export function anguloEnPantalla(rumbo: number): number {
	const p = aIso(Math.cos(rumbo), Math.sin(rumbo));
	return Math.atan2(p.y, p.x);
}

/** La vista más cercana a la dirección en pantalla; conserva la anterior si casi empatan. */
export function vistaPara(rumbo: number, previa?: Vista): Vista {
	const a = anguloEnPantalla(rumbo);
	let mejor: Vista = VISTAS[0];
	for (const v of VISTAS) if (distanciaAngular(a, ANGULO[v]) < distanciaAngular(a, ANGULO[mejor])) mejor = v;
	if (previa && distanciaAngular(a, ANGULO[previa]) <= distanciaAngular(a, ANGULO[mejor]) + AJUSTES_SPRITE.margenVista) return previa;
	return mejor;
}

/** Avance de un fotograma, en píxeles de pantalla con zoom 1. */
export function avancePorFotograma(andar: Andar, vista: Vista): number {
	const [x, y] = HOJA.estados[andar].direcciones[vista].avance;
	return Math.hypot(x, y) * escalaFigura();
}

export interface Pose {
	andar: Andar;
	vista: Vista;
	fotograma: number;
}

/** Lo que el andador lee del caminante. */
export interface Cuerpo {
	x: number;
	y: number;
	rapidez: number;
	rumbo: number;
	estado: 'reposo' | 'caminando';
}

export class Andador {
	andar: Andar = 'quieto';
	vista: Vista;
	/** Fase del ciclo de pasos, en fotogramas (crece con la distancia, no con el tiempo). */
	fase = 0;
	/** Reloj del reposo, en segundos. */
	reposo = 0;
	/** Pose que se desvanece al cambiar entre reposo y marcha. */
	saliente: { pose: Pose; resta: number } | null = null;
	private x: number;
	private y: number;
	private tiempo: number | null = null;

	constructor(c: Cuerpo) {
		this.x = c.x;
		this.y = c.y;
		this.vista = vistaPara(c.rumbo);
	}

	get pose(): Pose {
		if (this.andar === 'quieto') {
			const ms = HOJA.estados.quieto.ms;
			return { andar: 'quieto', vista: this.vista, fotograma: Math.floor((this.reposo * 1000) / ms) % 8 };
		}
		return { andar: this.andar, vista: this.vista, fotograma: ((Math.floor(this.fase) % 8) + 8) % 8 };
	}

	/** Avanza la animación hasta el instante `tiempo` (segundos) con la posición actual. */
	actualizar(c: Cuerpo, tiempo: number): Pose {
		const dt = this.tiempo === null ? 0 : Math.max(0, Math.min(0.25, tiempo - this.tiempo));
		this.tiempo = tiempo;
		const movido = aIso(c.x - this.x, c.y - this.y);
		const distancia = Math.hypot(movido.x, movido.y); // px de pantalla con zoom 1
		this.x = c.x;
		this.y = c.y;
		if (this.saliente) {
			this.saliente.resta -= dt;
			if (this.saliente.resta <= 0) this.saliente = null;
		}

		const anda = c.estado === 'caminando' && (c.rapidez > 0.05 || distancia > 1e-4);
		if (!anda) {
			if (this.andar !== 'quieto') {
				this.desvanecer();
				this.andar = 'quieto';
				this.reposo = 0;
			} else this.reposo += dt;
			return this.pose;
		}

		this.vista = vistaPara(c.rumbo, this.vista);
		if (this.andar === 'quieto') {
			this.desvanecer();
			this.andar = 'caminar';
			// Arranca con el primer pie ya apoyado.
			this.fase = 0;
		} else if (this.andar === 'caminar' && c.rapidez > AJUSTES_SPRITE.correrDesde) this.andar = 'correr';
		else if (this.andar === 'correr' && c.rapidez < AJUSTES_SPRITE.caminarHasta) this.andar = 'caminar';
		// Los dos ciclos de Kinetra empiezan con el mismo pie: cambiar de paso conserva la fase.
		this.fase += distancia / avancePorFotograma(this.andar, this.vista);
		return this.pose;
	}

	private desvanecer(): void {
		this.saliente = { pose: this.pose, resta: AJUSTES_SPRITE.fundido };
	}
}

// --- Carga de la hoja (en segundo plano) ------------------------------------------------------
type Hoja = CanvasImageSource & { width: number; height: number };
let hoja: Hoja | null = null;
let carga: 'nada' | 'esperando' | 'lista' | 'fallo' = 'nada';

export const hojaLista = () => hoja;
export const estadoCarga = () => carga;

/** Para pruebas o para inyectar una hoja ya cargada. */
export function usarHoja(img: Hoja | null): void {
	hoja = img;
	carga = img ? 'lista' : 'nada';
}

/** Pide la hoja cuando el navegador esté libre. Si falla, se queda el caminante provisional. */
export function cargarHojaDespues(url: string): void {
	if (carga !== 'nada' || typeof Image === 'undefined') return;
	carga = 'esperando';
	const empezar = () => {
		const img = new Image();
		img.decoding = 'async';
		img.src = url;
		img.decode().then(
			() => usarHoja(img),
			() => (carga = 'fallo')
		);
	};
	const ocio = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
	if (ocio) ocio(empezar, { timeout: 600 });
	else setTimeout(empezar, 50);
}

/** Dibuja una pose con los pies en (x, y) de pantalla. */
export function dibujarPose(ctx: CanvasRenderingContext2D, img: Hoja, pose: Pose, x: number, y: number, zoom: number, alfa = 1): void {
	const [cw, ch] = HOJA.celda;
	const fila = HOJA.estados[pose.andar].direcciones[pose.vista].fila;
	const s = (escalaFigura() / HOJA.escalaKinetra) * zoom;
	const previo = ctx.globalAlpha;
	ctx.globalAlpha = previo * alfa;
	ctx.drawImage(img, pose.fotograma * cw, fila * ch, cw, ch, x - HOJA.ancla[0] * s, y - HOJA.ancla[1] * s, cw * s, ch * s);
	ctx.globalAlpha = previo;
}
