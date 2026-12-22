import { describe, expect, test } from 'bun:test';
import datos from '../datos/mundo-arco-01.json';
import { mapa, plano } from './apoyo';
import { escalarMundo, escalarRect, ESCALA } from '../src/nucleo/escala';
import { Mapa, type DatosMundo } from '../src/nucleo/mapa';

/** El arco ampliado antes de montar el pueblo con el kit (pueblo.test.ts prueba el montaje). */
const crudo = new Mapa(escalarMundo(datos as unknown as DatosMundo));
import { buscarRuta, pasoValido } from '../src/nucleo/rutas';

describe('datos del arco 01', () => {
	test('el plano de 80 × 96 se amplía a 253 × 304 casillas y conserva las 54 anclas', () => {
		expect(datos.dimensions).toEqual([80, 96]);
		expect(mapa.ancho).toBe(253);
		expect(mapa.alto).toBe(304);
		expect(mapa.anclas.length).toBe(54);
	});

	test('el pueblo del molino mide 76 × 76 (24 × 24 en el plano, desde 28,72)', () => {
		const [x0, y0, x1, y1] = escalarRect(28, 72, 28 + 23, 72 + 23);
		expect(x1 - x0 + 1).toBe(76);
		expect(y1 - y0 + 1).toBe(76);
		expect(ESCALA * 24).toBeCloseTo(76);
	});

	test('cada casilla del plano es un bloque de 3 o 4 casillas del mismo terreno y colisión', () => {
		const d = datos as { terrain: string[]; collisionGrid: string[] };
		for (let y = 0; y < 96; y++) {
			for (let x = 0; x < 80; x++) {
				const [a0, b0, a1, b1] = escalarRect(x, y, x, y);
				expect(a1 - a0 + 1 >= 3 && a1 - a0 + 1 <= 4).toBe(true);
				const bloquea = d.collisionGrid[y][x] === '#' || '~^'.includes(d.terrain[y][x]);
				for (const [X, Y] of [[a0, b0], [a1, b1], [a0, b1], [a1, b0]]) {
					expect(crudo.terreno(X, Y)).toBe(d.terrain[y][x]);
					expect(crudo.bloqueada(X, Y)).toBe(bloquea);
				}
			}
		}
	});

	test('cada ancla queda en el centro de su bloque, y los bloques no se pisan', () => {
		const vistos = new Set<string>();
		for (const a of mapa.anclas) {
			const [x0, y0, x1, y1] = a.area!;
			expect(mapa.enAncla(a, a.tile[0], a.tile[1])).toBe(true);
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
				const k = `${x},${y}`;
				expect(vistos.has(k)).toBe(false);
				vistos.add(k);
			}
		}
		expect(mapa.ancla('horno').tile).toEqual([...plano(46, 87)]);
	});

	test('huellas: el pozo era pieza pequeña, los muros del pueblo son muros y el molino es edificio', () => {
		expect(crudo.tipoHuella(...plano(40, 86))).toBe('P');
		expect(crudo.tipoHuella(...plano(42, 78))).toBe('M');
		expect(crudo.tipoHuella(...plano(33, 81))).toBe('E');
		expect(crudo.tipoHuella(...plano(39, 94))).toBe('');
		// Con el pueblo montado, el pozo es la pieza del kit de la ribera.
		expect(mapa.tipoHuella(...plano(40, 86))).toBe('K');
	});

	test('agua y roca bloquean; puentes y sendero no', () => {
		expect(mapa.bloqueada(...plano(34, 0))).toBe(true); // canal ~
		expect(mapa.bloqueada(...plano(5, 10))).toBe(true); // roca ^
		expect(mapa.bloqueada(...plano(31, 62))).toBe(false); // puente =
		expect(mapa.bloqueada(-1, 5)).toBe(true); // fuera del mapa
	});

	test('ninguna ancla pide misión y todas están sobre suelo pisable', () => {
		for (const a of mapa.anclas) {
			expect(a.navigationRequiresQuest).toBe(false);
			expect(mapa.bloqueada(a.tile[0], a.tile[1])).toBe(false);
		}
	});

	test('las 54 anclas se alcanzan caminando desde el inicio', () => {
		const inicio = mapa.ancla('inicio').tile;
		const sinRuta = mapa.anclas.filter((a) => !buscarRuta(mapa, inicio, a.tile)).map((a) => a.id);
		expect(sinRuta).toEqual([]);
	});

	test('cada paso de una ruta es a un vecino y ninguna diagonal corta una esquina bloqueada', () => {
		const inicio = mapa.ancla('inicio').tile;
		for (const a of mapa.anclas) {
			const ruta = buscarRuta(mapa, inicio, a.tile)!;
			for (let i = 1; i < ruta.length; i++) {
				const [x0, y0] = ruta[i - 1];
				const [x1, y1] = ruta[i];
				const dx = x1 - x0;
				const dy = y1 - y0;
				expect(Math.max(Math.abs(dx), Math.abs(dy))).toBe(1);
				expect(pasoValido(mapa, x0, y0, dx, dy)).toBe(true);
			}
		}
	});
});
