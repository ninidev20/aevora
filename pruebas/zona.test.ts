// Zona «De la fuente al claro»: plano y alturas, la ruta de Arais ida y vuelta, el arroyo, la
// fuente, la puerta, el claro de combate, tocar con altura y el orden de carga.
import { describe, expect, test } from 'bun:test';
import type { Casilla } from '../src/nucleo/mapa';
import { Caminante } from '../src/nucleo/movimiento';
import { chocaCirculo, RADIO } from '../src/nucleo/rutas';
import { casillaEnPantalla, enPantalla, ordenDeCarga, parcheDe } from '../src/zona/dibujo-zona';
import { altoBaseEnCasillas } from '../src/zona/dibujo-zona';
import {
	ALCANCE, alcance, ALTO, alturaEn, ANCHO, CLARO, crearMapa, destinoPara, enClaro, INICIO, nivel, PROPS, PUERTA, terreno, ZONA
} from '../src/zona/zona';

const mapa = crearMapa();

/** Simula a 60 Hz como el navegador; anota casillas, si pisó algo bloqueado y la altura. */
function andar(c: Caminante, meta: Casilla, limite = 120) {
	const destino = c.irA(meta);
	const casillas: Casilla[] = [c.casilla];
	let pisoBloqueado = false;
	let saltoAltura = 0;
	let z = alturaEn(c.x, c.y);
	for (let t = 0; t < limite; t += 1 / 60) {
		c.avanzar(1 / 60);
		if (chocaCirculo(mapa, c.x, c.y, RADIO - 1e-6)) pisoBloqueado = true;
		const nz = alturaEn(c.x, c.y);
		saltoAltura = Math.max(saltoAltura, Math.abs(nz - z));
		z = nz;
		const [x, y] = c.casilla;
		const u = casillas[casillas.length - 1];
		if (u[0] !== x || u[1] !== y) casillas.push([x, y]);
		if (c.estado === 'reposo') break;
	}
	const [fx, fy] = c.casilla;
	return { llego: !!destino && fx === destino[0] && fy === destino[1], casillas, pisoBloqueado, saltoAltura };
}
const pasa = (r: { casillas: Casilla[] }, x: number, y: number) => r.casillas.some((c) => c[0] === x && c[1] === y);

describe('Zona: plano y alturas', () => {
	test('30 × 17, plaza en el nivel 1, prado en el 0 y la escalera baja en cuartos', () => {
		expect([ANCHO, ALTO]).toEqual([30, 17]);
		expect(mapa.ancho).toBe(30);
		expect(nivel(5, 8)).toBe(1);
		expect(terreno(5, 8)).toBe('+');
		expect([nivel(11, 8), nivel(12, 8), nivel(13, 8)]).toEqual([0.75, 0.5, 0.25]);
		expect(nivel(20, 8)).toBe(0);
		expect(terreno(16, 8)).toBe('=');
	});

	test('bloquea justo lo que `walk` dice que no se pisa', () => {
		let n = 0;
		for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) {
			expect(mapa.bloqueada(x, y)).toBe(ZONA.paso[y][x] === '#');
			n++;
		}
		expect(n).toBe(510);
		// La ladera solo se baja por la escalera y el arroyo solo se cruza por el puente.
		for (let y = 0; y < ALTO; y++) {
			for (const x of [11, 12, 13]) expect(mapa.bloqueada(x, y)).toBe(y !== 8);
			expect(mapa.bloqueada(16, y)).toBe(y !== 8);
		}
	});

	test('cada prop está sobre una casilla que no se pisa: nadie lo atraviesa', () => {
		for (const p of PROPS) expect(mapa.bloqueada(p.x, p.y)).toBe(true);
	});

	test('al bajar la escalera la altura cambia suave, sin escalones', () => {
		let previa = alturaEn(10.5, 8.5);
		expect(previa).toBe(1);
		for (let x = 10.5; x <= 14.5; x += 0.05) {
			const z = alturaEn(x, 8.5);
			expect(z).toBeLessThanOrEqual(previa + 1e-12);
			expect(previa - z).toBeLessThan(0.02);
			previa = z;
		}
		expect(alturaEn(14.5, 8.5)).toBe(0);
	});
});

