import { expect, test } from 'bun:test';
import * as T from 'three';
import { buscarRuta } from '../src/nucleo/rutas';
import { LUGARES, NOMBRES } from '../src/nucleo/partida';
import { Caminante } from '../src/nucleo/movimiento';
import { crearSesion } from '../src/juego/sesion';
import { enClaro, RINCONES_CLARO, zonaDe } from '../src/pueblo3d/claro';
import { aMini, deMini, medida } from '../src/pueblo3d/minimapa';
import { alcancePasos, crearPasos } from '../src/pueblo3d/pasos';
import { altura, ANCLAS, CLARO, COSAS, crearPueblo, ESCALERAS, esAgua, H, PUENTES, puenteEn, RINCONES, suelo, W } from '../src/pueblo3d/trazado';
import { colocar } from '../src/pueblo3d/mundo.js';
import { MODELOS, malla, vecino, viajero } from '../src/pueblo3d/piezas.js';

const pueblo = crearPueblo();
const { mapa } = pueblo;

test('todos los lugares de las misiones y los rincones se alcanzan caminando', () => {
	for (const id of LUGARES) expect(ANCLAS[id], NOMBRES[id]).toBeDefined();
	for (const [id, t] of [...Object.entries(ANCLAS), ...RINCONES.map((r) => [r.id, r.tile] as const), ['claro', CLARO] as const]) {
		expect(mapa.bloqueada(t[0], t[1]), id).toBe(false);
		expect(buscarRuta(mapa, ANCLAS.inicio, t), id).not.toBeNull();
	}
});
test('no hay saltos: entre dos casillas vecinas por las que se pasa, el suelo sube poco', () => {
	let peor = 0;
	for (let y = 0; y < H - 1; y++)
		for (let x = 0; x < W - 1; x++) {
			if (mapa.bloqueada(x, y)) continue;
			for (const [a, b] of [[1, 0], [0, 1]]) {
				if (mapa.bloqueada(x + a, y + b)) continue;
				peor = Math.max(peor, Math.abs(altura(x + 0.5, y + 0.5) - altura(x + a + 0.5, y + b + 0.5)));
			}
		}
	expect(peor).toBeLessThan(0.65);
});
test('nadie camina sobre el agua fuera de los puentes y el muelle', () => {
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) if (!mapa.bloqueada(x, y) && esAgua(suelo(x + 0.5, y + 0.5))) expect(!!puenteEn(x, y) || (x >= 16 && x <= 18 && y >= 51 && y <= 52), `${x},${y}`).toBe(true);
});
test('los puentes y las escaleras se cruzan de punta a punta', () => {
	for (const p of PUENTES) {
		const [a, b]: [number, number][] = p.eje === 'x' ? [[p.x - 1, p.y + 1], [p.x + p.a, p.y + 1]] : [[p.x, p.y - 1], [p.x, p.y + p.b]];
		expect(buscarRuta(mapa, a, b)?.length, p.tipo).toBeLessThan(p.a + p.b + 6);
	}
	for (const e of ESCALERAS) {
		const [a, b]: [number, number][] = e.baja === 'sur' ? [[e.x + 1, e.y - 1], [e.x + 1, e.y + e.b]] : [[e.x - 1, e.y + 1], [e.x + e.a, e.y + 1]];
		expect(buscarRuta(mapa, a, b)?.length, `${e.x},${e.y}`).toBeLessThan(e.a + e.b + 4);
	}
});
test('se puede llegar a la puerta de cada casa', () => {
	for (const c of COSAS.filter((q) => /^(casa|tienda|panaderia)/.test(q.id))) {
		const [x, y] = c.giro ? [c.x + 3, c.y] : [c.x, c.y + 3];
		const libre = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].map(([a, b]) => [Math.floor(x) + a, Math.floor(y) + b] as [number, number]).find(([a, b]) => !mapa.bloqueada(a, b) && buscarRuta(mapa, ANCLAS.inicio, [a, b]));
		expect(libre, `${c.id} ${c.x},${c.y}`).toBeDefined();
	}
});
test('la investigación del molino se completa caminando y la partida se guarda', () => {
	const datos = new Map<string, string>();
	const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
	const s = crearSesion({ mapa, inicio: ANCLAS.inicio, almacen, caminar: () => {} });
	const yo = new Caminante(mapa, s.casillaInicial);
	const hacer = (id: string, accion: string) => {
		yo.irA(ANCLAS[id]);
		for (let i = 0; i < 6000 && yo.estado === 'caminando'; i++) yo.avanzar(1 / 60);
		s.cuadro(yo, true);
		expect(s.estado.ancla).toBe(id as never);
		s.actuar(accion);
	};
	hacer('nela', 'Hablar');
	hacer('patio_bruma', 'Examinar');
	hacer('baranda', 'Examinar');
	hacer('caja_servicio', 'Examinar');
	s.actuar('Ajustar varilla');
	hacer('galo', 'Hablar');
	hacer('pasarela_molino', 'Examinar');
	hacer('compuerta_vieja', 'Abrir compuerta');
	expect(s.estado.partida.diario).toContain('eco');
	expect(s.estado.partida.diario).toContain('molino');
	const otra = crearSesion({ mapa, inicio: ANCLAS.inicio, almacen, caminar: () => {} });
	expect(otra.casillaInicial).toEqual(ANCLAS.compuerta_vieja);
	expect(otra.estado.partida.diario).toEqual(s.estado.partida.diario);
});
test('cada cosa colocada tiene modelo y las mallas quedan livianas', () => {
	const cosas = colocar(pueblo);
	for (const id of new Set(cosas.map((c: { id: string }) => c.id.replace('-lejos', '')))) expect(MODELOS[id as string], id as string).toBeDefined();
	for (const id of ['casa-roja', 'roble', 'pino-lejos']) expect(malla(id).attributes.position.count / 3).toBeLessThan(4500);
});
test('fundir un modelo no cambia su tamaño: los diseños de Arais quedan como son', () => {
	for (const [id, v] of [['casa-roja', 1.36 * 1.1], ['fuente-cristal', 1.04 * 1.1], ['farol', 1.1]] as const) {
		const g = new T.Group();
		g.add(...MODELOS[id][0]().children);
		const a = new T.Box3().setFromObject(g, true).getSize(new T.Vector3()).multiplyScalar(v);
		const geo = malla(id);
		geo.computeBoundingBox();
		const b = geo.boundingBox!.getSize(new T.Vector3());
		expect(b.x).toBeCloseTo(a.x, 1);
		expect(b.y / a.y).toBeGreaterThan(0.95);
		expect(b.z).toBeCloseTo(a.z, 1);
	}
	for (const f of [viajero(0), viajero(1), viajero(2), vecino(0), vecino(1), vecino(2)]) for (const n of ['pierna0', 'pierna1', 'brazo0', 'brazo1']) expect(f.getObjectByName(n)).toBeDefined();
});

