import * as T from 'three';

// Los efectos comparten geometría y se dibujan en una sola llamada por lote.
export function crearAmbiente(scene, objetos, viajeros) {
	const temp = new T.Object3D();
	function lote(n, geo, color, opacidad = 1) {
		const m = new T.InstancedMesh(
			geo,
			new T.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, depthWrite: opacidad === 1 }),
			n,
		);
		m.frustumCulled = false;
		m.instanceMatrix.setUsage(T.DynamicDrawUsage);
		scene.add(m);
		return m;
	}
	function poner(m, i, x, y, z, w, h, d, angulo = 0, giro = 0) {
		temp.position.set(x, y, z);
		temp.scale.set(w, h, d);
		temp.rotation.set(0, giro, angulo);
		temp.updateMatrix();
		m.setMatrixAt(i, temp.matrix);
	}
	const tipo = (k) => objetos.filter((o) => o.userData.kind === k);
	const arboles = tipo(1),
		vecinos = tipo(9).map((o) => ({ o, cabeza: o.getObjectByName('cabeza') }));
	const chimeneas = tipo(2)
		.filter((o) => o.userData.variante !== 2)
		.map((o) => o.localToWorld(new T.Vector3(-0.861, 3.3, -0.486)));
	const fuentes = tipo(3).filter((o) => o.userData.variante !== 1);
	const humo = lote(chimeneas.length * 5, new T.IcosahedronGeometry(0.5, 0), 0xffecd7, 0.43);
	const corriente = lote(150, new T.BoxGeometry(), 0xa3f6eb, 0.78);
	corriente.name = 'corriente';
	const gotas = lote(fuentes.length * 21, new T.OctahedronGeometry(0.5), 0xe3ffff);
	const hojas = lote(36, new T.OctahedronGeometry(0.5), 0xffc344);
	const alas = lote(12, new T.BoxGeometry(), 0xffe494);
	const brillos = lote(36, new T.OctahedronGeometry(0.5), 0xffec8a);
	const lugares = [
		[-2.5, 2.4],
		[2.8, -0.7],
		[-6, -2],
		[9, -1],
		[-8, 4],
		[1, 5],
	];
	const sin = Math.sin,
		cos = Math.cos;
	let t = 0;
	return function animar(_, dt, ocaso, andando, traje) {
		t += dt;
		for (const o of arboles)
			if (o.visible) {
				const fase = o.position.x * 0.47 + o.position.z * 0.27;
				o.rotation.z = 0.018 * sin(t * 1.55 + fase) + 0.008 * sin(t * 3.3 + fase);
				o.rotation.x = 0.011 * cos(t * 1.3 + fase);
			}
		for (const { o, cabeza } of vecinos) {
			const f = t + o.position.x;
			cabeza.rotation.y = 0.34 * sin(0.86 * f) + 0.12 * sin(0.39 * f);
			cabeza.rotation.x = 0.077 * sin(1.87 * f);
			cabeza.position.y = 1.34 + 0.024 * sin(f * 2.6);
		}
		const viajero = viajeros[traje];
		viajero.scale.y = andando ? 1 : 1 + 0.009 * sin(t * 2.72);
		for (let i = 0; i < humo.count; i++) {
			const a = chimeneas[Math.floor(i / 5)],
				q = (t * 0.39 + i * 0.2) % 1,
				d = 0.11 + q * 0.66;
			poner(
				humo,
				i,
				a.x + q * q * 1.09 + 0.09 * sin(q * 6 + t),
				a.y + q * 2.14,
				a.z + 0.13 * sin(t + q * 5),
				d,
				d * 0.93,
				d,
				t * 0.28 + i,
			);
		}
		for (let i = 0; i < corriente.count; i++) {
			const q = (i * 0.618 + t * 0.52) % 1;
			poner(
				corriente,
				i,
				4.39 + ((i * 0.746) % 1) * 2.7,
				-0.05,
				((i * 7.19 + t * 1.15) % 48) - 24,
				0.055,
				0.017,
				0.39 * sin(q * Math.PI),
			);
		}
		fuentes.forEach((o, j) => {
			for (let i = 0; i < 21; i++) {
				const q = (t * 1.85 + i / 21) % 1,
					a = (i * Math.PI * 2) / 7,
					r = (0.505 + 0.284 * q) * o.scale.x;
				poner(
					gotas,
					j * 21 + i,
					o.position.x + sin(a) * r,
					(1.505 + 0.452 * q - 1.293 * q * q) * o.scale.y,
					o.position.z + cos(a) * r,
					0.082,
					0.119,
					0.082,
				);
			}
		});
		for (let i = 0; arboles.length && i < 36; i++) {
			const o = arboles[arboles.length - 1 - (i % arboles.length)],
				q = (t * 0.28 + i * 0.618) % 1;
			poner(
				hojas,
				i,
				o.position.x + sin(i * 5) + q * 1.55,
				2.64 * (1 - q),
				o.position.z + cos(i * 1.8) + 0.39 * sin(7 * q + i),
				0.177,
				0.044,
				0.117,
				t * 3 + i,
				q * 6,
			);
			if (ocaso) {
				const [x, z] = lugares[i % 6],
					s = 0.097 * (0.52 + 0.48 * sin(t * 3 + i));
				poner(
					brillos,
					i,
					x + 1.39 * sin(t * 0.7 + i * 11),
					1 + 0.57 * sin(t + i * 2),
					z + 1.6 * cos(i + t * 0.42),
					s,
					s,
					s,
				);
			}
		}
		brillos.visible = ocaso;
		alas.visible = !ocaso;
		if (!ocaso)
			lugares.forEach(([x, z], i) => {
				const a = t * 1.32 + i * 2.34,
					h = 0.94 + 0.32 * sin(a * 1.7) + 0.115 * sin(6 * a);
				for (let j = 0; j < 2; j++) {
					const lado = j ? 1 : -1,
						f = 0.78 + 0.69 * sin(19 * t + i);
					poner(
						alas,
						2 * i + j,
						x + 1.1 * sin(a) + lado * 0.096 * cos(f),
						h + 0.09 * sin(f),
						z + 0.58 * sin(2 * a),
						0.201,
						0.042,
						0.143,
						lado * f,
					);
				}
			});
		for (const m of [humo, corriente, gotas, hojas, alas, brillos]) if (m.visible) m.instanceMatrix.needsUpdate = true;
	};
}
