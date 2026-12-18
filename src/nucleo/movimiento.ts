// El caminante: un personaje que sigue una ruta ya validada. Su posición siempre está sobre la
// polilínea suavizada (que respeta el radio del cuerpo), así que no puede entrar en agua, roca ni
// casas, ni siquiera por inercia. La sensación viene de la rapidez: acelera al arrancar, frena antes
// de llegar y afloja en las curvas según lo cerrado del giro. El rumbo gira suave y se lee en ocho
// orientaciones.
import type { Casilla, Mapa } from './mapa';
import { buscarRuta, casillaLibreCercana, suavizar, type Punto } from './rutas';

export const AJUSTES = {
	/** Casillas por segundo al caminar. */
	velocidadMax: 3.4,
	/** Casillas por segundo² al arrancar. */
	aceleracion: 16,
	/** Casillas por segundo² al frenar (para llegar justo, sin pasarse). */
	frenada: 20,
	/** Radianes por segundo que gira el rumbo. */
	giro: 14,
	/** Rapidez mínima (fracción) para doblar un ángulo de 180°. */
	curvaMin: 0.18
};

/** Las ocho orientaciones, en el orden de los ángulos de pantalla: E, SE, S, SO, O, NO, N, NE. */
export const ORIENTACIONES = ['e', 'se', 's', 'so', 'o', 'no', 'n', 'ne'] as const;
export type Orientacion = (typeof ORIENTACIONES)[number];

export type Estado = 'reposo' | 'caminando';

const normalizar = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Cuánta rapidez se permite al pasar por un vértice según el ángulo entre los dos tramos. */
export function rapidezEnCurva(entrada: Punto, salida: Punto): number {
	const la = Math.hypot(entrada.x, entrada.y);
	const lb = Math.hypot(salida.x, salida.y);
	if (la === 0 || lb === 0) return AJUSTES.velocidadMax;
	const cos = (entrada.x * salida.x + entrada.y * salida.y) / (la * lb);
	const angulo = Math.acos(Math.max(-1, Math.min(1, cos)));
	if (angulo < 0.18) return AJUSTES.velocidadMax;
	const t = Math.min(1, angulo / Math.PI);
	return AJUSTES.velocidadMax * (1 - t * (1 - AJUSTES.curvaMin));
}

export class Caminante {
	x: number;
	y: number;
	/** Rapidez escalar actual (casillas/s). */
	rapidez = 0;
	/** Rumbo en el mundo (radianes, 0 = este, π/2 = sur). */
	rumbo = Math.PI / 2;
	/** Ruta pendiente: el primer punto es el próximo vértice. */
	ruta: Punto[] = [];
	destino: Casilla | null = null;
	/** Distancia recorrida en total (para el balanceo al caminar). */
	recorrido = 0;

	constructor(
		private readonly mapa: Mapa,
		inicio: Casilla
	) {
		this.x = inicio[0] + 0.5;
		this.y = inicio[1] + 0.5;
	}

	get estado(): Estado {
		return this.ruta.length > 0 || this.rapidez > 0.01 ? 'caminando' : 'reposo';
	}

	get casilla(): Casilla {
		return [Math.floor(this.x), Math.floor(this.y)];
	}

	/**
	 * Pide caminar hasta una casilla. Si está bloqueada, va a la libre más cercana.
	 * Devuelve la casilla destino real, o null si no hay camino.
	 */
	irA(objetivo: Casilla): Casilla | null {
		let meta: Casilla | null = objetivo;
		if (this.mapa.bloqueada(objetivo[0], objetivo[1])) meta = casillaLibreCercana(this.mapa, objetivo[0], objetivo[1]);
		if (!meta) return null;
		const casillas = buscarRuta(this.mapa, this.casilla, meta);
		if (!casillas) return null;
		const puntos = suavizar(this.mapa, { x: this.x, y: this.y }, casillas);
		// El primer punto es la posición actual: la ruta pendiente empieza en el siguiente.
		this.ruta = puntos.slice(1);
		this.destino = meta;
		return meta;
	}

	detener(): void {
		this.ruta = [];
		this.destino = null;
	}

	/** Avanza la simulación dt segundos. */
	avanzar(dt: number): void {
		if (this.ruta.length === 0) {
			this.rapidez = Math.max(0, this.rapidez - AJUSTES.frenada * dt);
			if (this.rapidez === 0) this.destino = null;
			return;
		}
		// Rapidez deseada: lo que permite frenar a tiempo en el próximo vértice y en la meta.
		let limite = AJUSTES.velocidadMax;
		let acumulado = 0;
		let previo: Punto = { x: this.x, y: this.y };
		for (let i = 0; i < this.ruta.length && acumulado < 6; i++) {
			const p = this.ruta[i];
			acumulado += Math.hypot(p.x - previo.x, p.y - previo.y);
			const siguiente = this.ruta[i + 1];
			const enVertice = siguiente
				? rapidezEnCurva({ x: p.x - previo.x, y: p.y - previo.y }, { x: siguiente.x - p.x, y: siguiente.y - p.y })
				: 0;
			limite = Math.min(limite, Math.sqrt(enVertice * enVertice + 2 * AJUSTES.frenada * acumulado));
			previo = p;
		}
		if (this.rapidez < limite) this.rapidez = Math.min(limite, this.rapidez + AJUSTES.aceleracion * dt);
		else this.rapidez = Math.max(limite, this.rapidez - AJUSTES.frenada * dt);
		// Al arrancar desde cero, que no se quede atascado por la frenada final en tramos cortitos.
		if (this.rapidez < 0.4) this.rapidez = Math.min(0.4, limite > 0 ? 0.4 : 0);

		let resto = this.rapidez * dt;
		while (resto > 0 && this.ruta.length) {
			const p = this.ruta[0];
			const dx = p.x - this.x;
			const dy = p.y - this.y;
			const d = Math.hypot(dx, dy);
			if (d > 1e-9) this.girarHacia(Math.atan2(dy, dx), dt);
			if (d <= resto) {
				this.x = p.x;
				this.y = p.y;
				this.recorrido += d;
				resto -= d;
				this.ruta.shift();
			} else {
				this.x += (dx / d) * resto;
				this.y += (dy / d) * resto;
				this.recorrido += resto;
				resto = 0;
			}
		}
		if (this.ruta.length === 0) this.rapidez = 0;
	}

	private girarHacia(objetivo: number, dt: number): void {
		const diff = normalizar(objetivo - this.rumbo);
		const paso = AJUSTES.giro * dt;
		this.rumbo = Math.abs(diff) <= paso ? objetivo : normalizar(this.rumbo + Math.sign(diff) * paso);
	}
}

/**
 * Orientación de pantalla (una de ocho) para un rumbo del mundo, con la proyección isométrica
 * 2:1 (este del mundo = abajo a la derecha en pantalla).
 */
export function orientacionEnPantalla(rumbo: number): Orientacion {
	const wx = Math.cos(rumbo);
	const wy = Math.sin(rumbo);
	const sx = wx - wy;
	const sy = (wx + wy) / 2;
	const angulo = Math.atan2(sy, sx);
	const sector = Math.round(angulo / (Math.PI / 4));
	return ORIENTACIONES[((sector % 8) + 8) % 8];
}
