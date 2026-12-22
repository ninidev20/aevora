// Base B: capas, ancla de los pies, escala de la plaza, volteo al girar, orden por los pies,
// selección por toque, ranuras de equipo, carga en segundo plano y los seis de la plaza.
import { describe, expect, test } from 'bun:test';
import { Caminante } from '../src/nucleo/movimiento';
import {
	AJUSTES_AVATAR, BASE_B, CAJA_VISIBLE, RANURAS, cajaEnPantalla, cargarCapasDespues, capasListas, colocar,
	escalaBase, estadoCapas, miraPara, personajeEn, ponerObjeto, profundidad, usarCapas, type Mira
} from '../src/juego/avatar';
import { anguloEnPantalla, HOJA, AJUSTES_SPRITE } from '../src/juego/sprite';
import { aIso } from '../src/juego/iso';
import { PUESTOS_PLAZA, poblarPlaza } from '../src/juego/plaza';
import { caminar, mapa, plano } from './apoyo';

describe('Base B', () => {
	test('seis capas en el orden de avatar.json, lienzo de 330 × 685 y pies en (165, 640)', () => {
		expect(BASE_B.layers).toEqual(['brazo-der', 'pierna-der', 'pierna-izq', 'torso', 'cabeza', 'brazo-izq']);
		expect(BASE_B.size).toEqual([330, 685]);
		expect(BASE_B.anchor).toEqual([165, 640]);
	});

	test('cada capa se dibuja desde (x − 165s, y − 640s) con tamaño (330s, 685s)', () => {
		for (const zoom of [0.6, 1, 1.7]) {
			const s = escalaBase(zoom);
			expect(s).toBeCloseTo((AJUSTES_AVATAR.altoLienzo * zoom) / 685, 12);
			const r = colocar(200, 300, zoom);
			expect(r.x).toBeCloseTo(200 - 165 * s, 9);
			expect(r.y).toBeCloseTo(300 - 640 * s, 9);
			expect(r.ancho).toBeCloseTo(330 * s, 9);
			expect(r.alto).toBeCloseTo(685 * s, 9);
		}
	});

	test('mide como los aldeanos de la plaza y más que el Viajero (no se reduce otra vez)', () => {
		const [, y0, , y1] = CAJA_VISIBLE;
		const visible = (y1 - y0) * escalaBase(1);
		expect(visible).toBeGreaterThan(95);
		expect(visible).toBeLessThan(104);
		expect(visible / AJUSTES_SPRITE.altoEnPantalla).toBeGreaterThan(1.5);
		// En la plaza de referencia la coronilla queda a 219/151 anchos de casilla sobre el centro.
		const coronillaAncla = (BASE_B.anchor[1] - y0) * escalaBase(1);
		expect(coronillaAncla / 64).toBeCloseTo(219 / 151, 1);
		expect(HOJA.altoFigura).toBeGreaterThan(0);
	});

	test('al voltearse, los pies no se mueven y la caja se refleja sobre ellos', () => {
		for (const zoom of [0.75, 1, 2]) {
			const a = cajaEnPantalla(100, 400, zoom, 1);
			const b = cajaEnPantalla(100, 400, zoom, -1);
			expect(b.ancho).toBeCloseTo(a.ancho, 9);
			expect(b.y).toBeCloseTo(a.y, 9);
			// Reflejo: lo que estaba a d px a la derecha de los pies queda a d px a la izquierda.
			expect(100 - b.x).toBeCloseTo(a.x + a.ancho - 100, 9);
			// Los pies siguen dentro de la caja y abajo, en el mismo punto.
			expect(a.x).toBeLessThan(100);
			expect(a.x + a.ancho).toBeGreaterThan(100);
			expect(a.y + a.alto).toBeGreaterThan(400);
		}
	});

	test('mira a la derecha o volteada según el lado de la pantalla; recto arriba o abajo conserva el lado', () => {
		// Rumbo en el mundo que va derecho a la derecha de la pantalla: (1, −1).
		const derecha = Math.atan2(-1, 1);
		const izquierda = Math.atan2(1, -1);
		const abajo = Math.atan2(1, 1);
		const arriba = Math.atan2(-1, -1);
		expect(anguloEnPantalla(derecha)).toBeCloseTo(0, 9);
		expect(miraPara(derecha, -1).mira).toBe(1);
		expect(miraPara(izquierda, 1).mira).toBe(-1);
		for (const previa of [1, -1] as Mira[]) {
			expect(miraPara(abajo, previa).mira).toBe(previa);
			expect(miraPara(arriba, previa).mira).toBe(previa);
		}
	});

	test('al caminar de ida y vuelta se voltea, y en el borde no parpadea', () => {
		const c = new Caminante(mapa, plano(38, 89));
		let mira: Mira = 1;
		let vista: ReturnType<typeof miraPara>['vista'] | undefined;
		const lados = new Set<Mira>();
		let cambios = 0;
		for (const meta of [plano(44, 89), plano(36, 89), plano(44, 90)]) {
			c.irA(meta);
			for (let i = 0; i < 600 && c.estado === 'caminando'; i++) {
				c.avanzar(1 / 60);
				if (c.rapidez <= 0.05) continue;
				const r = miraPara(c.rumbo, mira, vista);
				if (r.mira !== mira) cambios++;
				mira = r.mira;
				vista = r.vista;
				lados.add(mira);
			}
		}
		expect(lados).toEqual(new Set([1, -1]));
		expect(cambios).toBeLessThanOrEqual(4);
	});

	test('se ordenan por la posición de los pies, con la misma regla que las casas', () => {
		const delante = { x: 40.5, y: 88.5 };
		const detras = { x: 40.5, y: 85.5 };
		expect(profundidad(delante)).toBeGreaterThan(profundidad(detras));
		// La casa de la plaza (x 40-41, y 86-87) se dibuja después del de atrás y antes del de adelante.
		const claveCasa = 41 + 87 + 1;
		expect(profundidad(detras)).toBeLessThan(claveCasa);
		expect(profundidad(delante)).toBeGreaterThan(41 + 86 + 1);
	});

	test('un toque elige al personaje de más adelante entre los que cubren el punto', () => {
		const zoom = 1;
		const atras = { ...aIso(40.5, 85.5), mundo: { x: 40.5, y: 85.5 }, mira: 1 as Mira };
		const frente = { ...aIso(41.5, 86.5), mundo: { x: 41.5, y: 86.5 }, mira: 1 as Mira };
		// Los dos están en la misma vertical de pantalla, uno tapa al otro.
		expect(atras.x).toBeCloseTo(frente.x, 9);
		const lista = [frente, atras];
		expect(personajeEn(lista, frente.x, frente.y - 40, zoom)).toBe(0);
		expect(personajeEn([atras, frente], frente.x, frente.y - 40, zoom)).toBe(1);
		// La cabeza del de atrás asoma por encima del de adelante: tocarla lo elige a él.
		expect(personajeEn(lista, atras.x, atras.y - 92, zoom)).toBe(1);
		// Lejos de todos: nadie.
		expect(personajeEn(lista, frente.x + 200, frente.y, zoom)).toBe(-1);
		// El margen para el dedo: un poco fuera de la caja todavía cuenta.
		const r = cajaEnPantalla(frente.x, frente.y, zoom, 1);
		expect(personajeEn([frente], r.x - AJUSTES_AVATAR.margenToque + 1, frente.y - 30, zoom)).toBe(0);
	});

	test('doce ranuras según avatar.json, separadas de las capas; un objeto por par', () => {
		expect([...RANURAS] as string[]).toEqual(BASE_B.slots);
		expect(new Set(RANURAS).size).toBe(12);
		for (const r of RANURAS) expect(BASE_B.layers as string[]).not.toContain(r);
		let equipo = ponerObjeto({}, 'guantes', 'guantes-de-cuero');
		equipo = ponerObjeto(equipo, 'botas', 'botas-de-viaje');
		expect(Object.keys(equipo)).toEqual(['guantes', 'botas']); // sin «guante izquierdo/derecho»
		equipo = ponerObjeto(equipo, 'guantes', null);
		expect(equipo).toEqual({ botas: 'botas-de-viaje' });
	});

	test('las capas cargan en segundo plano; si una falla se queda el Viajero, y se puede reintentar', async () => {
		usarCapas(null);
		const pedidas: string[] = [];
		cargarCapasDespues('/aevora/sprites/base-b/', (url) => {
			pedidas.push(url);
			return url.includes('cabeza') ? Promise.reject(new Error('404')) : Promise.resolve({ width: 330, height: 685 } as never);
		});
		expect(estadoCapas()).toBe('esperando');
		expect(capasListas()).toBeNull(); // mientras tanto se dibuja el Viajero
		await new Promise((r) => setTimeout(r, 10));
		expect(pedidas).toEqual(BASE_B.layers.map((n) => `/aevora/sprites/base-b/${n}.webp`));
		expect(estadoCapas()).toBe('fallo');
		expect(capasListas()).toBeNull(); // nunca una base a medias
		cargarCapasDespues('/aevora/sprites/base-b/', () => Promise.resolve({ width: 330, height: 685 } as never));
		await new Promise((r) => setTimeout(r, 10));
		expect(estadoCapas()).toBe('lista');
		expect(capasListas()?.length).toBe(6);
		usarCapas(null);
	});
});

