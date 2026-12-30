// Junta el terreno y todo lo colocado en listas listas para dibujar. No usa la pantalla: así lo
// comparten el juego (escena.js), las pruebas y las vistas de trabajo.
import * as T from 'three';
import { ARCO, azar, AGUA, crearPueblo, H, HONDO, nivel, PENAS, PUENTES, rio, suelo, TERRAZA, W } from './trazado.ts';
import { armarTerreno, pintarSuelo } from './terreno.js';
import { enFlores, enPrado, PASO } from './claro.ts';

const G = Math.PI / 2;

/** Todo lo quieto, con su matriz: { id, matriz, x, y, z, tapa }. */
export function colocar(pueblo) {
	const cosas = [];
	const o = new T.Object3D();
	const poner = (id, x, y, alto, giro = 0, s = 1, tapa = false) => {
		o.position.set(x, alto, y);
		o.rotation.set(0, giro, 0);
		if (Array.isArray(s)) o.scale.set(...s);
		else o.scale.setScalar(s);
		o.updateMatrix();
		cosas.push({ id, x, y, z: alto, giro, s: Array.isArray(s) ? s[1] : s, matriz: o.matrix.clone(), tapa, fuera: false });
	};
	for (const c of pueblo.cosas) {
		if (c.id === 'molino') continue; // tiene partes que se mueven
		const agua = c.id === 'bote' ? -AGUA + 0.2 : 0;
		poner(c.id, c.x, c.y, nivel(Math.floor(c.x), Math.floor(c.y)) + agua + (c.alto ?? 0), c.giro, c.s, /casa|tienda|pana|roble|otono|pino|cerezo|manzano|fuente|surtidor|pozo|horno|forja|puesto|farol|carreta/.test(c.id) && !c.id.endsWith('-lejos'));
	}
	poner('glicinas', PASO.x, PASO.y, TERRAZA, G, 1, true);
	poner('arco', ARCO.x, ARCO.y, TERRAZA, 0, 1, true);
	for (const [k, id] of ['espada', 'ballesta', 'baculo'].entries()) poner(id, 41.8 + k * 0.82, 9.35, TERRAZA + 0.08);
	for (const [x, y, n] of PENAS) poner(`pena-${n}`, x + 0.5, y + 0.5, TERRAZA);
	poner('canaleta', 28.5, 24.75, TERRAZA);
	for (const p of PUENTES) {
		const h = nivel(p.x + (p.a >> 1), p.y - 1 < 0 ? p.y : p.y - 1);
		const x = p.x + p.a / 2;
		const y = p.y + p.b / 2;
		if (p.tipo === 'tabla') poner('tabla', x, y, h + 0.06, 0, [0.96, 1, p.b / 3 + 0.06]);
		else poner(`puente-${p.tipo}`, x, y, h - 0.02, 0, [p.a / 3.7, 1.72, 1.66]);
	}
	// Cercas en los bordes altos, donde se camina cerca.
	for (const [x, y, lado] of pueblo.cantos) {
		if (x < 1 || y < 3 || (x > 66 && x < 81) || nivel(x, y) === HONDO) continue;
		const h = nivel(x, y);
		if (lado === 's') poner('cerca', x + 0.5, y + 0.78, h);
		else if (lado === 'e') poner('cerca', x + 0.78, y + 0.5, h, G);
	}
	// Hierbas, flores, juncos y nenúfares.
	for (let y = -4; y < H + 4; y++)
		for (let x = -4; x < W + 4; x++) {
			if (PENAS.some((p) => p[0] === x && p[1] === y)) continue;
			const c = suelo(x + 0.5, y + 0.5);
			const r = azar(x, y, 71);
			const px = x + 0.2 + azar(x, y, 72) * 0.6;
			const py = y + 0.2 + azar(x, y, 73) * 0.6;
			const h = nivel(x, y);
			if (c === 'pasto' && suelo(px, py) === 'pasto') {
				if (enFlores(px, py) && r < (enPrado(x, y) ? 0.3 : 0.72)) poner(['flor-violeta', 'flor-rosa', 'flor-violeta', 'flor-amarilla'][Math.floor(azar(x >> 1, y >> 1, 77) * 4)], px, py, h, azar(x, y, 74) * 6, 1.1 + azar(x, y, 75) * 0.5);
				else if (r < 0.16) poner('mata', px, py, h, azar(x, y, 74) * 3, 0.9 + azar(x, y, 75) * 0.5);
				else if (r < 0.25) poner(['flor-rosa', 'flor-amarilla', 'flor-violeta'][Math.floor(azar(x >> 2, y >> 2, 76) * 3)], px, py, h, azar(x, y, 74) * 6, 1 + azar(x, y, 75) * 0.4);
				else if (r < 0.263 && !enPrado(x, y) && pueblo.mapa.bloqueada(x, y) === false && x > 1 && x < W - 2) poner('arbusto', px, py, h, azar(x, y, 74) * 6, 0.62 + azar(x, y, 75) * 0.2);
			} else if (c === 'arena' && r < 0.2 && (x > 80 || (Math.abs(y - 40.5) > 3 && Math.abs(y - 59.5) > 3))) poner('juncos', px, py, h, azar(x, y, 74) * 6, 0.8 + azar(x, y, 75) * 0.4);
			else if (c === 'estanque' && r < 0.3) poner('nenufar', px, py, h - AGUA + 0.02, azar(x, y, 74) * 6, 0.8 + azar(x, y, 75) * 0.4);
			else if (c === 'rio' && r < 0.035 && Math.abs(px - rio(py)) > 1.7) poner('roca', px, py, h - AGUA - 0.18, azar(x, y, 74) * 6, 0.6 + azar(x, y, 75) * 0.35);
		}
	return cosas;
}

export function crearMundo() {
	const pueblo = crearPueblo();
	return { pueblo, cosas: colocar(pueblo), terreno: armarTerreno(), textura: pintarSuelo() };
}
/** Dónde van el molino y su rueda. */
export const MOLINO = { x: 25.6, y: 26.1 };
export const RUEDA = { x: 28.55, y: 26.75, alto: 0.42 };
