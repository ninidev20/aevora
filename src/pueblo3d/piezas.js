// Los modelos del pueblo: los de Arais (../ribera/modelos.js, sin tocar su diseño) y las piezas que
// le faltaban a Aevora, hechas con las mismas formas y colores. Las nuevas son propuesta de Klarihel.
import * as T from 'three';
import { armar, ball, beam, box, gem, lock, make, rand, tube } from '../ribera/modelos.js';

/** Los modelos de Arais miden media casilla por unidad y algo más: con esto quedan a escala del mapa. */
export const K = 1.1;
const lados = [-1, 1];
const C = { madera: 0x824534, roble: 0xb46940, tabla: 0xd89759, carbon: 0x392a3b, marfil: 0xffe6af, laton: 0xffcc64, amarillo: 0xffb521, rojo: 0xc74633, piedra: 0x96909a, crema: 0xead3a7, agua: 0x36c4c5, verde: 0x468768, hoja: 0x92bd44, hondo: 0x26575a, rosa: 0xff7567, violeta: 0x8060b5, azul: 0x3164ac };

/** El mismo modelo con otros colores. */
function teñir(grupo, cambios) {
	for (const m of grupo.children) {
		const c = cambios[m.material.color.getHex()];
		if (c !== undefined) m.material.color.set(c);
	}
	return grupo;
}
const casa = (techo) => teñir(make(2, 0), { [C.rojo]: techo, [C.rojo + 0x080500]: techo + 0x080500 });

