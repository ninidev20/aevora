// El terreno del pueblo: suelo con alturas, acantilados de piedra, orillas, escaleras y agua.
// Todo se arma una vez, sin imágenes. La cámara mira siempre desde el sureste, así que solo se
// hacen las caras de arriba, las del sur y las del este.
import * as T from 'three';
import { ACEQUIA, AGUA, azar, CASCADA, ESCALERAS, esAgua, H, nivel, rio, ruido, suelo, TERRAZA, W } from './trazado.ts';
import { SALTO } from './claro.ts';

/** Lo que se pinta alrededor del mapa, en casillas. */
export const MARGEN = 18;
/** Puntos de color por casilla. */
const PUNTOS = 4;
const X0 = -MARGEN;
const Y0 = -MARGEN;
export const ANCHO = W + MARGEN * 2;
export const ALTO = H + MARGEN * 2;

const TONOS = {
	pasto: [0x92bd44, 0x7aad46, 0x84b94f],
	losa: [0xf2ce97, 0xdfb887, 0xe6b978],
	tierra: [0xd9a868, 0xcd9a5d, 0xe0b174],
	arena: [0xefd79c, 0xe4c98d, 0xf4dfab],
	rio: [0x339fb0, 0x46bac3, 0x3aabb9],
	arroyo: [0x339fb0, 0x46bac3, 0x3aabb9],
	desague: [0x339fb0, 0x46bac3, 0x3aabb9],
	estanque: [0x3f9f9c, 0x55b7a8, 0x48aba2],
	acequia: [0x8f7a6c, 0x7f6b62, 0x9a8676],
	escalera: [0xead3a7, 0xead3a7, 0xead3a7]
};
const PIEDRAS = [0x96909a, 0x8a8490, 0xa39ca4, 0x7f7987];
const TIERRAS = [0xa8693f, 0x9b5f3c, 0xb57547];

/** El suelo pintado: baldosas de media casilla con los colores de Arais. */
export function pintarSuelo() {
	const w = ANCHO * PUNTOS;
	const h = ALTO * PUNTOS;
	const datos = new Uint8Array(w * h * 4);
	const clase = new Array(ANCHO * 2 * ALTO * 2);
	const C2 = ANCHO * 2;
	for (let j = 0; j < ALTO * 2; j++) for (let i = 0; i < C2; i++) clase[j * C2 + i] = suelo(X0 + i / 2 + 0.25, Y0 + j / 2 + 0.25);
	const poner = (px, py, c, k = 1) => {
		const o = (py * w + px) * 4;
		datos[o] = Math.min(255, ((c >> 16) & 255) * k);
		datos[o + 1] = Math.min(255, ((c >> 8) & 255) * k);
		datos[o + 2] = Math.min(255, (c & 255) * k);
		datos[o + 3] = 255;
	};
	for (let j = 0; j < ALTO * 2; j++)
		for (let i = 0; i < C2; i++) {
			const c = clase[j * C2 + i];
			const x = X0 * 2 + i;
			const y = Y0 * 2 + j;
			const t = TONOS[c][Math.floor(azar(x, y, 3) * 3)];
			// Manchas anchas de luz en el pasto y agua más honda al centro del río.
			let k = 1;
			if (c === 'pasto') k = 0.92 + 0.15 * ruido(x / 9, y / 9, 11);
			else if (c === 'rio') k = 1.06 - 0.16 * Math.max(0, 1 - Math.abs(x / 2 - rio(y / 2)) / 2.4);
			const duro = c === 'losa' || c === 'arena';
			for (let b = 0; b < 2; b++)
				for (let a = 0; a < 2; a++) {
					let q = k;
					// El borde del empedrado y de la arena se marca con una línea más oscura.
					if (duro) {
						const vx = clase[j * C2 + i + (a ? 1 : -1)] ?? c;
						const vy = clase[(j + (b ? 1 : -1)) * C2 + i] ?? c;
						if ((vx === 'pasto' || vx === 'tierra') || (vy === 'pasto' || vy === 'tierra')) q = c === 'losa' ? 0.84 : 0.93;
					}
					poner(i * 2 + a, j * 2 + b, t, q);
				}
		}
	const tex = new T.DataTexture(datos, w, h);
	tex.colorSpace = T.SRGBColorSpace;
	tex.magFilter = tex.minFilter = T.NearestFilter;
	tex.needsUpdate = true;
	return tex;
}

class Mallero {
	pos = [];
	color = [];
	uv = [];
	c = new T.Color();
	cara(a, b, c, d, color, k = 1) {
		this.c.set(color).multiplyScalar(k);
		for (const p of [a, b, c, a, c, d]) {
			this.pos.push(p[0], p[1], p[2]);
			this.color.push(this.c.r, this.c.g, this.c.b);
		}
	}
	/** Bloque con las tres caras que se ven: arriba, sur y este. */
	bloque(x0, y0, z0, x1, y1, z1, color, arriba = color) {
		this.cara([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], arriba);
		this.cara([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color);
		this.cara([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color);
	}
	geometria() {
		const g = new T.BufferGeometry();
		g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
		if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
		else g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3));
		return g;
	}
}

