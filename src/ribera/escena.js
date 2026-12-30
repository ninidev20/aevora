import { make } from './modelos.js';
import { buscarRuta, suavizar, casillaLibreCercana, chocaCirculo } from '../nucleo/rutas.ts';
import { recuperar, actuar, opciones, diario, pista, registrarMagia, NOMBRES } from '../nucleo/partida.ts';
import { PIEZAS, lanzar } from '../nucleo/folio.ts';
import * as T from 'three';
import { crearAmbiente } from './ambiente.js';
export function iniciar(canvas, ui, dialog) {
	const eventos = new AbortController();
	const escucha = (target, type, fn) => target.addEventListener(type, fn, { signal: eventos.signal });
	let idFrame;
	const r = new T.WebGLRenderer({ canvas, antialias: false }),
		scene = new T.Scene(),
		cam = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 80);
	r.shadowMap.enabled = true;
	r.shadowMap.type = T.BasicShadowMap;
	const sun = new T.DirectionalLight(0xffebc1, 2.2),
		sky = new T.HemisphereLight(0xfffaff, 0xbeb6ff, 1.75);
	scene.add(sky, sun);
	sun.castShadow = true;
	sun.shadow.mapSize.set(1024, 1024);
	Object.assign(sun.shadow.camera, {
		left: -16,
		right: 16,
		top: 16,
		bottom: -16,
		near: 0.1,
		far: 60,
	});
	sun.shadow.bias = -0.00045;
	sun.shadow.normalBias = 0.016;
	const target = new T.WebGLRenderTarget(1, 1, {
		minFilter: T.NearestFilter,
		magFilter: T.NearestFilter,
		depthTexture: new T.DepthTexture(1, 1),
	});
	const post = new T.Scene(),
		pc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2),
		u = {
			pic: { value: target.texture },
			depth: { value: target.depthTexture },
			px: { value: new T.Vector2() },
			dusk: { value: false },
			block: { value: 1 },
		};
	post.add(
		new T.Mesh(
			new T.PlaneGeometry(2, 2),
			new T.ShaderMaterial({
				uniforms: u,
				vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
				fragmentShader: `
uniform bool dusk;uniform float block;uniform sampler2D pic,depth;uniform vec2 px;
void main(){
 vec2 v=(floor(gl_FragCoord.xy/block)+.5)*px;
 vec3 c=pow(texture2D(pic,v).rgb,vec3(.4545));
 float d=texture2D(depth,v).r;
 float edge=0.;
 for(int i=0;i<4;i++){
 vec2 a=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
 edge=max(edge,texture2D(depth,v+a*px).r-d);}
 float n=26.;
 if(dusk)c=mix(c,vec3(.34,.19,.42),.17)+vec3(.065,0.,.012);
 c=floor(c*n+.5)/n;
 if(edge>.0045)c=mix(c,vec3(.105,.076,.16),0.42);
 gl_FragColor=vec4(c,1.);
}`,
			}),
		),
	);
	const slot = 'aevora.ribera3d.1';
	let saved = {};
	try {
		saved = JSON.parse(localStorage.getItem(slot)) || {};
	} catch {}
	let state = recuperar(JSON.stringify(saved.state)),
		suit = [1, 2].includes(saved.suit) ? saved.suit : 0,
		night = !!saved.night;
	const objects = [],
		cache = new Map(),
		flat = new T.MeshLambertMaterial({
			vertexColors: true,
			side: T.DoubleSide,
			flatShading: true,
		});
	// Combinar las piezas estáticas por modelo. Compartir geometría entre copias.
	function combined(parts) {
		const pos = [],
			colors = [],
			v = new T.Vector3();
		for (const m of parts) {
			m.updateMatrix();
			const g = m.geometry,
				c = m.material.color,
				idx = g.index,
				arr = g.attributes.position;
			for (let i = 0; i < (idx?.count ?? arr.count); i++) {
				v.fromBufferAttribute(arr, idx ? idx.getX(i) : i).applyMatrix4(m.matrix);
				pos.push(v.x, v.y, v.z);
				colors.push(c.r, c.g, c.b);
			}
		}
		const geo = new T.BufferGeometry();
		geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
		geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
		geo.computeVertexNormals();
		const result = new T.Mesh(geo, flat);
		result.castShadow = result.receiveShadow = true;
		return result;
	}
	function prefab(k, v) {
		const key = k * 4 + v;
		if (cache.has(key)) return cache.get(key).clone();
		const raw = make(k, v),
			list = raw.children,
			root = new T.Group();
		function joint(parts, x, y, z, name) {
			const m = combined(parts),
				p = new T.Group();
			p.position.set(x, y, z);
			p.name = name;
			m.position.set(-x, -y, -z);
			p.add(m);
			root.add(p);
		}
		if (k === 0) {
			for (let j = 0; j < 2; j++) {
				joint(list.slice(j * 6, j * 6 + 6), 0, 0.56, 0, 'leg' + j);
				joint(list.slice(17 + 4 * j, 21 + 4 * j), 0, 1.09, 0, 'arm' + j);
			}
			root.add(combined([...list.slice(12, 17), ...list.slice(25)]));
		} else if (k === 9) {
			joint(
				list.filter((m) => m.name === 'cabeza'),
				0,
				1.34,
				0,
				'cabeza',
			);
			root.add(combined(list.filter((m) => !m.name)));
		} else if (k === 2 && v === 2) {
			joint(list.splice(-24), 0, 2.409, 1.418, 'wheel');
			root.add(combined(list));
		} else root.add(combined(list));
		cache.set(key, root);
		return root.clone();
	}
	const walls = [],
		sites = [],
		bridges = [-8.5, 0, 8.5],
		river = 5.74;
	function add(k, v, x, z, s = 1, a = 0, w = 0, d = w, y = 0) {
		const o = prefab(k, v);
		o.position.set(x, y, z);
		o.rotation.y = a;
		o.scale.setScalar(s);
		scene.add(o);
		o.userData.kind = k;
		o.userData.variante = v;
		objects.push(o);
		if (w) walls.push([x, z, w, d]);
		return o;
	}
	const blocked = new Set();
	let rng = 12;
	const random = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
	for (let i = -10; i <= 10; i++)
		for (let j = -10; j <= 10; j++) {
			let road =
				(Math.abs(j) === 3 || j === 0 || i === 0 || i === -3 || i === 4) && Math.abs(j) <= 5 && Math.abs(i) <= 6;
			const t = add(
				10,
				i === 2 ? 2 : road ? 1 : 0,
				i * 2.87,
				j * 2.87,
				1,
				(Math.floor(random() * 4) * Math.PI) / 2,
				0,
				0,
				-0.4955,
			);
			t.children[0].castShadow = false;
		}
	// Tres lotes para todo el suelo. Actualizar las matrices únicamente cuando cambia el encuadre.
	const suelo = [0, 1, 2].map((v) => {
		const piezas = objects.filter((o) => o.userData.kind === 10 && o.userData.variante === v);
		const lote = new T.InstancedMesh(piezas[0].children[0].geometry, flat, piezas.length);
		lote.receiveShadow = true;
		lote.frustumCulled = false;
		scene.add(lote);
		for (const o of piezas) {
			o.updateMatrix();
			scene.remove(o);
		}
		return { piezas, lote };
	});
	let vistaAnterior = '';
	function actualizarSuelo(centro) {
		const clave = [centro.x, centro.z, cam.right, cam.top].join('/');
		if (clave === vistaAnterior) return;
		vistaAnterior = clave;
		for (const { piezas, lote } of suelo) {
			lote.count = 0;
			for (const o of piezas) {
				const x = o.position.x - centro.x,
					z = o.position.z - centro.z;
				if (Math.abs(c * x - s * z) < cam.right + 2.1 && Math.abs(s * x + c * z) < cam.top * 1.71 + 5)
					lote.setMatrixAt(lote.count++, o.matrix);
			}
			lote.instanceMatrix.needsUpdate = true;
		}
	}
	for (let i = 0; i < 3; i++) add(6, i, river, bridges[i], 1.12, 0, 0, 0, -0.204);
	function tree(x, z, v, s) {
		return add(1, v, x, z, s, random() * 6, 0.45 * s);
	}
	for (let i = -8; i <= 8; i++)
		for (let j = -8; j <= 8; j++) {
			if ((Math.abs(i) <= 5 && Math.abs(j) <= 4) || i === 2 || random() < 0.18) continue;
			tree(i * 3 + random(), j * 3 + random(), Math.floor(random() * 3), 0.85 + random() * 0.51);
		}
	for (let [x, z, v, s] of [
		[-7, -4, 1, 1.33],
		[-2, -7, 0, 1.36],
		[3.4, -7, 2, 1.42],
		[-3.7, 6.5, 0, 1.06],
		[-9.7, 6.1, 1, 1.1],
		[-6.4, 7.4, 2, 1.08],
		[-1.5, 6, 1, 1.02],
		[8, -5, 0, 1.16],
		[9, 3, 2, 1.17],
		[15.1, 3.2, 0, 1.08],
		[14, -6, 1, 1.24],
		[8, 10, 1, 1.3],
		[-12, -6, 2, 1.3],
		[-13.5, 6.5, 1, 1.23],
		[-13, 2, 0, 1.18],
	])
		tree(x, z, v, s);
	function house(v, x, z) {
		return add(2, v, x, z, 1.36, 0, v === 2 ? 1.54 : 2.06, 1.82);
	}
	house(1, -4.1, -3.7);
	const mill = house(2, 1.47, -4.6).getObjectByName('wheel');
	house(0, -11.5, -3);
	house(0, -10, 10.95);
	house(1, 11, -11.5);
	house(0, -5.5, -11.9);
	add(3, 0, 1.15, 2.95, 1.04, 0, 1.07);
	add(3, 1, -10.8, 2.3, 1, 0, 1.09);
	add(3, 2, 11.6, 8.5, 1, 0, 1.12);
	for (let [x, z, v] of [
		[-2.8, 1.9, 0],
		[3.71, 1.35, 1],
		[7.8, -1.26, 2],
		[-6.6, -1.45, 0],
		[-8, 7, 2],
		[3.55, -9.76, 0],
		[-10, 3, 1],
		[10, 7, 1],
	])
		add(4, v, x, z, 1, 0, 0.24);
	add(5, 0, -3.45, 3.57, 1, Math.PI, 1.24, 0.43);
	add(5, 1, -6.47, -2.91, 0.87, 0, 0.91, 0.59);
	add(5, 2, -8.75, -1.55, 1, 0, 1.18, 0.83);
	add(11, 2, -2, -2.11, 0.89, 0, 0.78, 0.32);
	add(11, 2, -12.25, 0.3, 0.93, 0, 0.72, 0.41);
	add(11, 1, 8.75, 1.48, 1, 0, 0.24);
	add(11, 0, -11.5, 4.4, 1, 0, 0.88, 0.57);
	add(12, 0, 4.28, -5.94, 1, Math.PI / 2, 0.33, 0.81);
	add(12, 1, 2.49, -2.14, 1, 0, 0.81, 0.41);
	add(12, 2, 11, -2.19, 1, Math.PI / 2);
	for (let z of [-3.77, -0.61]) walls.push([11, z, 0.43, 0.43]);
	const folk = (v, x, z, a) => add(9, v, x, z, 0.75, a, 0.44);
	folk(0, -5.19, -1.37, 0.54);
	folk(1, 3.06, -7.57, -0.35);
	folk(2, -1.87, 0.57, 0.82);
	const fox = add(7, 0, 8.53, -2.51, 0.69, -0.36, 0.41),
		rat = add(7, 1, -7.18, 1.05, 0.38, 1.56, 0.19),
		spider = add(7, 2, 13, 0, 0.78, -1.41, 0.68);
	add(12, 3, -11.5, 3.73, 1, 0, 1.25, 0.27);
	for (let i = 0; i < 3; i++) add(8, i, -12.32 + i * 0.82, 3.73, 0.96, 0, 0.27, 0.22, 0.08);
	function site(id, x, z, name = NOMBRES[id]) {
		sites.push({ id, x, z, name });
	}
	site('nela', -1, 0.5);
	site('horno', -4, -1);
	site('patio_bruma', 0, -1.5);
	site('mesa_molino', 2.5, -1);
	site('corredor_seco', -1, -4);
	site('baranda', 3.5, 0);
	site('caja_servicio', -11.5, 5.5);
	site('galo', 2, -7.5);
	site('pasarela_molino', 5.5, -8.5);
	site('compuerta_vieja', 3.5, -6);
	site('arco_pueblo', 11.5, 0);
	site('mercado', -8.5, 0, 'Mercado');
	site('plaza', 0, 1.5, 'Plaza de cristal');
	site('zorro', 8.5, -1.5, 'Zorro turquesa');
	site('sur', 6, 8.5, 'Puente rojo');
	site('pozo', -10.5, 1, 'Pozo cubierto');
	const map = {
		ancho: 65,
		alto: 57,
		bloqueada(x, y) {
			return x < 0 || y < 0 || x >= 65 || y >= 57 || blocked.has(x + y * 65);
		},
	};
	for (let i = 0; i < 65; i++)
		for (let j = 0; j < 57; j++) {
			let x = (i - 32) / 2,
				z = (j - 28) / 2;
			if (
				(Math.abs(x - river) < 1.7 && !bridges.some((b) => Math.abs(z - b) <= 0.51)) ||
				walls.some(([a, b, w, d]) => Math.abs(x - a) <= w + 0.12 && Math.abs(z - b) <= d + 0.12)
			)
				blocked.add(i + j * 65);
		}
	const world = (x, y) => [(x - 32) / 2, (y - 28) / 2];
	function grid(x, z) {
		return casillaLibreCercana(map, Math.round(x * 2) + 32, Math.round(z * 2) + 28, 12);
	}
	for (const { x, z, id } of sites)
		if (!buscarRuta(map, [32, 28], [x * 2 + 32, z * 2 + 28])) throw Error('Destino inaccesible ' + id);
	const traveler = new T.Group(),
		avatars = [0, 1, 2].map((v) => prefab(0, v));
	scene.add(traveler);
	traveler.add(...avatars);
	traveler.scale.setScalar(0.81);
	traveler.rotation.y = 0.35;
	const p = traveler.position;
	let path = [],
		keys = {},
		near = null,
		zoom = 1,
		last = 0,
		step = 0,
		goal = null,
		writing = true;
	if (
		Array.isArray(saved.where) &&
		saved.where.length === 2 &&
		saved.where.every(Number.isFinite) &&
		!chocaCirculo(map, saved.where[0] * 2 + 32.5, saved.where[1] * 2 + 28.5)
	)
		p.set(saved.where[0], 0, saved.where[1]);
	function save() {
		try {
			localStorage.setItem(slot, JSON.stringify({ state, suit, night, where: [p.x, p.z] }));
		} catch {
			writing = false;
		}
		ui.estado = state;
		ui.guardado = writing;
		ui.traje = suit;
		avatars.forEach((m, i) => (m.visible = i === suit));
	}
	function light() {
		u.dusk.value = night;
		ui.ocaso = night;
		sun.position.set(...(night ? [-12, 6, 8] : [-6, 12, 10]));
		sun.color.set(night ? 0xff963b : 0xffebcb);
		sun.intensity = night ? 3.25 : 2.05;
		sky.color.set(night ? 0xafa4ff : 0xfffaff);
		sky.intensity = night ? 1.12 : 1.67;
		r.shadowMap.needsUpdate = true;
	}
	const luz = () => {
		night = !night;
		light();
		save();
	};
	function size() {
		const w = canvas.clientWidth,
			h = canvas.clientHeight,
			scale = Math.min(devicePixelRatio, 1.5, 1600 / Math.max(w, h));
		r.setSize(Math.round(w * scale), Math.round(h * scale), false);
		let b = Math.max(1, Math.round(Math.max(canvas.width, canvas.height * 1.6) / 640));
		u.block.value = b;
		let n = Math.ceil(canvas.width / b),
			rows = Math.ceil(canvas.height / b);
		target.setSize(n, rows);
		u.px.value.set(1 / n, 1 / rows);
		cam.right = zoom * Math.min(10.4, (8 * n) / rows);
		cam.top = (cam.right * rows) / n;
		cam.left = -cam.right;
		cam.bottom = -cam.top;
		cam.updateProjectionMatrix();
	}
	const acercar = () => {
		zoom = zoom === 1 ? 0.62 : 1;
		ui.zoom = zoom !== 1;
		size();
	};
	escucha(window, 'resize', size);
	let timer;
	function notify(texto) {
		clearTimeout(timer);
		ui.aviso = texto;
		timer = setTimeout(() => (ui.aviso = ''), 2500);
	}
	function panel(title, text) {
		keys = {};
		ui.aviso = '';
		ui.titulo = title;
		ui.texto = text;
		ui.acciones = [];
		ui.folio = false;
		if (!dialog.open) dialog.showModal();
	}
	function button(nombre, accion, activo = false) {
		ui.acciones.push({ nombre, accion, activo });
	}
	function go(x, z, name) {
		let dest = grid(x, z),
			route = dest && buscarRuta(map, grid(p.x, p.z), dest);
		if (!route) {
			notify('No encuentro un camino.');
			return;
		}
		goal = world(...dest);
		path = suavizar(map, { x: p.x * 2 + 32.5, y: p.z * 2 + 28.5 }, route)
			.slice(1)
			.map((pt) => world(pt.x - 0.5, pt.y - 0.5));
		if (name) notify('Hacia ' + name);
	}
	const destinos = () => {
		panel('Ribera', 'Elige un destino para caminar hasta allí.');
		sites.forEach((s) =>
			button(s.name, () => {
				dialog.close();
				go(s.x, s.z, s.name);
			}),
		);
	};
	const diarioLocal = () => {
		panel(
			'Diario',
			'Pan × ' +
				state.pan +
				'   ·   Victorias ' +
				state.victorias +
				'\n\n' +
				(diario(state).join('\n\n') ||
					'Puedes investigar el molino, hornear pan, probar el folio o entrenar al otro lado del río.'),
		);
	};
	const vestuario = () => {
		panel('El viajero', 'Elige tu atuendo para recorrer Ribera.');
		['Bufanda al viento', 'Explorador', 'Capa de azur'].forEach((t, i) =>
			button(
				t,
				() => {
					suit = i;
					save();
					dialog.close();
				},
				suit === i,
			),
		);
	};
	const lore = {
		mercado: 'Un ratón de pañuelo rojo olfatea la fruta junto al carro.',
		plaza: 'El agua cae en hilos finos alrededor del cristal.',
		zorro: 'El zorro orienta las orejas hacia el arco. Una araña vigila el sendero.',
		sur: 'Desde aquí se ve la fuente de flores de la otra orilla.',
		pozo: 'La cuerda está húmeda. El pozo todavía tiene agua.',
		mesa_molino: 'Folio I · kar es fuego y velar es agua. «el» busca y «ri» guía. Añade sei para concentrar el chorro.',
		arco_pueblo: 'Entrena contra la araña. Puedes retirarte en cualquier turno.',
		compuerta_vieja: 'La rueda del molino depende de esta compuerta.',
	};
	function interact(s, msg = '') {
		let id = s.id;
		let details = state.combate
			? 'Vida ' + state.vida + '/4 · Araña ' + state.rival + '/4 · Distancia ' + state.distancia + '\n' + pista(state)
			: id === 'horno'
				? pista(state)
				: id === 'compuerta_vieja' && state.diario.includes('molino')
					? 'El agua corre hacia el molino.'
					: lore[id] || '';
		panel(s.name, [msg, details].filter(Boolean).join('\n'));
		for (let a of opciones(state, id))
			button(a, () => {
				const res = actuar(state, id, a);
				state = res.p;
				save();
				interact(s, res.texto === pista(state) ? '' : res.texto);
			});
		if (id === 'mesa_molino') {
			ui.folio = true;
			ui.seleccion = PIEZAS.map((items) => items[0]);
			button('Ensayar', () => {
				const result = lanzar(ui.seleccion);
				state = registrarMagia(state, id, result.formula);
				save();
				ui.texto = result.formula + ' · ' + result.texto;
			});
		}
	}
	const usar = () => {
		if (near) interact(near);
	};
	escucha(window, 'keydown', (e) => {
		if (dialog.open) return;
		const k = e.key.toLowerCase();
		if (k === 'e' && near) interact(near);
		if (['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
			keys[k] = true;
			e.preventDefault();
		}
	});
	escucha(window, 'keyup', (e) => delete keys[e.key.toLowerCase()]);
	escucha(window, 'blur', () => {
		keys = {};
		save();
	});
	escucha(window, 'pagehide', save);
	escucha(canvas, 'pointerdown', (e) => {
		if (dialog.open) return;
		const ray = new T.Raycaster();
		ray.setFromCamera(
			new T.Vector2((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY / canvas.clientHeight) * 2),
			cam,
		);
		const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
		if (!hit) return;
		const s = sites.find((t) => Math.hypot(t.x - hit.x, t.z - hit.z) < 0.53);
		if (s && s === near) interact(s);
		else if (s) go(s.x, s.z, s.name);
		else go(hit.x, hit.z);
	});
	const ring = new T.Mesh(
		new T.RingGeometry(0.33, 0.416, 8),
		new T.MeshBasicMaterial({ color: 0x86ffeb, side: T.DoubleSide }),
	);
	ring.rotation.x = -Math.PI / 2;
	const elevation = (x, z) =>
		Math.abs(x - river) < 1.84 && bridges.some((b) => Math.abs(z - b) < 0.83)
			? Math.max(0, 0.454 - 0.13 * (x - river) ** 2)
			: 0;
	for (let s of sites) {
		let marker = ring.clone();
		marker.position.set(s.x, 0.053 + elevation(s.x, s.z), s.z);
		scene.add(marker);
	}
	scene.add(ring);
	ring.material = ring.material.clone();
	ring.material.color.set(0xffd863);
	const shadow = new T.Mesh(
		new T.CircleGeometry(0.39, 14),
		new T.MeshBasicMaterial({ color: 0x342737, transparent: true, opacity: 0.4 }),
	);
	shadow.rotation.x = -Math.PI / 2;
	scene.add(shadow);
	const s = Math.sin(0.59),
		c = Math.cos(0.59),
		dir = new T.Vector3(s * 22, 16, c * 22),
		right = new T.Vector3(c, 0, -s),
		up = new T.Vector3().crossVectors(dir, right).normalize(),
		focus = p.clone();
	let moving = false;
	function walk(dt) {
		let x = +!!(keys.d || keys.arrowright) - !!(keys.a || keys.arrowleft),
			z = +!!(keys.s || keys.arrowdown) - !!(keys.w || keys.arrowup);
		const manual = x || z;
		if (manual) {
			path = [];
			goal = null;
		}
		let dx = x * c + z * s,
			dz = z * c - x * s;
		if (path.length) {
			dx = path[0][0] - p.x;
			dz = path[0][1] - p.z;
		}
		const dist = Math.hypot(dx, dz),
			start = p.clone();
		if (dist > 1e-6) {
			const k = Math.min(3.85 * dt, dist) / dist;
			if (!manual || !chocaCirculo(map, (p.x + k * dx) * 2 + 32.5, p.z * 2 + 28.5)) p.x += dx * k;
			if (!manual || !chocaCirculo(map, p.x * 2 + 32.5, (p.z + k * dz) * 2 + 28.5)) p.z += dz * k;
			const a = Math.atan2(dx, dz) - traveler.rotation.y;
			traveler.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 17);
		}
		if (path.length && dist <= 3.85 * dt + 0.0001) path.shift();
		let length = p.distanceTo(start);
		if (moving && length < 0.00001) save();
		moving = length > 0.00001;
		step += length * 4.18;
		const swing = moving ? Math.sin(step) * 0.71 : 0;
		for (let j = 0; j < 2; j++) {
			avatars[suit].getObjectByName('leg' + j).rotation.x = swing * (j ? 1 : -1);
			avatars[suit].getObjectByName('arm' + j).rotation.x = swing * (j ? -0.62 : 0.62);
		}
		const y = elevation(p.x, p.z);
		shadow.position.set(p.x, y + 0.024, p.z);
		p.y = y + Math.abs(swing) * 0.074;
		near = !moving && !path.length && sites.find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 0.46);
		ui.cerca = near?.name ?? '';
		ring.visible = !!path.length;
		if (ring.visible) ring.position.set(goal[0], 0.078 + elevation(...goal), goal[1]);
	}
	const ray = new T.Raycaster(new T.Vector3(), dir.clone().normalize(), 0, 12);
	// Conservar solo la superficie más próxima. Las ramas y paredes interiores
	// no deben acumular opacidad sobre el viajero.
	const depthOnly = flat.clone();
	Object.assign(depthOnly, {
		transparent: true,
		colorWrite: false,
		depthWrite: true,
		forceSinglePass: true,
	});
	const fades = new WeakMap();
	function fade(obj, obscures, dt) {
		let f = fades.get(obj);
		if (!obscures && !f) return;
		if (!f) {
			const material = flat.clone();
			Object.assign(material, {
				transparent: true,
				depthWrite: false,
				depthFunc: T.EqualDepth,
				forceSinglePass: true,
			});
			const meshes = [];
			obj.traverse((m) => {
				if (m.isMesh) meshes.push(m);
			});
			const masks = meshes.map((m) => {
				const mask = new T.Mesh(m.geometry, depthOnly);
				mask.userData.depthOnly = true;
				mask.renderOrder = 1;
				m.add(mask);
				return mask;
			});
			f = { material, meshes, masks, amount: 1 };
			fades.set(obj, f);
		}
		f.amount = T.MathUtils.clamp(f.amount + (obscures ? -1 : 1) * dt * 3.3, 0.46, 1);
		f.material.opacity = f.amount;
		for (let i = 0; i < f.meshes.length; i++) {
			const enabled = f.amount < 1;
			f.masks[i].visible = enabled;
			f.meshes[i].material = enabled ? f.material : flat;
			f.meshes[i].renderOrder = enabled ? 2 : 0;
		}
	}
	const ambiente = crearAmbiente(scene, objects, avatars);
	function frame(ms) {
		idFrame = requestAnimationFrame(frame);
		if (document.hidden || ms - last < (moving || path.length ? 16 : 33)) return;
		const dt = Math.min(0.06, (ms - last) / 1000),
			t = ms / 1000;
		last = ms;
		if (!dialog.open) walk(dt);
		ambiente(t, dt, night, moving, suit);
		if (state.diario.includes('molino')) mill.rotation.z -= dt * 0.62;
		fox.position.y = 0.035 * Math.abs(Math.sin(2 * t));
		rat.rotation.y = 1.56 + 0.24 * Math.sin(t * 1.5);
		spider.position.x = state.combate ? 11.5 + state.distancia * 1.55 : 13;
		spider.position.y = Math.abs(Math.sin(t * 3)) * 0.054;
		const delta = new T.Vector3(p.x - focus.x, 0, p.z - focus.z);
		const excess = (d, l) => d - T.MathUtils.clamp(d, -l, l);
		focus.addScaledVector(right, excess(delta.dot(right), cam.right * 0.2));
		const front = new T.Vector3(s, 0, c);
		focus.addScaledVector(front, excess(delta.dot(front), cam.top * 0.29));
		const center = focus.clone();
		center.y = 1.21;
		center.z -= 0.47;
		const unit = (cam.right * 2) / target.width;
		for (const axis of [right, up]) {
			const n = center.dot(axis);
			center.addScaledVector(axis, Math.round(n / unit) * unit - n);
		}
		cam.position.copy(center).add(dir);
		cam.lookAt(center);
		actualizarSuelo(center);
		for (let obj of objects) {
			if (obj.userData.kind === 10) continue;
			const x = obj.position.x - p.x,
				z = obj.position.z - p.z;
			const across = c * x - s * z,
				ahead = s * x + c * z;
			obj.visible = Math.abs(c * x - s * z) < cam.right * 1.3 + 4 && Math.abs(s * x + c * z) < cam.top * 2.2 + 7;
			const kind = obj.userData.kind;
			if (![1, 2, 3, 4, 5, 12].includes(kind)) continue;
			let obscures = false;
			if (obj.visible && ahead > 0 && ahead < 9 && Math.abs(across) < 3.8) {
				obj.updateWorldMatrix(true, true);
				for (const height of [0.48, 1.06, 1.57]) {
					ray.ray.origin.copy(p);
					ray.ray.origin.y += height;
					if (ray.intersectObject(obj, true).some((hit) => !hit.object.userData.depthOnly)) {
						obscures = true;
						break;
					}
				}
			}
			fade(obj, obscures, dt);
		}
		r.setRenderTarget(target);
		r.render(scene, cam);
		r.setRenderTarget(null);
		r.render(post, pc);
	}
	sun.shadow.mapSize.set(1024, 1024);
	Object.assign(sun.shadow.camera, {
		left: -24,
		right: 24,
		bottom: -24,
		top: 24,
	});
	sun.shadow.camera.updateProjectionMatrix();
	r.shadowMap.autoUpdate = false;
	traveler.traverse((o) => (o.castShadow = false));
	size();
	light();
	save();
	if (state.combate) interact(sites.find((a) => a.id === 'arco_pueblo'));
	frame(50);
	return {
		destinos,
		diarioLocal,
		vestuario,
		luz,
		acercar,
		usar,
		destruir() {
			save();
			eventos.abort();
			cancelAnimationFrame(idFrame);
			clearTimeout(timer);
			const resources = new Set();
			for (const root of [scene, post])
				root.traverse((m) => {
					if (m.isInstancedMesh) resources.add(m);
					if (m.isMesh) {
						resources.add(m.geometry);
						resources.add(m.material);
					}
				});
			for (const obj of objects) {
				const f = fades.get(obj);
				if (f) resources.add(f.material);
			}
			for (const item of resources) item.dispose();
			sun.shadow.dispose();
			target.dispose();
			r.dispose();
		},
	};
}