function rueda() {
	// Eje a lo ancho (x): la rueda gira en el plano del agua.
	const R = 1.62;
	const n = 16;
	const p = (a, r, x) => [x, Math.sin(a) * r, Math.cos(a) * r];
	for (const s of lados)
		for (let i = 0; i < n; i++) {
			const a = (i * Math.PI * 2) / n;
			const b = ((i + 1) * Math.PI * 2) / n;
			beam(i % 2 ? C.madera : C.roble, p(a, R, s * 0.33), p(b, R, s * 0.33), 0.2);
			if (i % 2 === 0) beam(C.madera, p(a, 0.2, s * 0.3), p(a, R, s * 0.3), 0.13);
		}
	for (let i = 0; i < n; i++) {
		const a = ((i + 0.5) * Math.PI * 2) / n;
		const m = box(i % 2 ? C.tabla : C.roble, 0, Math.sin(a) * (R + 0.08), Math.cos(a) * (R + 0.08), 0.66, 0.09, 0.42);
		m.rotation.x = -a;
	}
	tube(C.carbon, 0, 0, 0, 0.42, 0.95, 0.42, 1, Math.PI / 2);
	tube(C.laton, 0, 0, 0, 0.24, 1.08, 0.24, 1, Math.PI / 2);
}
function horno() {
	box(C.piedra, 0, 0.2, 0, 1.9, 0.4, 1.7);
	box(C.crema, 0, 0.44, 0, 2, 0.12, 1.8);
	const domo = ball(C.crema, 0, 0.86, -0.06, 1.66, 1.62, 1.5);
	domo.material.color.set(0xd9c0a2);
	for (let i = 0; i < 7; i++) {
		const a = Math.PI * (i / 6);
		box(i % 2 ? C.piedra : 0xb3a9ab, Math.cos(a) * 0.45, 0.66 + Math.sin(a) * 0.46, 0.66, 0.21, 0.23, 0.26, a);
	}
	box(C.carbon, 0, 0.76, 0.62, 0.68, 0.5, 0.2);
	ball(C.carbon, 0, 0.98, 0.62, 0.68, 0.34, 0.2);
	box(C.tabla, 0, 0.5, 0.94, 1.1, 0.08, 0.34);
	tube(C.piedra, 0, 1.86, -0.25, 0.5, 0.7, 0.5, 0.9);
	tube(C.crema, 0, 2.24, -0.25, 0.62, 0.14, 0.62);
	for (let i = 0; i < 4; i++) tube(C.roble, -1.12, 0.14 + (i % 2) * 0.2, -0.3 + i * 0.18, 0.2, 0.6, 0.2, 1, 0, Math.PI / 2);
}
function piedra(rota = false) {
	// La piedra con cristales de la lámina 11: roca facetada, geoda azul con dos ojos y patas de guijarro.
	const r = [0x96909a, 0xada5ab, 0x7d7685];
	for (const [x, y, z, w, h, d, c, g] of [[0, 0.78, -0.12, 1.7, 1.36, 1.3, 0, 0.2], [-0.42, 0.98, -0.1, 0.98, 1.06, 1.04, 1, -0.3], [0.44, 0.88, -0.14, 0.96, 1.18, 1.08, 2, 0.4], [0.05, 1.26, -0.2, 1.12, 0.62, 0.92, 1, 0.1], [0, 0.4, 0.02, 1.36, 0.6, 1.14, 2, 0]]) {
		const m = new T.Mesh(new T.IcosahedronGeometry(0.5, 0));
		const b = box(r[c], x, y, z, w, h, d, g, g);
		b.geometry = m.geometry;
	}
	for (let i = 0; i < 9; i++) {
		const a = (i / 9) * Math.PI * 2;
		gem([0x55c7ea, 0x8fe9ff, 0x3b8fd6][i % 3], Math.cos(a) * 0.4, 0.84 + Math.sin(a) * 0.33, 0.5, 0.32, 0.36, 0.42, a);
	}
	ball(0x27396e, 0, 0.84, 0.5, 0.62, 0.5, 0.3);
	for (const s of lados) {
		ball(C.marfil, s * 0.13, 0.86, 0.65, 0.11, 0.17, 0.06);
		// Gastada: le falta un cristal del lado y el del otro quedó en un trozo.
		if (!rota) gem(0x8fe9ff, s * 0.62, 1.4, -0.1, 0.26, 0.5, 0.26, -s * 0.5);
		else if (s > 0) gem(0x8fe9ff, 0.6, 1.3, -0.1, 0.22, 0.24, 0.22, -0.5);
		for (const t of lados) ball(r[1], s * 0.42, 0.12, t * 0.3, 0.36, 0.26, 0.42);
	}
	if (!rota) return void gem(0x55c7ea, 0.1, 1.68, -0.2, 0.3, 0.56, 0.3, 0.16);
	gem(0x55c7ea, 0.1, 1.56, -0.2, 0.26, 0.24, 0.26, 0.16);
	// Grietas que dejan ver la luz de adentro.
	const luz = 0x8fe9ff;
	for (const l of [
		[[-0.7, 1.24, 0.38], [-0.5, 1.02, 0.52], [-0.62, 0.78, 0.5], [-0.46, 0.52, 0.56]],
		[[0.3, 1.46, 0.28], [0.44, 1.2, 0.46], [0.7, 1.08, 0.38], [0.66, 0.78, 0.46]],
		[[0.86, 1.2, -0.2], [0.94, 0.9, -0.06], [0.88, 0.62, -0.24]],
		[[-0.2, 1.52, 0.2], [-0.1, 1.36, 0.36], [-0.26, 1.24, 0.48]]
	])
		for (let i = 1; i < l.length; i++) {
			beam(C.carbon, l[i - 1], l[i], 0.13);
			beam(luz, l[i - 1].map((v, k) => v * (k === 1 ? 1 : 1.05)), l[i].map((v, k) => v * (k === 1 ? 1 : 1.05)), 0.055);
		}
}
function roca() {
	const r = [0x96909a, 0xada5ab, 0x857e8b];
	for (const [x, y, z, w, h, d, c, g] of [[0, 0.32, 0, 1.24, 0.94, 0.98, 0, 0.5], [0.42, 0.2, 0.28, 0.68, 0.52, 0.6, 1, 1.4], [-0.44, 0.18, 0.18, 0.52, 0.42, 0.5, 2, 2]]) {
		const b = box(r[c], x, y, z, w, h, d, 0, g);
		b.geometry = new T.IcosahedronGeometry(0.5, 0);
	}
	ball(C.hoja, -0.1, 0.68, -0.05, 0.46, 0.16, 0.4);
}
function pena(alto) {
	// Una peña de una casilla, por pisos: la piedra de los cortes con pasto encima.
	const r = [0x96909a, 0x8a8490, 0xa39ca4, 0x7f7987];
	for (let n = 0; n < alto; n++)
		for (let f = 0; f < 2; f++)
			for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) box(r[Math.floor(rand() * 4)], i * 0.5 - 0.25, n * 0.72 + f * 0.33 + 0.15, j * 0.5 - 0.25, 0.5 + rand() * 0.06, 0.34, 0.5 + rand() * 0.06);
	for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) box([C.hoja, 0x7aad46, 0x84b94f][(i + j * 2) % 3], i * 0.5 - 0.25, alto * 0.72 - 0.05, j * 0.5 - 0.25, 0.51, 0.1, 0.51);
}
function tocon() {
	tube(C.madera, 0, 0.24, 0, 0.72, 0.5, 0.72, 0.86);
	tube(C.tabla, 0, 0.5, 0, 0.58, 0.05, 0.58);
	tube(C.roble, 0, 0.53, 0, 0.3, 0.03, 0.3);
	for (let i = 0; i < 4; i++) beam(C.madera, [0, 0.2, 0], [Math.cos(i * 1.6 + 0.4) * 0.56, 0.02, Math.sin(i * 1.6 + 0.4) * 0.56], 0.2, 0.4);
	ball(C.rojo, 0.3, 0.58, 0.16, 0.2, 0.13, 0.2);
	tube(C.crema, 0.3, 0.52, 0.16, 0.08, 0.12, 0.08);
}
function flecha() {
	beam(C.roble, [0, 0, -0.45], [0, 0, 0.4], 0.07);
	gem(0xc2ddea, 0, 0, 0.5, 0.16, 0.16, 0.3);
	for (const s of lados) box(C.rojo, s * 0.06, 0, -0.4, 0.08, 0.03, 0.2);
}
function cerca() {
	// Un tramo de una casilla, a lo ancho.
	for (const s of lados) box(C.madera, s * 0.5, 0.36, 0, 0.13, 0.72, 0.13);
	box(C.roble, 0, 0.55, 0, 1, 0.11, 0.07);
	box(C.tabla, 0, 0.3, 0, 1, 0.1, 0.07);
}
function baranda() {
	for (let i = 0; i < 4; i++) box(C.madera, i * 0.8 - 1.2, 0.46, 0, 0.16, 0.92, 0.16);
	for (let i = 0; i < 4; i++) ball(C.laton, i * 0.8 - 1.2, 0.96, 0, 0.18, 0.18, 0.18);
	box(C.roble, 0, 0.76, 0, 2.66, 0.13, 0.12);
	box(C.roble, 0, 0.4, 0, 2.6, 0.1, 0.09);
	// La varilla suelta que golpea.
	beam(0x9fb0bd, [0.4, 1.06, 0.14], [0.86, 0.12, 0.16], 0.07);
}
function cajas() {
	const caja = (x, y, z, t, g) => {
		box(C.roble, x, y, z, t, t, t, 0, g);
		for (const s of lados) {
			box(C.madera, x, y + (s * t) / 2.2, z, t * 1.06, t * 0.12, t * 1.06, 0, g);
		}
		box(C.tabla, x, y, z, t * 1.03, t * 0.13, t * 1.03, 0, g);
	};
	caja(-0.36, 0.34, 0, 0.68, 0.1);
	caja(0.42, 0.3, 0.12, 0.6, -0.25);
	caja(-0.02, 0.96, 0.02, 0.56, 0.4);
}
function muelle() {
	// Tablas de este a oeste sobre el agua, con pilotes.
	for (let i = 0; i < 9; i++) box(i % 2 ? C.roble : C.tabla, i * 0.42 - 1.7, 0.03, 0, 0.4, 0.12, 2, 0, 0);
	for (const s of lados) for (let i = 0; i < 3; i++) tube(C.madera, i * 1.5 - 1.6, -0.1, s * 0.98, 0.24, 1.2, 0.24);
	tube(C.crema, -1.6, 0.42, 0.98, 0.3, 0.12, 0.3);
}
function bote() {
	for (const s of lados) {
		for (let i = 0; i < 6; i++) {
			const q = (k) => [k * 0.46 - 1.38, 0.2 + 0.06 * (k - 3) ** 2 * 0.5, s * 0.52 * Math.sqrt(Math.max(0.02, 1 - ((k - 3) / 3.1) ** 2))];
			beam(C.rojo, q(i), q(i + 1), 0.2);
			const b = (k) => [q(k)[0], q(k)[1] - 0.2, q(k)[2] * 0.8];
			beam(C.madera, b(i), b(i + 1), 0.24);
		}
	}
	box(C.roble, 0, -0.06, 0, 2.2, 0.08, 0.72);
	for (const x of [-0.6, 0.5]) box(C.tabla, x, 0.18, 0, 0.26, 0.07, 0.98);
	beam(C.tabla, [-0.9, 0.34, -0.7], [0.9, 0.3, 0.66], 0.08);
}
function tendedero() {
	for (const s of lados) {
		box(C.madera, s * 1.4, 0.82, 0, 0.14, 1.64, 0.14);
		box(C.roble, s * 1.4, 1.56, 0, 0.12, 0.12, 0.7);
	}
	beam(C.crema, [-1.4, 1.54, 0], [1.4, 1.54, 0], 0.04);
	[[-0.86, 0.62, C.marfil], [-0.12, 0.5, C.azul], [0.52, 0.42, C.rosa], [1.0, 0.34, C.marfil]].forEach(([x, w, c], i) => box(c, x, 1.18 - (i % 2) * 0.06, 0.02, w, 0.7 - (i % 2) * 0.14, 0.05));
}
function calabazas() {
	for (const [x, z, t] of [[-0.5, 0, 0.7], [0.2, 0.24, 0.56], [0.36, -0.3, 0.46]]) {
		for (let i = 0; i < 3; i++) ball(i === 1 ? C.amarillo : 0xe28619, x + (i - 1) * t * 0.26, t * 0.36, z, t * 0.66, t * 0.76, t);
		tube(C.verde, x, t * 0.8, z, 0.1, 0.18, 0.1);
	}
}
function huerta() {
	box(C.madera, 0, 0.1, 0, 3.4, 0.2, 2);
	for (let j = -1; j <= 1; j++) {
		box(0x6d4334, 0, 0.2, j * 0.58, 3.2, 0.16, 0.42);
		for (let i = -3; i <= 3; i++) {
			const [x, z] = [i * 0.46, j * 0.58];
			if (j) for (const s of lados) tube(j < 0 ? C.hoja : C.verde, x + s * 0.06, 0.42, z, 0.13, 0.34, 0.13, 0, s * 0.4, 0, 5);
			else {
				ball(C.verde, x, 0.36, z, 0.36, 0.24, 0.34);
				ball(C.hoja, x, 0.44, z, 0.22, 0.2, 0.22);
			}
			if (j < 0) gem(0xe28619, x, 0.28, z, 0.13, 0.16, 0.13);
		}
	}
}
function espantapajaros() {
	box(C.madera, 0, 0.8, 0, 0.12, 1.6, 0.12);
	box(C.madera, 0, 1.24, 0, 1.36, 0.1, 0.1);
	tube(C.azul, 0, 1.06, 0, 0.62, 0.6, 0.4, 0.7);
	for (const s of lados) {
		beam(C.azul, [s * 0.2, 1.24, 0], [s * 0.56, 1.22, 0], 0.22);
		beam(C.amarillo, [s * 0.56, 1.22, 0], [s * 0.74, 1.14, 0], 0.14, 1.5);
	}
	ball(C.tabla, 0, 1.62, 0, 0.5, 0.48, 0.46);
	for (const s of lados) ball(C.carbon, s * 0.1, 1.64, 0.22, 0.07, 0.09, 0.04);
	tube(C.amarillo, 0, 1.8, 0, 0.92, 0.08, 0.88);
	tube(C.amarillo, 0, 1.96, 0, 0.5, 0.32, 0.5, 0.3);
	tube(C.rojo, 0, 1.86, 0, 0.52, 0.08, 0.52);
}
function tabla() {
	// Paso de tablas para el canal (se cruza a lo hondo).
	for (let i = 0; i < 7; i++) box(i % 2 ? C.roble : C.tabla, 0, 0.02, i * 0.42 - 1.26, 2, 0.12, 0.4);
	for (const s of lados) {
		box(C.madera, s * 0.92, -0.1, 0, 0.16, 0.18, 2.9);
		for (const z of [-1.3, 1.3]) box(C.madera, s * 0.98, 0.34, z, 0.13, 0.8, 0.13);
		box(C.roble, s * 0.98, 0.66, 0, 0.1, 0.1, 2.7);
	}
}
function canaleta() {
	// Lleva el agua del borde de la terraza a la rueda.
	box(C.roble, 0, -0.2, 0, 0.9, 0.1, 1.9);
	for (const s of lados) {
		box(C.madera, s * 0.44, -0.02, 0, 0.1, 0.42, 1.9);
		box(C.madera, s * 0.38, -1.36, 0.72, 0.14, 2.3, 0.14);
	}
	box(C.madera, 0, -0.9, 0.72, 0.9, 0.12, 0.12);
}
function juncos() {
	for (let i = 0; i < 6; i++) {
		const x = Math.cos(i * 2.4) * 0.26;
		const z = Math.sin(i * 2.4) * 0.22;
		const h = 0.7 + rand() * 0.5;
		beam(i % 2 ? C.verde : C.hoja, [x, 0, z], [x * 1.5, h, z * 1.4], 0.08, 0.3);
		if (i % 2) tube(C.madera, x * 1.5, h, z * 1.4, 0.12, 0.28, 0.12);
	}
}
function nenufar() {
	tube(C.verde, 0, 0.02, 0, 0.74, 0.04, 0.74, 1, 0, 0, 9);
	tube(C.hoja, 0.6, 0.02, 0.36, 0.5, 0.04, 0.5, 1, 0, 0, 9);
	for (let i = 0; i < 5; i++) ball(0xffb3c6, Math.cos(i * 1.257) * 0.12, 0.12, Math.sin(i * 1.257) * 0.12, 0.2, 0.16, 0.2);
	ball(C.amarillo, 0, 0.17, 0, 0.12, 0.12, 0.12);
}
function mata() {
	// Las mismas tres hojas de las baldosas de Arais, sueltas.
	for (let k = 0; k < 3; k++) tube(C.verde, k * 0.08 - 0.08, 0.16, 0, 0.12, 0.36, 0.12, 0, 0.28 - k * 0.3, 0, 5);
}
const florecida = (color) => () => {
	mata();
	ball(color, 0, 0.38, 0, 0.17, 0.16, 0.17);
	ball(color, 0.17, 0.27, 0.08, 0.13, 0.12, 0.13);
};
function arbusto() {
	for (const [x, y, z, t, c] of [[0, 0.36, 0, 0.86, C.verde], [0.32, 0.28, 0.14, 0.58, C.hoja], [-0.3, 0.3, 0.1, 0.62, 0x5f9a4f], [0.02, 0.6, -0.04, 0.56, C.hoja]]) ball(c, x, y, z, t, t * 0.84, t);
	for (let i = 0; i < 4; i++) ball(C.rosa, Math.cos(i * 1.7) * 0.34, 0.5 + 0.08 * (i % 2), 0.2 + Math.sin(i * 1.7) * 0.2, 0.12, 0.12, 0.12);
}

