// El mundo se mueve aunque la cámara esté quieta: agua, cascada, humo, hojas, mariposas de día y
// luciérnagas y faroles al ocaso. Parte del ambiente de Arais (../ribera/ambiente.js), llevado a un
// mapa con alturas. Cada efecto es una sola llamada de dibujo.
import * as T from 'three';
import { K } from './piezas.js';
import { ACEQUIA, AGUA, azar, CASCADA, H, HONDO, nivel, rio, TERRAZA } from './trazado.ts';
import { ARROYO, POZA, SALTO } from './claro.ts';

const { sin, cos, PI } = Math;
export function crearVida(escena, cosas) {
	const temp = new T.Object3D();
	function lote(n, geo, color, opacidad = 1, extra = {}) {
		const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad === 1, ...extra }), n);
		m.frustumCulled = false;
		m.instanceMatrix.setUsage(T.DynamicDrawUsage);
		escena.add(m);
		return m;
	}
	function poner(m, i, x, y, z, w, h = w, d = w, rz = 0, ry = 0, rx = 0) {
		temp.position.set(x, y, z);
		temp.scale.set(w, h, d);
		temp.rotation.set(rx, ry, rz);
		temp.updateMatrix();
		m.setMatrixAt(i, temp.matrix);
	}
	const bola = new T.IcosahedronGeometry(0.5, 0);
	const gema = new T.OctahedronGeometry(0.5);
	const caja = new T.BoxGeometry();
	const de = (r) => cosas.filter((c) => r.test(c.id));
	const chimeneas = de(/^casa|^tienda|^panaderia/).map((c) => new T.Vector3(-0.861, 3.3, -0.486).multiplyScalar(1.36 * K).applyMatrix4(c.matriz));
	chimeneas.push(new T.Vector3(0, 2.4 * K, -0.25).applyMatrix4(de(/^horno$/)[0].matriz));
	for (const c of de(/^forja$/)) chimeneas.push(new T.Vector3(-1, 3.9, -0.66).multiplyScalar(1.04 * K).applyMatrix4(c.matriz));
	const fuentes = de(/^fuente/);
	const surtidor = de(/^surtidor$/)[0];
	const runas = de(/^runa$/);
	const colmenas = de(/^colmenas$/);
	const faroles = de(/^farol/).map((c) => {
		const cristal = c.id === 'farol-cristal';
		const p = new T.Vector3(cristal ? 0 : 0.638, cristal ? 2.227 : 1.427, 0).multiplyScalar(K).applyMatrix4(c.matriz);
		return { p, suelo: c.z, color: cristal ? 0x4fd0c4 : c.id === 'farol' ? 0xffb85c : 0xff9a78 };
	});
	const copas = de(/^(otono|cerezo)$/);

	const humo = lote(chimeneas.length * 4, bola, 0xffecd7, 0.43);
	const corriente = lote(210, caja, 0xa3f6eb, 0.78);
	corriente.name = 'corriente';
	const caida = lote(70, caja, 0xd9fffb, 0.85);
	const espuma = lote(34, bola, 0xf2fffd, 0.9);
	const bruma = lote(9, bola, 0xe6fbff, 0.2);
	const gotas = lote(fuentes.length * 21, gema, 0xe3ffff);
	const petalos = lote(40, gema, 0xffc4d8);
	const secas = lote(24, gema, 0xffc344);
	const alas = lote(34, caja, 0xffe494);
	const brillos = lote(84, gema, 0xffec8a);
	const pajaros = lote(12, caja, 0xfff6e2);
	const arroyo = lote(96, caja, 0xa3f6eb, 0.78);
	const salto = lote(26, caja, 0xd9fffb, 0.85);
	const tazas = lote(40, gema, 0xe3ffff);
	const abejas = lote(12, gema, 0xffcc3d);
	const canal = lote(ACEQUIA.length * 2, caja, 0xa3f6eb, 0.8);
	const chorro = lote(26, caja, 0xc9fbf7, 0.9);
	// La luz de los faroles al ocaso: un charco suave en el suelo y un halo.
	const charco = new T.CircleGeometry(1, 24);
	charco.setAttribute('color', new T.BufferAttribute(new Float32Array(charco.attributes.position.count * 3).map((_, i) => (i < 3 ? 1 : 0)), 3));
	// Las runas alumbran con la misma luz, más verde.
	for (const r of runas) faroles.push({ p: new T.Vector3(r.x, r.z + 1.2, r.y + 0.3), suelo: r.z, color: 0x4fd0c4 });
	// Tramos del arroyo con su largo acumulado, para que las vetas corran parejas.
	const tramos = [];
	let largoArroyo = 0;
	for (let k = 1; k < ARROYO.length; k++) {
		const [a, b] = [ARROYO[k - 1], ARROYO[k]];
		const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
		tramos.push({ a, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, desde: largoArroyo, l });
		largoArroyo += l;
	}
	const luz = lote(faroles.length, charco, 0xffffff, 0.5, { blending: T.AdditiveBlending, vertexColors: true });
	const halo = lote(faroles.length, bola, 0xffffff, 0.14, { blending: T.AdditiveBlending });
	faroles.forEach((f, i) => {
		poner(luz, i, f.p.x, f.suelo + 0.05, f.p.z, 3, 3, 1, 0, 0, -PI / 2);
		poner(halo, i, f.p.x, f.p.y, f.p.z, 1.1);
		luz.setColorAt(i, new T.Color(f.color));
		halo.setColorAt(i, new T.Color(f.color));
	});
	const lugares = [[35, 29.4], [43, 29.5], [22, 36], [48, 50], [30, 58], [66, 44], [68, 52], [51, 17], [21, 21], [7, 48], [90, 18], [104, 22], [94, 30], [122, 16], [118, 31], [122, 35], [113, 27]].map(([x, y]) => [x, y, nivel(x, y)]);

	let t = 0;
	const cae = (m, i, o, q, abajo, sx) => poner(m, i, o.x + sx + q * 1.5 + 0.3 * sin(7 * q + i), abajo + 2.6 * o.s * (1 - q), o.y + cos(i * 1.8) * 1.2 + q * 0.5, 0.17, 0.045, 0.12, t * 2 + i, q * 6);
	return function animar(dt, vista, ocaso, abierta) {
		t += dt;
		chimeneas.forEach((a, k) => {
			for (let j = 0; j < 4; j++) {
				const q = (t * 0.3 + j * 0.25 + k * 0.13) % 1;
				const d = 0.16 + q * 0.8;
				poner(humo, k * 4 + j, a.x + q * q * 1.4 + 0.1 * sin(q * 6 + t), a.y + q * 2.6, a.z + 0.13 * sin(t + q * 5), d * (1 - q * q * 0.5), d * 0.9, d, t * 0.28 + j);
			}
		});
		// El río: vetas que bajan alrededor de donde se mira.
		const largo = vista.alto * 2 + 8;
		for (let i = 0; i < corriente.count; i++) {
			const z = vista.y - largo / 2 + ((((i * 7.19 + t * 1.5 - vista.y) % largo) + largo) % largo);
			const a = ((i * 0.746) % 1) * 5.4 - 2.7;
			const cerca = Math.abs(z - CASCADA) < 0.7 || z > H + 17 || z < -17;
			poner(corriente, i, rio(z) + a, (z < CASCADA ? TERRAZA : 0) - AGUA + 0.03, z, cerca ? 0 : 0.07, 0.02, 0.2 + 0.36 * Math.abs(sin(i * 2.1 + t * 0.7)), 0, 0.2 * cos((z - 30) / 9));
		}
		const cx = rio(CASCADA);
		for (let i = 0; i < caida.count; i++) {
			const q = (i * 0.618 + t * (0.75 + 0.3 * azar(i, 0, 81))) % 1;
			poner(caida, i, cx - 2.95 + ((i * 0.377) % 1) * 5.9, TERRAZA - AGUA - q * q * TERRAZA, CASCADA + 0.3, 0.09, 0.42, 0.04);
		}
		for (let i = 0; i < espuma.count; i++) {
			const q = (i * 0.382 + t * 0.9) % 1;
			const d = 0.5 * sin(q * PI) * (0.6 + azar(i, 1, 82));
			poner(espuma, i, cx - 3 + ((i * 0.531) % 1) * 6, -AGUA + 0.04, CASCADA + 0.35 + q * 1.3, d, d * 0.6, d, i);
		}
		for (let i = 0; i < bruma.count; i++) {
			const q = (i / 9 + t * 0.12) % 1;
			poner(bruma, i, cx - 2.4 + (i % 5) * 1.2 + sin(t * 0.4 + i) * 0.3, -0.2 + q * 1.6, CASCADA + 1 + q * 1.4, 1.7 * sin(q * PI), 1 * sin(q * PI), 1.3 * sin(q * PI), i);
		}
		if (vista.x > 70) {
			for (let i = 0; i < arroyo.count; i++) {
				const u = (i * 7.31 + t * 1.5) % largoArroyo;
				const g = tramos.find((q) => u < q.desde + q.l) ?? tramos.at(-1);
				const lado = ((i * 0.618) % 1) * 1.7 - 0.85;
				const [x, y] = [g.a[0] + g.dx * (u - g.desde) - g.dy * lado, g.a[1] + g.dy * (u - g.desde) + g.dx * lado];
				poner(arroyo, i, x, -AGUA + 0.03, y, 0.07, 0.02, 0.2 + 0.32 * Math.abs(sin(i * 2.1 + t * 0.7)), 0, Math.atan2(g.dx, g.dy));
			}
			// Anillos que se abren en la poza y el agua que cae del canal.
			for (let i = 0; i < salto.count; i++) {
				const q = (i * 0.618 + t * (0.8 + 0.3 * azar(i, 0, 81))) % 1;
				if (i < 18) poner(salto, i, SALTO.x + 0.42, TERRAZA - AGUA - q * q * TERRAZA, SALTO.y - 0.42 + ((i * 0.377) % 1) * 0.84, 0.04, 0.4, 0.09);
				else poner(salto, i, POZA.x + 3.4 * sin(i * 2.4), -AGUA + 0.03, POZA.y + 1.9 * cos(i * 2.4), 0.5 * sin(q * PI), 0.02, 0.06);
			}
			const e = 1.08 * K;
			for (let i = 0; i < tazas.count; i++) {
				// Ocho hilos: cuatro de la taza de arriba y cuatro de la del medio.
				const q = (t * 1.5 + i * 0.2) % 1;
				const [r0, h0, h1, r1] = i % 8 < 4 ? [0.5, 1.94, 1.3, 0.74] : [0.86, 1.28, 0.46, 1.2];
				const a = (i % 8) * (PI / 2) + (i % 8 < 4 ? 0.4 : 0);
				poner(tazas, i, surtidor.x + sin(a) * (r0 + (r1 - r0) * q) * e, surtidor.z + (h0 + 0.12 * sin(q * PI) + (h1 - h0) * q * q) * e, surtidor.y + cos(a) * (r0 + (r1 - r0) * q) * e, 0.11, 0.16, 0.11);
			}
			for (let i = 0; i < abejas.count; i++) {
				const c = colmenas[i % colmenas.length];
				const a = t * (1.6 + (i % 3) * 0.4) + i * 2.1;
				poner(abejas, i, c.x + (1.1 + 0.5 * sin(a * 0.7 + i)) * cos(a), c.z + 0.9 + 0.35 * sin(a * 2.3 + i), c.y + 0.4 + (0.7 + 0.3 * cos(a)) * sin(a), 0.1, 0.09, 0.1);
			}
		}
		fuentes.forEach((o, j) => {
			const e = o.s * K * (o.id === 'fuente-cristal' ? 1.04 : 1);
			for (let i = 0; i < 21; i++) {
				const q = (t * 1.85 + i / 21) % 1;
				const a = (i * PI * 2) / 7;
				const r = (0.505 + 0.284 * q) * e;
				poner(gotas, j * 21 + i, o.x + sin(a) * r, o.z + (1.505 + 0.452 * q - 1.293 * q * q) * e, o.y + cos(a) * r, 0.1, 0.15, 0.1);
			}
		});
		const cer = copas.filter((o) => o.visible);
		const rosas = cer.filter((o) => o.id === 'cerezo');
		const oro = cer.filter((o) => o.id === 'otono');
		for (const [m, l] of [[petalos, rosas], [secas, oro]]) {
			for (let i = 0; i < m.count; i++) {
				if (!l.length) {
					poner(m, i, 0, -9, 0, 0);
					continue;
				}
				const o = l[i % l.length];
				cae(m, i, o, (t * 0.16 + i * 0.618) % 1, o.z, sin(i * 5) * 1.2);
			}
		}
		alas.visible = pajaros.visible = !ocaso;
		arroyo.visible = salto.visible = tazas.visible = vista.x > 70;
		abejas.visible = vista.x > 70 && !ocaso;
		brillos.visible = luz.visible = halo.visible = ocaso;
		if (ocaso)
			for (let i = 0; i < brillos.count; i++) {
				const [x, y, h] = lugares[i % lugares.length];
				poner(brillos, i, x + 1.9 * sin(t * 0.7 + i * 11), h + 1 + 0.57 * sin(t + i * 2), y + 1.9 * cos(i + t * 0.42), 0.11 * (0.52 + 0.48 * sin(t * 3 + i)));
			}
		else {
			lugares.forEach(([x, y, z], i) => {
				const a = t * 1.32 + i * 2.34;
				const h = z + 0.94 + 0.32 * sin(a * 1.7) + 0.115 * sin(6 * a);
				for (let j = 0; j < 2; j++) {
					const lado = j ? 1 : -1;
					const f = 0.78 + 0.69 * sin(19 * t + i);
					poner(alas, 2 * i + j, x + 1.2 * sin(a) + lado * 0.1 * cos(f), h + 0.09 * sin(f), y + 0.7 * sin(2 * a), 0.21, 0.042, 0.15, lado * f);
				}
			});
			// Una bandada pequeña cruza el pueblo de cuando en cuando.
			const q = (t / 34) % 1;
			for (let i = 0; i < 6; i++) {
				const x = -14 + q * 150 - Math.abs(i - 2.5) * 1.3;
				const y = 52 - q * 60 + (i - 2.5) * 1.5;
				for (let j = 0; j < 2; j++) {
					const f = 0.5 * sin(t * 9 + i);
					poner(pajaros, i * 2 + j, x, 7.6 + 0.2 * sin(t + i), y + (j ? 0.19 : -0.19), 0.17, 0.05, 0.42, 0, 0.38, j ? -f : f);
				}
			}
		}
		canal.visible = chorro.visible = abierta;
		if (abierta) {
			for (let i = 0; i < canal.count; i++) {
				const k = (i * 0.5 + t * 2.2) % ACEQUIA.length;
				const n = Math.floor(k);
				const [x, y] = ACEQUIA[n];
				const baja = x === 28 && y > 17;
				const f = k - n;
				poner(canal, i, x + (baja ? 0.25 + ((i * 0.37) % 0.5) : f), TERRAZA - 0.2, y + (baja ? f : 0.25 + ((i * 0.37) % 0.5)), baja ? 0.07 : 0.4, 0.02, baja ? 0.4 : 0.07);
			}
			for (let i = 0; i < chorro.count; i++) {
				const q = (i / 26 + t * 1.3) % 1;
				const cayendo = Math.max(0, q - 0.42) / 0.58;
				poner(chorro, i, 28.22 + ((i * 0.37) % 0.56), TERRAZA - 0.12 - cayendo * cayendo * 2.8, 24 + Math.min(q, 0.42) * 4 + cayendo * 0.9 - 0.1, 0.12, 0.1 + cayendo * 0.4, 0.34 - cayendo * 0.24);
			}
		}
		for (const m of [humo, arroyo, salto, tazas, abejas, corriente, caida, espuma, bruma, gotas, petalos, secas, alas, brillos, pajaros, canal, chorro]) if (m.visible) m.instanceMatrix.needsUpdate = true;
	};
}
