import { test, expect } from 'bun:test';
import * as T from 'three';
import { make } from '../src/ribera/modelos';
import { crearAmbiente } from '../src/ribera/ambiente';
test('la coronilla de la herbolaria queda dentro del ala incluso al girar la cabeza', () => {
	const cabeza = make(9, 2).children.filter((m) => m.name === 'cabeza');
	const pelo = cabeza.find((m) => m.material.color.getHex() === 0xb46940 && m.geometry.type === 'SphereGeometry');
	pelo.updateMatrix();
	const vertices = pelo.geometry.attributes.position;
	for (let i = 0; i < vertices.count; i++) {
		const p = new T.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(pelo.matrix);
		expect(p.y).toBeLessThan(2.013);
		if (p.y > 2.002) expect((p.x / 0.72) ** 2 + ((p.z + 0.025) / 0.67) ** 2).toBeLessThan(1);
	}
});
test('con el viajero detenido siguen el agua, las copas y la respiración', () => {
	const scene = new T.Scene(),
		avatar = new T.Group();
	const trees = Array.from({ length: 15 }, () => {
		const o = new T.Group();
		o.userData.kind = 1;
		return o;
	});
	const animar = crearAmbiente(scene, trees, [avatar]);
	animar(0, 0.01, false, false, 0);
	const foto = () => [trees[0].rotation.z, avatar.scale.y, scene.getObjectByName('corriente').instanceMatrix.array[14]];
	const antes = foto();
	animar(1, 0.05, false, false, 0);
	foto().forEach((n, i) => expect(n).not.toBe(antes[i]));
});
