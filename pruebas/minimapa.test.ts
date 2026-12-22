import { describe, expect, test } from 'bun:test';
import { pintarFondo, proyeccion } from '../src/juego/minimapa';
import { aIso, type Camara } from '../src/juego/iso';
import { mapa, anc } from './apoyo';

describe('minimapa isométrico', () => {
	const p = proyeccion(mapa.ancho, mapa.alto, 272, 240);

	test('el mapa es un rombo: las cuatro esquinas caen en sus vértices', () => {
		const W = mapa.ancho;
		const H = mapa.alto;
		const arriba = p.aMini(0, 0); // norte
		const derecha = p.aMini(W, 0); // este
		const abajo = p.aMini(W, H); // sur
		const izquierda = p.aMini(0, H); // oeste
		expect(arriba.x).toBeCloseTo((H / (W + H)) * 272);
		expect(izquierda.x).toBeCloseTo(0);
		expect(derecha.x).toBeCloseTo(272);
		expect(abajo.y).toBeGreaterThan(derecha.y);
		expect(abajo.y).toBeLessThanOrEqual(p.alto + 1e-9);
		expect(arriba.y).toBeGreaterThan(0); // margen para lo alto del borde norte
	});

	test('mismo norte que la cámara: el este va abajo a la derecha y el sur abajo a la izquierda', () => {
		for (const [a, b] of [['inicio', 'faro_entrada'], ['mesa_molino', 'horno'], ['balanza', 'salia']] as const) {
			const [ax, ay] = anc(a);
			const [bx, by] = anc(b);
			const ma = p.aMini(ax, ay);
			const mb = p.aMini(bx, by);
			const ia = aIso(ax, ay);
			const ib = aIso(bx, by);
			// Misma dirección y proporción que en la pantalla del juego.
			expect(Math.sign(mb.x - ma.x)).toBe(Math.sign(ib.x - ia.x));
			expect(Math.sign(mb.y - ma.y)).toBe(Math.sign(ib.y - ia.y));
			expect((mb.x - ma.x) / p.f).toBeCloseTo((ib.x - ia.x) / 32);
			expect((mb.y - ma.y) / p.f).toBeCloseTo((ib.y - ia.y) / 32);
		}
	});

	test('tocar el minimapa lleva a la casilla que se ve ahí', () => {
		for (const a of mapa.anclas) {
			const m = p.aMini(a.tile[0] + 0.5, a.tile[1] + 0.5);
			const w = p.deMini(m.x, m.y);
			expect([Math.floor(w.x), Math.floor(w.y)]).toEqual([...a.tile]);
		}
	});

	test('el marco de la cámara rodea a quien está en el centro de la pantalla', () => {
		const [x, y] = anc('horno');
		const iso = aIso(x + 0.5, y + 0.5);
		const cam: Camara = { x: iso.x, y: iso.y, zoom: 0.61, ancho: 390, alto: 844 };
		const [vx, vy, vw, vh] = p.vista(cam);
		const m = p.aMini(x + 0.5, y + 0.5);
		expect(m.x).toBeCloseTo(vx + vw / 2);
		expect(m.y).toBeCloseTo(vy + vh / 2);
		expect(vw / vh).toBeCloseTo(390 / 844);
	});

	test('fondo: fuera del rombo transparente, suelo dentro y edificios levantados con techo y fachada', () => {
		const img = { width: p.ancho, height: p.alto, data: new Uint8ClampedArray(p.ancho * p.alto * 4) };
		pintarFondo(img, p, {
			ancho: mapa.ancho,
			alto: mapa.alto,
			color: (x, y) => (mapa.esHuella(x, y) ? '#ff0000' : '#00ff00'),
			altura: (x, y) => (mapa.esHuella(x, y) ? 240 : 0)
		});
		const px = (x: number, y: number) => {
			const i = (Math.round(y) * img.width + Math.round(x)) * 4;
			return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
		};
		expect(px(1, 1)[3]).toBe(0); // esquina: fuera del rombo
		const ini = p.aMini(anc('inicio')[0] + 0.5, anc('inicio')[1] + 0.5);
		expect(px(ini.x, ini.y)).toEqual([0, 255, 0, 255]);
		// Encima del pie de la panadería (al norte en pantalla) se ve su fachada o su techo.
		const horno = p.aMini(anc('horno')[0] + 0.5, anc('horno')[1] - 3);
		const sube = (240 / 32) * p.f;
		const encima = px(horno.x, horno.y - sube - 1);
		expect(encima[0]).toBeGreaterThan(100);
		expect(encima[1]).toBe(0);
	});
});