describe('Zona: caminar', () => {
	test('ida y vuelta (5,8) → (23,8): baja por (11-13,8), cruza en (16,8) y no pisa agua ni ladera', () => {
		const c = new Caminante(mapa, INICIO);
		expect(INICIO).toEqual([5, 8]);
		for (const [meta, nombre] of [[[23, 8], 'ida'], [[5, 8], 'vuelta']] as const) {
			const r = andar(c, meta);
			expect(r.llego, nombre).toBe(true);
			expect(r.pisoBloqueado, nombre).toBe(false);
			for (const x of [11, 12, 13, 16]) expect(pasa(r, x, 8), `${nombre} ${x}`).toBe(true);
			for (const [x, y] of r.casillas) {
				if (terreno(x, y) === '~') throw new Error(`${nombre}: pisó el arroyo en ${x},${y}`);
				if (terreno(x, y) === 'e') expect(y).toBe(8);
			}
			expect(r.saltoAltura).toBeLessThan(0.05); // por cuadro
		}
	});

	test('tocar el arroyo lleva a la orilla, nunca al agua', () => {
		for (const y of [0, 3, 5, 12, 16]) {
			const c = new Caminante(mapa, [20, 8]);
			const meta = c.irA([16, y]);
			expect(meta).not.toBeNull();
			expect(terreno(meta![0], meta![1])).not.toBe('~');
		}
	});

	test('rodea la fuente y el banco: de (2,11) a (7,11) sin cruzarlos', () => {
		const c = new Caminante(mapa, [2, 11]);
		const r = andar(c, [7, 11]);
		expect(r.llego).toBe(true);
		expect(r.pisoBloqueado).toBe(false);
		for (const [x, y] of r.casillas) expect(x >= 3 && x <= 6 && y >= 10 && y <= 12 && mapa.bloqueada(x, y)).toBe(false);
		expect(r.casillas.some(([, y]) => y < 10 || y > 12)).toBe(true); // tuvo que salir por arriba o abajo
	});

	test('tocar la casa lleva a la puerta (2,4)', () => {
		for (const t of [[1, 1], [2, 2], [3, 3]] as Casilla[]) expect(destinoPara(t)).toEqual(PUERTA);
		expect(destinoPara([5, 5])).toEqual([5, 5]);
		const c = new Caminante(mapa, INICIO);
		const r = andar(c, destinoPara([2, 2]));
		expect(r.llego).toBe(true);
		expect(c.casilla).toEqual(PUERTA);
	});

	test('cambio de destino en marcha bajando la escalera', () => {
		const c = new Caminante(mapa, INICIO);
		c.irA([23, 8]);
		for (let i = 0; i < 150; i++) c.avanzar(1 / 60);
		expect(c.estado).toBe('caminando');
		const r = andar(c, [9, 14]);
		expect(r.llego).toBe(true);
		expect(r.pisoBloqueado).toBe(false);
	});
});

describe('Zona: claro de combate', () => {
	test('el alcance son pasos cardinales dentro del claro, sin obstáculos', () => {
		expect(CLARO).toEqual([19, 5, 26, 12]);
		const desde: Casilla = [22, 8];
		const a = alcance(mapa, desde);
		expect(a.get('22,8')).toBe(0);
		expect(a.size).toBeGreaterThan(20);
		for (const [k, d] of a) {
			const [x, y] = k.split(',').map(Number);
			expect(enClaro(x, y)).toBe(true);
			expect(mapa.bloqueada(x, y)).toBe(false);
			expect(d).toBeLessThanOrEqual(ALCANCE);
			expect(d).toBeGreaterThanOrEqual(Math.abs(x - 22) + Math.abs(y - 8));
		}
		expect(a.has('27,8')).toBe(false); // fuera del claro
		expect(enClaro(23, 8)).toBe(true);
		expect(enClaro(5, 8)).toBe(false);
	});
});