/** Altura a la que se ve el suelo o el agua de una casilla. */
export function alturaVista(x, y) {
	const c = suelo(x + 0.5, y + 0.5);
	return nivel(x, y) - (esAgua(c) ? AGUA : 0);
}

const deRioARio = (x, z, a, b) => suelo(x + 0.5, z + 0.5) === 'rio' && suelo(a + 0.5, b + 0.5) === 'rio';

export function armarTerreno() {
	const pisos = new Mallero();
	const cantos = new Mallero();
	const alto = [];
	const agua = [];
	for (let j = 0; j < ALTO; j++) {
		alto.push([]);
		agua.push([]);
		for (let i = 0; i < ANCHO; i++) {
			const c = suelo(X0 + i + 0.5, Y0 + j + 0.5);
			agua[j].push(esAgua(c));
			alto[j].push(c === 'escalera' ? null : alturaVista(X0 + i, Y0 + j));
		}
	}
	const en = (t, i, j) => t[j]?.[i];
	// Cada fila se junta en tiras de la misma altura.
	for (let j = 0; j < ALTO; j++)
		for (let i = 0; i < ANCHO; ) {
			let k = i + 1;
			const y = alto[j][i];
			while (k < ANCHO && alto[j][k] === y) k++;
			if (y !== null) {
				const [x0, x1, z0, z1] = [X0 + i, X0 + k, Y0 + j, Y0 + j + 1];
				pisos.cara([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 0);
				const [u0, u1, v0, v1] = [i / ANCHO, k / ANCHO, j / ALTO, (j + 1) / ALTO];
				pisos.uv.push(u0, v1, u1, v1, u1, v0, u0, v1, u1, v0, u0, v0);
			}
			i = k;
		}
	// Cortes: piedra en los desniveles, tierra en las orillas.
	for (let j = 0; j < ALTO; j++)
		for (let i = 0; i < ANCHO; i++) {
			const x = X0 + i;
			const z = Y0 + j;
			const y1 = alto[j][i] ?? nivel(x, z);
			if (alto[j][i] === null) continue;
			for (const sur of [true, false]) {
				const [vi, vj] = sur ? [i, j + 1] : [i + 1, j];
				let y0 = en(alto, vi, vj);
				if (y0 === undefined) continue;
				if (y0 === null) y0 = Math.min(nivel(X0 + vi, Y0 + vj), y1);
				if (y0 >= y1 - 0.01) continue;
				if (deRioARio(x, z, X0 + vi, Y0 + vj)) continue; // la cascada va aparte
				const dif = y1 - y0;
				const orilla = dif < 0.8;
				const filas = orilla ? 1 : Math.round(dif / 0.5);
				const paso = dif / filas;
				const paleta = orilla ? TIERRAS : PIEDRAS;
				for (let f = 0; f < filas; f++) {
					// Bloques de media casilla, trabados como un muro viejo.
					const corte = f % 2 ? 0.5 : 0.36 + 0.3 * azar(x, z * 7 + f, 51);
					for (let m = 0; m < 2; m++) {
						const a = m ? corte : 0;
						const b = m ? 1 : corte;
						const fuera = orilla ? 0.02 : 0.03 + 0.17 * azar(x * 2 + m, z * 9 + f, sur ? 52 : 53);
						const color = paleta[Math.floor(azar(x * 2 + m, z * 5 + f, 54) * paleta.length)];
						const [q0, q1] = [y0 + f * paso, y0 + (f + 1) * paso];
						if (sur) cantos.bloque(x + a, q0, z + 0.9, x + b - 0.015, q1 - 0.012, z + 1 + fuera, color);
						else cantos.bloque(x + 0.9, q0, z + a, x + 1 + fuera, q1 - 0.012, z + b - 0.015, color);
					}
				}
				// Un ribete de pasto que cuelga del borde.
				const suel = suelo(x + 0.5, z + 0.5);
				if (suel === 'pasto' && !orilla)
					for (let m = 0; m < 3; m++) {
						const cae = 0.12 + 0.2 * azar(x * 3 + m, z, 55);
						const verde = TONOS.pasto[Math.floor(azar(x * 3 + m, z, 56) * 3)];
						if (sur) cantos.bloque(x + m / 3, y1 - cae, z + 0.9, x + (m + 1) / 3, y1 + 0.02, z + 1.2, verde);
						else cantos.bloque(x + 0.9, y1 - cae, z + m / 3, x + 1.2, y1 + 0.02, z + (m + 1) / 3, verde);
					}
				else if (orilla) {
					// Bordillo: piedra clara junto a las losas y los canales, pasto en lo demás.
					const claro = suel === 'losa' || en(agua, vi, vj) && suelo(X0 + vi + 0.5, Y0 + vj + 0.5) !== 'rio' && !['estanque', 'arroyo'].includes(suelo(X0 + vi + 0.5, Y0 + vj + 0.5));
					const color = claro ? [0xead3a7, 0xdcc296][(x + z) & 1] : suel === 'arena' ? TONOS.arena[(x + z) & 1] : TONOS.pasto[(x * 7 + z) % 3 >>> 0];
					if (sur) cantos.bloque(x, y1 - 0.14, z + 0.86, x + 1, y1 + (claro ? 0.06 : 0.01), z + 1.08, color);
					else cantos.bloque(x + 0.86, y1 - 0.14, z, x + 1.08, y1 + (claro ? 0.06 : 0.01), z + 1, color);
				}
			}
			// Los canales también llevan bordillo por el norte y el oeste (se ve por encima).
			const c = suelo(x + 0.5, z + 0.5);
			if (c === 'acequia' || c === 'desague') {
				const y = nivel(x, z);
				if (en(agua, i, j - 1) === false) cantos.bloque(x, y - 0.1, z - 0.16, x + 1, y + 0.06, z + 0.06, (x + z) & 1 ? 0xead3a7 : 0xdcc296);
				if (en(agua, i - 1, j) === false) cantos.bloque(x - 0.16, y - 0.1, z, x + 0.06, y + 0.06, z + 1, (x + z) & 1 ? 0xead3a7 : 0xdcc296);
			}
		}
	for (const e of ESCALERAS) {
		const dif = e.de - e.a_;
		const n = Math.round(dif / 0.24);
		const largo = e.baja === 'sur' ? e.b : e.a;
		for (let k = 0; k < n; k++) {
			const y = e.de - ((k + 0.5) * dif) / n;
			const [p, q] = [(k * largo) / n, ((k + 1) * largo) / n];
			const arriba = k % 2 ? 0xf2ce97 : 0xe9c68f;
			if (e.baja === 'sur') cantos.bloque(e.x, e.a_ - 0.1, e.y + p, e.x + e.a, y, e.y + q, 0xc9a77c, arriba);
			else cantos.bloque(e.x + p, e.a_ - 0.1, e.y, e.x + q, y, e.y + e.b, 0xc9a77c, arriba);
		}
		// Pretiles a los lados, en tres tramos que bajan con la escalera.
		for (const lado of [0, 1])
			for (let k = 0; k < 3; k++) {
				const y = e.de - (dif * k) / 3 + 0.42;
				const [p, q] = [(k * largo) / 3, ((k + 1) * largo) / 3];
				const c = lado ? (e.baja === 'sur' ? e.x + e.a : e.y + e.b) : (e.baja === 'sur' ? e.x : e.y) - 0.5;
				if (e.baja === 'sur') {
					cantos.bloque(c, e.a_ - 0.1, e.y + p, c + 0.5, y, e.y + q, PIEDRAS[k % 2]);
					cantos.bloque(c - 0.07, y, e.y + p, c + 0.57, y + 0.15, e.y + q + 0.05, 0xead3a7);
				} else {
					cantos.bloque(e.x + p, e.a_ - 0.1, c, e.x + q, y, c + 0.5, PIEDRAS[k % 2]);
					cantos.bloque(e.x + p, y, c - 0.07, e.x + q + 0.05, y + 0.15, c + 0.57, 0xead3a7);
				}
			}
	}
	// La cascada del río: una cortina con vetas.
	const cx = rio(CASCADA);
	for (let i = 0; i < 26; i++) {
		const x = cx - 3.1 + i * 0.24;
		const f = 0.08 + 0.18 * azar(i, 1, 61);
		cantos.bloque(x, -AGUA, CASCADA - 0.2, x + 0.24, TERRAZA - AGUA + 0.02, CASCADA + f, [0x5fcfd4, 0x86e2e0, 0x46bac3, 0xa9efe9][Math.floor(azar(i, 2, 62) * 4)], 0xa9efe9);
	}
	// El salto del arroyo: el canal de la fuente cae por el borde del este.
	for (let i = 0; i < 5; i++) {
		const z = SALTO.y - 0.5 + i * 0.2;
		cantos.bloque(SALTO.x - 0.1, -AGUA, z, SALTO.x + 0.26 + 0.12 * azar(i, 3, 61), TERRAZA - AGUA + 0.02, z + 0.2, [0x5fcfd4, 0x86e2e0, 0xa9efe9][i % 3], 0xa9efe9);
	}
	// El agua del canal, que aparece al abrir la compuerta.
	const canal = new Mallero();
	for (const [x, y] of ACEQUIA) {
		for (let k = 0; k < 4; k++) {
			const [a, b] = [(k & 1) / 2, (k >> 1) / 2];
			const h = TERRAZA - 0.22;
			canal.cara([x + a, h, y + b + 0.5], [x + a + 0.5, h, y + b + 0.5], [x + a + 0.5, h, y + b], [x + a, h, y + b], TONOS.rio[Math.floor(azar(x * 2 + a * 2, y * 2 + b * 2, 63) * 3)]);
		}
	}
	return { pisos: pisos.geometria(), cantos: cantos.geometria(), canal: canal.geometria() };
}
