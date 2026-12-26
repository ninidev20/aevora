// La muestra en pixel art usa el mapa del juego: aquí se comprueba que lo colocado no se pisa, que
// todas las anclas de la muestra se alcanzan caminando y que cada pieza existe en el atlas.
import { expect, test } from 'bun:test';
import atlas from '../src/pixel/atlas.json';
import { Andar, PASEO, porCuadro } from '../src/pixel/andar';
import { ACEQUIA, alza, COSAS, crearMundo, LIMITE, PUENTE, sueloEn } from '../src/pixel/mundo';
import { aMini, deMini } from '../src/pixel/minimapa';
import { aIso, deIso } from '../src/pixel/suelo';
import { RUTINAS, Vecino } from '../src/pixel/vecinos';
import { Caminante } from '../src/nucleo/movimiento';
import type { Casilla } from '../src/nucleo/mapa';

const { mapa, cosas } = crearMundo();
const INICIO: Casilla = mapa.ancla('inicio').tile;
const ANCLAS = ['nela', 'galo', 'horno', 'baranda', 'patio_bruma', 'corredor_seco', 'caja_servicio', 'pasarela_molino', 'compuerta_vieja', 'mesa_molino', 'arco_pueblo'];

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
	for (const c of COSAS.filter((k) => k.bloquea && k.id !== 'compuerta')) expect(`${c.id} ${c.i},${c.j} ${sueloEn(mapa, c.i + 0.5, c.j + 0.5)}`).not.toMatch(/agua|puente|acequia/);
});

