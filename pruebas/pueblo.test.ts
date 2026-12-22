import { describe, expect, test } from 'bun:test';
import datos from '../datos/mundo-arco-01.json';
import type { DatosMundo } from '../src/nucleo/mapa';
import { escalarMundo } from '../src/nucleo/escala';
import { bloqueadas, casillasRueda, COLOCACIONES, huellaDe, MONTAJES, PIEZAS, POZO, PUEBLO, SITIOS } from '../src/nucleo/pueblo';
import { buscarRuta } from '../src/nucleo/rutas';
import { anc, mapa } from './apoyo';

const crudo = escalarMundo(datos as unknown as DatosMundo);

describe('pueblo montado con el kit del molino', () => {
	test('cada colocación existe en el kit y cabe en el pueblo o en su sitio de fuera, sobre tierra firme', () => {
		const sitioDe = new Map(SITIOS.flatMap((s) => s.colocaciones.map((c) => [c, s.bloque] as const)));
		for (const c of COLOCACIONES) {
			expect(MONTAJES[c.id] ?? PIEZAS[c.id]).toBeDefined();
			const [a, b] = huellaDe(c.id);
			const [x0, y0, x1, y1] = sitioDe.get(c) ?? PUEBLO;
			expect(c.i >= x0 && c.j >= y0 && c.i + a - 1 <= x1 && c.j + b - 1 <= y1).toBe(true);
			for (let y = c.j; y < c.j + b; y++)
				for (let x = c.i; x < c.i + a; x++) expect('~='.includes(crudo.terrain[y][x])).toBe(false);
		}
	});

	test('nada se pisa: huellas sin solaparse entre sí ni con el pozo', () => {
		const ocupadas = new Map<string, string>();
		const marcar = (x: number, y: number, quien: string) => {
			const k = `${x},${y}`;
			expect(ocupadas.get(k) ?? quien).toBe(quien);
			ocupadas.set(k, quien);
		};
		COLOCACIONES.forEach((c, n) => {
			const [a, b] = huellaDe(c.id);
			for (let y = c.j; y < c.j + b; y++) for (let x = c.i; x < c.i + a; x++) marcar(x, y, `${c.id}#${n}`);
			if (c.rueda) for (const [x, y] of casillasRueda(c)) marcar(x, y, `rueda#${n}`);
		});
		// El pozo es la pieza del kit de la ribera, en la huella del plano.
		const pozo = COLOCACIONES.find((c) => c.id === 'pozo-plaza')!;
		expect([pozo.i, pozo.j, ...huellaDe(pozo.id)]).toEqual([POZO.i, POZO.j, POZO.a, POZO.b]);
	});

	test('fuera del pueblo ya no quedan cajas de edificio: cada sitio tiene solo lo dibujado', () => {
		const dibujadas = new Set(COLOCACIONES.flatMap((c) => bloqueadas(c).map(([x, y]) => `${x},${y}`)));
		for (const s of SITIOS) {
			const [x0, y0, x1, y1] = s.bloque;
			expect(s.colocaciones.length).toBeGreaterThan(0);
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (mapa.esHuella(x, y)) expect(dibujadas.has(`${x},${y}`)).toBe(true);
		}
		// Y en todo el arco no queda ninguna caja de edificio (E): solo kits, muros y piezas pequeñas de fuera.
		for (let y = 0; y < mapa.alto; y++) for (let x = 0; x < mapa.ancho; x++) expect(mapa.tipoHuella(x, y)).not.toBe('E');
	});

	test('las anclas quedan libres, con todo su bloque, y se llega a todas desde el inicio', () => {
		for (const a of mapa.anclas) {
			const [x0, y0, x1, y1] = a.area!;
			for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!'~^'.includes(mapa.terreno(x, y))) expect(mapa.bloqueada(x, y)).toBe(false);
			expect(buscarRuta(mapa, anc('inicio'), a.tile)).not.toBeNull();
		}
	});

	test('las casas tienen la puerta hacia un lado libre', () => {
		for (const c of COLOCACIONES) {
			const m = MONTAJES[c.id];
			if (!m?.accesoRelativo) continue;
			const [a, b] = m.huella;
			const [dx, dy] = m.accesoRelativo;
			const x = Math.floor(c.i + a / 2 + dx);
			const y = Math.floor(c.j + b / 2 + dy);
			expect(mapa.bloqueada(x, y)).toBe(false);
			expect(buscarRuta(mapa, anc('inicio'), [x, y])).not.toBeNull();
		}
	});

	test('el horno queda junto a su ancla y Nela al pie del molino', () => {
		const pan = COLOCACIONES.find((c) => c.id === 'panaderia-horno')!;
		const [hx, hy] = anc('horno');
		expect(hy - (pan.j + 4)).toBeLessThanOrEqual(2);
		expect(hx >= pan.i && hx <= pan.i + 2).toBe(true);
		const mol = COLOCACIONES.find((c) => c.rueda)!;
		const [nx, ny] = anc('nela');
		expect(Math.abs(nx - (mol.i + 4)) + Math.abs(ny - (mol.j + 3))).toBeLessThanOrEqual(6);
		// La rueda bloquea su sitio, y el resto del bloque viejo del molino queda libre.
		for (const [x, y] of casillasRueda(mol)) expect(mapa.bloqueada(x, y)).toBe(true);
		expect(mapa.bloqueada(104, 264)).toBe(false);
	});

	test('las huellas viejas del pueblo se liberaron: solo bloquea lo dibujado', () => {
		const [x0, y0, x1, y1] = PUEBLO;
		const dibujadas = new Set<string>();
		for (const c of COLOCACIONES) {
			for (const [x, y] of bloqueadas(c)) dibujadas.add(`${x},${y}`);
			if (c.rueda) for (const [x, y] of casillasRueda(c)) dibujadas.add(`${x},${y}`);
		}
		for (let y = y0; y <= y1; y++)
			for (let x = x0; x <= x1; x++) {
				if (!mapa.esHuella(x, y)) continue;
				expect(dibujadas.has(`${x},${y}`)).toBe(true);
			}
	});
});