test('de la fuente al claro: se llega caminando desde el arco del sendero, pasando por cada rincón', () => {
	const { mapa } = crearPueblo();
	const yo = new Caminante(mapa, ANCLAS.arco_pueblo);
	const niveles = new Set<number>();
	for (const r of RINCONES_CLARO) {
		expect(yo.irA(r.tile)).toEqual(r.tile);
		for (let k = 0; k < 60 * 60 && yo.estado === 'caminando'; k++) {
			const antes = altura(yo.x, yo.y);
			yo.avanzar(1 / 60);
			// Nadie da un brinco: escaleras y puentes unen las alturas.
			expect(Math.abs(altura(yo.x, yo.y) - antes)).toBeLessThan(0.3);
			niveles.add(Math.round(altura(yo.x, yo.y)));
		}
		expect(yo.casilla).toEqual(r.tile);
		expect(zonaDe(yo.x)).toBe('claro');
	}
	expect(niveles.has(2) && niveles.has(0)).toBe(true);
});
test('practicar pasos: cuatro por turno, rodeando las lajas y sin salir del claro', () => {
	const { mapa } = crearPueblo();
	const bloqueada = (x: number, y: number) => mapa.bloqueada(x, y) || !enClaro(x, y);
	let yo: readonly [number, number] = [122, 16];
	let marcadas = 0;
	const p = crearPasos({ bloqueada, yo: () => yo, quieto: () => true, mover: (c) => (yo = c), marcar: (l) => (marcadas = l.length) });
	p.cuadro('claro', true);
	expect(marcadas).toBe(0);
	p.empezar();
	p.cuadro('claro', true);
	expect(marcadas).toBeGreaterThan(20);
	for (const { casilla: [x, y] } of alcancePasos(bloqueada, yo, 4).values()) expect(bloqueada(x, y)).toBe(false);
	p.tocar(122, 19);
	expect([yo, p.vista.pasos]).toEqual([[122, 19], 1]);
	p.tocar(122, 21);
	expect(yo).toEqual([122, 19]);
	p.otroTurno();
	expect([p.vista.turno, p.vista.pasos]).toEqual([2, 4]);
	p.salir();
	p.cuadro('claro', true);
	expect(marcadas).toBe(0);
});
test('cada zona tiene su minimapa, y tocarlo devuelve el mismo punto', () => {
	for (const [z, x, y] of [['pueblo', 38.5, 66.5], ['pueblo', 70.5, 50.5], ['claro', 104.5, 28.5], ['claro', 122.5, 32.5]] as const) {
		const q = aMini(z, x, y);
		const m = medida(z);
		expect(q.u > 0 && q.v > 0 && q.u < m.w && q.v < m.h).toBe(true);
		const p = deMini(z, q.u, q.v + altura(x, y) * 1.4);
		expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(0.01);
	}
});
