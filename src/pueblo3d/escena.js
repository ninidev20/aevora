// La escena en pantalla: WebGL 2, cámara ortográfica fija y el acabado C · Suave de Arais (color en
// bandas, contorno fino, día y ocaso). El lienzo tiene un punto por píxel del arte y el CSS lo agranda
// por un número entero, así que todos los píxeles miden lo mismo y se pinta lo mínimo.
import * as T from 'three';
import { crearVecinos, Viajero } from './gente.js';
import { K, LUZ, malla, molino, seMece } from './piezas.js';
import { MOLINO, RUEDA } from './mundo.js';
import { altura, CLARO, HONDO, TERRAZA } from './trazado.ts';
import { crearVida } from './vida.js';

const GIRO = 0.59;
const s = Math.sin(GIRO);
const c = Math.cos(GIRO);
const DIR = new T.Vector3(s * 22, 16, c * 22);
const HACIA = DIR.clone().normalize();
const DERECHA = new T.Vector3(c, 0, -s);
const ARRIBA = new T.Vector3().crossVectors(DIR, DERECHA).normalize();
/** Casillas de fondo que se ven por casilla de alto de pantalla. */
const FONDO = 1 / HACIA.y;

/** Lo que tapa: volúmenes sencillos en vez de miles de triángulos. [tipo, medidas] a escala 1. */
const BULTO = {
	arbol: ['bola', 2.55, 1.62, 1.55],
	pino: ['bola', 2.3, 1.35, 2.1],
	casa: ['caja', 2.35, 4.4, 2.05],
	fuente: ['caja', 1.1, 2.1, 1.1],
	horno: ['caja', 0.95, 2.2, 0.85],
	carreta: ['caja', 1.2, 1.4, 0.8]
};
const bultoDe = (id) => (id === 'pino' ? BULTO.pino : /roble|otono|cerezo|manzano/.test(id) ? BULTO.arbol : /casa|tienda|pana/.test(id) ? BULTO.casa : /fuente|pozo/.test(id) ? BULTO.fuente : BULTO[id]);