test('todas las piezas están en el atlas', () => {
	const propias = new Set(['compuerta', 'horno']);
	for (const id of ['horno-apagado', 'horno-encendido', ...[0, 1, 2, 3, 4, 5].map((i) => `rueda-${i}`)]) expect(Object.keys(atlas)).toContain(id);
	for (const c of cosas) if (!propias.has(c.id)) expect(Object.keys(atlas)).toContain(c.id);
	// Las vistas hacia la izquierda se dibujan volteadas.
	for (const v of ['N', 'NE', 'E', 'SE', 'S']) {
		for (let i = 0; i < 3; i++) expect(Object.keys(atlas)).toContain(`v-quieto-${v}-${i}`);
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

test('el pueblo mide 76 × 76, el puente se cruza por el tablero y nadie sale', () => {
	const [x0, y0, x1, y1] = LIMITE;
	expect([x1 - x0 + 1, y1 - y0 + 1]).toEqual([76, 76]);
	const yo = new Caminante(mapa, INICIO);
	expect(yo.irA([90, 281])).toEqual([90, 281]);
	let alto = 0;
	for (let n = 0; n < 60 * 90 && yo.estado === 'caminando'; n++) {
		yo.avanzar(1 / 60);
		if (yo.x > PUENTE.i && yo.x < PUENTE.i + PUENTE.a) expect(yo.casilla[1]).toBe(PUENTE.j + 1);
		alto = Math.max(alto, alza(yo.x, yo.y));
	}
	expect(yo.casilla).toEqual([90, 281]);
	expect(alto).toBeGreaterThan(20);
	expect(alza(...INICIO)).toBe(0);
	for (let x = x0 - 1; x <= x1 + 1; x++) for (const y of [y0 - 1, y1 + 1]) expect(mapa.bloqueada(x, y)).toBe(true);
	for (let y = y0 - 1; y <= y1 + 1; y++) for (const x of [x0 - 1, x1 + 1]) expect(mapa.bloqueada(x, y)).toBe(true);
});

test('la casilla mide 24 × 12 y la plaza es de losa', () => {
	expect(aIso(1, 0)).toEqual({ u: 12, v: 6 });
	const p = deIso(...(Object.values(aIso(127.3, 274.8)) as [number, number]));
	expect(p.x).toBeCloseTo(127.3);
	expect(p.y).toBeCloseTo(274.8);
	expect(sueloEn(mapa, 128, 279)).toBe('piedra');
	expect(sueloEn(mapa, 97, 260)).toBe('agua');
});

test('el paso va con la distancia: ocho cuadros por ciclo, sin patinar, y al parar respira', () => {
	for (const [v, dx, dy] of [['E', 1, -1], ['S', 1, 1], ['SE', 1, 0], ['NW', -1, 0], ['W', -1, 1]] as const) {
		const c = { x: 0, y: 0, rapidez: PASEO, rumbo: Math.atan2(dy, dx), estado: 'caminando' as 'caminando' | 'reposo' };
		const a = new Andar(c);
		const ciclo = porCuadro('caminar', v) * 8;
		const l = Math.hypot(dx, dy);
		const px = Math.hypot(...(Object.values(aIso(dx / l, dy / l)) as [number, number]));
		const visto: number[] = [];
		for (let t = 0, d = 0; d < ciclo * 2; t += 1 / 60, d += (PASEO / 60) * px) {
			const p = a.actualizar(c, t);
			expect([p.andar, p.vista]).toEqual(['caminar', v]);
			if (visto.at(-1) !== p.fotograma) visto.push(p.fotograma);
			c.x += ((dx / l) * PASEO) / 60;
			c.y += ((dy / l) * PASEO) / 60;
		}
		expect(visto.slice(0, 16)).toEqual([6, 7, 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5]);
		// Entre uno y medio y dos ciclos y pico por segundo: un paseo, ni robot ni carrera.
		expect((PASEO * px) / ciclo).toBeGreaterThan(1.5);
		expect((PASEO * px) / ciclo).toBeLessThan(2.3);
		c.estado = 'reposo';
		const quietos = new Set<number>();
		for (let k = 0; k < 600; k++) quietos.add(a.actualizar(c, 100 + k / 60).fotograma);
		expect([...quietos].sort()).toEqual([0, 1, 2]);
	}
});

test('el canal de entrada va de la compuerta a la rueda y se cruza por la pasarela', () => {
	for (const [x, y] of ACEQUIA) expect(mapa.bloqueada(x, y)).toBe(!(x === 104 && (y === 250 || y === 251)));
	expect(sueloEn(mapa, 104.5, 260)).toBe('acequia');
	expect(sueloEn(mapa, 104.5, 250.5)).toBe('puente');
});

test('Nela, Galo y la piedra pasean por casillas libres y con todos sus cuadros', () => {
	const lejos = { x: 150, y: 290, destino: null };
	for (const id of ['nela', 'galo', 'piedra'] as const) {
		const q = new Vecino(id, id === 'piedra' ? null : mapa.ancla(id).tile);
		const cuadros = new Set<string>();
		const puntos = new Set<string>();
		for (let k = 0; k < 60 * 60; k++) {
			const antes = [q.x, q.y];
			q.actualizar(1 / 60, lejos);
			expect(`${id} ${Math.floor(q.x)},${Math.floor(q.y)} ${mapa.bloqueada(Math.floor(q.x), Math.floor(q.y))}`).toEndWith('false');
			expect(Math.hypot(q.x - antes[0], q.y - antes[1])).toBeLessThanOrEqual(RUTINAS[id].ritmo / 60 + 1e-9);
			cuadros.add(q.pieza());
			for (const p of RUTINAS[id].puntos) if (p[0] === q.x && p[1] === q.y) puntos.add(String(p));
		}
		expect(puntos.size).toBe(RUTINAS[id].puntos.length);
		for (const c of cuadros) expect(Object.keys(atlas)).toContain(c);
		expect([...cuadros].filter((c) => c.includes('caminar')).length).toBeGreaterThanOrEqual(8);
	}
});

test('si vas a hablarles vuelven a su puesto, y si te acercas se paran a mirarte', () => {
	for (const id of ['nela', 'galo'] as const) {
		const a = mapa.ancla(id).tile;
		for (let salida = 0; salida < 20; salida += 0.7) {
			const q = new Vecino(id, a);
			for (let t = 0; t < salida; t += 1 / 60) q.actualizar(1 / 60, { x: 150, y: 290, destino: null });
			for (let t = 0; t < 5; t += 1 / 60) q.actualizar(1 / 60, { x: a[0] + 0.5, y: a[1] + 0.5, destino: null });
			expect([q.x, q.y]).toEqual([...RUTINAS[id].puntos[0]]);
			expect(q.pieza()).toContain('quieto');
		}
	}
	const p = new Vecino('piedra', null);
	const d = { x: p.x + 1, y: p.y, destino: null };
	for (let k = 0; k < 600; k++) p.actualizar(1 / 60, d);
	expect([p.x, p.y]).toEqual([...RUTINAS.piedra.puntos[0]]);
});

test('cada casa tiene su puerta al alcance y no hay rincones donde quedarse encerrado', () => {
	const visto = new Set<string>();
	const cola: [number, number][] = [[...INICIO] as [number, number]];
	while (cola.length) {
		const [x, y] = cola.pop()!;
		const k = `${x},${y}`;
		if (visto.has(k) || mapa.bloqueada(x, y)) continue;
		visto.add(k);
		cola.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
	}
	const encerradas: string[] = [];
	for (let y = LIMITE[1]; y <= LIMITE[3]; y++) for (let x = LIMITE[0]; x <= LIMITE[2]; x++) if (!mapa.bloqueada(x, y) && !visto.has(`${x},${y}`)) encerradas.push(`${x},${y}`);
	expect(encerradas).toEqual([]);
	for (const c of COSAS.filter((k) => k.sombra === 'casa')) expect(`${c.id} ${c.i},${c.j} ${[0, 1, 2, 3].some((n) => visto.has(`${c.i + c.a},${c.j + n}`))}`).toEndWith('true');
});

test('el minimapa va y vuelve entre casillas y píxeles', () => {
	for (const [x, y] of [[88.5, 228.5], [124.5, 298.5], [163.5, 303.5]]) {
		const p = aMini(x, y);
		const q = deMini(p.u, p.v);
		expect(q.x).toBeCloseTo(x);
		expect(q.y).toBeCloseTo(y);
	}
});