// --- La zona de la fuente al claro ---------------------------------------------------------------
/** Un anillo de n bloques alrededor del centro. */
function anillo(n, r, y, w, h, d, colores) {
	for (let i = 0; i < n; i++) {
		const a = ((i + 0.5) * Math.PI * 2) / n;
		box(colores[i % colores.length], Math.sin(a) * r, y, Math.cos(a) * r, w, h, d, 0, a);
	}
}
function surtidor() {
	// La fuente vieja de tres tazas: de aquí sale el agua que guía hasta el claro.
	anillo(12, 1.58, 0.12, 0.92, 0.24, 0.5, [C.piedra, 0x8a8490, 0xa39ca4]);
	anillo(12, 1.5, 0.42, 0.8, 0.4, 0.26, [C.crema, 0xdcc296]);
	tube(C.agua, 0, 0.36, 0, 2.8, 0.2, 2.8, 1, 0, 0, 12);
	tube(C.piedra, 0, 0.7, 0, 0.72, 0.9, 0.72, 0.8, 0, 0, 8);
	for (let i = 0; i < 4; i++) box(C.crema, Math.sin(i * 1.571) * 0.36, 0.7, Math.cos(i * 1.571) * 0.36, 0.2, 0.76, 0.2, 0, i * 1.571);
	tube(C.crema, 0, 1.2, 0, 1.76, 0.2, 1.76, 1.5, 0, 0, 12);
	tube(C.agua, 0, 1.29, 0, 1.5, 0.08, 1.5, 1, 0, 0, 12);
	tube(C.piedra, 0, 1.54, 0, 0.4, 0.56, 0.4, 0.8, 0, 0, 8);
	tube(C.crema, 0, 1.86, 0, 0.98, 0.16, 0.98, 1.5, 0, 0, 10);
	tube(C.agua, 0, 1.94, 0, 0.8, 0.06, 0.8, 1, 0, 0, 10);
	gem(0x55c7ea, 0, 2.42, 0, 0.42, 0.9, 0.42);
	gem(0x8fe9ff, 0.17, 2.2, 0.12, 0.22, 0.44, 0.22, -0.4);
	gem(0x36c4c5, -0.18, 2.2, 0.06, 0.24, 0.5, 0.24, 0.4);
	for (const s of lados) {
		// Musgo en las juntas y dos macetas al pie.
		ball(C.hoja, s * 1.36, 0.6, 0.62, 0.46, 0.16, 0.3);
		ball(C.verde, s * 1.1, 0.62, 1, 0.3, 0.13, 0.26);
	}
}
function forja() {
	// Taller abierto por delante: fragua de piedra, fuelle, muro de entramado y techo de tejas grises.
	const teja = [0x4a5570, 0x566381, 0x3f4a63];
	box(C.piedra, 0, 0.1, 0, 4.1, 0.2, 2.9);
	box(C.crema, 0, 0.22, 0, 3.9, 0.06, 2.7);
	box(C.marfil, 0, 1.4, -1.16, 3.7, 2.3, 0.18);
	for (const x of [-1.8, -0.6, 0.6, 1.8]) box(C.madera, x, 1.4, -1.1, 0.17, 2.36, 0.22);
	for (const y of [0.4, 1.3, 2.1]) box(C.madera, 0, y, -1.09, 3.8, 0.15, 0.2);
	for (const x of [-1.2, 1.2]) beam(C.madera, [x - 0.5, 0.46, -1.02], [x + 0.5, 1.24, -1.02], 0.13);
	for (const s of lados) {
		box(C.madera, s * 1.8, 1.36, 0.5, 0.22, 2.3, 0.22);
		box(C.piedra, s * 1.8, 0.4, 0.5, 0.36, 0.4, 0.36);
		beam(C.madera, [s * 1.8, 2, 0.5], [s * 1.2, 2.46, 0.5], 0.14);
		box(C.roble, s * 1.8, 2.3, -0.3, 0.18, 0.18, 1.9);
	}
	box(C.roble, 0, 2.5, 0.5, 3.8, 0.2, 0.2);
	// La fragua, con brasas y su chimenea.
	box(0x7f7987, -1, 0.62, 0.3, 1.3, 0.8, 1.2);
	for (const [x, y, z, k] of [[-1.4, 0.5, 0.92, 0], [-0.8, 0.5, 0.92, 1], [-1.1, 0.84, 0.92, 2], [-0.6, 0.84, 0.92, 0]]) box([0x96909a, 0x8a8490, 0xa39ca4][k], x, y, z, 0.5, 0.3, 0.06);
	box(C.carbon, -1, 1.04, 0.3, 1.1, 0.1, 1);
	for (let i = 0; i < 6; i++) gem(i % 2 ? 0xff7a2c : 0xffb521, -1.3 + (i % 3) * 0.3, 1.13, 0.2 + (i > 2 ? 0.36 : 0), 0.3, 0.26, 0.3, i);
	box(C.piedra, -1, 1.2, -0.66, 1.2, 1.9, 0.6);
	box(C.carbon, -1, 1.4, -0.34, 0.8, 0.6, 0.06);
	box(C.piedra, -1, 2.7, -0.66, 0.56, 2.2, 0.56);
	box(C.crema, -1, 3.84, -0.66, 0.74, 0.16, 0.74);
	// Fuelle, cubeta y herramientas colgadas.
	box(C.rojo, 0.08, 0.86, 0.3, 0.7, 0.34, 0.46, 0.12);
	box(C.madera, 0.08, 1.06, 0.3, 0.8, 0.07, 0.52, 0.12);
	tube(C.roble, 0.86, 0.46, 0.9, 0.52, 0.46, 0.52, 1.1);
	tube(C.agua, 0.86, 0.7, 0.9, 0.46, 0.03, 0.46);
	for (let i = 0; i < 4; i++) {
		beam(0x9fb0bd, [0.2 + i * 0.42, 1.9, -0.98], [0.2 + i * 0.42, 1.36, -0.98], 0.07);
		box(i % 2 ? 0x9fb0bd : C.laton, 0.2 + i * 0.42, 1.36, -0.96, 0.24, 0.14, 0.08);
	}
	box(C.tabla, 1.3, 0.78, -0.62, 1, 0.1, 0.56);
	for (const s of lados) box(C.madera, 1.3 + s * 0.4, 0.5, -0.62, 0.1, 0.5, 0.46);
	gem(0xc2ddea, 1.1, 0.9, -0.6, 0.12, 0.1, 0.6);
	// Techo de una sola agua hacia atrás y un alero corto adelante: así se ve la fragua.
	for (let r = 0; r < 5; r++)
		for (let i = 0; i < 8; i++) {
			if (r === 1 && (i === 1 || i === 2)) continue; // por aquí sale la chimenea
			box(teja[Math.floor(rand() * 3)], i * 0.56 - 1.96, r < 4 ? 2.46 + r * 0.2 : 3.02, r < 4 ? -1.36 + r * 0.46 : 0.5, 0.54, 0.13, 0.56).rotation.x = r < 4 ? -0.41 : 0.55;
		}
	box(C.madera, 0, 3.24, 0.24, 4.6, 0.18, 0.22);
	for (const s of lados) beam(C.madera, [s * 2.24, 3.2, 0.24], [s * 2.24, 2.34, -1.6], 0.16);
	for (const s of lados) beam(C.madera, [s * 2.24, 3.2, 0.24], [s * 2.24, 2.84, 0.8], 0.16);
	// El letrero: un martillo.
	beam(C.madera, [1.8, 2.3, 0.5], [1.8, 2.3, 1.2], 0.1);
	box(C.roble, 1.8, 1.96, 1.1, 0.08, 0.5, 0.6);
	box(C.laton, 1.86, 2.06, 1.1, 0.06, 0.13, 0.34);
	box(C.laton, 1.86, 1.9, 1.1, 0.05, 0.26, 0.08);
}
function yunque() {
	tube(C.madera, 0, 0.2, 0, 0.62, 0.42, 0.62, 0.9);
	box(0x4a5570, 0, 0.48, 0, 0.36, 0.2, 0.3);
	box(0x6b7a94, 0, 0.66, 0, 0.8, 0.2, 0.34);
	gem(0x6b7a94, 0.5, 0.68, 0, 0.42, 0.2, 0.28);
	beam(C.roble, [-0.1, 0.82, -0.16], [-0.16, 0.8, 0.36], 0.07);
	box(0x9fb0bd, -0.1, 0.84, -0.16, 0.3, 0.16, 0.16);
}
function puesto() {
	// Puesto de flores y fruta con toldo a rayas.
	box(C.roble, 0, 0.42, 0.18, 2.6, 0.84, 0.86);
	for (let i = 0; i < 5; i++) box(i % 2 ? C.tabla : C.madera, i * 0.52 - 1.04, 0.42, 0.63, 0.5, 0.78, 0.05);
	box(C.tabla, 0, 0.88, 0.2, 2.8, 0.1, 1);
	for (const s of lados) {
		box(C.madera, s * 1.26, 1.2, -0.42, 0.14, 2.4, 0.14);
		box(C.madera, s * 1.26, 1, 0.62, 0.12, 2, 0.12);
	}
	for (let i = 0; i < 7; i++) {
		const c = i % 2 ? C.marfil : C.rosa;
		box(c, i * 0.42 - 1.26, 2.2, 0.16, 0.42, 0.1, 1.5).rotation.x = 0.3;
		ball(c, i * 0.42 - 1.26, 1.94, 0.88, 0.42, 0.3, 0.12);
	}
	[[C.rojo, C.amarillo], [C.hoja, C.verde], [0xffb3c6, 0xb18be0], [C.laton, C.rosa]].forEach((l, k) => {
		box(C.madera, k * 0.62 - 0.94, 0.98, 0.26, 0.54, 0.14, 0.66);
		for (let i = 0; i < 6; i++) ball(l[i % 2], k * 0.62 - 1.08 + (i % 3) * 0.15, 1.1, 0.12 + (i > 2 ? 0.26 : 0), 0.19, 0.2, 0.19);
	});
	ball(C.verde, -1.5, 0.4, 0.6, 0.5, 0.5, 0.5);
	tube(C.rojo, -1.5, 0.16, 0.6, 0.42, 0.32, 0.42, 1.2);
	for (let i = 0; i < 4; i++) ball(0xffb3c6, -1.5 + Math.cos(i * 1.6) * 0.18, 0.6, 0.6 + Math.sin(i * 1.6) * 0.18, 0.15, 0.14, 0.15);
}
function runa() {
	// Piedra parada con un signo que alumbra. El signo es un dibujo sin significado todavía.
	const r = [0x857e8b, 0x96909a, 0x7d7685];
	const m = box(r[1], 0, 0.92, 0, 0.92, 1.84, 0.5, 0.04);
	m.geometry = new T.CylinderGeometry(0.36, 0.52, 1, 6);
	box(r[0], 0, 0.12, 0, 1.3, 0.24, 0.86, 0, 0.2);
	box(r[2], -0.4, 0.2, 0.24, 0.46, 0.4, 0.4, 0, 0.7);
	ball(C.hoja, 0.34, 0.26, 0.3, 0.46, 0.2, 0.36);
	ball(C.verde, -0.08, 1.8, 0, 0.54, 0.16, 0.36);
	const signo = 0x36c4c5;
	box(signo, 0, 1.06, 0.215, 0.09, 0.82, 0.09);
	beam(signo, [0, 1.32, 0.23], [0.2, 1.5, 0.2], 0.09);
	beam(signo, [0, 1.1, 0.24], [-0.2, 1.3, 0.21], 0.09);
	beam(signo, [0, 0.78, 0.25], [0.2, 0.94, 0.23], 0.09);
	gem(signo, 0, 0.6, 0.25, 0.2, 0.2, 0.12);
}
function piedras() {
	// Lajas de distinta altura para rodear, dentro del claro.
	for (const [x, z, h, w, g, c] of [[-0.3, 0.06, 0.92, 0.72, 0.2, 0], [0.34, 0.18, 0.56, 0.66, -0.3, 1], [0.02, -0.34, 0.66, 0.6, 0.5, 2]]) {
		const m = box([0x96909a, 0xa39ca4, 0x857e8b][c], x, h / 2, z, w, h, w * 0.9, 0, g);
		m.geometry = new T.CylinderGeometry(0.44, 0.54, 1, 6);
		ball(C.hoja, x, h, z, w * 0.62, 0.12, w * 0.54);
	}
	gem(0x8fe9ff, 0.52, 0.3, 0.5, 0.24, 0.5, 0.24, -0.3);
	gem(0x55c7ea, 0.7, 0.22, 0.36, 0.18, 0.36, 0.18, -0.6);
}
function colmenas() {
	box(C.madera, 0, 0.34, 0, 2.4, 0.12, 0.72);
	for (const s of lados) for (const t of lados) box(C.madera, s * 1.04, 0.16, t * 0.24, 0.14, 0.34, 0.14);
	for (const [x, k] of [[-0.74, 1], [0, 1.12], [0.74, 0.94]]) {
		for (let i = 0; i < 4; i++) tube(i % 2 ? 0xe9b452 : 0xffcc64, x, 0.5 + i * 0.2 * k, 0, (0.66 - i * 0.12) * k, 0.21 * k, (0.66 - i * 0.12) * k, 0.88, 0, 0, 9);
		ball(0xe9b452, x, 0.46 + 0.8 * k, 0, 0.24, 0.2, 0.24);
		ball(C.carbon, x, 0.56, 0.31 * k, 0.17, 0.17, 0.08);
	}
	for (let i = 0; i < 5; i++) ball([0xb18be0, C.rosa, C.marfil][i % 3], i * 0.5 - 1, 0.16, 0.5, 0.2, 0.2, 0.2);
}
function glicinas() {
	// El arco que anuncia la zona: dos troncos torcidos y un techo de racimos lila.
	for (const s of lados) {
		tube(C.piedra, s * 2.45, 0.2, 0, 0.9, 0.4, 0.9, 0.86);
		beam(C.madera, [s * 2.45, 0.3, 0], [s * 2.32, 1.6, 0.08], 0.36);
		beam(C.madera, [s * 2.32, 1.5, 0.08], [s * 2.5, 2.7, -0.06], 0.3);
		beam(C.madera, [s * 2.5, 2.6, -0.06], [s * 1.2, 3.4, 0], 0.26);
		beam(C.roble, [s * 1.3, 3.34, 0], [0, 3.56, 0], 0.26);
	}
	const lila = [0xb18be0, 0xc9a7ee, 0x9a73d0, 0xe3cdf7];
	for (let i = 0; i < 13; i++) {
		const t = (i / 12) * 2 - 1;
		const y = 3.5 - 0.72 * t * t;
		ball(i % 3 ? C.verde : C.hoja, t * 2.45, y + 0.16, (i % 2) * 0.24 - 0.12, 0.8, 0.46, 0.8);
		for (const z of [-0.26, 0.28]) {
			const h = 0.46 + rand() * 0.5;
			for (let k = 0; k < 3; k++) ball(lila[(i + k) % 4], t * 2.4 + (rand() - 0.5) * 0.16, y - 0.12 - k * h * 0.4, z, 0.36 - k * 0.09, 0.36, 0.36 - k * 0.09);
		}
	}
}

