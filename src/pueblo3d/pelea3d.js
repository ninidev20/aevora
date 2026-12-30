// La pelea contada en la escena: casillas en el suelo y cada suceso de las reglas (../nucleo/pelea.ts)
// con su anticipación, su golpe y su rebote. Las reglas ya decidieron todo; aquí solo se ve y se oye.
import * as T from 'three';
import { criatura, malla } from './piezas.js';
import { sonar, vibrar } from './sonido.ts';
import { azar, PENA } from './trazado.ts';

const { sin, cos, PI, min, max, hypot, floor } = Math;
const suave = (k) => k * k * (3 - 2 * k);
const frena = (k) => 1 - (1 - k) ** 3;
const acelera = (k) => k * k * k;
const rebota = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const ang = (a) => Math.atan2(sin(a), cos(a));

/** Cómo es cada quien en la escena: huella, alto, tamaño de la marca del suelo y de qué suelta pedazos. */
const CUERPO = {
	persona: { radio: 0.44, alto: 2, marca: 1.15, vuelo: 0, brinco: 0, trozos: [0xfff6e0, 0xffd23f, 0xff9a4d] },
	piedra: { radio: 0.72, alto: 1.9, marca: 1.5, vuelo: 0, brinco: 0.16, trozos: [0x96909a, 0xada5ab, 0x7d7685, 0x8fe9ff, 0x55c7ea, 0xe6fbff] },
	tortuga: { radio: 0.52, alto: 1.35, marca: 1.15, vuelo: 0, brinco: 0.09, trozos: [0x92bd44, 0x7aad46, 0xa9cf52, 0x9a5a44] },
	polilla: { radio: 0.4, alto: 1.95, marca: 1.05, vuelo: 0.5, brinco: 0.12, trozos: [0xf7ead0, 0xffe6af, 0x92bd44, 0xffb521] }
};

