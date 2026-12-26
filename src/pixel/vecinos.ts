// Nela, Galo y la piedra con cristales: dan su vuelta corta, y si quien juega se acerca o los llama
// se detienen y lo miran. Las rutas son propuesta de Klarihel.
import paso from './vecinos.json';
import { aIso } from './suelo';

type Punto = readonly [x: number, y: number];
type Id = 'nela' | 'galo' | 'piedra';
interface Rutina {
	/** El primer punto es su puesto: ahí espera cuando lo buscan. */
	puntos: readonly Punto[];
	/** Casillas por segundo. */
	ritmo: number;
	/** Segundos quieto en cada punto. */
	pausa: number;
}

export const RUTINAS: Record<Id, Rutina> = {
	nela: { puntos: [[115.7, 265.8], [117.7, 265.8], [117.7, 267.9]], ritmo: 1.5, pausa: 4 },
	galo: { puntos: [[116.5, 259.8], [113.4, 259.8], [113.4, 258]], ritmo: 1.6, pausa: 5 },
	// En el sendero, pasado el arco.
	piedra: { puntos: [[125.5, 241.5], [128.5, 238.5]], ritmo: 0.75, pausa: 3.5 }
};
const APURO = 2.3;
const CERCA = 2.2;
const LLAMADO = 3.5;

// [cuadro, segundos] mientras espera.
const REPOSO = [[0, 0.9], [1, 0.8], [0, 0.9], [1, 0.8], [0, 0.6], [2, 0.13], [0, 0.5], [1, 0.8]] as const;
const REPOSO_PIEDRA = [[0, 0.9], [1, 0.8], [0, 0.4], [3, 0.09], [4, 0.09], [5, 0.09], [0, 0.6], [1, 0.8], [2, 0.14], [0, 0.6]] as const;

type Rumbo = 'SE' | 'E' | 'NE';

export class Vecino {
	x: number;
	y: number;
	private meta = 0;
	private ida = 1;
	private espera: number;
	private fase = 0;
	private andando = false;
	private rumbo: Rumbo = 'SE';
	/** Mira hacia la izquierda de la pantalla. */
	espejo = false;
	private reloj: number;

	constructor(
		readonly id: Id,
		/** Casilla desde la que se le habla. */
		readonly ancla: Punto | null
	) {
		[this.x, this.y] = RUTINAS[id].puntos[0];
		// Cada quien empieza a su tiempo.
		this.espera = { nela: 2.5, galo: 1, piedra: 1.8 }[id];
		this.reloj = { nela: 0, galo: 1.7, piedra: 0.6 }[id];
	}

	actualizar(dt: number, yo: { x: number; y: number; destino: Punto | null }, quieto = false): void {
		const r = RUTINAS[this.id];
		this.reloj += dt;
		this.andando = false;
		const dx = yo.x - this.x;
		const dy = yo.y - this.y;
		const lejos = Math.hypot(dx, dy);
		const a = this.ancla;
		const buscado = !!a && (Math.hypot(yo.x - a[0] - 0.5, yo.y - a[1] - 0.5) < LLAMADO || (!!yo.destino && yo.destino[0] === a[0] && yo.destino[1] === a[1]));
		if (quieto) return this.mirar(dx, dy);
		if (buscado) {
			// Vuelve a su puesto por el mismo camino y se queda ahí.
			const enPuesto = this.meta === 0 && this.en(r.puntos[0]);
			if (enPuesto) return this.mirar(dx, dy);
			if (this.ida > 0 && this.meta > 0) this.meta--;
			this.ida = -1;
			this.espera = 0;
			if (this.andar(dt * APURO) && this.meta > 0) this.meta--;
			else if (this.meta === 0 && this.en(r.puntos[0])) [this.ida, this.espera] = [1, 2];
			return;
		}
		if (lejos < CERCA) return this.mirar(dx, dy);
		if (this.espera > 0) {
			this.espera -= dt;
			return;
		}
		if (this.en(r.puntos[this.meta])) {
			if (this.meta === r.puntos.length - 1) this.ida = -1;
			else if (this.meta === 0) this.ida = 1;
			this.meta += this.ida;
		}
		if (this.andar(dt * r.ritmo) && (this.meta === 0 || this.meta === r.puntos.length - 1)) this.espera = r.pausa;
	}

	/** En el entrenamiento va derecho a su casilla y se planta de frente. */
	plantar(x: number, y: number, dt: number): void {
		this.reloj += dt;
		const dx = x - this.x;
		const dy = y - this.y;
		const d = Math.hypot(dx, dy);
		this.andando = d > 0.01;
		if (!this.andando) return;
		const k = Math.min(1, (dt * 4) / d);
		[this.x, this.y] = [this.x + dx * k, this.y + dy * k];
		this.girar(dx, dy);
		const q = aIso(dx * k, dy * k);
		this.fase += (Math.hypot(q.u, q.v) / paso.piedra) * 8;
		this.espera = 1.5;
	}

	private en(p: Punto): boolean {
		return p[0] === this.x && p[1] === this.y;
	}

	/** Avanza hacia el punto que toca. Devuelve si llegó. */
	private andar(largo: number): boolean {
		const p = RUTINAS[this.id].puntos[this.meta];
		const dx = p[0] - this.x;
		const dy = p[1] - this.y;
		const d = Math.hypot(dx, dy);
		if (d === 0) return true;
		const k = Math.min(1, largo / d);
		[this.x, this.y] = k === 1 ? p : [this.x + dx * k, this.y + dy * k];
		this.andando = true;
		this.girar(dx, dy);
		const q = aIso(dx * k, dy * k);
		const avance = this.id === 'piedra' ? paso.piedra : paso[this.id][this.rumbo];
		this.fase += (Math.hypot(q.u, q.v) / avance) * 8;
		return k === 1;
	}

	private girar(dx: number, dy: number): void {
		const { u, v } = aIso(dx, dy);
		if (Math.abs(u) > 0.5) this.espejo = u < 0;
		const inc = v / Math.max(0.5, Math.abs(u));
		this.rumbo = inc < -0.3 ? 'NE' : inc > 0.3 ? 'SE' : 'E';
	}

	private mirar(dx: number, dy: number): void {
		if (Math.hypot(dx, dy) < 8) this.girar(dx, dy);
	}

	/** Pieza del atlas para este momento. */
	pieza(quieto = false): string {
		if (this.id === 'piedra') {
			// De frente siempre: hacia la izquierda da los mismos pasos al revés.
			const n = Math.floor(this.fase) % 8;
			return this.andando ? `piedra-caminar-${this.espejo ? 7 - n : n}` : `piedra-quieto-${quieto ? 0 : this.reposo(REPOSO_PIEDRA)}`;
		}
		return this.andando ? `${this.id}-caminar-${this.rumbo}-${Math.floor(this.fase) % 8}` : `${this.id}-quieto-${this.rumbo}-${quieto ? 0 : this.reposo(REPOSO)}`;
	}

	private reposo(t: readonly (readonly [number, number])[]): number {
		let s = this.reloj % t.reduce((a, q) => a + q[1], 0);
		return (t.find((q) => (s -= q[1]) < 0) ?? t[0])[0];
	}
}
