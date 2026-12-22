// Criterio de aceptación de Arais, probado sobre los datos y con el mismo movimiento del juego:
// del inicio al puente, al faro y a la aldea sin misión, sin atravesar agua ni muros, y volver
// por otra ruta.
import { describe, expect, test } from 'bun:test';
import { Caminante } from '../src/nucleo/movimiento';
import { caminar, LUGARES, mapa, pasaPor, plano, type Recorrido } from './apoyo';

// Accesos a la aldea del norte (casillas de puente '=').
const PUENTE_NORTE = [33, 19, 36, 20] as const; // lado del faro
// Orilla oeste del canal, entre el puente de la ribera y el puente principal.
const ORILLA_OESTE = [0, 40, 29, 58] as const;

const sano = (r: Recorrido) => {
	expect(r.llego).toBe(true);
	expect(r.pisoBloqueado).toBe(false);
	// Mundo continuo: a 60 Hz ningún cuadro avanza más de una décima de casilla (sin saltos).
	expect(r.saltoMaximo).toBeLessThan(0.1);
};

describe('recorrido del criterio de aceptación', () => {
	const c = new Caminante(mapa, LUGARES.inicio);
	const ida: Recorrido[] = [];

	test('inicio → puente principal', () => {
		const r = caminar(c, LUGARES.puente);
		sano(r);
		ida.push(r);
	});

	test('puente → faro', () => {
		const r = caminar(c, LUGARES.faro);
		sano(r);
		ida.push(r);
	});

	test('faro → aldea del norte (por el puente del lado del faro)', () => {
		const r = caminar(c, LUGARES.aldea);
		sano(r);
		expect(pasaPor(r, ...PUENTE_NORTE)).toBe(true);
		ida.push(r);
	});

	test('vuelta aldea → mercado → inicio por otra ruta (orilla oeste)', () => {
		const a = caminar(c, LUGARES.mercado);
		sano(a);
		const b = caminar(c, LUGARES.inicio);
		sano(b);
		// La vuelta baja por la orilla oeste, sin el puente del norte de la ida.
		expect(pasaPor(a, ...ORILLA_OESTE)).toBe(true);
		expect(pasaPor(a, ...PUENTE_NORTE)).toBe(false);
		// Y no repite la ida: menos de la mitad de sus casillas coinciden.
		const idaSet = new Set(ida.flatMap((r) => r.casillas.map(([x, y]) => `${x},${y}`)));
		const vuelta = [...a.casillas, ...b.casillas].map(([x, y]) => `${x},${y}`);
		const repetidas = vuelta.filter((k) => idaSet.has(k)).length;
		expect(repetidas / vuelta.length).toBeLessThan(0.5);
	});
});

describe('molino y regreso (etapa 3 de la guía)', () => {
	test('inicio → molino → inicio', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		sano(caminar(c, LUGARES.molino));
		sano(caminar(c, LUGARES.inicio));
	});

	test('mercado, biblioteca, faro y norte sin pasos obligatorios', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		for (const l of [LUGARES.mercado, LUGARES.biblioteca, LUGARES.faro, LUGARES.aldea, LUGARES.inicio]) {
			sano(caminar(c, l));
		}
	});
});

describe('movimiento', () => {
	test('arranca, frena y se queda quieto en la meta', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		c.irA([LUGARES.inicio[0], LUGARES.inicio[1] - 6]);
		const rapideces: number[] = [];
		for (let i = 0; i < 600 && c.estado === 'caminando'; i++) {
			c.avanzar(1 / 60);
			rapideces.push(c.rapidez);
		}
		expect(c.estado).toBe('reposo');
		expect(rapideces[0]).toBeLessThan(1); // no sale disparado
		expect(Math.max(...rapideces)).toBeGreaterThan(3); // llega a caminar
		// Frena antes de parar: el penúltimo cuadro ya va despacio.
		expect(rapideces[rapideces.length - 2]).toBeLessThan(1.5);
	});

	test('un toque a una casilla vecina mueve una casilla', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const r = caminar(c, [LUGARES.inicio[0] + 1, LUGARES.inicio[1] - 1]);
		sano(r);
	});

	test('un toque sobre el agua lleva a la orilla más cercana', () => {
		const c = new Caminante(mapa, plano(28, 62));
		const meta = c.irA(plano(30, 66))!; // canal ~
		expect(mapa.bloqueada(meta[0], meta[1])).toBe(false);
	});

	test('cambiar de destino a mitad de camino no atraviesa nada', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		c.irA(LUGARES.molino);
		for (let i = 0; i < 50; i++) c.avanzar(1 / 60);
		sano(caminar(c, LUGARES.mercado));
		for (let k = 0; k < 20; k++) {
			c.irA(k % 2 ? LUGARES.faro : LUGARES.biblioteca);
			for (let i = 0; i < 37; i++) c.avanzar(1 / 60);
		}
		sano(caminar(c, LUGARES.inicio));
	});
});
