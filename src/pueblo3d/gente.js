// Quienes viven en el pueblo: vecinos que pasean y se paran a mirarte, animales y la piedra con
// cristales del sendero. Los diseños son los aprobados de Arais; los recorridos, propuesta de Klarihel.
import * as T from 'three';
import { criatura, malla, vecino, viajero } from './piezas.js';
import { altura, ANCLAS } from './trazado.ts';

const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const RUTINAS = {
	nela: { arma: () => vecino(2), puntos: [[30.7, 31.2], [33.4, 30.9], [33.6, 33.6]], ritmo: 1.3, pausa: 4, ancla: ANCLAS.nela, radio: 0.4 },
	galo: { arma: () => vecino(1), puntos: [[24.7, 13], [21, 12.4], [18.4, 14.6]], ritmo: 1.25, pausa: 5, ancla: ANCLAS.galo, radio: 0.4 },
	panadera: { arma: () => vecino(0), puntos: [[53.9, 32.7], [51.4, 33.3], [48.4, 33.4]], ritmo: 1.2, pausa: 3.5, radio: 0.4 },
	zorro: { arma: () => criatura(0), puntos: [[66.4, 41.6], [69.4, 43], [69.6, 47.2], [66.4, 46]], ritmo: 1.9, pausa: 2.6, radio: 0.46, salta: 0.13 },
	raton: { arma: () => criatura(1), puntos: [[46.2, 40.8], [44.4, 41.6], [42.4, 44.2]], ritmo: 2.4, pausa: 2.2, radio: 0.28, salta: 0.07 },
	arana: { arma: () => criatura(2), puntos: [[20.8, 5], [24.6, 4.8], [25.4, 6.6]], ritmo: 1.1, pausa: 4.5, radio: 0.62, salta: 0.05 },
	piedra: { arma: () => criatura('piedra'), puntos: [[39.2, 5.6], [36.6, 6.8]], ritmo: 0.8, pausa: 4, radio: 0.72, salta: 0.16 }
};
const CERCA = 2.3;
const LLAMADO = 3.4;

export class Vecino {
	constructor(id, material) {
		this.id = id;
		this.r = RUTINAS[id];
		this.figura = this.r.arma();
		this.figura.traverse((m) => {
			if (m.isMesh) m.material = material;
		});
		this.cabeza = this.figura.getObjectByName('cabeza');
		this.partes = ['pierna0', 'pierna1', 'brazo0', 'brazo1'].map((n) => this.figura.getObjectByName(n));
		[this.x, this.y] = this.r.puntos[0];
		this.meta = 0;
		this.ida = 1;
		this.espera = 1 + (this.x % 3);
		this.fase = 0;
		this.giro = 0.7;
		this.reloj = this.x;
		this.golpe = -9;
	}
	actualizar(dt, yo) {
		this.reloj += dt;
		let andando = false;
		let meta = null;
		const dx = yo.x - this.x;
		const dy = yo.y - this.y;
		const lejos = Math.hypot(dx, dy);
		const a = this.r.ancla;
		const llamado = a && (Math.hypot(yo.x - a[0] - 0.5, yo.y - a[1] - 0.5) < LLAMADO || (yo.destino && yo.destino[0] === a[0] && yo.destino[1] === a[1]));
		const ir = (punto, largo) => {
			const vx = punto[0] - this.x;
			const vy = punto[1] - this.y;
			const d = Math.hypot(vx, vy);
			if (d < 1e-4) return true;
			const k = Math.min(1, largo / d);
			this.x += vx * k;
			this.y += vy * k;
			this.fase += Math.min(largo, d) * (this.r.salta ? 5 : 4.4);
			andando = true;
			meta = Math.atan2(vx, vy);
			return k === 1;
		};
		if (llamado) {
			// Vuelve a su puesto por el mismo camino y te mira.
			if (ir(this.r.puntos[this.meta], dt * 2.6)) {
				if (this.meta > 0) this.meta--;
				else meta = Math.atan2(dx, dy);
			}
			this.ida = 1;
			this.espera = 2;
		} else if (lejos < CERCA + this.r.radio) meta = Math.atan2(dx, dy);
		else if (this.espera > 0) this.espera -= dt;
		else if (ir(this.r.puntos[this.meta], dt * this.r.ritmo)) {
			if (this.meta === this.r.puntos.length - 1) this.ida = -1;
			else if (this.meta === 0) this.ida = 1;
			this.meta += this.ida;
			this.espera = this.ida > 0 && this.meta === 1 ? this.r.pausa : this.r.pausa * 0.5;
		}
		if (meta !== null) this.giro += ang(meta - this.giro) * Math.min(1, dt * 8);
		this.andando = andando;
		const t = this.reloj;
		const f = this.figura;
		f.position.set(this.x, altura(this.x, this.y), this.y);
		f.rotation.y = this.giro;
		const paso = andando ? Math.sin(this.fase) : 0;
		if (this.r.salta) {
			f.position.y += andando ? Math.abs(paso) * this.r.salta : 0;
			f.scale.y = andando ? 1 : 1 + 0.016 * Math.sin(t * 2.4);
			f.rotation.z = this.id === 'piedra' && andando ? paso * 0.07 : 0;
		} else {
			[-0.62, 0.62, 0.5, -0.5].forEach((k, i) => (this.partes[i].rotation.x += (paso * k - this.partes[i].rotation.x) * 0.5));
			f.position.y += Math.abs(paso) * 0.05;
			// Respiran y miran alrededor, como en la ribera de Arais.
			this.cabeza.rotation.y = andando ? 0 : 0.26 * Math.sin(0.86 * t) + 0.1 * Math.sin(0.39 * t);
			this.cabeza.rotation.x = 0.06 * Math.sin(1.87 * t);
			this.cabeza.position.y = (1.34 + 0.02 * Math.sin(t * 2.6)) * 0.825;
		}
	}
}
export const crearVecinos = (material) => Object.keys(RUTINAS).map((id) => new Vecino(id, material));

