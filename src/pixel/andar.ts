// El paso del Viajero en pixel art. Cada cuadro dura lo que tarda el cuerpo en avanzar lo que ese
// cuadro retrocede el pie apoyado (viajero.json, medido en píxeles de pantalla), así no patina.
import avance from './viajero.json';
import { vistaPara, type Cuerpo, type Pose, type Vista } from '../juego/sprite';
import { aIso } from './suelo';

const ESPEJO: Partial<Record<Vista, keyof typeof avance.caminar>> = { SW: 'SE', W: 'E', NW: 'NE' };
/** Píxeles que avanza el cuerpo en un cuadro. */
export const porCuadro = (andar: 'caminar' | 'correr', v: Vista) => avance[andar][ESPEJO[v] ?? (v as keyof typeof avance.caminar)] / 8;

/** Casillas por segundo: paseo para ir cerca, trote para ir lejos. */
export const PASEO = 2.3;
export const TROTE = 3.4;
const CORRE_DESDE = 2.7;
const CAMINA_BAJO = 2.45;

// Reposo: respira y cada tanto parpadea. [cuadro, segundos]
const REPOSO: [number, number][] = [[0, 1], [1, 0.8], [0, 1], [1, 0.8], [0, 0.5], [2, 0.13], [0, 0.4], [1, 0.8]];
const VUELTA = REPOSO.reduce((s, r) => s + r[1], 0);

export class Andar {
	private andar: Pose['andar'] = 'quieto';
	private vista: Vista;
	private fase = 0;
	private quieto = 0;
	private x: number;
	private y: number;
	private antes: number | null = null;

	constructor(c: Cuerpo) {
		this.x = c.x;
		this.y = c.y;
		this.vista = vistaPara(c.rumbo);
	}

	/** Quieto, se vuelve hacia un lado (para encarar a alguien). */
	mirar(rumbo: number): void {
		if (this.andar === 'quieto') this.vista = vistaPara(rumbo);
	}

	actualizar(c: Cuerpo, t: number): Pose {
		const dt = this.antes === null ? 0 : Math.max(0, Math.min(0.25, t - this.antes));
		this.antes = t;
		const d = aIso(c.x - this.x, c.y - this.y);
		const largo = Math.hypot(d.u, d.v);
		this.x = c.x;
		this.y = c.y;
		if (c.estado !== 'caminando' || (c.rapidez <= 0.05 && largo < 1e-4)) {
			this.quieto = this.andar === 'quieto' ? this.quieto + dt : 0;
			this.andar = 'quieto';
			let s = this.quieto % VUELTA;
			const r = REPOSO.find((q) => (s -= q[1]) < 0) ?? REPOSO[0];
			return { andar: 'quieto', vista: this.vista, fotograma: r[0] };
		}
		this.vista = vistaPara(c.rumbo, this.vista);
		// Arranca con un pie en el aire, a punto de dar el primer paso.
		if (this.andar === 'quieto') [this.andar, this.fase] = ['caminar', 6];
		if (c.rapidez > CORRE_DESDE) this.andar = 'correr';
		else if (c.rapidez < CAMINA_BAJO) this.andar = 'caminar';
		this.fase += largo / porCuadro(this.andar as 'caminar' | 'correr', this.vista);
		return { andar: this.andar, vista: this.vista, fotograma: Math.floor(this.fase) % 8 };
	}
}