describe('Zona: tocar con altura y carga', () => {
	test('tocar el centro de cada casilla devuelve esa casilla, aunque esté en alto', () => {
		const cam = { x: 0, y: 0, zoom: 0.9, ancho: 1600, alto: 1200 };
		cam.x = 200;
		cam.y = 400;
		for (let y = 0; y < ALTO; y++) {
			for (let x = 0; x < ANCHO; x++) {
				const p = enPantalla(cam, x + 0.5, y + 0.5, nivel(x, y));
				expect(casillaEnPantalla(cam, p.x, p.y)).toEqual([x, y]);
			}
		}
	});

	test('carga primero el suelo y lo que se ve; el resto del campo después; cada pieza una vez', () => {
		const { orden, vista } = ordenDeCarga(INICIO, 390, 844, 0.75);
		expect(new Set(orden).size).toBe(orden.length);
		expect(new Set(orden)).toEqual(new Set(Object.keys(ZONA.piezas)));
		const primeroNoSuelo = orden.findIndex((id) => !['losa', 'prado', 'senda', 'rio', 'margaritas', 'agua'].includes(id));
		for (const id of orden.slice(0, primeroNoSuelo)) expect(vista.has(id)).toBe(true);
		for (const id of vista) expect(orden.indexOf(id)).toBeLessThan(vista.size);
		expect(vista.size).toBeLessThan(orden.length); // algo del campo queda para después
		expect(parcheDe(20, 8)).toBe('senda');
	});

	test('la base B mide en casillas lo mismo que en la plaza de referencia', () => {
		expect(altoBaseEnCasillas()).toBeCloseTo(219 / 151, 1);
	});
});

describe('Zona: plaza nueva de Arais (solo dibujo)', () => {
	test('no cambia paso, ruta, altura, puerta, claro, dimensiones ni props', async () => {
		const ref = (await import('../arte/fuente-claro/plaza/zona-referencia.json')).default as Record<string, unknown>;
		for (const k of ['paso', 'ruta', 'altura', 'terreno', 'puerta', 'dimensiones', 'casilla', 'subida', 'props', 'claro']) {
			expect(ZONA[k as keyof typeof ZONA] as unknown, k).toEqual(ref[k] as never);
		}
	});

	test('las 16 piezas nuevas están en el manifiesto y los grupos altos no caen en casillas pisables', async () => {
		const { GRUPOS, BORDES, propsPlazaNueva } = await import('../src/zona/adornos');
		const nuevas = ['talud', 'talud-raiz', 'saliente', 'recodo', 'sol', 'sombra-oeste', 'sombra-este', 'sombra-copa', 'boj', 'azalea', 'hortensia', 'maceta', 'hojas', 'petalos', 'helecho', 'raices'];
		for (const id of nuevas) expect(ZONA.piezas[id], id).toBeDefined();
		for (const a of [...GRUPOS, ...BORDES]) {
			const x = Math.round(a.x - 0.5);
			const y = Math.round(a.y - 0.5);
			if (x >= 0 && y >= 0 && x < ANCHO && y < ALTO) expect(mapa.bloqueada(x, y), `${a.id} ${x},${y}`).toBe(true);
		}
		// Los props que bloquean siguen en sus casillas: la plaza nueva solo cambia su tamaño.
		const props = propsPlazaNueva();
		for (const p of props) expect(mapa.bloqueada(Math.floor(p.x), Math.floor(p.y)), p.id).toBe(true);
		expect(props.some((p) => p.id === 'cerezo' && p.x < 11)).toBe(false); // el cerezo sale del tablero
	});

	test('la primera tanda trae el prado y las variantes de suelo que se ven', () => {
		const { orden, vista } = ordenDeCarga(INICIO, 390, 844, 0.75, 'nueva');
		expect(orden[0]).toBe('prado');
		for (const id of ['sol', 'sombra-oeste']) {
			expect(vista.has(id), id).toBe(true);
			expect(orden.indexOf(id)).toBeLessThan(10);
		}
		expect(new Set(orden)).toEqual(new Set(Object.keys(ZONA.piezas)));
	});
});