/** Quien juega: tres trajes, el mismo cuerpo. */
export class Viajero {
	constructor(material) {
		this.figura = new T.Group();
		this.trajes = [0, 1, 2].map((v) => {
			const f = viajero(v);
			f.traverse((m) => {
				if (m.isMesh) m.material = material;
			});
			f.visible = v === 0;
			f.partes = ['pierna0', 'pierna1', 'brazo0', 'brazo1'].map((n) => f.getObjectByName(n));
			this.figura.add(f);
			return f;
		});
		// Las tres armas de Arais, en la mano derecha; solo se ven peleando.
		const base = (x, y, z, m) => new T.Matrix4().makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z)).multiply(new T.Matrix4().makeTranslation(0, -m, 0));
		const q = Math.hypot(0.5, 0.87);
		const AGARRE = {
			espada: ['espada', 0.68, base([1, 0, 0], [0, 0.5 / q, 0.87 / q], [0, -0.87 / q, 0.5 / q], 0.32)],
			arco: ['ballesta', 0.62, base([0, 1, 0], [0, 0, 1], [1, 0, 0], 1.2)],
			baculo: ['baculo', 0.66, base([1, 0, 0], [0, 0.93, 0.37], [0, -0.37, 0.93], 0.8)]
		};
		for (const f of this.trajes) {
			const brazo = f.partes[3];
			const g = brazo.children[0].geometry;
			g.computeBoundingBox();
			const { min, max } = g.boundingBox;
			f.armas = {};
			for (const [id, [modelo, escala, agarre]] of Object.entries(AGARRE)) {
				const m = new T.Mesh(malla(modelo), material);
				m.matrixAutoUpdate = false;
				m.matrix.makeTranslation((min.x + max.x) / 2, min.y + 0.07, (min.z + max.z) / 2).multiply(new T.Matrix4().makeScale(escala, escala, escala)).multiply(agarre);
				m.visible = false;
				brazo.add(m);
				f.armas[id] = m;
			}
		}
		this.traje = 0;
		this.fase = 0;
		this.giro = 0.35;
		this.vaiven = 0;
		this.antes = null;
	}
	vestir(v) {
		this.traje = v;
		this.trajes.forEach((f, i) => (f.visible = i === v));
	}
	/** Qué arma lleva a la vista (null = ninguna). */
	empunar(arma) {
		for (const f of this.trajes) for (const [id, m] of Object.entries(f.armas)) m.visible = id === arma;
	}
	actualizar(dt, yo, t) {
		const f = this.trajes[this.traje];
		const anda = yo.estado === 'caminando';
		const largo = this.antes ? Math.hypot(yo.x - this.antes[0], yo.y - this.antes[1]) : 0;
		this.antes = [yo.x, yo.y];
		this.fase += largo * 3.75;
		this.vaiven += ((anda ? Math.min(1, yo.rapidez / 2.6) : 0) - this.vaiven) * Math.min(1, dt * 14);
		const a = Math.sin(this.fase) * 0.74 * this.vaiven;
		[-1, 1, 0.66, -0.66].forEach((k, i) => (f.partes[i].rotation.x = a * k));
		const meta = Math.atan2(Math.cos(yo.rumbo), Math.sin(yo.rumbo));
		if (anda) this.giro += ang(meta - this.giro) * Math.min(1, dt * 14);
		this.figura.position.set(yo.x, altura(yo.x, yo.y) + Math.abs(a) * 0.09, yo.y);
		this.figura.rotation.y = this.giro;
		f.scale.y = anda ? 1 : 1 + 0.009 * Math.sin(t * 2.72);
	}
}
