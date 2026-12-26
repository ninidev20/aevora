// La muestra en pixel art usa el mapa del juego: aquí se comprueba que lo colocado no se pisa, que
// todas las anclas de la muestra se alcanzan caminando y que cada pieza existe en el atlas.
import { expect, test } from 'bun:test';
import atlas from '../src/pixel/atlas.json';
import { COSAS, crearMundo, LIMITE, sueloEn } from '../src/pixel/mundo';
import { aIso, deIso } from '../src/pixel/suelo';
import { Caminante } from '../src/nucleo/movimiento';
import type { Casilla } from '../src/nucleo/mapa';

const { mapa, cosas } = crearMundo();
const INICIO: Casilla = [120, 269];
const ANCLAS = ['nela', 'galo', 'horno', 'baranda', 'patio_bruma', 'corredor_seco', 'caja_servicio', 'pasarela_molino', 'compuerta_vieja'];

test('nada de lo colocado se encima', () => {
	const visto = new Map<string, string>();
	for (const c of COSAS.filter((k) => k.bloquea)) {
		const libres = new Set((c.libres ?? []).map(String));
		for (let y = 0; y < c.b; y++)
			for (let x = 0; x < c.a; x++) {
				if (libres.has(String([x, y]))) continue;
				const k = `${c.i + x},${c.j + y}`;
				expect(`${k} ${visto.get(k) ?? 'libre'} ← ${c.id}`).toBe(`${k} libre ← ${c.id}`);
				visto.set(k, c.id);
			}
	}
});

test('nada tapa el canal, el puente ni las calles de la plaza', () => {
	for (const c of COSAS.filter((k) => k.bloquea && k.id !== 'compuerta')) expect(['~', '=']).not.toContain(mapa.terreno(c.i, c.j));
});

test('todas las piezas están en el atlas', () => {
	const propias = new Set(['compuerta', 'horno']);
	for (const id of ['horno-apagado', 'horno-encendido', ...[0, 1, 2, 3, 4, 5].map((i) => `rueda-${i}`)]) expect(Object.keys(atlas)).toContain(id);
	for (const c of cosas) if (!propias.has(c.id)) expect(Object.keys(atlas)).toContain(c.id);
	for (const v of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']) {
		expect(Object.keys(atlas)).toContain(`v-quieto-${v}-0`);
		for (let i = 0; i < 8; i++) for (const e of ['caminar', 'correr']) expect(Object.keys(atlas)).toContain(`v-${e}-${v}-${i}`);
	}
});

test('se camina del inicio a cada ancla y de vuelta, sin pisar nada', () => {
	expect(mapa.bloqueada(...INICIO)).toBe(false);
	const yo = new Caminante(mapa, INICIO);
	for (const id of ANCLAS) {
		const a = mapa.ancla(id);
		for (const meta of [a.tile, INICIO] as Casilla[]) {
			expect(`${id}: ${yo.irA(meta)}`).toBe(`${id}: ${meta}`);
			for (let n = 0; n < 60 * 90 && yo.estado === 'caminando'; n++) {
				yo.avanzar(1 / 60);
				expect(mapa.bloqueada(...yo.casilla)).toBe(false);
			}
			expect(yo.casilla).toEqual([...meta]);
		}
	}
});

test('se cruza el puente y nadie sale de la muestra', () => {
	const yo = new Caminante(mapa, INICIO);
	expect(yo.irA([92, 281])).toEqual([92, 281]);
	const [x0, y0, x1, y1] = LIMITE;
	for (let x = x0 - 1; x <= x1 + 1; x++) for (const y of [y0 - 1, y1 + 1]) expect(mapa.bloqueada(x, y)).toBe(true);
	for (let y = y0 - 1; y <= y1 + 1; y++) for (const x of [x0 - 1, x1 + 1]) expect(mapa.bloqueada(x, y)).toBe(true);
});

test('la proyección es la del juego a la mitad y la plaza es de losa', () => {
	expect(aIso(1, 0)).toEqual({ u: 16, v: 8 });
	const p = deIso(...(Object.values(aIso(127.3, 274.8)) as [number, number]));
	expect(p.x).toBeCloseTo(127.3);
	expect(p.y).toBeCloseTo(274.8);
	expect(sueloEn(mapa, 128, 279)).toBe('piedra');
	expect(sueloEn(mapa, 97, 260)).toBe('agua');
});