/** Copa redonda como el roble aprobado, con otros colores. */
const CEREZO = { [C.hondo]: 0xb3456f, [C.verde]: 0xef7a9f, [C.hoja]: 0xffb0c8, [C.laton]: 0xffe3ec };
const conManzanas = () => {
	const g = make(1, 0);
	for (const m of g.children)
		if (m.material.color.getHex() === C.laton) {
			m.material.color.set(C.rojo);
			m.scale.multiplyScalar(1.35);
		}
	return g;
};

const nueva = (f, v = 0) => () => armar(f, v);
/** id -> [cómo se arma, escala base, ¿se mece con el viento?]. */
export const MODELOS = {
	// De Arais, tal cual.
	'casa-roja': [() => make(2, 0), 1.36],
	tienda: [() => make(2, 1), 1.36],
	panaderia: [() => make(2, 1), 1.36],
	'fuente-cristal': [() => make(3, 0), 1.04],
	pozo: [() => make(3, 1), 1],
	'fuente-flor': [() => make(3, 2), 1],
	farol: [() => make(4, 0), 1],
	'farol-cristal': [() => make(4, 1), 1],
	'farol-bandera': [() => make(4, 2), 1],
	banco: [() => make(5, 0), 1],
	barriles: [() => make(5, 1), 0.87],
	carreta: [() => make(5, 2), 1],
	cofre: [() => make(11, 0), 1],
	cartel: [() => make(11, 1), 1],
	macetas: [() => make(11, 2), 0.9],
	compuerta: [() => make(12, 0), 1],
	mesa: [() => make(12, 1), 1],
	arco: [() => make(12, 2), 1.5],
	armas: [() => make(12, 3), 1],
	roble: [() => make(1, 0), 1, true],
	otono: [() => make(1, 1), 1, true],
	pino: [() => make(1, 2), 1, true],
	espada: [() => make(8, 0), 0.96],
	ballesta: [() => make(8, 1), 0.96],
	baculo: [() => make(8, 2), 0.96],
	'puente-madera': [() => make(6, 0), 1],
	'puente-piedra': [() => make(6, 1), 1],
	'puente-rojo': [() => make(6, 2), 1],
	// El mismo diseño con otros colores.
	'casa-azul': [() => casa(C.azul), 1.36],
	'casa-jade': [() => casa(C.verde), 1.36],
	'casa-violeta': [() => casa(C.violeta), 1.36],
	cerezo: [() => teñir(make(1, 0), CEREZO), 1, true],
	manzano: [conManzanas, 1, true],
	// Nuevas.
	rueda: [nueva(rueda), 1],
	horno: [nueva(horno), 1],
	roca: [nueva(roca), 1],
	tocon: [nueva(tocon), 1],
	'pena-1': [() => armar(() => pena(1), 3), 0.909],
	'pena-2': [() => armar(() => pena(2), 5), 0.909],
	flecha: [nueva(flecha), 1],
	cerca: [nueva(cerca), 0.909],
	baranda: [nueva(baranda), 0.9],
	cajas: [nueva(cajas), 1],
	muelle: [nueva(muelle), 1],
	bote: [nueva(bote), 1.1],
	tendedero: [nueva(tendedero), 1],
	calabazas: [nueva(calabazas), 1],
	huerta: [nueva(huerta), 1],
	espantapajaros: [nueva(espantapajaros), 1],
	tabla: [nueva(tabla), 0.95],
	canaleta: [nueva(canaleta), 0.909],
	juncos: [nueva(juncos), 1, true],
	nenufar: [nueva(nenufar), 1],
	mata: [nueva(mata), 1],
	'flor-rosa': [nueva(florecida(C.rosa)), 1],
	'flor-amarilla': [nueva(florecida(C.amarillo)), 1],
	'flor-violeta': [nueva(florecida(0xb18be0)), 1],
	arbusto: [nueva(arbusto), 1],
	// De la fuente al claro.
	surtidor: [nueva(surtidor), 1.08],
	forja: [nueva(forja), 1.04],
	yunque: [nueva(yunque), 1],
	puesto: [nueva(puesto), 1],
	runa: [nueva(runa), 1],
	piedras: [nueva(piedras), 1],
	colmenas: [nueva(colmenas), 1],
	glicinas: [nueva(glicinas), 1]
};

