// Practicar pasos en el claro de las runas: cuatro por turno, en cruz, rodeando las lajas. Es la misma
// cuenta de pasos que usa la pelea, sin rival y sin nada que perder.
import { PASOS } from '../nucleo/pelea';
import type { Zona } from './minimapa';
import { sonar } from './sonido';

type Casilla = readonly [number, number];
export interface VistaPasos {
	zona: Zona;
	/** ¿Se puede empezar a practicar aquí? */
	cerca: boolean;
	/** ¿Se está en el prado de la manada? */
	manada: boolean;
	/** 0 = no se está practicando. */
	turno: number;
	pasos: number;
}
/** Casillas a las que se llega en `n` pasos en cruz, con lo que cuesta cada una. */
export function alcancePasos(bloqueada: (x: number, y: number) => boolean, desde: Casilla, n: number): Map<string, { casilla: Casilla; costo: number }> {
	const vistas = new Map([[String(desde), { casilla: desde, costo: 0 }]]);
	let borde: Casilla[] = [desde];
	for (let costo = 1; costo <= n; costo++) {
		const otra: Casilla[] = [];
		for (const [x, y] of borde)
			for (const c of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Casilla[]) {
				if (vistas.has(String(c)) || bloqueada(...c)) continue;
				vistas.set(String(c), { casilla: c, costo });
				otra.push(c);
			}
		borde = otra;
	}
	return vistas;
}
export function crearPasos(o: { bloqueada: (x: number, y: number) => boolean; yo: () => Casilla; quieto: () => boolean; mover: (c: Casilla) => void; marcar: (l: Casilla[]) => void }) {
	let v: VistaPasos = { zona: 'pueblo', cerca: false, manada: false, turno: 0, pasos: PASOS };
	const oyentes = new Set<(v: VistaPasos) => void>();
	let pintado = '';
	const cambiar = (q: Partial<VistaPasos>) => {
		if ((Object.keys(q) as (keyof VistaPasos)[]).every((k) => v[k] === q[k])) return;
		v = { ...v, ...q };
		for (const f of oyentes) f(v);
	};
	const alcance = () => alcancePasos(o.bloqueada, o.yo(), v.pasos);
	return {
		get vista() {
			return v;
		},
		subscribe(f: (v: VistaPasos) => void) {
			oyentes.add(f);
			f(v);
			return () => oyentes.delete(f);
		},
		empezar() {
			sonar('turno');
			cambiar({ turno: 1, pasos: PASOS });
		},
		otroTurno() {
			if (!v.turno || !o.quieto()) return;
			sonar('turno');
			cambiar({ turno: v.turno + 1, pasos: PASOS });
		},
		salir() {
			cambiar({ turno: 0, pasos: PASOS });
		},
		tocar(x: number, y: number) {
			if (!v.turno || !o.quieto()) return;
			const c = alcance().get(`${x},${y}`);
			if (!c?.costo) return;
			sonar('paso');
			o.mover(c.casilla);
			cambiar({ pasos: v.pasos - c.costo });
		},
		/** Cada cuadro: dónde se está y qué casillas se marcan. */
		cuadro(zona: Zona, cerca: boolean, manada = false) {
			cambiar({ zona, cerca, manada });
			const clave = v.turno && o.quieto() ? `${v.pasos} ${o.yo()}` : '';
			if (clave === pintado) return;
			pintado = clave;
			o.marcar(clave ? [...alcance().values()].filter((c) => c.costo).map((c) => c.casilla) : []);
		}
	};
}
export type PasosClaro = ReturnType<typeof crearPasos>;
