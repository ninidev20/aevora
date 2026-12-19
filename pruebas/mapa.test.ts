import { describe, expect, test } from 'bun:test';
import { mapa } from './apoyo';
import { buscarRuta, pasoValido } from '../src/nucleo/rutas';

describe('datos del arco 01', () => {
	test('80 × 96 casillas y 54 anclas', () => {
		expect(mapa.ancho).toBe(80);
		expect(mapa.alto).toBe(96);
		expect(mapa.anclas.length).toBe(54);
	});

	test('agua y roca bloquean; puentes y sendero no', () => {
		expect(mapa.bloqueada(34, 0)).toBe(true); // canal ~
		expect(mapa.bloqueada(5, 10)).toBe(true); // roca ^
		expect(mapa.bloqueada(31, 62)).toBe(false); // puente =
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