export function crearPelea3d(escena, { material, destello }) {
	const raiz = new T.Group();
	raiz.visible = false;
	escena.add(raiz);
	const temp = new T.Object3D();
	const v = new T.Vector3();
	let campo = null;
	let reducido = false;
	const altoDe = (x, y) => (campo?.suelo ?? 0) + (campo?.nivel(x, y) ?? 0) * PENA;
	const pie = (x, y) => new T.Vector3(x + 0.5, altoDe(x, y), y + 0.5);

	// --- Casillas en el suelo -------------------------------------------------------------------------
	const marco = (g, l) => {
		// Un marco de cuatro tiras: g = grosor, l = medio lado.
		const p = [];
		const tira = (x0, z0, x1, z1) => p.push(x0, 0, z1, x1, 0, z1, x1, 0, z0, x0, 0, z1, x1, 0, z0, x0, 0, z0);
		tira(-l, -l, l, -l + g);
		tira(-l, l - g, l, l);
		tira(-l, -l + g, -l + g, l - g);
		tira(l - g, -l + g, l, l - g);
		const geo = new T.BufferGeometry();
		geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
		return geo;
	};
	const lleno = new T.PlaneGeometry(0.9, 0.9).rotateX(-PI / 2);
	const capa = (geo, color, opacidad, alto) => {
		const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, depthWrite: false, side: T.DoubleSide }), 90);
		m.count = 0;
		m.frustumCulled = false;
		m.renderOrder = 3;
		m.userData.alto = alto;
		raiz.add(m);
		return m;
	};
	const capas = {
		red: capa(marco(0.05, 0.47), 0x2b2740, 0.34, 0.03),
		mover: capa(lleno, 0x14d8c6, 0.58, 0.04),
		alcance: capa(lleno, 0xffd23f, 0.42, 0.045),
		peligro: capa(lleno, 0xff2a1c, 0.5, 0.05),
		filo: capa(marco(0.1, 0.46), 0xc81e14, 1, 0.055),
		pisar: capa(marco(0.13, 0.42), 0x3ff5e2, 1, 0.06),
		flancoLado: capa(marco(0.13, 0.45), 0xffb52e, 1, 0.062),
		flancoEspalda: capa(marco(0.17, 0.46), 0xff5a2e, 1, 0.063),
		blanco: capa(marco(0.11, 0.47), 0xffd23f, 1, 0.07),
		ruta: capa(new T.PlaneGeometry(0.26, 0.26).rotateX(-PI / 2), 0xfff6e0, 0.9, 0.065),
		elegido: capa(marco(0.2, 0.52), 0xfff6e0, 1, 0.072),
		dedo: capa(marco(0.07, 0.47), 0xffffff, 0.95, 0.075)
	};
	const llenar = (m, l) => {
		m.count = min(90, l.length);
		for (let i = 0; i < m.count; i++) {
			const [x, y] = l[i];
			temp.position.set(x + 0.5, altoDe(x, y) + m.userData.alto, y + 0.5);
			temp.rotation.set(0, 0, 0);
			temp.scale.setScalar(1);
			temp.updateMatrix();
			m.setMatrixAt(i, temp.matrix);
		}
		m.instanceMatrix.needsUpdate = true;
	};

	// Hacia dónde mira cada quien: punta clara al frente, barras ámbar a los lados y una gruesa atrás.
	const forma = (l) => {
		const g = new T.BufferGeometry();
		g.setAttribute('position', new T.Float32BufferAttribute(l.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(([x, z]) => [x, 0, z])), 3));
		return g;
	};
	const TINTA = (color, opacity = 0.95) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });
	const punta = forma([[[-0.3, 0.52], [0, 0.6], [0, 0.92], [0, 0.92]], [[0.3, 0.52], [0, 0.6], [0, 0.92], [0, 0.92]]]);
	const costados = forma([[[-0.56, -0.3], [-0.47, -0.3], [-0.47, 0.34], [-0.56, 0.34]], [[0.47, -0.3], [0.56, -0.3], [0.56, 0.34], [0.47, 0.34]]]);
	const espalda = forma([[[-0.44, -0.6], [0.44, -0.6], [0.36, -0.42], [-0.36, -0.42]]]);
	const materiales = [TINTA(0xfff6e0), TINTA(0xffb52e), TINTA(0xff5a2e)];
	function rosa() {
		const g = new T.Group();
		[punta, costados, espalda].forEach((geo, i) => {
			const m = new T.Mesh(geo, materiales[i]);
			m.renderOrder = 4;
			g.add(m);
		});
		raiz.add(g);
		return g;
	}
	// Las cuatro flechas para escoger hacia dónde quedas.
	const flechas = new T.InstancedMesh(forma([[[-0.4, -0.3], [0.4, -0.3], [0, 0.42], [0, 0.42]]]), TINTA(0x3ff5e2), 4);
	flechas.count = 0;
	flechas.frustumCulled = false;
	flechas.renderOrder = 5;
	raiz.add(flechas);

	// --- Partículas: una sola llamada para todas ---------------------------------------------------------
	const N = 140;
	const chispas = new T.InstancedMesh(new T.OctahedronGeometry(0.5), new T.MeshBasicMaterial(), N);
	chispas.frustumCulled = false;
	raiz.add(chispas);
	const motas = Array.from({ length: N }, () => ({ vida: 0 }));
	let sig = 0;
	const color = new T.Color();
	for (let i = 0; i < N; i++) chispas.setColorAt(i, color);
	/** Un estallido: n motas de unos colores desde un punto. */
	function estallar(p, n, colores, { fuerza = 3, sube = 3, t = 0.6, d = 0.2, gravedad = 11, dir = null } = {}) {
		if (reducido) n = floor(n / 3);
		for (let i = 0; i < n; i++) {
			const m = motas[(sig = (sig + 1) % N)];
			const a = Math.random() * PI * 2;
			const r = fuerza * (0.35 + Math.random() * 0.75);
			Object.assign(m, { x: p.x, y: p.y, z: p.z, vx: cos(a) * r + (dir ? dir[0] * fuerza : 0), vy: sube * (0.4 + Math.random() * 0.8), vz: sin(a) * r + (dir ? dir[1] * fuerza : 0), vida: t * (0.7 + Math.random() * 0.6), d: d * (0.6 + Math.random() * 0.8), g: gravedad, suelo: p.suelo ?? campo.suelo });
			m.total = m.vida;
			chispas.setColorAt(sig, color.set(colores[floor(Math.random() * colores.length)]));
		}
		chispas.instanceColor.needsUpdate = true;
	}
	const POLVO = [0xe0c493, 0xcdb084, 0xf2ddb0];
	const CRISTAL = [0x8fe9ff, 0x55c7ea, 0xe6fbff];
	const ROCA = [0x96909a, 0xada5ab, 0x7d7685];
	const POLEN = [0xffe27a, 0xffb521, 0xfff6c8];

	// --- Adornos de estado y de ataque ---------------------------------------------------------------------
	const luz = (color, opacidad, extra = {}) => new T.MeshBasicMaterial({ color, transparent: true, opacity: opacidad, depthWrite: false, side: T.DoubleSide, ...extra });
	const pieza = (geo, mat) => {
		const m = new T.Mesh(geo, mat);
		m.visible = false;
		m.frustumCulled = false;
		raiz.add(m);
		return m;
	};
	// El arco que deja la hoja: una media luna que se abre.
	const media = (() => {
		const p = [];
		const n = 12;
		for (let i = 0; i < n; i++) {
			const q = (k, r) => {
				const a = -1.25 + (2.5 * k) / n;
				return [sin(a) * r, 0, cos(a) * r];
			};
			const g = (k) => 0.42 * sin((PI * k) / n);
			const [a, b, c, d] = [q(i, 1.12), q(i + 1, 1.12), q(i + 1, 1.12 - g(i + 1)), q(i, 1.12 - g(i))];
			p.push(...a, ...b, ...c, ...a, ...c, ...d);
		}
		const geo = new T.BufferGeometry();
		geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
		return geo;
	})();
	const estela = pieza(media, luz(0xffffff, 0.95));
	const flecha = pieza(malla('flecha'), material);
	const orbe = pieza(new T.IcosahedronGeometry(0.2, 0), luz(0x9ffcf0, 0.95));
	const onda = pieza(new T.RingGeometry(0.72, 1, 24).rotateX(-PI / 2), luz(0xfff6e0, 0.8));
	const nuevaBurbuja = () => pieza(new T.IcosahedronGeometry(1, 1), luz(0x7ff5e4, 0.24));
	const hielo = pieza(new T.IcosahedronGeometry(1.28, 0), luz(0x9fe8ff, 0.3));
	const mareo = [0, 1, 2].map(() => pieza(new T.OctahedronGeometry(0.17), luz(0xffd23f, 1)));
	const conjuro = [0, 1, 2].map(() => {
		const m = pieza(new T.OctahedronGeometry(0.42).scale(0.72, 1.35, 0.72), new T.MeshLambertMaterial({ color: 0x6fdcff, emissive: 0x2a7fb8, flatShading: true }));
		m.userData = { viva: false, k: 0 };
		return m;
	});
	const caen = new T.InstancedMesh(new T.OctahedronGeometry(0.34).scale(0.62, 1.7, 0.62), new T.MeshLambertMaterial({ color: 0x8fe9ff, emissive: 0x2a7fb8, flatShading: true }), 90);
	caen.frustumCulled = false;
	caen.count = 0;
	raiz.add(caen);

	// --- Quienes pelean -----------------------------------------------------------------------------------------
	const actores = {};
	const todos = () => Object.values(actores);
	const gente = () => todos().filter((a) => a.bando === 0);
	const nuevo = (q, { figura, cuerpo }) => ({ id: q.id, bando: q.bando, clase: q.clase, figura, cuerpo, ...CUERPO[q.clase], x: 0, y: 0, h: 0, salto: 0, giro: 0, meta: null, rosa: rosa(), mira: 0, lean: 0, ladeo: 0, rueda: 0, ancho: 1, alza: 1, fase: 0, anda: 0, brazo: [0, 0], fuera: [0, 0], brillo: 0, caido: 0, ido: false, bate: 1, alas: ['ala0', 'ala1'].map((n) => figura.getObjectByName(n)).filter(Boolean), cabeza: q.clase === 'tortuga' ? figura.getObjectByName('cabeza') : null, burbuja: null });
	/** De quién son el mareo, la piel de cristal y los cristales del conjuro. */
	const dueno = { mareo: null, hielo: null, conjuro: null };
	function vestir(a) {
		const f = a.figura;
		f.position.set(a.x + a.fuera[0], a.h + a.salto + a.flota, a.y + a.fuera[1]);
		f.rotation.order = 'YXZ';
		f.rotation.set(a.lean + a.rueda + a.caido * -1.45, a.giro, a.ladeo);
		f.scale.set(a.ancho, a.alza, a.ancho);
		if (a.rueda) {
			// Gira alrededor de su centro, no de los pies.
			f.position.y += 0.8 * (1 - cos(a.rueda));
			f.position.x -= sin(a.giro) * 0.8 * sin(a.rueda);
			f.position.z -= cos(a.giro) * 0.8 * sin(a.rueda);
		}
	}
	/** Mueve un actor de casilla en casilla, con brinco si cambia la altura. */
	function* andar(a, ruta, porCasilla, { polvo = false, corre = false } = {}) {
		for (let i = 1; i < ruta.length; i++) {
			const p = pie(...ruta[i - 1]);
			const q = pie(...ruta[i]);
			const sube = q.y - p.y;
			a.meta = a.mira = Math.atan2(q.x - p.x, q.z - p.z);
			const dura = porCasilla * (1 + min(1, Math.abs(sube)) * 0.55);
			if (sube > 0.1) sonar('salto');
			yield* tramo(dura, (k) => {
				a.x = p.x + (q.x - p.x) * k;
				a.y = p.z + (q.z - p.z) * k;
				a.h = p.y + sube * (sube > 0 ? min(1, k * 1.7) : max(0, k * 1.8 - 0.8));
				a.salto = Math.abs(sube) > 0.1 ? sin(k * PI) * 0.34 : !corre ? sin(k * PI) * a.brinco : 0;
				a.fase += 0.13 * (corre ? 1.6 : 1);
				a.anda = 1;
			});
			a.salto = 0;
			if (Math.abs(sube) > 0.1 || polvo || a.clase === 'piedra') {
				estallar({ x: q.x, y: q.y + 0.1, z: q.z, suelo: q.y }, a.clase === 'piedra' ? 5 : 3, POLVO, { fuerza: 1.3, sube: 1.1, t: 0.35, d: 0.15, gravedad: 3 });
			}
			sonar('paso');
		}
		a.anda = 0;
	}
	function* tramo(dura, f, curva = (k) => k) {
		let t = 0;
		f(curva(0));
		while (t < dura) {
			t += yield;
			f(curva(min(1, t / dura)));
		}
	}
	const esperar = (s) => tramo(s, () => {});

	// --- Cámara, sacudida y tiempo ------------------------------------------------------------------------------
	const camara = { sacude: 0, golpe: 0, foco: null, cerca: 0, dx: 0, dy: 0 };
	let pausa = 0; // el instante congelado de cada impacto
	let lento = 1;
	const sacudir = (f) => (camara.sacude = max(camara.sacude, reducido ? 0 : f));
	const mirarA = (a, b, cerca = 0.07) => {
		camara.foco = b ? [(a.x + b.x) / 2, (a.y + b.y) / 2] : [a.x, a.y];
		camara.cerca = reducido ? 0 : cerca * 3.4;
	};
	const soltarCamara = () => {
		camara.foco = null;
		camara.cerca = 0;
	};

	let avisar = () => {};
	const letrero = (a, texto, clase, mas = 0) => avisar({ x: a.x, y: a.y, h: a.h - altoDe(floor(a.x), floor(a.y)) + a.alto + 0.6 + mas, texto, clase });

	/** El impacto: congela, sacude, destella y suelta pedazos. */
	function* impacto(a, de, { daño, inmune, con, flanco }) {
		const atras = flanco === 'espalda';
		const fuerte = atras || /embestida|rodar|lluvia|flecha-raiz/.test(con) || daño >= 26;
		const mia = a.bando === 0;
		const cubierto = !!a.burbuja?.visible;
		const centro = { x: a.x, y: a.h + a.alto * 0.5, z: a.y, suelo: a.h };
		const dir = de ? [a.x - de.x, a.y - de.y].map((q, _, l) => q / (hypot(...l) || 1)) : [0, 0];
		if (inmune || daño === 0) {
			sonar(cubierto ? 'escudo' : 'nada');
			estallar(centro, 8, CRISTAL, { fuerza: 2.4, sube: 2, t: 0.4, d: 0.13 });
			letrero(a, '0', 'nulo');
			sacudir(0.06);
			yield* esperar(0.18);
			return;
		}
		a.brillo = 0.11;
		pausa = reducido ? 0.03 : atras ? 0.19 : fuerte ? 0.13 : 0.085;
		sacudir(atras ? 0.46 : fuerte ? 0.34 : mia ? 0.26 : 0.17);
		camara.golpe = reducido ? 0 : fuerte ? 0.12 : 0.06;
		vibrar(atras ? [30, 25, 60] : fuerte ? 45 : 22);
		if (atras) sonar('espalda');
		if (flanco && flanco !== 'frente') letrero(a, atras ? '¡Por la espalda!' : 'De lado', atras ? 'espalda' : 'dato', 1.5);
		sonar(cubierto ? 'escudo' : mia ? 'dolor' : /flecha/.test(con) ? 'clavada' : /chispa|deshilar/.test(con) ? 'zas' : 'tajo');
		if (fuerte) sonar('fuerte');
		estallar(centro, fuerte ? 22 : 13, con === 'polen' ? POLEN : a.trozos, { fuerza: fuerte ? 4.4 : 3.2, sube: 3.6, d: fuerte ? 0.24 : 0.18, dir });
		estallar(centro, 5, [0xffffff], { fuerza: 5, sube: 1.5, t: 0.18, d: 0.22, gravedad: 0 });
		letrero(a, `−${daño}`, mia ? 'mio' : fuerte ? 'fuerte' : 'daño');
		anillo(a, atras ? 2.3 : fuerte ? 1.7 : 1.1);
		if (atras) estallar(centro, 16, [0xff5a2e, 0xffb52e, 0xfff6e0], { fuerza: 6, sube: 2, t: 0.35, d: 0.26, gravedad: 2, dir });
		// Se dobla hacia atrás y vuelve.
		const local = ang(Math.atan2(dir[0], dir[1]) - a.giro);
		yield* tramo(0.24, (k) => {
			const q = sin(min(1, k * 1.15) * PI) * (1 - k * 0.3);
			a.lean = cos(local) * (atras ? 0.62 : 0.34) * q;
			a.ladeo = -sin(local) * 0.34 * q;
			a.fuera = [dir[0] * 0.2 * q, dir[1] * 0.2 * q];
			a.alza = 1 - 0.1 * q;
		});
		a.lean = a.ladeo = 0;
		a.fuera = [0, 0];
		a.alza = 1;
	}
	const ondas = { t: 1, r: 1 };
	function anillo(a, r) {
		onda.position.set(a.x, a.h + 0.08, a.y);
		ondas.t = 0;
		ondas.r = r;
	}
	const encarar = (a, b) => {
		a.meta = Math.atan2(b.x - a.x, b.y - a.y);
		// La marca del suelo solo conoce las cuatro direcciones.
		a.mira = Math.round(a.meta / (PI / 2)) * (PI / 2);
	};

	// --- Cómo se cuenta cada cosa -------------------------------------------------------------------------------
	const ATAQUES = {
		*tajo(a, b) {
			mirarA(a, b);
			encarar(a, b);
			yield* tramo(0.17, (k) => {
				a.brazo[1] = -2.75 * k;
				a.lean = -0.2 * k;
				a.alza = 1 - 0.05 * k;
			}, frena);
			sonar('aire');
			const d = [b.x - a.x, b.y - a.y];
			estela.material.color.set(0xffffff);
			yield* tramo(0.075, (k) => {
				a.brazo[1] = -2.75 + 3.2 * k;
				a.lean = -0.2 + 0.5 * k;
				a.fuera = [d[0] * 0.42 * k, d[1] * 0.42 * k];
				cortar(a, k, 0.95);
			}, acelera);
		},
		*embestida(a, b) {
			mirarA(a, b, 0.1);
			encarar(a, b);
			const d = [b.x - a.x, b.y - a.y];
			yield* tramo(0.08, (k) => {
				a.brazo[1] = -1.6 * k;
				a.lean = 0.34 * k;
				a.fuera = [d[0] * 0.5 * k, d[1] * 0.5 * k];
				cortar(a, k, 1.3);
			}, acelera);
		},
		*flecha(a, b, con) {
			mirarA(a, b, 0.04);
			encarar(a, b);
			yield* tramo(0.3, (k) => {
				a.brazo[1] = -1.52 * min(1, k * 1.6);
				a.brazo[0] = -1.35 * min(1, k * 1.6) + 0.5 * k;
				a.lean = -0.1 * k;
			}, suave);
			if (con === 'flecha-raiz') yield* esperar(0.12);
			sonar('cuerda');
			yield* volar(flecha, a, b, con === 'flecha-raiz' ? 1.5 : 1.05, 26, 0.25);
		},
		*chispa(a, b, con) {
			mirarA(a, b, 0.05);
			encarar(a, b);
			const de = con === 'deshilar';
			yield* tramo(0.22, (k) => {
				a.brazo[1] = -2.2 * k;
				a.lean = -0.13 * k;
			}, frena);
			const punta = { x: a.x, y: a.h + 2.4, z: a.y, suelo: a.h };
			estallar(punta, 9, [0x9ffcf0, 0xe8fffb], { fuerza: 1.2, sube: 1, t: 0.4, d: 0.14, gravedad: 0 });
			sonar('chispa');
			orbe.material.color.set(de ? 0xc9a7ff : 0x9ffcf0);
			yield* tramo(0.07, (k) => (a.brazo[1] = -2.2 + 1.1 * k));
			for (let i = 0; i < (de ? 2 : 1); i++) yield* volar(orbe, a, b, 1, 15, 1.1 + i * 0.5, de ? 0xc9a7ff : 0x9ffcf0);
		},
		*cristal(a, b) {
			mirarA(a, b, 0.04);
			encarar(a, b);
			yield* tramo(0.3, (k) => {
				a.alza = 1 - 0.16 * k;
				a.lean = -0.22 * k;
				a.ladeo = sin(k * 26) * 0.04;
			}, frena);
			a.ladeo = 0;
			sonar('chispa');
			orbe.material.color.set(0x8fe9ff);
			yield* tramo(0.07, (k) => (a.lean = -0.22 + 0.5 * k), acelera);
			yield* volar(orbe, a, b, 1.15, 14, 0.9, 0x8fe9ff);
		},
		*polen(a, b) {
			mirarA(a, b, 0.03);
			encarar(a, b);
			a.bate = 3;
			yield* tramo(0.26, (k) => {
				a.salto = 0.3 * sin(k * PI);
				a.lean = -0.3 * k;
			}, frena);
			sonar('polen');
			orbe.material.color.set(0xffe27a);
			yield* tramo(0.06, (k) => (a.lean = -0.3 + 0.6 * k), acelera);
			yield* volar(orbe, a, b, 0.8, 13, 0.7, 0xffb521);
			a.bate = 1;
		},
		*topetazo(a, b) {
			mirarA(a, b);
			encarar(a, b);
			yield* tramo(0.24, (k) => {
				a.alza = 1 - 0.26 * k;
				a.ancho = 1 + 0.14 * k;
				a.lean = -0.18 * k;
			}, frena);
			sonar('aire');
			const d = [b.x - a.x, b.y - a.y];
			yield* tramo(0.1, (k) => {
				a.alza = 0.74 + 0.36 * k;
				a.ancho = 1.14 - 0.2 * k;
				a.lean = -0.18 + 0.62 * k;
				a.salto = sin(k * PI * 0.8) * 0.4;
				a.fuera = [d[0] * 0.5 * k, d[1] * 0.5 * k];
			}, acelera);
		}
	};
	function cortar(a, k, r) {
		estela.visible = true;
		estela.position.set(a.x + a.fuera[0], a.h + 0.95, a.y + a.fuera[1]);
		estela.rotation.set(0.35, a.giro, -0.5, 'YXZ');
		estela.scale.set(r, 1, r * (0.7 + 0.5 * k));
		estela.material.opacity = 0.95;
		estela.userData.t = 0.16;
	}
	function* volar(m, a, b, s, rapidez, arco, polvo = null) {
		const de = new T.Vector3(a.x, a.h + 1.25, a.y);
		const va = new T.Vector3(b.x, b.h + b.alto * 0.5, b.y);
		m.visible = true;
		m.scale.setScalar(s);
		const antes = de.clone();
		yield* tramo(max(0.1, de.distanceTo(va) / rapidez), (k) => {
			m.position.lerpVectors(de, va, k);
			m.position.y += sin(k * PI) * arco;
			if (k > 0) m.lookAt(v.copy(m.position).multiplyScalar(2).sub(antes));
			antes.copy(m.position);
			if (polvo) estallar({ x: m.position.x, y: m.position.y, z: m.position.z }, 1, [polvo, 0xffffff], { fuerza: 0.4, sube: 0.4, t: 0.3, d: 0.15, gravedad: 0 });
		});
		m.visible = false;
	}
	/** Vuelve a la postura de reposo. */
	function* reponer(a, dura = 0.2) {
		const de = { b0: a.brazo[0], b1: a.brazo[1], l: a.lean, f: [...a.fuera], z: a.alza, w: a.ancho, s: a.salto };
		yield* tramo(dura, (k) => {
			const q = 1 - k;
			a.brazo = [de.b0 * q, de.b1 * q];
			a.lean = de.l * q;
			a.fuera = [de.f[0] * q, de.f[1] * q];
			a.alza = 1 + (de.z - 1) * q;
			a.ancho = 1 + (de.w - 1) * q;
			a.salto = de.s * q;
		}, suave);
	}

	const CUENTA = {
		/** Al empezar, cada quien camina a su casilla: nadie aparece de golpe. */
		*llegar() {
			const l = todos().filter((a) => a.llega);
			if (l.length)
				yield* tramo(0.75, (k) => {
					l.forEach((a, i) => {
						const [de, q] = [a.llega, a.sitio];
						const u = suave(min(1, max(0, k * 1.35 - (i % 4) * 0.1)));
						a.x = de.x + (q.x - de.x) * u;
						a.y = de.y + (q.z - de.y) * u;
						a.h = de.h + (q.y - de.h) * u;
						a.salto = Math.abs(sin(u * PI * 3)) * 0.18;
						a.anda = u > 0 && u < 1 ? 1 : 0;
						a.fase += 0.16;
					});
				});
			for (const a of l) a.llega = null;
		},
		*turno(e) {
			const a = actores[e.de];
			const mio = a.bando === 0;
			avisar({ turno: e.de });
			// Una manada juega seguida: se anuncia una vez y se cuenta más rápido.
			const seguido = !mio && !de0;
			de0 = mio;
			prisa = mio || !manada || reducido ? 1 : 1.45;
			if (seguido) {
				soltarCamara();
				return void (yield* esperar(0.1));
			}
			sonar(mio ? 'turno' : 'rival');
			avisar({ letrero: e.de === 'yo' ? 'Tu turno' : mio ? `Turno de ${a.nombre}` : manada ? 'Turno de la manada' : 'Turno de la piedra', de: mio ? 'yo' : e.de });
			soltarCamara();
			if (mio) mirarA(a, null, 0);
			yield* esperar(mio ? 0.25 : 0.5);
		},
		*mover(e) {
			const a = actores[e.id];
			yield* andar(a, e.ruta, a.bando === 0 ? 0.17 : a.clase === 'piedra' ? 0.22 : 0.17);
		},
		*girar(e) {
			const a = actores[e.id];
			a.meta = a.mira = Math.atan2(e.mira[0], e.mira[1]);
			sonar('toque');
			yield* esperar(0.12);
		},
		*correr(e) {
			const a = actores[e.id];
			mirarA(a, null, 0.06);
			sonar('aire');
			yield* tramo(0.16, (k) => {
				a.lean = -0.22 * k;
				a.brazo[1] = -0.7 * k;
			}, frena);
			a.lean = 0.42;
			yield* andar(a, e.ruta, 0.075, { polvo: true, corre: true });
		},
		*arma(e) {
			const a = actores[e.id];
			a.cuerpo.empunar(e.arma);
			sonar('toque');
			estallar({ x: a.x, y: a.h + 1.1, z: a.y, suelo: a.h }, 6, [0xfff6e0, 0x7ff5e4], { fuerza: 1.4, sube: 1.4, t: 0.3, d: 0.12, gravedad: 0 });
			yield* tramo(0.13, (k) => (a.alza = 1 + 0.09 * sin(k * PI)));
		},
		*golpe(e) {
			const [a, b] = [actores[e.de], actores[e.a]];
			const ataque = { tajo: 'tajo', embestida: 'embestida', flecha: 'flecha', 'flecha-raiz': 'flecha', chispa: 'chispa', deshilar: 'chispa', cristal: 'cristal', polen: 'polen' }[e.con];
			if (ataque) yield* ATAQUES[ataque](a, b, e.con);
			// Solo el golpe que acaba la pelea va en cámara lenta.
			if (e.mata && cola.some((q) => q.t === 'fin')) {
				lento = reducido ? 1 : 0.32;
				mirarA(b, null, 0.2);
			}
			const lados = [impacto(b, a, e)];
			if (ataque || /topetazo|mordida/.test(e.con)) lados.push(reponer(a, 0.26));
			yield* juntos(lados);
			avisar({ vida: e.a, queda: e.vida });
		},
		*topetazo(e) {
			yield* ATAQUES.topetazo(actores[e.de], actores[e.a]);
		},
		*empuje(e) {
			const a = actores[e.id];
			const [x0, y0] = e.ruta[0];
			const [x1, y1] = e.ruta.at(-1);
			const p = pie(x0, y0);
			const q = pie(x1, y1);
			const n = e.ruta.length - 1;
			if (n)
				yield* tramo(0.09 * n + (e.caida ? 0.12 : 0), (k) => {
					a.x = p.x + (q.x - p.x) * frena(k);
					a.y = p.z + (q.z - p.z) * frena(k);
					a.h = p.y + (q.y - p.y) * acelera(k);
					a.salto = sin(k * PI) * (e.caida ? 0.35 : 0.12);
					a.lean = -0.25 * sin(k * PI);
					if (Math.random() < 0.6) estallar({ x: a.x, y: a.h + 0.1, z: a.y, suelo: a.h }, 1, POLVO, { fuerza: 0.8, sube: 1, t: 0.4, d: 0.17, gravedad: 2 });
				});
			a.salto = a.lean = 0;
			if (e.choque || e.caida) {
				letrero(a, e.contra ? '¡Chocan!' : e.choque ? '¡Contra la roca!' : '¡Al suelo!', 'dato', 0.75);
				if (!e.daño) return void sacudir(0.12);
				if (e.mata && cola.some((q) => q.t === 'fin')) lento = reducido ? 1 : 0.32;
				yield* impacto(a, null, { daño: e.daño, con: 'embestida' });
				avisar({ vida: e.id, queda: e.vida });
			}
		},
		*practica(e) {
			sonar('sube');
			letrero(actores[e.id], `+${e.puntos} ${e.que}`, 'practica', e.que === 'ataque' ? 0.2 : 0.5);
			avisar({ practica: e });
			yield* esperar(0.04);
		},
		*estado(e) {
			const a = actores[e.id];
			const textos = { cubierto: 'En guardia', aturdida: 'Aturdida', conjurando: '', cristal: 'Piel de cristal', furia: '¡Se enfurece!', polen: 'Polen: un paso menos' };
			if (e.estado === 'cubierto' && a.clase === 'tortuga') textos.cubierto = 'Se guarda';
			if (e.pone && textos[e.estado]) letrero(a, textos[e.estado], e.estado === 'furia' ? 'mio' : 'dato', 0.4);
			if (e.estado === 'cubierto') {
				a.burbuja ??= nuevaBurbuja();
				a.burbuja.userData.k = 0;
				a.burbuja.visible = e.pone;
				if (e.pone) sonar('cubrir');
			}
			dueno.mareo = dueno.hielo = todos().find((q) => q.clase === 'piedra') ?? null;
			if (e.estado === 'aturdida') mareo.forEach((m) => (m.visible = e.pone));
			if (e.estado === 'cristal') {
				hielo.visible = e.pone;
				estallar({ x: a.x, y: a.h + 0.9, z: a.y, suelo: a.h }, 12, CRISTAL, { fuerza: 2.4 });
				sonar(e.pone ? 'conjuro' : 'quiebra');
			}
			if (e.estado === 'furia' && e.pone) {
				sonar('furia');
				mirarA(a, null, 0.12);
				vibrar([30, 40, 60]);
				yield* tramo(0.75, (k) => {
					a.ladeo = sin(k * 40) * 0.09;
					a.ancho = a.alza = 1 + 0.14 * sin(k * PI);
					sacudir(0.12);
					if (Math.random() < 0.5) estallar({ x: a.x, y: a.h + 1.2, z: a.y, suelo: a.h }, 2, [0xff7a5c, 0xffd23f, 0x8fe9ff], { fuerza: 2.2, sube: 3 });
				});
				a.ladeo = 0;
				a.ancho = a.alza = 1;
				soltarCamara();
			}
			if (e.estado === 'polen' && e.pone) estallar({ x: a.x, y: a.h + 1.6, z: a.y, suelo: a.h }, 12, POLEN, { fuerza: 0.9, sube: 1, t: 0.9, d: 0.13, gravedad: 1.5 });
			yield* esperar(e.pone ? 0.22 : 0.02);
		},
		*anuncia(e) {
			const a = actores[e.de];
			dueno.conjuro = a;
			if (e.intento.tipo === 'lluvia') {
				mirarA(a, null, 0.1);
				sonar('conjuro');
				letrero(a, 'Conjura una lluvia de cristales', 'dato', 1.5);
				conjuro.forEach((m, i) => Object.assign(m.userData, { viva: true, k: -i * 0.35 }));
				yield* tramo(0.8, (k) => (a.salto = 0.25 * sin(k * PI)), suave);
				a.salto = 0;
				soltarCamara();
			} else {
				a.meta = Math.atan2(e.intento.dir[0], e.intento.dir[1]);
				letrero(a, 'Va a rodar', 'dato', 0.4);
				yield* tramo(0.4, (k) => {
					a.alza = 1 - 0.12 * sin(k * PI);
					a.ladeo = sin(k * 30) * 0.05 * (1 - k);
				});
				a.ladeo = 0;
			}
		},
		*pieza(e) {
			const m = conjuro[e.franja];
			m.userData.viva = false;
			sonar('quiebra');
			vibrar(18);
			estallar({ x: m.position.x, y: m.position.y, z: m.position.z }, 14, CRISTAL, { fuerza: 3.4, sube: 2.6 });
			m.visible = false;
			sacudir(0.1);
			letrero(actores[e.de], e.quedan ? `Quedan ${e.quedan}` : '', 'dato', 1.5);
			yield* esperar(0.2);
		},
		*desarmado(e) {
			const a = actores[e.de];
			sonar('quiebra');
			letrero(a, '¡Conjuro desarmado!', 'fuerte', 1.3);
			anillo(a, 2.4);
			sacudir(0.2);
			yield* esperar(0.4);
		},
		*rodar(e) {
			const a = actores[e.de];
			mirarA(a, null, 0.05);
			sonar('rodar');
			yield* tramo(0.3, (k) => {
				a.alza = 1 - 0.18 * sin(k * PI);
				a.ladeo = sin(k * 50) * 0.05;
				if (Math.random() < 0.6) estallar({ x: a.x, y: a.h + 0.1, z: a.y, suelo: a.h }, 1, POLVO, { fuerza: 1.6, sube: 1.4, t: 0.4 });
			});
			a.ladeo = 0;
			const n = e.ruta.length - 1;
			for (let i = 1; i <= n; i++) {
				const p = pie(...e.ruta[i - 1]);
				const q = pie(...e.ruta[i]);
				yield* tramo(0.085, (k) => {
					a.x = p.x + (q.x - p.x) * k;
					a.y = p.z + (q.z - p.z) * k;
					a.h = p.y + (q.y - p.y) * acelera(k);
					a.rueda = ((i - 1 + k) / n) * max(1, Math.round(n / 3)) * PI * 2;
				});
				estallar({ x: q.x, y: q.y + 0.1, z: q.z, suelo: q.y }, 4, POLVO, { fuerza: 1.8, sube: 1.6, t: 0.45, d: 0.2 });
				sacudir(0.07);
			}
			a.rueda = 0;
			if (e.choca) {
				pausa = 0.1;
				sacudir(0.4);
				sonar('fuerte');
				vibrar(50);
				letrero(a, '¡Se estrella!', 'fuerte', 0.4);
				estallar({ x: a.x, y: a.h + 0.9, z: a.y, suelo: a.h }, 24, [...ROCA, ...CRISTAL], { fuerza: 4.4, sube: 4 });
				yield* tramo(0.3, (k) => {
					a.alza = 1 - 0.3 * sin(k * PI);
					a.ancho = 1 + 0.18 * sin(k * PI);
				});
				a.alza = a.ancho = 1;
			}
		},
		*lluvia(e) {
			const a = actores[e.de];
			camara.foco = null;
			camara.cerca = 0;
			conjuro.forEach((m) => (m.userData.viva = false));
			const ancho = campo.casillas.filter(([x]) => e.franjas.includes(campo.franja(x)));
			const l = ancho.map(([x, y]) => ({ p: pie(x, y), t: azar(x, y, 91) * 0.35 }));
			caen.count = min(90, l.length);
			sonar('lluvia');
			yield* tramo(0.85, (k) => {
				a.salto = 0.3 * sin(min(1, k * 2) * PI);
				l.forEach((g, i) => {
					const q = max(0, min(1, (k * 0.85 - g.t) / 0.3));
					const dentro = k * 0.85 > g.t + 0.3 ? max(0, 1 - (k * 0.85 - g.t - 0.3) * 6) : 1;
					temp.position.set(g.p.x, g.p.y + 0.5 + (1 - acelera(q)) * 9, g.p.z);
					temp.rotation.set(0.1, i, 0.1);
					temp.scale.setScalar(q > 0 ? dentro : 0);
					temp.updateMatrix();
					caen.setMatrixAt(i, temp.matrix);
					if (q >= 1 && !g.ya) {
						g.ya = true;
						if (i % 3 === 0) estallar({ x: g.p.x, y: g.p.y + 0.2, z: g.p.z, suelo: g.p.y }, 3, CRISTAL, { fuerza: 2, sube: 2.4, t: 0.4 });
						sacudir(0.2);
					}
				});
				caen.instanceMatrix.needsUpdate = true;
			});
			caen.count = 0;
			vibrar(40);
		},
		*cura(e) {
			const a = actores[e.id];
			sonar('pan');
			letrero(a, `+${e.cuanto} ${e.que === 'mana' ? 'maná' : 'vida'}`, e.que === 'mana' ? 'mana' : 'cura');
			estallar({ x: a.x, y: a.h + 0.5, z: a.y, suelo: a.h }, 14, e.que === 'mana' ? [0x7fb4ff, 0xdce9ff] : [0x9be86b, 0xf2ffd8], { fuerza: 1, sube: 2.6, t: 0.7, d: 0.15, gravedad: 0 });
			yield* tramo(0.35, (k) => {
				a.brazo[0] = -2 * sin(k * PI);
				a.alza = 1 + 0.06 * sin(k * PI);
			});
			avisar({ cura: e.id, que: e.que, cuanto: e.cuanto });
		},
		/** Alguien cae. Una persona queda acostada; una criatura chica se voltea y se va entre hojas. */
		*cae(e) {
			const a = actores[e.id];
			const ultimo = cola.some((q) => q.t === 'fin');
			if (a.burbuja) a.burbuja.visible = false;
			if (a.clase === 'piedra') {
				mareo.forEach((m) => (m.visible = false));
				hielo.visible = false;
				conjuro.forEach((m) => (m.userData.viva = false));
			}
			sonar(a.bando ? 'cae' : 'dolor');
			yield* tramo(ultimo ? 0.55 : 0.34, (k) => {
				if (a.bando === 0) a.caido = rebota(k);
				else if (a.clase === 'piedra') {
					a.alza = 1 - 0.34 * rebota(k);
					a.ancho = 1 + 0.16 * rebota(k);
				} else {
					a.ladeo = PI * frena(k);
					a.salto = 0.75 * sin(k * PI) + 0.55 * k;
				}
			});
			estallar({ x: a.x, y: a.h + 0.4, z: a.y, suelo: a.h }, 16, a.bando ? a.trozos : POLVO, { fuerza: 2.6, sube: 3 });
			if (a.bando && a.clase !== 'piedra') {
				yield* tramo(0.16, (k) => (a.alza = a.ancho = 1 - 0.95 * k), acelera);
				a.ido = true;
				a.figura.visible = false;
			}
		},
		*fin(e) {
			if (e.como === 'retirada') return;
			sonar(e.como);
			mareo.forEach((m) => (m.visible = false));
			hielo.visible = false;
			conjuro.forEach((m) => (m.userData.viva = false));
			for (const a of todos()) if (a.burbuja) a.burbuja.visible = false;
			lento = prisa = 1;
			const l = gente().filter((a) => !a.caido);
			if (e.como === 'gana')
				yield* tramo(0.7, (k) => {
					for (const a of l) {
						a.salto = Math.abs(sin(k * PI * 2)) * 0.5;
						a.brazo[1] = -2.8 * min(1, k * 3);
					}
				});
			else yield* esperar(0.5);
			for (const a of l) a.salto = 0;
			soltarCamara();
		}
	};
	function* juntos(l) {
		let vivos = l.map((g) => (g.next(), g));
		while (vivos.length) {
			const dt = yield;
			vivos = vivos.filter((g) => !g.next(dt).done);
		}
	}

	let entera = null;
	let mallaEntera = null;
	let gastada = false;
	function gastar(si) {
		if (!entera || si === gastada) return;
		gastada = si;
		entera.geometry = si ? (rota ??= criatura('piedra-rota').children[0].children[0].geometry) : mallaEntera;
		const a = todos().find((q) => q.clase === 'piedra');
		if (!si || !a) return;
		sonar('quiebra');
		estallar({ x: a.x, y: a.h + 1.1, z: a.y, suelo: a.h }, 20, [...CRISTAL, ...ROCA], { fuerza: 3.6, sube: 4 });
	}
	/** ¿Son varias? ¿Con qué prisa se cuenta? ¿El turno anterior fue de este lado? */
	let manada = false;
	let prisa = 1;
	let de0 = true;
	let rota = null;
	let cola = [];
	let actual = null;
	let alAcabar = null;
	const pintar = (figura, m) => figura.traverse((q) => q.isMesh && q.material !== m && (q.material === material || q.material === destello) && (q.material = m));

	return {
		get activa() {
			return raiz.visible;
		},
		camara,
		actores,
		reducir: (r) => (reducido = r),
		/** `figuras`: con qué cuerpo sale cada id, y desde dónde llega. */
		abrir(c, p, aviso, figuras) {
			campo = c;
			avisar = aviso;
			raiz.visible = true;
			manada = p.seres.filter((q) => q.bando === 1).length > 1;
			prisa = lento = 1;
			de0 = true;
			for (const id of Object.keys(actores)) delete actores[id];
			for (const q of p.seres) {
				const f = figuras[q.id];
				const a = nuevo(q, f);
				const sitio = pie(q.x, q.y);
				a.nombre = q.nombre;
				a.flota = a.vuelo;
				a.figura.visible = true;
				Object.assign(a, { x: f.x, y: f.y, h: f.h, sitio, giro: a.figura.rotation.y });
				a.llega = hypot(f.x - sitio.x, f.y - sitio.z) > 0.05 || Math.abs(f.h - sitio.y) > 0.05 ? { x: f.x, y: f.y, h: f.h } : null;
				if (!a.llega) Object.assign(a, { x: sitio.x, y: sitio.z, h: sitio.y });
				a.cuerpo?.empunar(q.arma);
				actores[q.id] = a;
				if (q.clase === 'piedra') {
					entera = a.figura.children[0].children[0];
					mallaEntera ??= entera.geometry;
				}
			}
			llenar(capas.red, c.casillas);
			this.mirar(p.seres);
			for (const a of todos()) a.rosa.rotation.y = a.mira;
			this.marcar({});
		},
		cerrar() {
			raiz.visible = false;
			cola = [];
			actual = null;
			alAcabar = null;
			for (const m of [hielo, estela, flecha, orbe, ...mareo, ...conjuro]) m.visible = false;
			conjuro.forEach((m) => (m.userData.viva = false));
			gastar(false);
			for (const a of todos()) {
				raiz.remove(a.rosa);
				if (a.burbuja) raiz.remove(a.burbuja);
				a.cuerpo?.empunar(null);
				a.figura.rotation.set(0, a.giro, 0);
				a.figura.scale.setScalar(1);
				a.figura.visible = true;
				if (a.cabeza) a.cabeza.scale.setScalar(1);
				pintar(a.figura, material);
				if (a.cuerpo) for (const q of a.cuerpo.partes) q.rotation.x = 0;
			}
			soltarCamara();
			camara.sacude = camara.golpe = 0;
		},
		/** Qué casillas se señalan: { mover, alcance, peligro, blanco, ruta, dedo }. */
		marcar(m) {
			for (const k of ['mover', 'alcance', 'peligro', 'blanco', 'elegido', 'flancoLado', 'flancoEspalda', 'ruta', 'dedo']) llenar(capas[k], m[k] ?? []);
			// Donde se puede pisar aunque sea peligroso: marco turquesa dentro del rojo.
			const malas = new Set((m.peligro ?? []).map(String));
			llenar(capas.filo, m.peligro ?? []);
			llenar(capas.pisar, (m.mover ?? []).filter((c) => malas.has(String(c))));
		},
		/** Deja a cada quien mirando hacia donde dicen las reglas. */
		mirar(seres) {
			for (const s of seres) {
				const a = actores[s.id];
				if (a && s.vida > 0) a.meta = a.mira = Math.atan2(s.mira[0], s.mira[1]);
			}
		},
		/** Las cuatro flechas alrededor de una casilla; con null se quitan. */
		escoger(c) {
			flechas.count = c ? 4 : 0;
			if (!c) return;
			[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy], i) => {
				temp.position.set(c[0] + 0.5 + dx * 1.05, altoDe(...c) + 0.09, c[1] + 0.5 + dy * 1.05);
				temp.rotation.set(0, Math.atan2(dx, dy), 0);
				temp.scale.setScalar(1);
				temp.updateMatrix();
				flechas.setMatrixAt(i, temp.matrix);
			});
			flechas.instanceMatrix.needsUpdate = true;
		},
		/** La piedra se ve gastada al pasar de la mitad. */
		gastar: (si) => gastar(si),
		marcarDedo(ruta, dedo) {
			llenar(capas.ruta, ruta);
			llenar(capas.dedo, dedo);
		},
		contar(sucesos, fin) {
			cola.push(...sucesos);
			alAcabar = fin;
		},
		/** Avanza la cuenta y viste a quienes pelean. */
		actualizar(dt, t) {
			let d = dt * lento * prisa;
			if (pausa > 0) {
				pausa -= dt;
				d = 0;
			}
			if (d > 0) {
				for (let i = 0; i < 40 && (actual || cola.length); i++) {
					if (!actual) {
						actual = CUENTA[cola[0].t](cola.shift());
						if (actual.next().done) {
							actual = null;
							continue;
						}
					}
					if (actual.next(d).done) {
						actual = null;
						continue;
					}
					break;
				}
			}
			if (!actual && !cola.length && alAcabar) {
				const f = alAcabar;
				alAcabar = null;
				f();
			}
			// Actores.
			for (const a of todos()) {
				if (a.meta !== null) a.giro += ang(a.meta - a.giro) * min(1, dt * 16);
				a.flota = a.vuelo ? a.vuelo * (1 - (a.ido ? 1 : 0)) + 0.09 * sin(t * 3.1 + a.radio * 9 + a.rosa.id) : 0;
				vestir(a);
				const respira = a.anda ? 0 : a.bando === 0 ? 0.018 : 0.03;
				a.figura.scale.y *= 1 + respira * sin(t * (a.bando === 0 ? 3.4 : 2.4) + a.rosa.id);
				a.alas.forEach((q, i) => (q.rotation.y = (i ? 1 : -1) * (0.25 + 0.55 * sin(t * 17 * a.bate + a.rosa.id))));
				// Guardada: la tortuga mete la cabeza.
				if (a.cabeza) a.cabeza.scale.setScalar(a.cabeza.scale.x + ((a.burbuja?.visible ? 0.3 : 1) - a.cabeza.scale.x) * min(1, dt * 12));
				a.rosa.position.set(a.x, a.h + 0.06, a.y);
				a.rosa.rotation.y += ang(a.mira - a.rosa.rotation.y) * min(1, dt * 14);
				a.rosa.scale.setScalar(a.marca);
				a.rosa.visible = !a.caido && !a.ido;
				a.brillo = max(0, a.brillo - dt);
				pintar(a.figura, a.brillo > 0 ? destello : material);
				if (a.burbuja?.visible) {
					const u = a.burbuja.userData;
					u.k = min(1, (u.k ?? 0) + dt * 5);
					a.burbuja.position.set(a.x + a.fuera[0], a.h + a.alto * 0.48, a.y + a.fuera[1]);
					a.burbuja.scale.setScalar((a.alto * 0.56) * rebota(u.k) + 0.03 * sin(t * 4));
					a.burbuja.rotation.y = t * 0.8;
				}
				if (!a.cuerpo) continue;
				const partes = a.cuerpo.partes;
				const paso = a.anda ? sin(a.fase * 2.2) * 0.85 : 0;
				const guardia = a.anda || a.caido ? 0 : 1;
				partes[0].rotation.x = -paso + 0.16 * guardia;
				partes[1].rotation.x = paso - 0.16 * guardia;
				partes[2].rotation.x = a.brazo[0] + paso * 0.6 - 0.22 * guardia;
				partes[3].rotation.x = a.brazo[1] - paso * 0.3 - (a.brazo[1] ? 0 : 0.35 + 0.05 * sin(t * 3.4 + a.rosa.id)) * guardia;
			}
			// Motas.
			for (let i = 0; i < N; i++) {
				const m = motas[i];
				if (m.vida > 0) {
					m.vida -= d;
					m.vy -= m.g * d;
					m.x += m.vx * d;
					m.y += m.vy * d;
					m.z += m.vz * d;
					if (m.y < m.suelo + 0.04 && m.g) {
						m.y = m.suelo + 0.04;
						m.vy *= -0.35;
						m.vx *= 0.6;
						m.vz *= 0.6;
					}
				}
				const e = m.vida > 0 ? m.d * min(1, (m.vida / m.total) * 2) : 0;
				temp.position.set(m.x ?? 0, m.y ?? 0, m.z ?? 0);
				temp.rotation.set(i, t * 6 + i, 0);
				temp.scale.setScalar(e);
				temp.updateMatrix();
				chispas.setMatrixAt(i, temp.matrix);
			}
			chispas.instanceMatrix.needsUpdate = true;
			// Estela, onda y adornos.
			if (estela.visible) {
				estela.userData.t -= d;
				estela.material.opacity = max(0, estela.userData.t / 0.16) * 0.95;
				if (estela.userData.t <= 0) estela.visible = false;
			}
			ondas.t = min(1, ondas.t + d * 3.4);
			onda.visible = ondas.t < 1;
			onda.scale.setScalar(0.3 + frena(ondas.t) * ondas.r);
			onda.material.opacity = 0.75 * (1 - ondas.t);
			const r = dueno.mareo ?? dueno.conjuro;
			if (r) {
				hielo.position.set(r.x + r.fuera[0], r.h + 0.9 + r.salto, r.y + r.fuera[1]);
				hielo.rotation.set(t * 0.3, t * 0.5, 0);
				mareo.forEach((m, i) => {
					const a = t * 3.6 + (i * PI * 2) / 3;
					m.position.set(r.x + cos(a) * 0.72, r.h + 2.25 + 0.1 * sin(t * 5 + i), r.y + sin(a) * 0.72);
					m.rotation.y = t * 5;
				});
			}
			const brujo = dueno.conjuro;
			conjuro.forEach((m, i) => {
				const u = m.userData;
				u.k = u.viva ? min(1, u.k + d * 1.6) : 0;
				m.visible = u.viva && u.k > 0 && !!brujo;
				if (!m.visible) return;
				const k = rebota(u.k);
				// Cada cristal flota del lado de la franja que amenaza.
				m.position.set(brujo.x + (i - 1) * 1.15, brujo.h + 2.7 + k * 0.4 + 0.16 * sin(t * 2.6 + i * 2), brujo.y + (i === 1 ? -0.5 : 0));
				m.scale.setScalar(k * (1 + 0.07 * sin(t * 7 + i)));
				m.rotation.y = t * 1.8 + i;
			});
			const late = 0.5 + 0.5 * sin(t * 6);
			capas.peligro.material.opacity = 0.42 + 0.26 * late;
			capas.elegido.material.opacity = 0.65 + 0.35 * late;
			// Cámara.
			camara.sacude = max(0, camara.sacude - dt * 1.7);
			camara.golpe = max(0, camara.golpe - dt * 0.4);
			camara.dx = camara.sacude ? (Math.random() * 2 - 1) * camara.sacude : 0;
			camara.dy = camara.sacude ? (Math.random() * 2 - 1) * camara.sacude : 0;
		},
		get contando() {
			return !!actual || cola.length > 0;
		}
	};
}
