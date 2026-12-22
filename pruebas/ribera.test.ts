import { describe, expect, test } from 'bun:test';
import ribera from '../datos/ribera-kit.json';
import { COLOCACIONES, PIEZAS } from '../src/nucleo/pueblo';
import { aguaDe, brillo, casillasPuente, mascaraOrilla, piezasPuente, PUENTES } from '../src/nucleo/ribera';
import { buscarRuta } from '../src/nucleo/rutas';
import { anc, mapa } from './apoyo';

describe('ribera del arco (kit de Arais)', () => {
	test('los cuatro puentes cubren justo las casillas de puente (=) del mapa ampliado', () => {
		const tablero = new Set(PUENTES.flatMap((p) => casillasPuente(p).map(([x, y]) => `${x},${y}`)));
		const delMapa = new Set<string>();
		for (let y = 0; y < mapa.alto; y++) for (let x = 0; x < mapa.ancho; x++) if (mapa.terreno(x, y) === '=') delMapa.add(`${x},${y}`);
		expect([...tablero].sort()).toEqual([...delMapa].sort());
	});

	test('cada puente cruza agua y se puede caminar de una punta a la otra', () => {
		const agua = aguaDe(mapa);
		for (const p of PUENTES) {
			const casillas = casillasPuente(p);
			expect(casillas.some(([x, y]) => agua(x, y))).toBe(true);
			const v = Math.floor(p.ancho / 2);
			const a: [number, number] = p.eje === 'x' ? [p.i - 1, p.j + v] : [p.i + v, p.j - 1];
			const b: [number, number] = p.eje === 'x' ? [p.i + p.largo, p.j + v] : [p.i + v, p.j + p.largo];
			expect(mapa.bloqueada(...a) || mapa.bloqueada(...b)).toBe(false);
			expect(buscarRuta(mapa, a, b)).not.toBeNull();
		}
	});

	test('todo el canal es agua y la orilla mira hacia la tierra', () => {
		const agua = aguaDe(mapa);
		let orillas = 0;
		for (let y = 0; y < mapa.alto; y++)
			for (let x = 0; x < mapa.ancho; x++) {
				if (mapa.terreno(x, y) !== '~') continue;
				expect(agua(x, y)).toBe(true);
				const m = mascaraOrilla(mapa, x, y);
				if (m) {
					orillas++;
					expect(PIEZAS[`rio-b${m}`]).toBeDefined();
				}
				if (m & 1) expect(agua(x - 1, y)).toBe(false);
				if (m & 2) expect(agua(x + 1, y)).toBe(false);
			}
		expect(orillas).toBeGreaterThan(0);
	});

	test('las piezas del puente existen en el kit y las barandas van en los bordes', () => {
		for (const p of PUENTES) {
			const { tablero, fondo, frente } = piezasPuente(p);
			for (const pz of [...tablero, ...fondo, ...frente]) expect(PIEZAS[pz.id]).toBeDefined();
			expect(tablero.filter((t) => t.id.startsWith('piso')).length).toBe(p.largo * p.ancho);
			expect(fondo.filter((t) => t.id.startsWith('baranda')).every((t) => Math.floor(t.y) === p.j)).toBe(true);
			expect(frente.filter((t) => t.id.startsWith('baranda')).every((t) => Math.floor(t.y) === p.j + p.ancho - 1)).toBe(true);
		}
	});

	test('los reflejos rotan con el reloj compartido', () => {
		expect(brillo('rio-8', 0)).toBe('rio-8-brillo-1');
		expect(brillo('rio-8', 250)).toBe('rio-8-brillo-2');
		expect(brillo('rio-8', 720)).toBe('rio-8-brillo-1');
	});

	test('al pozo se llega por al menos uno de sus accesos', () => {
		const pozo = COLOCACIONES.find((c) => c.id === 'pozo-plaza')!;
		const accesos = (ribera.piezas['pozo-plaza'] as unknown as { interaccion: { accesosDesdeIJ: [number, number][] } }).interaccion.accesosDesdeIJ;
		const libres = accesos.map(([i, j]) => [pozo.i + i, pozo.j + j] as [number, number]).filter((c) => !mapa.bloqueada(...c) && buscarRuta(mapa, anc('inicio'), c));
		expect(libres.length).toBeGreaterThanOrEqual(4);
	});
});