describe('Plaza de prueba', () => {
	test('cinco puestos libres y distintos en la plaza: con quien juega son seis', () => {
		const gente = poblarPlaza(mapa);
		expect(gente.length).toBe(5);
		const casillas = new Set(PUESTOS_PLAZA.map((p) => p.casilla.join(',')));
		casillas.add(mapa.ancla('inicio').tile.join(','));
		expect(casillas.size).toBe(6);
		for (const p of PUESTOS_PLAZA) {
			expect(mapa.bloqueada(p.casilla[0], p.casilla[1])).toBe(false);
			expect(mapa.terreno(p.casilla[0], p.casilla[1])).toBe('+');
		}
		// Uno detrás del pozo y otro delante, para revisar la oclusión.
		expect(mapa.esHuella(...plano(40, 86))).toBe(true);
		const [dx, dy] = plano(40, 85);
		expect(PUESTOS_PLAZA.some((p) => p.casilla[0] === dx && p.casilla[1] === dy)).toBe(true);
	});

	test('cualquiera de los seis cambia de destino en marcha sin pisar casa ni agua', () => {
		const seis = [new Caminante(mapa, mapa.ancla('inicio').tile), ...poblarPlaza(mapa).map((g) => g.caminante)];
		for (const c of seis) {
			c.irA(plano(44, 85));
			for (let i = 0; i < 40; i++) c.avanzar(1 / 60);
			expect(c.estado).toBe('caminando');
			const r = caminar(c, plano(36, 90)); // nuevo destino a media marcha
			expect(r.llego).toBe(true);
			expect(r.pisoBloqueado).toBe(false);
			expect(r.saltoMaximo).toBeLessThan(0.2);
		}
	});
});