// --- De muchas formas sueltas a una sola malla liviana ------------------------------------------
/** ¿Está el punto (en el espacio de la forma, medio lado = 0,5) bien adentro? */
const adentro = {
	SphereGeometry: (p) => p.x * p.x + p.y * p.y + p.z * p.z < 0.215,
	BoxGeometry: (p) => Math.abs(p.x) < 0.499 && Math.abs(p.y) < 0.499 && Math.abs(p.z) < 0.499,
	CylinderGeometry: (p, g) => {
		if (Math.abs(p.y) > 0.499) return false;
		const { radiusTop: a, radiusBottom: b, radialSegments: n } = g.parameters;
		const r = (b + (a - b) * (p.y + 0.5)) * Math.cos(Math.PI / n);
		return p.x * p.x + p.z * p.z < r * r * 0.99;
	}
};
/**
 * Junta las formas de un modelo en una malla con color por vértice. Quita lo que la cámara nunca
 * puede ver: caras metidas dentro de otra forma y caras que miran muy hacia abajo. El dibujo no
 * cambia y pesa menos de la mitad.
 */
export function fundir(partes, escala = 1, luces = []) {
	const pos = [];
	const colores = [];
	const a = new T.Vector3();
	const b = new T.Vector3();
	const c = new T.Vector3();
	const n = new T.Vector3();
	const q = new T.Vector3();
	for (const m of partes) {
		m.updateMatrix();
		m.userData.inv ??= m.matrix.clone().invert();
		m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere();
		m.userData.bola = m.geometry.boundingSphere.clone().applyMatrix4(m.matrix);
	}
	for (const m of partes) {
		const arr = m.geometry.attributes.position;
		const idx = m.geometry.index;
		const color = m.material.color.clone();
		// Vidrios que alumbran al ocaso: el color va corrido en 2 y la escena lo reconoce (LUZ).
		if (luces.includes(color.getHex())) color.addScalar(LUZ);
		const otras = partes.filter((o) => o !== m && adentro[o.geometry.type] && o.userData.bola.intersectsSphere(m.userData.bola));
		const total = idx?.count ?? arr.count;
		for (let i = 0; i < total; i += 3) {
			a.fromBufferAttribute(arr, idx ? idx.getX(i) : i).applyMatrix4(m.matrix);
			b.fromBufferAttribute(arr, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(m.matrix);
			c.fromBufferAttribute(arr, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(m.matrix);
			n.copy(b).sub(a).cross(q.copy(c).sub(a));
			const l = n.length();
			if (l < 1e-9) continue;
			// Solo formas cerradas tienen la cara de abajo oculta por la de arriba.
			if (adentro[m.geometry.type] && n.y / l < -0.82) continue;
			if (otras.some((o) => [a, b, c].every((p) => adentro[o.geometry.type](q.copy(p).applyMatrix4(o.userData.inv), o.geometry)))) continue;
			for (const p of [a, b, c]) {
				pos.push(p.x * escala, p.y * escala, p.z * escala);
				colores.push(color.r, color.g, color.b);
			}
		}
	}
	const g = new T.BufferGeometry();
	g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
	g.setAttribute('color', new T.Float32BufferAttribute(colores, 3));
	return g;
}
export const LUZ = 2;
/** Qué vidrios se encienden: las ventanas de las casas y los faroles. */
const VENTANA = [0xffcc64];
const FAROL = [0xffb521, 0x36c4c5, 0xff7567];
const hechos = new Map();
const BOLA = { 6: new T.SphereGeometry(0.52, 8, 6), 0: new T.OctahedronGeometry(0.6, 0) };
/** La malla de un modelo quieto, ya a escala del mapa. Los que acaban en «-lejos» van más simples. */
export function malla(id) {
	if (!hechos.has(id)) {
		const lejos = id.endsWith('-lejos');
		const [armarla, escala] = MODELOS[lejos ? id.slice(0, -6) : id];
		const partes = armarla().children;
		// En los árboles del fondo y en las florecitas cada bola ocupa pocos píxeles.
		if (lejos || id.startsWith('flor-')) for (const m of partes) if (m.geometry.type === 'SphereGeometry') m.geometry = BOLA[lejos ? 6 : 0];
		hechos.set(id, fundir(partes, escala * K, /^(casa|tienda|panaderia)/.test(id) ? VENTANA : /^farol/.test(id) ? FAROL : id === 'runa' ? [0x36c4c5] : id === 'forja' ? [0xff7a2c, 0xffb521] : []));
	}
	return hechos.get(id);
}
export const seMece = (id) => !!MODELOS[id.replace('-lejos', '')][2];

/** Un modelo con partes que se mueven: [[nombre, formas, eje], …]. */
function articulado(partes, escala, luces) {
	const raiz = new T.Group();
	for (const [nombre, formas, [x, y, z]] of partes) {
		const g = new T.Group();
		g.name = nombre;
		g.position.set(x * escala, y * escala, z * escala);
		const geo = fundir(formas, escala, luces);
		geo.translate(-x * escala, -y * escala, -z * escala);
		const m = new T.Mesh(geo);
		g.add(m);
		raiz.add(g);
	}
	return raiz;
}
export function viajero(v) {
	const l = make(0, v).children;
	return articulado(
		[
			['pierna0', l.slice(0, 6), [0, 0.56, 0]],
			['pierna1', l.slice(6, 12), [0, 0.56, 0]],
			['brazo0', l.slice(17, 21), [0, 1.09, 0]],
			['brazo1', l.slice(21, 25), [0, 1.09, 0]],
			['cuerpo', [...l.slice(12, 17), ...l.slice(25)], [0, 0, 0]]
		],
		0.81 * K
	);
}
export function vecino(v) {
	const l = make(9, v).children;
	return articulado(
		[
			['pierna0', l.slice(0, 2), [0, 0.56, 0]],
			['pierna1', l.slice(4, 6), [0, 0.56, 0]],
			['brazo0', l.slice(2, 4), [0, 1.16, 0]],
			['brazo1', l.slice(6, 8), [0, 1.16, 0]],
			['cabeza', l.filter((m) => m.name === 'cabeza'), [0, 1.34, 0]],
			['cuerpo', l.slice(8).filter((m) => m.name !== 'cabeza'), [0, 0, 0]]
		],
		0.75 * K
	);
}
export function criatura(v) {
	return articulado([['cuerpo', v === 'piedra' || v === 'piedra-rota' ? armar(() => piedra(v === 'piedra-rota')).children : make(7, v).children, [0, 0, 0]]], (String(v).startsWith('piedra') ? 1.05 : [0.69, 0.38, 0.78][v]) * K);
}
/** Las criaturas chicas del campo de flores, de la lámina 11 de Arais. En 3D: propuesta de Klarihel. */
function tortuga() {
	// Musgo por caparazón, una bellota que ya brotó y patas de galleta.
	const m = [C.hoja, 0x7aad46, 0x5b9440, 0xa9cf52];
	ball(m[2], 0, 0.62, -0.1, 1.5, 1.06, 1.62);
	for (const [x, y, z, w, c] of [[0, 1.02, -0.1, 0.84, 0], [-0.42, 0.86, 0.22, 0.66, 1], [0.44, 0.84, 0.16, 0.68, 0], [-0.4, 0.84, -0.42, 0.7, 0], [0.42, 0.82, -0.46, 0.66, 1], [0, 0.88, 0.36, 0.62, 3], [0.02, 0.8, -0.72, 0.6, 1]]) ball(m[c], x, y, z, w, w * 0.62, w);
	// La orilla del caparazón, por placas.
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		box(i % 2 ? 0x9a5a44 : 0xb0705a, Math.sin(a) * 0.68, 0.4, -0.1 + Math.cos(a) * 0.74, 0.4, 0.2, 0.2, 0, a);
	}
	tube(0x7a4436, 0, 0.3, -0.1, 1.36, 0.16, 1.46);
	for (const s of lados) for (const t of [0.44, -0.62]) {
		ball(0xf2c98a, s * 0.56, 0.17, t, 0.42, 0.36, 0.46);
		ball(0xffe0a8, s * 0.58, 0.08, t + 0.12, 0.34, 0.18, 0.3);
	}
	ball(0xf2c98a, 0, 0.3, -1.0, 0.2, 0.18, 0.34);
	// La bellota y su brote.
	ball(0xe0a868, 0, 1.36, -0.1, 0.34, 0.4, 0.34);
	ball(0x9a5a34, 0, 1.52, -0.1, 0.48, 0.24, 0.48);
	beam(0x5b9440, [0, 1.56, -0.1], [0, 1.88, -0.1], 0.07);
	for (const s of lados) {
		const h = ball(s > 0 ? 0xa9cf52 : 0x92bd44, s * 0.17, 1.98, -0.1, 0.38, 0.13, 0.22);
		h.rotation.z = s * 0.5;
	}
}
function cabezaTortuga() {
	ball(0xf2c98a, 0, 0.62, 0.92, 0.74, 0.66, 0.66);
	ball(0xffe0a8, 0, 0.52, 1.02, 0.6, 0.42, 0.52);
	ball(C.hoja, 0, 0.88, 0.84, 0.72, 0.3, 0.6);
	ball(0xa9cf52, 0.14, 0.94, 0.92, 0.34, 0.2, 0.36);
	for (const s of lados) ball(C.carbon, s * 0.19, 0.62, 1.2, 0.12, 0.2, 0.1);
	for (const s of lados) beam(C.carbon, [s * 0.07, 0.48, 1.27], [0, 0.45, 1.28], 0.045);
	ball(0xf2c98a, 0, 0.44, 0.62, 0.42, 0.34, 0.5);
}
function polilla() {
	// Un copo de pelusa con antenas de miel.
	const p = [0xf7ead0, 0xffe6af, 0xe8d3ac];
	ball(p[0], 0, 0.62, -0.06, 0.82, 0.74, 0.78);
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2;
		ball(p[i % 2 ? 1 : 2], Math.sin(a) * 0.3, 0.44, -0.04 + Math.cos(a) * 0.3, 0.32, 0.36, 0.32);
	}
	ball(p[1], 0, 0.44, -0.44, 0.44, 0.4, 0.5);
	ball(p[0], 0, 1.16, 0.08, 0.84, 0.74, 0.76);
	ball(p[2], 0, 0.86, 0.06, 0.78, 0.22, 0.72);
	for (const s of lados) {
		ball(C.carbon, s * 0.19, 1.16, 0.44, 0.13, 0.2, 0.1);
		ball(C.rosa, s * 0.3, 1.02, 0.38, 0.13, 0.08, 0.08);
		beam(0xe08a2c, [s * 0.14, 1.46, 0.1], [s * 0.3, 1.9, 0.16], 0.09);
		ball(C.amarillo, s * 0.36, 2.02, 0.17, 0.27, 0.36, 0.22);
		beam(C.carbon, [s * 0.07, 1.02, 0.46], [0, 0.99, 0.47], 0.045);
		ball(0xe0b98a, s * 0.24, 0.24, 0.16, 0.18, 0.26, 0.18);
		ball(0xe0b98a, s * 0.2, 0.22, -0.26, 0.18, 0.24, 0.18);
	}
}
function alaPolilla(s) {
	// Dos hojas con su vena clara: la grande arriba y la chica abajo.
	const hoja = (x, y, w, h, g, c) => {
		const m = ball(c, s * x, y, -0.2, w, h, 0.12);
		m.rotation.z = s * g;
		const d = [Math.cos(g), Math.sin(g)];
		const q = (k, l, z = -0.12) => [s * (x + d[0] * w * k - d[1] * h * l), y + d[1] * w * k + d[0] * h * l, z];
		for (const z of [-0.13, -0.27]) {
			beam(0xc4e07a, q(-0.46, 0, z), q(0.44, 0, z), 0.07);
			for (const k of [-0.16, 0.12]) for (const t of lados) beam(0xc4e07a, q(k, 0, z), q(k + 0.17, t * 0.32, z), 0.05);
		}
	};
	hoja(0.86, 1.18, 1.36, 0.8, 0.5, 0x7aad46);
	hoja(0.62, 0.5, 0.82, 0.52, -0.35, C.hoja);
}
export function tortugaMusgo() {
	return articulado([['cuerpo', armar(tortuga).children, [0, 0, 0]], ['cabeza', armar(cabezaTortuga).children, [0, 0.5, 0.5]]], 0.72 * K);
}
export function polillaHojas() {
	return articulado([['cuerpo', armar(polilla).children, [0, 0, 0]], ['ala0', armar(() => alaPolilla(-1)).children, [-0.24, 0.9, -0.2]], ['ala1', armar(() => alaPolilla(1)).children, [0.24, 0.9, -0.2]]], 0.7 * K);
}
export function molino() {
	const l = [...make(2, 2).children];
	const aspas = l.splice(-24);
	return articulado([['cuerpo', l, [0, 0, 0]], ['aspas', aspas, [0, 2.409, 1.418]]], 1.36 * K, VENTANA);
}
