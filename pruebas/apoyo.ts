import datos from '../datos/mundo-arco-01.json';
import { Mapa, type DatosMundo, type Casilla } from '../src/nucleo/mapa';
import { escalarCasilla, escalarMundo, escalarRect } from '../src/nucleo/escala';
import { montarPueblo } from '../src/nucleo/pueblo';
import { Caminante } from '../src/nucleo/movimiento';
import { chocaCirculo, RADIO } from '../src/nucleo/rutas';

/** El arco como lo ve el juego: ampliado (pueblo de 76 × 76). */
export const mapa = new Mapa(montarPueblo(escalarMundo(datos as unknown as DatosMundo)));
/** Casilla del plano de Arais (80 × 96) llevada al mundo ampliado. */
export const plano = (x: number, y: number): Casilla => escalarCasilla([x, y]);
export { escalarRect };
export const anc = (id: string): Casilla => mapa.ancla(id).tile;

/** Lugares del criterio de aceptación de Arais. */
export const LUGARES = {
	inicio: anc('inicio'),
	/** Centro del puente principal (casillas '=' en x 30-33, y 61-63). */
	puente: plano(31, 62),
	faro: anc('faro_entrada'),
	/** La aldea del norte, al oeste del canal. */
	aldea: anc('salia'),
	molino: anc('mesa_molino'),
	mercado: anc('balanza'),
	biblioteca: anc('biblioteca_entrada')
};

export interface Recorrido {
	llego: boolean;
	segundos: number;
	casillas: Casilla[];
	pisoBloqueado: boolean;
	saltoMaximo: number;
}

/** Simula a 60 Hz como en el navegador y anota cada casilla pisada. */
export function caminar(c: Caminante, meta: Casilla, limite = 240): Recorrido {
	const destino = c.irA(meta);
	const casillas: Casilla[] = [c.casilla];
	let pisoBloqueado = false;
	let saltoMaximo = 0;
	let t = 0;
	const dt = 1 / 60;
	while (t < limite) {
		const ax = c.x;
		const ay = c.y;
		c.avanzar(dt);
		t += dt;
		saltoMaximo = Math.max(saltoMaximo, Math.hypot(c.x - ax, c.y - ay));
		if (chocaCirculo(mapa, c.x, c.y, RADIO - 1e-6)) pisoBloqueado = true;
		const [x, y] = c.casilla;
		const u = casillas[casillas.length - 1];
		if (u[0] !== x || u[1] !== y) casillas.push([x, y]);
		if (c.estado === 'reposo') break;
	}
	const [fx, fy] = c.casilla;
	return {
		llego: !!destino && fx === destino[0] && fy === destino[1],
		segundos: t,
		casillas,
		pisoBloqueado,
		saltoMaximo
	};
}

/** ¿El recorrido pasa por alguna casilla del rectángulo [x0..x1]×[y0..y1] del plano de Arais? */
export const pasaPor = (r: Recorrido, x0: number, y0: number, x1: number, y1: number) => {
	const [a0, b0, a1, b1] = escalarRect(x0, y0, x1, y1);
	return r.casillas.some(([x, y]) => x >= a0 && x <= a1 && y >= b0 && y <= b1);
};
