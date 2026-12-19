// El Viajero animado: vistas, pasos acompasados con la distancia, giros sin saltos y reposo.
import { describe, expect, test } from 'bun:test';
import { Caminante } from '../src/nucleo/movimiento';
import { aIso } from '../src/juego/iso';
import { Andador, AJUSTES_SPRITE, avancePorFotograma, HOJA, VISTAS, vistaPara, type Pose, type Vista } from '../src/juego/sprite';
import { LUGARES, mapa } from './apoyo';

const pasosEnAnillo = (a: Vista, b: Vista) => {
	const d = Math.abs(VISTAS.indexOf(a) - VISTAS.indexOf(b)) % 8;
	return Math.min(d, 8 - d);
};

/** Simula a 60 Hz caminante y andador juntos, como el bucle del navegador. */
function recorrer(c: Caminante, a: Andador, reloj: { t: number }, segundos: number, alPaso?: (p: Pose, distancia: number) => void) {
	for (let i = 0; i < segundos * 60; i++) {
		const x = c.x;
		const y = c.y;
		c.avanzar(1 / 60);
		reloj.t += 1 / 60;
		const p = a.actualizar(c, reloj.t);
		const m = aIso(c.x - x, c.y - y);
		alPaso?.(p, Math.hypot(m.x, m.y));
		if (c.estado === 'reposo' && a.andar === 'quieto' && !alPaso) break;
	}
}

describe('Viajero', () => {
	test('la hoja trae las ocho vistas de quieto, caminar y correr', () => {
		for (const estado of ['quieto', 'caminar', 'correr'] as const) {
			const filas = VISTAS.map((v) => HOJA.estados[estado].direcciones[v].fila);
			expect(new Set(filas).size).toBe(8);
		}
		expect(HOJA.altoFigura).toBeGreaterThan(150);
	});

	test('cada dirección del mundo usa la vista que avanza hacia ese lado en pantalla', () => {
		// Ejes del mundo en isométrico: el este va abajo a la derecha, el sur abajo a la izquierda.
		const casos: [number, Vista][] = [
			[0, 'SE'], [Math.PI / 4, 'S'], [Math.PI / 2, 'SW'], [(3 * Math.PI) / 4, 'W'],
			[Math.PI, 'NW'], [(-3 * Math.PI) / 4, 'N'], [-Math.PI / 2, 'NE'], [-Math.PI / 4, 'E']
		];
		for (const [rumbo, vista] of casos) expect(vistaPara(rumbo)).toBe(vista);
	});

	test('los pasos se acompasan con la distancia: los pies no patinan', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const a = new Andador(c);
		const reloj = { t: 0 };
		c.irA(LUGARES.molino);
		let anterior = a.fase;
		let fotogramaPrevio = -1;
		let saltos = 0;
		let total = 0;
		recorrer(c, a, reloj, 12, (p, d) => {
			if (p.andar !== 'quieto') {
				// Cada fotograma avanza justo lo que el sprite avanza en su dibujo.
				const esperado = d / avancePorFotograma(p.andar, p.vista);
				expect(Math.abs(a.fase - anterior - esperado)).toBeLessThan(1e-9);
				if (fotogramaPrevio >= 0) {
					const salto = (p.fotograma - fotogramaPrevio + 8) % 8;
					expect(salto).toBeLessThanOrEqual(1); // a 60 Hz nunca se salta un dibujo
					saltos += salto;
				}
				fotogramaPrevio = p.fotograma;
				total += d;
			}
			anterior = a.fase;
		});
		expect(c.casilla).toEqual(LUGARES.molino);
		expect(saltos).toBeGreaterThan(16); // dio pasos de verdad (más de dos ciclos)
		expect(total).toBeGreaterThan(100);
	});

	test('arranca caminando, a velocidad de crucero trota y al llegar queda en reposo', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const a = new Andador(c);
		const reloj = { t: 0 };
		c.irA(LUGARES.molino);
		const vistos: string[] = [];
		recorrer(c, a, reloj, 12, (p) => {
			if (vistos[vistos.length - 1] !== p.andar) vistos.push(p.andar);
		});
		expect(vistos[0]).toBe('caminar');
		expect(vistos).toContain('correr');
		expect(vistos[vistos.length - 1]).toBe('quieto');
	});

	test('al detenerse queda en reposo mirando hacia donde iba', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const a = new Andador(c);
		const reloj = { t: 0 };
		c.irA([LUGARES.inicio[0] + 4, LUGARES.inicio[1]]); // hacia el este del mundo
		let ultima: Vista | null = null;
		recorrer(c, a, reloj, 6, (p) => {
			if (p.andar !== 'quieto') ultima = p.vista;
		});
		expect(a.andar).toBe('quieto');
		expect(ultima).not.toBeNull();
		expect(a.vista).toBe(ultima!);
		expect(a.vista).toBe('SE');
		// El reposo respira solo: su fotograma avanza con el tiempo.
		const f0 = a.pose.fotograma;
		recorrer(c, a, reloj, 0.5, () => {});
		expect(a.pose.fotograma).not.toBe(f0);
	});

	test('cambiar de destino a mitad de camino gira por las vistas vecinas, sin saltos', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const a = new Andador(c);
		const reloj = { t: 0 };
		c.irA(LUGARES.molino);
		let previa: Vista = a.vista;
		const revisar = (p: Pose) => {
			expect(pasosEnAnillo(previa, p.vista)).toBeLessThanOrEqual(1);
			previa = p.vista;
		};
		recorrer(c, a, reloj, 1.2, revisar);
		c.irA(LUGARES.inicio); // media vuelta
		recorrer(c, a, reloj, 1.2, revisar);
		c.irA(LUGARES.puente);
		recorrer(c, a, reloj, 2, revisar);
		c.irA(LUGARES.inicio);
		recorrer(c, a, reloj, 14, revisar);
		expect(c.casilla).toEqual(LUGARES.inicio);
		expect(a.andar).toBe('quieto');
	});

	test('arrancar y parar se funden en lugar de cambiar de golpe', () => {
		const c = new Caminante(mapa, LUGARES.inicio);
		const a = new Andador(c);
		const reloj = { t: 0 };
		c.irA([LUGARES.inicio[0], LUGARES.inicio[1] - 3]);
		recorrer(c, a, reloj, 1 / 60, () => {});
		expect(a.saliente?.pose.andar).toBe('quieto');
		recorrer(c, a, reloj, AJUSTES_SPRITE.fundido + 0.05, () => {});
		expect(a.saliente).toBeNull();
	});
});