export function crearEscena(lienzo, mundo) {
	const r = new T.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: false, powerPreference: 'low-power' });
	r.setPixelRatio(1);
	r.shadowMap.enabled = true;
	r.shadowMap.type = T.BasicShadowMap;
	r.shadowMap.autoUpdate = false;
	const escena = new T.Scene();
	const cam = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 90);
	const sol = new T.DirectionalLight(0xffebcb, 2.05);
	const cielo = new T.HemisphereLight(0xfffaff, 0xbeb6ff, 1.67);
	sol.castShadow = true;
	sol.shadow.mapSize.set(1024, 1024);
	sol.shadow.bias = -0.0006;
	sol.shadow.normalBias = 0.02;
	Object.assign(sol.shadow.camera, { near: 1, far: 90 });
	escena.add(cielo, sol, sol.target);

	// --- Materiales -------------------------------------------------------------------------------
	const plano = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
	const hojas = plano.clone();
	/** Al ocaso alumbran las ventanas y los faroles (de día son un vidrio más). */
	const prendido = { value: 0 };
	const alumbra = (sh) => {
		sh.uniforms.prendido = prendido;
		sh.fragmentShader = 'uniform float prendido;\n' + sh.fragmentShader
			.replace('#include <color_fragment>', `vec3 propio = vColor.rgb;
float vidrio = step(${(LUZ - 0.05).toFixed(2)}, propio.g);
propio -= vidrio * ${LUZ.toFixed(1)};
diffuseColor.rgb *= propio;`)
			.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vidrio * prendido * propio * .8;');
	};
	plano.onBeforeCompile = alumbra;
	const reloj = { value: 0 };
	hojas.onBeforeCompile = (sh) => {
		sh.uniforms.reloj = reloj;
		sh.vertexShader = 'uniform float reloj;\n' + sh.vertexShader.replace(
			'#include <begin_vertex>',
			`#include <begin_vertex>
#ifdef USE_INSTANCING
float fase = instanceMatrix[3].x * .47 + instanceMatrix[3].z * .27;
transformed.x += transformed.y * (.018 * sin(reloj * 1.55 + fase) + .008 * sin(reloj * 3.3 + fase));
transformed.z += transformed.y * .011 * cos(reloj * 1.3 + fase);
#endif`
		);
	};
	const pintado = new T.MeshLambertMaterial({ map: mundo.textura, flatShading: true, side: T.DoubleSide });
	const destello = new T.MeshBasicMaterial({ color: 0xfff6e0 });

	// --- Terreno ----------------------------------------------------------------------------------
	const fijo = (g, m, sombra = true) => {
		const o = new T.Mesh(g, m);
		o.receiveShadow = true;
		o.castShadow = sombra;
		o.frustumCulled = false;
		escena.add(o);
		return o;
	};
	fijo(mundo.terreno.pisos, pintado);
	fijo(mundo.terreno.cantos, plano);
	const agua = fijo(mundo.terreno.canal, plano, false);
	agua.visible = false;

	// --- Todo lo quieto: una llamada por modelo, solo con lo que se ve ------------------------------
	const lotes = new Map();
	for (const o of mundo.cosas) {
		if (!lotes.has(o.id)) lotes.set(o.id, []);
		lotes.get(o.id).push(o);
	}
	const mallas = new Map();
	/** Arma los modelos por tandas: primero lo que se ve al empezar. */
	function armar(id) {
		if (mallas.has(id)) return mallas.get(id);
		const l = lotes.get(id);
		const m = new T.InstancedMesh(malla(id), seMece(id) ? hojas : plano, l.length);
		m.count = 0;
		m.frustumCulled = false;
		m.receiveShadow = true;
		m.castShadow = !/^(mata|flor-|nenufar)/.test(id);
		escena.add(m);
		mallas.set(id, m);
		return m;
	}
	const centro = new T.Vector3();
	const visible = (o, mas = 0) => {
		const x = o.x - centro.x;
		const z = o.y - centro.z;
		const lado = c * x - s * z;
		const cerca = s * x + c * z + (centro.y - o.z) * 1.37;
		return Math.abs(lado) < cam.right + 3.6 + mas && cerca > -cam.top * FONDO - 3 - mas && cerca < cam.top * FONDO + 8.5 + mas;
	};
	function llenar(id) {
		const m = mallas.get(id);
		if (!m) return;
		let n = 0;
		for (const o of lotes.get(id)) {
			o.visible = visible(o, 2.6);
			if (o.visible && !o.velado) m.setMatrixAt(n++, o.matriz);
		}
		m.count = n;
		m.visible = n > 0;
		m.instanceMatrix.needsUpdate = true;
	}
	/** Lo que falta por armar, de lo más cercano a lo más lejano. */
	let pendientes = [];
	const ordenar = () => {
		pendientes = [...lotes.keys()].filter((id) => !mallas.has(id)).map((id) => ({ id, d: Math.min(...lotes.get(id).map((o) => Math.hypot(o.x - centro.x, o.y - centro.z))) })).sort((a, b) => a.d - b.d).map((p) => p.id);
	};

	// --- Molino y rueda ------------------------------------------------------------------------------
	const elMolino = molino();
	elMolino.position.set(MOLINO.x, 0, MOLINO.y);
	elMolino.traverse((m) => {
		if (m.isMesh) {
			m.material = plano;
			m.castShadow = m.receiveShadow = true;
		}
	});
	const aspas = elMolino.getObjectByName('aspas');
	aspas.children[0].castShadow = false;
	aspas.rotation.z = 0.41;
	const rueda = new T.Mesh(malla('rueda'), plano);
	rueda.position.set(RUEDA.x, RUEDA.alto, RUEDA.y);
	rueda.receiveShadow = true;
	escena.add(elMolino, rueda);
	const fichaMolino = { id: 'molino', x: MOLINO.x, y: MOLINO.y, z: 0, giro: 0, s: 1, mallas: [elMolino.children[0].children[0], aspas.children[0]] };

	// --- Gente ----------------------------------------------------------------------------------------
	const piel = plano;
	const viajero = new Viajero(piel);
	const vecinos = crearVecinos(piel);
	escena.add(viajero.figura, ...vecinos.map((v) => v.figura));
	const sombraGeo = new T.CircleGeometry(1, 16);
	const sombras = new T.InstancedMesh(sombraGeo, new T.MeshBasicMaterial({ color: 0x342737, transparent: true, opacity: 0.38, depthWrite: false }), vecinos.length + 1);
	sombras.frustumCulled = false;
	escena.add(sombras);
	const temp = new T.Object3D();
	const sombra = (i, x, y, radio) => {
		temp.position.set(x, altura(x, y) + 0.045, y);
		temp.rotation.set(-Math.PI / 2, 0, 0);
		temp.scale.set(radio, radio, 1);
		temp.updateMatrix();
		sombras.setMatrixAt(i, temp.matrix);
	};
	const piedra = vecinos.find((v) => v.id === 'piedra');

	// --- Señales ----------------------------------------------------------------------------------------
	const senales = new T.InstancedMesh(new T.OctahedronGeometry(0.5), new T.MeshLambertMaterial({ color: 0x7ff5e4, emissive: 0x2f9c93, flatShading: true }), 12);
	senales.frustumCulled = false;
	const aro = new T.Mesh(new T.RingGeometry(0.34, 0.46, 4), new T.MeshBasicMaterial({ color: 0xffe08a, side: T.DoubleSide }));
	aro.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
	const baldosa = () => {
		const m = new T.Mesh(new T.PlaneGeometry(0.94, 0.94), new T.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
		m.rotation.x = -Math.PI / 2;
		m.visible = false;
		escena.add(m);
		return m;
	};
	const duelo = [baldosa(), baldosa()];
	const puntos = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 8);
	puntos.frustumCulled = false;
	puntos.visible = false;
	escena.add(senales, aro, puntos);
	const vida = crearVida(escena, mundo.cosas);

	// --- Acabado C · Suave ---------------------------------------------------------------------------------
	const destino = new T.WebGLRenderTarget(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(1, 1) });
	const u = { pic: { value: destino.texture }, depth: { value: destino.depthTexture }, px: { value: new T.Vector2() }, ocaso: { value: 0 } };
	const fin = new T.Scene();
	const camFin = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
	fin.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
		uniforms: u,
		vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
		fragmentShader: `
uniform float ocaso;uniform sampler2D pic,depth;uniform vec2 px;varying vec2 v;
void main(){
 vec3 c=pow(texture2D(pic,v).rgb,vec3(.4545));
 float d=texture2D(depth,v).r,borde=0.;
 borde=max(borde,texture2D(depth,v+vec2(px.x,0.)).r-d);borde=max(borde,texture2D(depth,v-vec2(px.x,0.)).r-d);
 borde=max(borde,texture2D(depth,v+vec2(0.,px.y)).r-d);borde=max(borde,texture2D(depth,v-vec2(0.,px.y)).r-d);
 c=mix(c,mix(c,vec3(.34,.19,.42),.17)+vec3(.065,0.,.012),ocaso);
 c=floor(c*26.+.5)/26.;
 if(borde>.0042)c=mix(c,vec3(.105,.076,.16),.42);
 gl_FragColor=vec4(c,1.);
}`
	})));

	// --- Lo que tapa al viajero se vuelve translúcido (como en la ribera de Arais) ----------------------------
	const mascara = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side: T.DoubleSide });
	const velos = new Map();
	const tapa = (o, x, h, y) => {
		const ox = x - o.x;
		const oy = h - o.z;
		const oz = y - o.y;
		const e = o.s;
		if (o.id === 'arco') {
			// El dintel y los dos pilares.
			const t = (0 - oz) / HACIA.z;
			if (t < 0) return false;
			const px = Math.abs(ox + HACIA.x * t);
			const py = oy + HACIA.y * t;
			return (py > 4.6 && py < 6 && px < 3.4) || (py < 5 && Math.abs(px - 2.6) < 0.5);
		}
		const b = o.id === 'molino' ? ['caja', 1.75, 5.2, 1.9] : bultoDe(o.id);
		if (!b) return false;
		if (b[0] === 'bola') {
			// Elipsoide: se aplasta el espacio hasta que sea una esfera.
			const [cy, rx, ry] = [b[1] * e, b[2] * e, b[3] * e];
			const p = [ox / rx, (oy - cy) / ry, oz / rx];
			const d = [HACIA.x / rx, HACIA.y / ry, HACIA.z / rx];
			const A = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
			const B = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
			const C = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - 1;
			const q = B * B - A * C;
			return q > 0 && -B + Math.sqrt(q) > 0;
		}
		const g = Math.abs(Math.sin(o.giro)) > 0.7;
		const medio = [(g ? b[3] : b[1]) * e, 0, (g ? b[1] : b[3]) * e];
		let [t0, t1] = [0, 99];
		for (const [p, d, a, z] of [[ox, HACIA.x, -medio[0], medio[0]], [oz, HACIA.z, -medio[2], medio[2]], [oy, HACIA.y, 0, b[2] * e]]) {
			const [m, n] = [(a - p) / d, (z - p) / d];
			t0 = Math.max(t0, Math.min(m, n));
			t1 = Math.min(t1, Math.max(m, n));
		}
		return t1 > t0;
	};
	const tapables = [...mundo.cosas.filter((o) => o.tapa), fichaMolino];
	function velar(dt, yo) {
		const h = altura(yo.x, yo.y);
		for (const o of tapables) {
			const x = o.x - yo.x;
			const z = o.y - yo.y;
			const delante = s * x + c * z;
			let si = false;
			if (delante > -2.4 && delante < 11 && Math.abs(c * x - s * z) < 5) si = [0.5, 1.15, 1.75].some((k) => tapa(o, yo.x, h + k, yo.y));
			let v = velos.get(o);
			if (!si && !v) continue;
			if (!v) {
				const material = plano.clone();
				material.onBeforeCompile = alumbra;
				Object.assign(material, { transparent: true, depthWrite: false, depthFunc: T.EqualDepth, forceSinglePass: true });
				const l = o.mallas ?? [new T.Mesh(malla(o.id))];
				if (!o.mallas) {
					l[0].applyMatrix4(o.matriz);
					l[0].castShadow = true;
					escena.add(l[0]);
				}
				const caretas = l.map((m) => {
					const q = new T.Mesh(m.geometry, mascara);
					q.renderOrder = 1;
					m.add(q);
					m.renderOrder = 2;
					m.material = material;
					return q;
				});
				v = { material, l, caretas, f: 1 };
				velos.set(o, v);
				if (!o.mallas) {
					o.velado = true;
					llenar(o.id);
				}
			}
			v.f = Math.max(0.42, Math.min(1, v.f + (si ? -1 : 1) * dt * 3.3));
			v.material.opacity = v.f;
			if (!si && v.f >= 1) {
				for (const q of v.caretas) q.removeFromParent();
				if (o.mallas) for (const m of v.l) Object.assign(m, { material: plano, renderOrder: 0 });
				else {
					v.l[0].removeFromParent();
					o.velado = false;
					llenar(o.id);
				}
				v.material.dispose();
				velos.delete(o);
			}
		}
	}

	// --- Cámara -----------------------------------------------------------------------------------------------
	const donde = new T.Vector3(1e9, 0, 0);
	let unidad = 0.05;
	const est = { ocaso: false };
	function medir(ancho, alto, mitad) {
		r.setSize(ancho, alto, false);
		destino.setSize(ancho, alto);
		u.px.value.set(1 / ancho, 1 / alto);
		cam.right = mitad;
		cam.left = -mitad;
		cam.top = (mitad * alto) / ancho;
		cam.bottom = -cam.top;
		cam.updateProjectionMatrix();
		unidad = (mitad * 2) / ancho;
		donde.x = 1e9;
		const R = Math.max(mitad, cam.top * 1.45) + 5;
		Object.assign(sol.shadow.camera, { left: -R, right: R, top: R, bottom: -R });
		sol.shadow.camera.updateProjectionMatrix();
	}
	const haciaSol = new T.Vector3();
	function iluminar(ocaso) {
		est.ocaso = ocaso;
		u.ocaso.value = prendido.value = ocaso ? 1 : 0;
		haciaSol.set(...(ocaso ? [-12, 7, 8] : [-6, 12, 10])).normalize();
		sol.color.set(ocaso ? 0xffa050 : 0xffebcb);
		sol.intensity = ocaso ? 3.1 : 2.05;
		cielo.color.set(ocaso ? 0xb9aeff : 0xfffaff);
		cielo.intensity = ocaso ? 1.45 : 1.67;
		donde.x = 1e9;
	}
	iluminar(false);
	/** Mira a un punto. Alinea la cámara a los píxeles del arte para que el paisaje no tiemble. */
	function mirar(x, y, sube) {
		centro.set(x, sube, y);
		for (const eje of [DERECHA, ARRIBA]) {
			const n = centro.dot(eje);
			centro.addScaledVector(eje, Math.round(n / unidad) * unidad - n);
		}
		cam.position.copy(centro).addScaledVector(DIR, 1.3);
		cam.up.set(0, 1, 0);
		cam.lookAt(centro);
		if (Math.hypot(centro.x - donde.x, centro.z - donde.z) > 2.4 || Math.abs(centro.y - donde.y) > 1.2) {
			donde.copy(centro);
			for (const id of mallas.keys()) llenar(id);
			sol.target.position.copy(centro);
			sol.position.copy(centro).addScaledVector(haciaSol, 45);
			r.shadowMap.needsUpdate = true;
		}
	}

	const medida = { llamadas: 0, triangulos: 0 };
	const golpe = { vida: 4, rival: 4, yo: -9, piedra: -9 };
	let t = 0;
	const pintar = (figura, m) => figura.traverse((q) => q.isMesh && (q.material = m));
	return {
		vecinos,
		viajero,
		medir,
		iluminar,
		mirar,
		get listos() {
			return pendientes.length === 0;
		},
		/** Arma lo primero que se ve; el resto llega cuadro a cuadro sin detener el juego. */
		empezar(ms) {
			ordenar();
			this.seguir(ms);
		},
		seguir(ms) {
			const fin = performance.now() + ms;
			let algo = false;
			while (pendientes.length && performance.now() < fin) {
				const id = pendientes.shift();
				armar(id);
				llenar(id);
				algo = true;
			}
			if (algo) r.shadowMap.needsUpdate = true;
		},
		/** Punto de pantalla (de -1 a 1) → dónde se tocó el suelo, contando alturas. */
		tocar(nx, ny) {
			const p = new T.Vector3().copy(centro).addScaledVector(DERECHA, nx * cam.right).addScaledVector(ARRIBA, ny * cam.top);
			// Se baja por el rayo hasta dar con el suelo.
			for (let h = 4.4; h > HONDO - 0.1; h -= 0.06) {
				const k = (h - p.y) / HACIA.y;
				const x = p.x + HACIA.x * k;
				const y = p.z + HACIA.z * k;
				if (altura(x, y) >= h - 0.06) return { x, y };
			}
			const k = (HONDO - p.y) / HACIA.y;
			return { x: p.x + HACIA.x * k, y: p.z + HACIA.z * k };
		},
		/** Dónde se ve en pantalla (de -1 a 1) un punto del mapa. */
		enPantalla(x, y, h = 0) {
			const p = new T.Vector3(x, altura(x, y) + h, y).sub(centro);
			return { x: p.dot(DERECHA) / cam.right, y: p.dot(ARRIBA) / cam.top };
		},
		cuadro(dt, yo, partida, lugares) {
			t += dt;
			reloj.value = t;
			const abierta = partida.diario.includes('molino');
			agua.visible = abierta;
			// Al abrir la compuerta giran la rueda y las aspas.
			if (abierta) {
				rueda.rotation.x += dt * 0.9;
				aspas.rotation.z -= dt * 0.62;
			} else aspas.rotation.z = 0.41 + 0.03 * Math.sin(t * 0.7);
			piedra.plantada = partida.combate ? [CLARO[0] + 0.5, CLARO[1] + 0.35 - partida.distancia * 1.05 - 0.35] : null;
			viajero.actualizar(dt, yo, t, partida.combate);
			for (const v of vecinos) v.actualizar(dt, yo);
			sombra(0, yo.x, yo.y, 0.44);
			vecinos.forEach((v, i) => sombra(i + 1, v.x, v.y, v.r.radio));
			sombras.instanceMatrix.needsUpdate = true;
			// Señales: una gema que flota donde hay algo que hacer.
			lugares.forEach((l, i) => {
				temp.position.set(l.x, altura(l.x, l.y) + l.alto + 0.09 * Math.sin(t * 2.6 + l.x), l.y);
				temp.rotation.set(0, t * 1.4, 0);
				temp.scale.set(0.36, 0.54, 0.36);
				temp.updateMatrix();
				senales.setMatrixAt(i, temp.matrix);
			});
			senales.count = lugares.length;
			senales.instanceMatrix.needsUpdate = true;
			aro.visible = !!yo.destino;
			if (yo.destino) {
				const [x, y] = [yo.destino[0] + 0.5, yo.destino[1] + 0.5];
				aro.position.set(x, altura(x, y) + 0.06, y);
				aro.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
			}
			// Entrenamiento: alcance, golpe anunciado, vida del rival y destello al recibir.
			const fase = partida.turno % 3;
			const [alcance, peligro] = duelo;
			alcance.visible = partida.combate;
			peligro.visible = partida.combate && fase !== 1 && partida.distancia === 1;
			if (partida.combate) {
				alcance.position.set(CLARO[0] + 0.5, TERRAZA + 0.05, CLARO[1] - 0.55);
				alcance.material.color.set(fase === 1 && partida.distancia === 2 ? 0xffc94d : 0x7ff5e4);
				peligro.position.set(CLARO[0] + 0.5, TERRAZA + 0.05, CLARO[1] + 0.5);
				peligro.material.color.set(0xf0503c);
				peligro.material.opacity = (fase === 2 ? 0.62 : 0.42) + Math.sin(t * 6) * 0.12;
			}
			if (partida.rival < golpe.rival) golpe.piedra = t;
			if (partida.vida < golpe.vida) golpe.yo = t;
			[golpe.vida, golpe.rival] = [partida.vida, partida.rival];
			pintar(piedra.figura, t - golpe.piedra < 0.14 ? destello : plano);
			pintar(viajero.figura, t - golpe.yo < 0.14 ? destello : plano);
			if (t - golpe.yo < 0.25) piedra.figura.position.z += 0.4;
			puntos.visible = partida.combate;
			if (partida.combate)
				for (let i = 0; i < 4; i++) {
					temp.position.set(piedra.x, TERRAZA + 2.75, piedra.y).addScaledVector(DERECHA, (i - 1.5) * 0.34);
					temp.rotation.set(0, GIRO, 0);
					temp.scale.set(0.3, 0.3, 0.06);
					temp.updateMatrix();
					puntos.setMatrixAt(i, temp.matrix);
					puntos.setColorAt(i, new T.Color(0x371332));
					temp.position.addScaledVector(HACIA, 0.2);
					temp.scale.set(0.2, 0.2, 0.06);
					temp.updateMatrix();
					puntos.setMatrixAt(i + 4, temp.matrix);
					puntos.setColorAt(i + 4, new T.Color(i < partida.rival ? 0xf0503c : 0x8d6871));
				}
			puntos.instanceMatrix.needsUpdate = true;
			if (puntos.instanceColor) puntos.instanceColor.needsUpdate = true;
			vida(dt, { y: centro.z, alto: cam.top * FONDO }, est.ocaso, abierta);
			velar(dt, yo);
			r.setRenderTarget(destino);
			r.render(escena, cam);
			[medida.llamadas, medida.triangulos] = [r.info.render.calls, r.info.render.triangles];
			r.setRenderTarget(null);
			r.render(fin, camFin);
		},
		medida
	};
}
