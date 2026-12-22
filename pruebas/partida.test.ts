// Núcleo de la primera sesión jugable. Portado de las pruebas de Arais (verificar.mjs y
// folio/prueba.mjs) a bun test, contra el mapa real del arco.
import { describe, expect, test } from 'bun:test';
import { actuar, LUGARES, nueva, recuperar, registrarMagia, type Partida } from '../src/nucleo/partida';
import { lanzar, PIEZAS, probar } from '../src/nucleo/folio';
import { mapa } from './apoyo';

describe('partida (verificar.mjs de Arais)', () => {
	let p: Partida;
	/** Una acción y, como en el juego, guardar y recuperar después de cada una. */
	const paso = (l: string, a = 'Examinar') => {
		p = actuar(p, l, a).p;
		p = recuperar(JSON.stringify(p));
	};

	test('las anclas de la sesión existen y se pisan en el mapa del arco', () => {
		for (const id of [...LUGARES, 'inicio']) {
			const [x, y] = mapa.ancla(id).tile;
			expect(mapa.bloqueada(x, y)).toBe(false);
		}
	});

	test('investigación: compuerta y eco sin combate ni folio', () => {
		p = nueva();
		paso('compuerta_vieja', 'Abrir compuerta');
		expect(p).toEqual(nueva());
		paso('galo', 'Hablar');
		paso('pasarela_molino');
		paso('compuerta_vieja', 'Abrir compuerta');
		paso('patio_bruma');
		paso('baranda');
		paso('caja_servicio');
		paso('caja_servicio', 'Ajustar varilla');
		expect(p.diario).toContain('eco');
		expect(p.diario).toContain('molino');
		expect(p.victorias).toBe(0);
	});

	test('pasarela y Galo en cualquier orden abren la compuerta', () => {
		p = nueva();
		paso('pasarela_molino');
		paso('galo', 'Hablar');
		paso('compuerta_vieja', 'Abrir compuerta');
		expect(p.diario).toContain('molino');
	});

	test('examinar la caja antes de reunir pistas da una pista útil', () => {
		p = nueva();
		paso('caja_servicio');
		const r = actuar(p, 'caja_servicio', 'Ajustar varilla');
		expect(r.texto).toContain('baranda');
		expect(r.p.diario).not.toContain('eco');
	});

	test('dos hornadas con recarga: dos panes, una anotación, cero duelos', () => {
		p = nueva();
		for (const a of ['Hornear', 'Amasar', 'Añadir leña', 'Hornear', 'Amasar', 'Ventilar', 'Hornear']) paso('horno', a);
		expect(p.pan).toBe(2);
		expect(p.diario).toEqual(['pan']);
		expect(p.victorias).toBe(0);
		p = registrarMagia(p, 'mesa_molino', 'sei-velar-ri');
		expect(p.diario).toContain('magia');
		// Sin premios duplicados.
		expect(registrarMagia(p, 'mesa_molino', 'sei-velar-ri').diario.filter((k) => k === 'magia')).toHaveLength(1);
	});

	test('sendero: retirada, derrota por contraataque, victoria y retirada que conserva', () => {
		p = nueva();
		for (let i = 0; i < 2; i++) paso('horno', ['Amasar', 'Añadir leña'][i]);
		paso('horno', 'Hornear');
		const duelo = (a: string) => paso('arco_pueblo', a);
		duelo('Entrenar');
		duelo('Retirarse');
		expect(p.combate).toBe(false);
		for (const a of ['Entrenar', 'Atacar', 'Atacar', 'Atacar']) duelo(a);
		expect(p.victorias).toBe(0);
		expect(p.vida).toBe(0);
		expect(p.combate).toBe(false);
		expect(p.pan).toBe(1);
		for (const a of ['Entrenar', 'Atacar', 'Cubrirse', 'Atacar']) duelo(a);
		expect(p.victorias).toBe(1);
		for (const a of ['Entrenar', 'Atacar', 'Cubrirse', 'Retroceder', 'Acercarse']) duelo(a);
		expect(p.vida).toBe(0);
		expect(p.pan).toBe(1);
		expect(p.diario).toContain('duelo');
	});

	test('recuperar rechaza datos rotos o fuera de rango', () => {
		expect(recuperar('{')).toEqual(nueva());
		expect(recuperar(null)).toEqual(nueva());
		expect(recuperar(JSON.stringify({ ...nueva(), horno: 7 }))).toEqual(nueva());
		expect(recuperar(JSON.stringify({ ...nueva(), diario: ['inventado'] }))).toEqual(nueva());
		expect(recuperar(JSON.stringify({ ...nueva(), combate: true, vida: 0 }))).toEqual(nueva());
	});
});

describe('folio (folio/prueba.mjs de Arais)', () => {
	test('8 fórmulas, un solo éxito, repetición y rechazos', () => {
		let h: string[] = [];
		let n = 0;
		for (const a of PIEZAS[0]) for (const b of PIEZAS[1]) for (const c of PIEZAS[2]) {
			const r = probar(h, [a, b, c]);
			h = r.historial;
			n += +r.primera;
			expect(r.texto.length).toBeGreaterThan(0);
		}
		expect(n).toBe(1);
		expect(h).toHaveLength(8);
		expect(probar(h, ['sei', 'velar', 'ri']).primera).toBe(false);
		expect(lanzar(['', 'velar', 'ri']).efecto).toBe('salpica');
		expect(() => lanzar(['sei', 'kar', 'ta'])).toThrow();
		expect(() => lanzar([])).toThrow();
	});
});
