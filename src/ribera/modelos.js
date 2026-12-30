import * as T from 'three';
const navy = 0x223554,
	blue = 0x3164ac,
	skyblue = 0x55a5bf,
	coal = 0x392a3b,
	red = 0xc74633,
	wood = 0x824534,
	oak = 0xb46940,
	tan = 0xd89759,
	ivory = 0xffe6af,
	yellow = 0xffb521,
	brass = 0xffcc64,
	skin = 0xffc496,
	green = 0x468768,
	leaf = 0x92bd44,
	deep = 0x26575a,
	rock = 0x96909a,
	cream = 0xead3a7,
	aqua = 0x36c4c5,
	rose = 0xff7567,
	purple = 0x8060b5;
let group, seed;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
function mesh(g, c, x, y, z, w, h, d, a = 0, b = 0, k = 0) {
	let m = new T.Mesh(
		g,
		new T.MeshLambertMaterial({
			color: c,
			flatShading: true,
			side: T.DoubleSide,
		}),
	);
	m.position.set(x, y, z);
	m.scale.set(w, h, d);
	m.rotation.set(k, b, a);
	m.castShadow = m.receiveShadow = true;
	group.add(m);
	return m;
}
const box = (c, ...a) => mesh(new T.BoxGeometry(), c, ...a),
	ball = (c, ...a) => mesh(new T.SphereGeometry(0.5, 12, 9), c, ...a),
	gem = (c, ...a) => mesh(new T.OctahedronGeometry(0.5), c, ...a);
function tube(c, x, y, z, w, h, d, top = 1, a = 0, k = 0, n = 12) {
	return mesh(new T.CylinderGeometry(0.5 * top, 0.5, 1, n), c, x, y, z, w, h, d, a, 0, k);
}
function beam(c, p, q, r, end = 1) {
	const a = new T.Vector3(...p),
		b = new T.Vector3(...q),
		m = tube(c, ...a.clone().lerp(b, 0.5).toArray(), r, a.distanceTo(b), r, end, 0, 0, 8);
	m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
	return m;
}
function lock(c, p, q, w, d, lean = 0) {
	const points = [];
	for (let j = 0; j < 4; j++) {
		let t = [0, 0.36, 0.76, 1][j],
			s = [0.65, 1, 0.62, 0.01][j];
		for (let i = 0; i < 8; i++) {
			let a = (i * Math.PI) / 4;
			points.push(
				p[0] + (q[0] - p[0]) * t + Math.cos(a) * w * s + Math.sin(t * Math.PI) * lean,
				p[1] + (q[1] - p[1]) * t,
				p[2] + (q[2] - p[2]) * t + Math.sin(a) * d * s + Math.sin(t * Math.PI) * 0.045,
			);
		}
	}
	let idx = [];
	for (let j = 0; j < 24; j++) {
		let n = j - (j % 8) + ((j + 1) % 8);
		idx.push(j, j + 8, n, n, j + 8, n + 8);
	}
	let g = new T.BufferGeometry();
	g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	mesh(g, c, 0, 0, 0, 1, 1, 1);
}
const sides = [-1, 1];
function pack(v, x, y, z) {
	box(wood, x, y, z, 0.55, 0.56, 0.27);
	box(oak, x, y + 0.1, z - 0.13, 0.55, 0.26, 0.09);
	for (let s of sides) {
		box(coal, x + s * 0.17, y, z - 0.17, 0.065, 0.48, 0.04);
		box(brass, x + s * 0.17, y - 0.035, z - 0.2, 0.07, 0.08, 0.03);
	}
	tube([cream, green, red][v], x, y + 0.33, z, 0.22, 0.71, 0.22, 1, Math.PI / 2);
	for (let s of sides) tube(wood, x + s * 0.22, y + 0.33, z, 0.235, 0.057, 0.235, 1, Math.PI / 2);
}
function hero(v) {
	let coat = [blue, deep, navy][v],
		trim = [skyblue, green, blue][v];
	for (let s of sides) {
		let x = s * 0.166,
			z = s * 0.042;
		tube(navy, x, 0.453, z, 0.226, 0.52, 0.224, 1.17, s * -0.07);
		ball(wood, x, 0.145, z + 0.04, 0.286, 0.27, 0.415);
		tube(coal, x, 0.064, z + 0.038, 0.294, 0.088, 0.408);
		tube(wood, x, 0.25, z, 0.25, 0.236, 0.262, 1.08);
		tube(tan, x, 0.337, z, 0.294, 0.054, 0.298);
		box(brass, x + s * 0.093, 0.24, z + 0.095, 0.067, 0.052, 0.047);
	}
	tube(coat, 0, 0.842, 0, v === 2 ? 0.89 : 0.74, 0.654, 0.52, 0.79);
	tube(trim, 0, 0.547, 0, v === 2 ? 0.9 : 0.75, 0.065, 0.533, 0.97);
	box(ivory, 0, 0.944, 0.23, 0.156, 0.4, 0.064);
	tube(wood, 0, 0.75, 0, 0.73, 0.107, 0.542);
	box(brass, 0, 0.753, 0.28, 0.13, 0.09, 0.047);
	for (let s of sides) {
		beam(coat, [s * 0.306, 1.115, 0], [s * 0.45, 0.827, 0.02], 0.269, 0.84);
		beam(wood, [s * 0.45, 0.84, 0.02], [s * 0.46, 0.67, 0.07], 0.22, 0.86);
		tube(tan, s * 0.45, 0.816, 0.026, 0.237, 0.055, 0.238);
		ball(skin, s * 0.46, 0.627, 0.093, 0.184, 0.222, 0.195);
	}
	if (v === 2) {
		tube(blue, 0, 0.899, -0.245, 1.17, 0.91, 0.47, 0.49, 0, 0.28);
		tube(brass, 0, 0.476, -0.37, 1.175, 0.047, 0.49, 0.98);
		gem(brass, 0, 0.79, -0.54, 0.25, 0.31, 0.05);
	}
	if (v === 1) pack(v, 0, 0.88, -0.37);
	if (v !== 2) {
		beam(oak, [-0.29, 1.18, 0.208], [0.31, 0.717, 0.265], 0.076);
		box(wood, 0.31, 0.66, 0.25, 0.247, 0.247, 0.132);
		box(tan, 0.31, 0.72, 0.325, 0.265, 0.12, 0.04);
		ball(brass, 0.31, 0.682, 0.353, 0.049, 0.049, 0.035);
	}
	ball(yellow, 0, 1.196, 0, 0.927, 0.326, 0.821);
	ball(brass, 0, 1.256, 0.036, 0.92, 0.183, 0.818, -0.09);
	ball(0xe28619, -0.33, 1.136, 0.233, 0.253, 0.229, 0.234);
	lock(yellow, [-0.35, 1.185, 0.1], [-0.8, v === 1 ? 1.05 : 0.772, -0.29], 0.139, 0.111, -0.035);
	if (v !== 1) lock(brass, [-0.35, 1.18, 0.03], [-0.98, 1.06, -0.45], 0.13, 0.099, 0.023);
	const firstHair = group.children.length;
	// Rostro y mechones
	ball(skin, 0, 1.674, 0.016, 1.01, 0.928, 0.904);
	ball(0x552c2d, 0, 1.86, -0.131, 1.16, 1.01, 1.004);
	ball(wood, 0, 2, -0.026, 1.146, 0.76, 1.002);
	for (let s of sides) {
		ball(skin, s * 0.48, 1.589, 0, 0.164, 0.216, 0.175);
		ball(coal, s * 0.191, 1.613, 0.437, 0.112, 0.191, 0.056);
		ball(0x9e4826, s * 0.191, 1.581, 0.459, 0.076, 0.083, 0.022);
		ball(0xfff7cc, s * 0.191 - 0.016, 1.654, 0.467, 0.038, 0.04, 0.016);
		ball(0xf68c70, s * 0.287, 1.523, 0.36, 0.108, 0.041, 0.041, 0, s * 0.53);
		lock(0x6d362a, [s * 0.4, 2.145, 0.173], [s * 0.45, 1.471, 0.248], 0.135, 0.152, s * 0.049);
		lock(wood, [s * 0.4, 2.064, -0.13], [s * 0.647, 1.609, -0.22], 0.139, 0.225, s * 0.046);
		lock(0x5c2c26, [s * 0.39, 1.99, -0.212], [s * 0.503, 1.358, -0.21], 0.145, 0.185, s * 0.034);
	}
	ball(wood, 0, 1.474, 0.432, 0.078, 0.023, 0.019);
	for (let i = 0; i < 7; i++) {
		let x = (i - 3) * 0.138;
		lock(
			[0x703524, wood, 0x99442a, wood, 0x693027, 0x803622, 0x703523][i],
			[x * 0.69 + 0.064, 2.266, 0.169],
			[x - 0.064, [1.64, 1.795, 1.755, 1.68, 1.86, 1.786, 1.688][i], 0.52 - x * x * 0.62],
			0.136,
			0.137,
			0.047,
		);
	}
	for (let j = 0; j < 7; j++) {
		let x = (j - 3) * 0.136;
		lock(
			j % 2 ? 0x673028 : wood,
			[x * 0.88, 2.19, -0.293],
			[x * 1.12, 1.305 + (j % 3) * 0.075, -0.39 + x * x * 0.47],
			0.147,
			0.19,
			0.03,
		);
	}
	if (v === 0) {
		lock(wood, [0, 2.23, 0], [0.33, 2.56, -0.08], 0.097, 0.075, -0.078);
		lock(oak, [0, 2.23, 0], [-0.2, 2.487, 0.025], 0.082, 0.063, 0.043);
	}
	if (v === 1) {
		ajustarAlAla(firstHair, 2.158, 0.065);
		tube(deep, 0, 2.175, -0.02, 1.52, 0.075, 1.345, 0.96, 0.065);
		tube(green, 0, 2.354, -0.03, 1.082, 0.384, 0.985, 0.68, 0.065);
		tube(oak, 0, 2.265, -0.026, 1.094, 0.126, 0.997, 0.9, 0.065);
		gem(brass, 0.33, 2.282, 0.386, 0.142, 0.151, 0.077);
		lock(rose, [0.417, 2.253, 0.111], [0.809, 2.79, 0.043], 0.081, 0.059, 0.027);
	}
	if (v === 2) {
		ball(wood, 0, 2.25, -0.467, 0.595, 0.552, 0.571);
		tube(brass, 0, 2.218, -0.411, 0.52, 0.065, 0.594);
		gem(aqua, 0.398, 1.928, 0.44, 0.17, 0.23, 0.081);
		gem(brass, 0.398, 1.928, 0.424, 0.24, 0.31, 0.062);
	}
}
function tree(v) {
	let p = [
		[deep, green, leaf],
		[0x983d32, red, yellow],
		[0x163e49, deep, 0x47a388],
	][v];
	tube(wood, 0, 0.97, 0, 0.44, 1.94, 0.44, 0.57);
	for (let j = 0; j < 6; j++) {
		let a = (j * Math.PI) / 3,
			x = Math.sin(a),
			z = Math.cos(a);
		beam(wood, [0, 0.44, 0], [x * 0.47, 0.03, z * 0.47], 0.236, 0.25);
		if (v !== 2) {
			let h = 1.64 + rand() * 0.68;
			beam(wood, [0, 0.77, 0], [x * 0.76, h, z * 0.76], 0.201, 0.55);
			for (let i = 0; i < 3; i++)
				ball(p[i], x * 0.69, h + i * 0.246, z * 0.69, 1.39 - i * 0.24, 1.02 - i * 0.15, 1.37 - i * 0.24);
		}
	}
	if (v === 2)
		for (let i = 0; i < 4; i++) {
			tube(p[Math.min(2, i)], 0, 1.29 + i * 0.57, 0, 2.68 - i * 0.43, 1.55, 2.68 - i * 0.43, 0, 0, 0, 9);
		}
	else {
		ball(p[1], 0, 2.64, 0, 1.92, 1.43, 1.91);
		ball(p[2], 0, 2.935, 0, 1.65, 1.039, 1.67);
		// Proyectar sobre la copa antes de añadir los brotes, sin apoyarlos unos sobre otros.
		const copa = group.children.filter((m) => m.geometry.type === 'SphereGeometry');
		group.updateMatrixWorld(true);
		for (let i = 0; i < 25; i++) {
			const a = i * 2.4,
				y = 1.8 + rand() * 0.61;
			const dir = new T.Vector3(Math.sin(a), 0, Math.cos(a));
			const pos = new T.Vector3(0, y, 0).addScaledVector(dir, 1.25);
			if (v === 0) {
				const origin = new T.Vector3(0, y, 0).addScaledVector(dir, 2);
				const hit = new T.Raycaster(origin, dir.clone().negate()).intersectObjects(copa, false)[0];
				if (!hit) continue;
				pos.copy(hit.point).addScaledVector(dir, -0.036);
			}
			ball(i % 3 ? p[2] : brass, pos.x, pos.y, pos.z, 0.21, 0.24, 0.21);
		}
	}
}
function roof(x, h, z, w, d, c) {
	for (let s of sides) {
		box(wood, x + s * w * 0.25, h + 0.19 * w, z, w * 0.66, 0.157, d, s * -0.65);
		for (let i = 0; i < 6; i++)
			box(
				i % 2 ? c : c + 0x080500,
				x + (s * w * (i + 0.5)) / 12,
				h + w * (0.38 - i * 0.0633) + 0.09,
				z,
				w * 0.121,
				0.126,
				d + 0.04,
				s * -0.65,
			);
	}
	box(coal, x, h + 0.43 * w, z, 0.206, 0.183, d + 0.17);
}
function home(v) {
	const c = [red, deep, blue][v],
		h = [1.77, 1.65, 2.28][v],
		w = v === 2 ? 1.94 : 2.77;
	box(ivory, 0, h / 2, 0, w, h, 2.02);
	box(rock, 0, 0.19, 0, w + 0.14, 0.38, 2.17);
	for (let s of sides) {
		for (let t of sides) {
			box(wood, (s * w) / 2, h * 0.5, t * 1.016, 0.148, h, 0.144);
			box(wood, (s * w) / 2, h * 0.55, t * 0.46, 0.12, 0.82, 0.63);
			box(brass, s * (w / 2 + 0.07), h * 0.55, t * 0.46, 0.054, 0.641, 0.46);
			box(wood, s * (w / 2 + 0.11), h * 0.55, t * 0.46, 0.04, 0.072, 0.53);
		}
		box(wood, 0, h - 0.05, s * 1.026, w + 0.24, 0.17, 0.135);
		for (let j = 0; j < 7; j++) box(cream, 0, h + j * 0.17, s * 0.986, Math.max(0.1, w - j * 0.416), 0.18, 0.101);
		box(wood, 0, h + 0.172, s * 1.05, 0.124, 0.72, 0.088);
		if (v !== 2) {
			box(wood, s * 0.935, 0.96, 1.051, 0.59, 0.812, 0.12);
			box(brass, s * 0.935, 0.96, 1.122, 0.44, 0.63, 0.069);
			box(wood, s * 0.935, 0.96, 1.17, 0.51, 0.065, 0.04);
			box(oak, s * 0.935, 0.57, 1.204, 0.738, 0.184, 0.3);
			for (let k = -2; k <= 2; k++) ball(k % 2 ? rose : green, s * 0.934 + k * 0.124, 0.72, 1.24, 0.182, 0.198, 0.203);
		}
	}
	box(coal, 0, 0.645, 1.08, 0.832, 1.29, 0.16);
	box(oak, 0, 0.583, 1.19, 0.65, 1.166, 0.077);
	ball(yellow, 0.218, 0.59, 1.245, 0.1, 0.1, 0.09);
	roof(0, h, 0, w + 0.58, 2.595, c);
	if (v === 2) {
		ball(coal, 0, 2.409, 1.446, 0.39, 0.39, 0.389);
		for (let i = 0; i < 4; i++) {
			let a = 0.41 + i * Math.PI * 0.5;
			let sail = (x, y, w, h, c) =>
				box(
					c,
					x * Math.cos(a) - y * Math.sin(a),
					2.409 + x * Math.sin(a) + y * Math.cos(a),
					c === oak ? 1.475 : 1.418,
					w,
					h,
					0.081,
					a,
				);
			sail(0, 0.822, 0.107, 1.64, wood);
			sail(0.23, 1.084, 0.345, 1.1, ivory);
			for (let k = 0; k < 4; k++) sail(0.237, 0.533 + k * 0.363, 0.408, 0.045, oak);
		}
	} else {
		box(rock, -0.861, 2.59, -0.486, 0.432, 1.21, 0.432);
		box(wood, -0.861, 3.218, -0.486, 0.539, 0.16, 0.539);
		if (v === 1)
			for (let j = -4; j <= 4; j++) box(j % 2 ? cream : green, j * 0.319, 1.627, 1.482, 0.32, 0.11, 0.874, 0, 0, 0.23);
	}
}
function lamp(v) {
	const color = [yellow, aqua, rose][v];
	tube(rock, 0, 0.17, 0, 0.632, 0.34, 0.632, 0.74);
	tube(wood, 0, 1.17, 0, 0.198, 1.922, 0.198, 0.823);
	if (v !== 1) {
		box(wood, 0.227, 2.097, 0, 1.23, 0.129, 0.173);
		beam(oak, [0, 1.537, 0], [0.537, 2.073, 0], 0.104);
		beam(coal, [0.638, 2.062, 0], [0.638, 1.841, 0], 0.053);
	}
	let x = v === 1 ? 0 : 0.638,
		y = v === 1 ? 2.227 : 1.427;
	tube(coal, x, y - 0.28, 0, 0.523, 0.11, 0.523);
	tube(color, x, y, 0, 0.384, 0.5, 0.384, 1.19);
	tube(deep, x, y + 0.346, 0, 0.717, 0.256, 0.717, 0.088);
	for (let i = 0; i < 4; i++) {
		let a = (i * Math.PI) / 2;
		box(wood, x + 0.206 * Math.cos(a), y, 0.206 * Math.sin(a), 0.042, 0.523, 0.05);
	}
	if (v === 2) {
		box(red, -0.246, 1.375, 0, 0.419, 1.225, 0.061);
		gem(brass, -0.246, 1.367, 0.04, 0.225, 0.376, 0.043);
	}
}
function water(v) {
	tube(rock, 0, 0.14, 0, 2.14, 0.28, 2.14, 0.93);
	tube(tan, 0, 0.358, 0, 1.88, 0.189, 1.88, 1.1);
	tube(cream, 0, 0.535, 0, 2.14, 0.183, 2.14);
	tube(aqua, 0, 0.632, 0, 1.827, 0.028, 1.827);
	if (v === 1) {
		for (let s of sides) box(wood, s * 0.835, 1.25, 0, 0.19, 1.873, 0.234);
		roof(0, 2.068, 0, 2.476, 1.52, red);
		beam(wood, [-0.94, 1.612, 0], [0.94, 1.612, 0], 0.152);
		tube(tan, 0, 1.234, 0, 0.04, 0.767, 0.04);
		tube(oak, 0, 0.856, 0, 0.389, 0.302, 0.389, 1.184);
		return;
	}
	tube(deep, 0, 0.955, 0, 0.5, 0.641, 0.5, 0.68);
	tube(cream, 0, 1.327, 0, 0.43, 0.29, 0.43, 2.87);
	tube(aqua, 0, 1.476, 0, 1.09, 0.04, 1.09);
	if (v === 0) gem(aqua, 0, 1.836, 0, 0.537, 0.876, 0.537);
	else
		for (let i = 0; i < 8; i++) {
			let a = i * 0.785;
			ball(rose, 0.24 * Math.cos(a), 1.674, 0.24 * Math.sin(a), 0.285, 0.526, 0.29);
			if (!i) ball(brass, 0, 1.82, 0, 0.37, 0.37, 0.37);
		}
	for (let i = 0; i < 7; i++) {
		let a = i * 0.898;
		let q = (t) => [
			Math.sin(a) * (0.505 + 0.284 * t),
			1.48 + 0.452 * t - 1.293 * t * t,
			Math.cos(a) * (0.505 + 0.284 * t),
		];
		for (let j = 0; j < 5; j++) beam(0x90f5f4, q(j / 5), q((j + 1) / 5), 0.057);
	}
}
function furniture(v) {
	if (v === 0) {
		for (let s of sides) for (let t of sides) box(wood, s * 0.884, 0.29, t * 0.28, 0.158, 0.58, 0.153);
		for (let j = -1; j <= 1; j++) box(oak, 0, 0.583, j * 0.287, 2.514, 0.109, 0.265);
		for (let s of sides) box(wood, s * 0.956, 0.948, -0.306, 0.132, 1.028, 0.16);
		for (let j = 0; j < 2; j++) box(tan, 0, 1.008 + j * 0.312, -0.306, 2.496, 0.264, 0.106);
	} else if (v === 1) {
		for (let i = -1; i <= 1; i++) {
			let x = i * 0.696,
				z = Math.abs(i) * 0.331,
				h = i === 0 ? 1.34 : 0.881;
			tube(oak, x, h / 2, z, 0.699, h, 0.699);
			for (let j of [0.15, 0.84]) tube(coal, x, h * j, z, 0.732, 0.093, 0.732);
			tube(tan, x, h, z, 0.646, 0.059, 0.646);
		}
	} else {
		box(oak, 0, 0.645, 0, 2.216, 0.179, 1.104);
		for (let s of sides) {
			box(tan, 0, 0.974, s * 0.51, 2.222, 0.482, 0.113);
			box(wood, s * 1.049, 0.914, 0, 0.147, 0.613, 1.006);
			for (let t of sides) {
				tube(coal, s * 0.733, 0.426, t * 0.628, 0.85, 0.144, 0.85, 1, 0, Math.PI / 2);
				tube(oak, s * 0.733, 0.426, t * 0.706, 0.649, 0.059, 0.649, 1, 0, Math.PI / 2);
				ball(brass, s * 0.733, 0.426, t * 0.76, 0.204, 0.204, 0.101);
			}
		}
		for (let i = -2; i <= 2; i++)
			for (let j = -1; j <= 1; j++) ball(i % 2 ? red : yellow, i * 0.35, 1.217, j * 0.285, 0.34, 0.34, 0.34);
	}
}
function bridge(v) {
	for (let i = -5; i <= 5; i++) {
		let x = i * 0.31,
			y = 0.475 - 0.014 * i * i;
		box(v === 1 ? cream : oak, x, y, 0, 0.312, 0.227, 1.675, -0.09 * i);
		for (let s of sides) {
			if (i % 2 === 0) box(v === 1 ? rock : wood, x, y + 0.35, s * 0.76, 0.132, 0.83, 0.144);
			box([wood, cream, red][v], x, y + 0.74, s * 0.76, 0.338, 0.112, 0.16, -0.09 * i);
			if (v === 2 && Math.abs(i) === 4) ball(yellow, x, y + 0.938, s * 0.76, 0.188, 0.231, 0.188);
		}
	}
}
function beast(v) {
	if (v === 1) return mouse();
	let p = [aqua, oak, 0x655491][v];
	if (v === 2) {
		ball(p, 0, 0.832, -0.372, 1.205, 1.16, 1.3);
		for (let s of sides)
			for (let i = 0; i < 4; i++) {
				let z = i * 0.39 - 0.59,
					k = [s * (0.855 + 0.181 * Math.sin(i)), 0.63, z];
				beam(coal, [0, 0.575, z * 0.51], k, 0.19);
				beam(p, k, [s * 1.25, 0.05, z * 1.36], 0.22, 0.36);
			}
	} else {
		ball(p, 0, 0.676, -0.179, 1.039, 0.999, 1.492);
		for (let s of sides) for (let t of sides) ball(cream, s * 0.32, 0.271, t * 0.396, 0.315, 0.534, 0.364);
		if (!v) {
			lock(aqua, [0, 0.456, -0.6], [0.91, 1.42, -0.89], 0.49, 0.343, 0.135);
			lock(ivory, [0.75, 1.164, -0.83], [0.986, 1.555, -0.862], 0.264, 0.239);
		} else {
			tube(red, 0, 0.827, 0.295, 1.146, 0.21, 0.9);
			ball(rose, 0.611, 0.887, 0.196, 0.29, 0.29, 0.29);
		}
	}
	let y = v === 2 ? 0.73 : 1.168;
	ball(p, 0, y, 0.399, 1.367, 1.156, 1.083);
	for (let s of sides) {
		if (v === 0) {
			tube(p, s * 0.432, 1.79, 0.306, 0.587, 0.816, 0.418, 0.026, -s * 0.211);
			tube(deep, s * 0.432, 1.763, 0.391, 0.373, 0.632, 0.379, 0.016, -s * 0.211);
		}
		if (v === 1) {
			ball(oak, s * 0.53, 1.638, 0.272, 0.682, 0.72, 0.344);
			ball(rose, s * 0.53, 1.648, 0.371, 0.489, 0.522, 0.245);
		}
		ball(coal, s * 0.278, y, 0.9, 0.251, 0.349, 0.128);
		ball(ivory, s * 0.278 - 0.038, y + 0.075, 0.961, 0.091, 0.091, 0.046);
		ball(rose, s * 0.419, y - 0.145, 0.805, 0.171, 0.079, 0.072);
		if (v === 2) ball(brass, s * 0.421, y + 0.26, 0.724, 0.166, 0.173, 0.129);
	}
	if (v !== 2) {
		ball(cream, 0, y - 0.177, 0.927, 0.469, 0.293, 0.254);
		ball(coal, 0, y - 0.104, 1.039, 0.176, 0.123, 0.087);
	}
}
function equipment(v) {
	if (v === 0) {
		tube(wood, 0, 0.34, 0, 0.14, 0.486, 0.14);
		gem(brass, 0, 0.133, 0, 0.233, 0.245, 0.233);
		box(brass, 0, 0.633, 0, 0.833, 0.134, 0.167);
		gem(aqua, 0, 0.651, 0.11, 0.245, 0.311, 0.115);
		box(0xc2ddea, 0, 1.314, 0, 0.312, 1.237, 0.123);
		tube(0xbdd9e6, 0, 2.149, 0, 0.442, 0.446, 0.17, 0, 0, 0, 4);
		box(skyblue, 0, 1.29, 0.066, 0.047, 1.199, 0.021);
	} else if (v === 1) {
		let pt = (i) => [0.4 - 0.732 * Math.sin((i * Math.PI) / 10), 0.144 + i * 0.215, 0];
		for (let i = 0; i < 10; i++) beam(i === 0 || i === 9 ? brass : wood, pt(i), pt(i + 1), 0.125);
		beam(cream, pt(0), pt(10), 0.027);
		tube(deep, -0.323, 1.212, 0, 0.154, 0.447, 0.153);
		beam(oak, [-0.813, 1.23, 0.113], [0.718, 1.23, 0.113], 0.059);
		gem(rock, -0.824, 1.23, 0.113, 0.335, 0.197, 0.132);
	} else {
		tube(wood, 0, 0.886, 0, 0.132, 1.632, 0.132);
		for (let s of sides) {
			beam(oak, [0, 1.59, 0], [s * 0.375, 1.91, 0], 0.171);
			beam(brass, [s * 0.375, 1.91, 0], [s * 0.24, 2.282, 0], 0.151, 0.2);
		}
		gem(aqua, 0, 2.115, 0, 0.473, 0.813, 0.473);
		tube(brass, 0, 0.184, 0, 0.172, 0.279, 0.17);
	}
}
// Recortar en coordenadas del personaje, antes de agrupar los vértices.
function ajustarAlAla(inicio, alto, inclinacion = 0) {
	for (const m of group.children.slice(inicio)) {
		m.updateMatrix();
		const inv = m.matrix.clone().invert(),
			a = m.geometry.attributes.position,
			pt = new T.Vector3();
		for (let j = 0; j < a.count; j++) {
			pt.fromBufferAttribute(a, j).applyMatrix4(m.matrix);
			pt.y = Math.min(pt.y, alto + Math.tan(inclinacion) * pt.x);
			pt.applyMatrix4(inv);
			a.setXYZ(j, pt.x, pt.y, pt.z);
		}
		a.needsUpdate = true;
		m.geometry.computeVertexNormals();
	}
}
function npc(v) {
	let c = [cream, red, green][v];
	for (let s of sides) {
		ball(wood, s * 0.192, 0.133, 0, 0.318, 0.293, 0.412);
		tube(navy, s * 0.177, 0.4, 0, 0.255, 0.426, 0.262);
		beam(c, [s * 0.325, 1.18, 0], [s * 0.51, 0.805, 0.056], 0.289, 0.735);
		ball(skin, s * 0.515, 0.759, 0.08, 0.22, 0.231, 0.226);
	}
	tube(c, 0, 0.916, 0, 0.936, 0.797, 0.65, 0.692);
	tube(wood, 0, 0.877, 0, 0.837, 0.125, 0.633);
	box(v === 0 ? tan : v === 1 ? wood : ivory, 0, 0.819, 0.326, 0.525, 0.698, 0.042);
	const cabeza = group.children.length;
	ball(skin, 0, 1.697, 0, 1.032, 0.98, 0.936);
	ball(v === 1 ? coal : oak, 0, 1.858, -0.124, 1.151, 1.037, 0.967);
	for (let s of sides) {
		ball(coal, s * 0.186, 1.638, 0.431, 0.101, 0.147, 0.061);
		ball(rose, s * 0.301, 1.542, 0.351, 0.103, 0.046, 0.041);
	}
	if (v === 0) {
		tube(cream, 0, 2.113, 0, 1.116, 0.272, 1.104);
		for (let s = -1; s <= 1; s++) ball(ivory, s * 0.337, 2.297, 0, 0.693, 0.524, 0.978);
		ball(oak, 0.569, 1.109, 0.248, 0.325, 0.936, 0.328, -0.328);
		for (let i = 0; i < 3; i++) box(brass, 0.575 + i * 0.054, 1.09 + i * 0.153, 0.401, 0.202, 0.046, 0.03, 0.043);
	} else if (v === 1) {
		tube(red, 0, 2.072, 0, 1.184, 0.214, 1.116);
		ball(coal, 0, 1.405, 0.232, 0.96, 0.561, 0.581);
		ball(skin, 0, 1.524, 0.502, 0.218, 0.133, 0.129);
		box(rock, 0.6, 1.245, 0.151, 0.674, 0.305, 0.383);
		tube(oak, 0.595, 0.838, 0.161, 0.124, 0.966, 0.144);
	} else {
		// La coronilla y la cara quedan bajo el ala, también de espaldas.
		ajustarAlAla(cabeza, 2.012);
		tube(green, 0, 2.09, -0.025, 1.48, 0.175, 1.39, 0.661);
		tube(deep, 0, 2.267, 0, 1.115, 0.369, 1.047, 0.103);
		for (let s of sides) lock(oak, [s * 0.403, 2.002, 0.15], [s * 0.511, 1.091, 0.122], 0.163, 0.167, 0.069 * s);
		for (let i = 0; i < 5; i++)
			ball(rose, 0.336 + Math.sin(i * 1.257) * 0.117, 2.134 + Math.cos(i * 1.257) * 0.117, 0.537, 0.148, 0.145, 0.116);
		ball(yellow, 0.336, 2.134, 0.61, 0.108, 0.108, 0.083);
	}
	for (const m of group.children.slice(cabeza)) m.name = 'cabeza';
}
function patch(v) {
	box(wood, 0, 0.167, 0, 2.88, 0.325, 2.88);
	for (let i = -3; i <= 3; i++)
		for (let j = -3; j <= 3; j++) {
			let x = i * 0.41,
				z = j * 0.41,
				shore = v === 2;
			let c = shore ? [0x339fb0, 0x46bac3] : v === 1 ? [0xf2ce97, 0xdfb887, 0xe6b978] : [leaf, 0x7aad46, 0x84b94f];
			// Solo se ve la cara superior de las baldosas contiguas.
			mesh(
				new T.PlaneGeometry(),
				c[Math.floor(rand() * c.length)],
				x,
				shore ? 0.4375 : 0.4955,
				z,
				0.41,
				0.41,
				1,
				0,
				0,
				-Math.PI / 2,
			);
			if (shore && rand() < 0.35) box(ivory, x, 0.445, z, 0.178, 0.012, 0.026);
			if (v !== 1 && !shore && rand() < 0.16) {
				for (let k = 0; k < 3; k++) tube(green, x + k * 0.067, 0.627, z, 0.103, 0.332, 0.106, 0, 0.28 - k * 0.3);
				if (rand() < 0.45) ball(v ? yellow : rose, x, 0.84, z, 0.14, 0.139, 0.143);
			}
			if (v === 1 && rand() < 0.13) ball(rock, x, 0.512, z, 0.197, 0.095, 0.123);
		}
}
function props(v) {
	if (v === 0) {
		box(oak, 0, 0.453, 0, 1.632, 0.847, 0.942);
		tube(tan, 0, 0.881, 0, 1.037, 1.629, 1.037, 1, Math.PI / 2);
		for (let s of sides) {
			box(coal, s * 0.577, 0.473, 0, 0.162, 0.923, 1.03);
			tube(coal, s * 0.575, 0.884, 0, 1.091, 0.16, 1.091, 1, Math.PI / 2);
		}
		box(brass, 0, 0.755, 0.501, 0.274, 0.363, 0.105);
		gem(coal, 0, 0.756, 0.565, 0.117, 0.173, 0.05);
	} else if (v === 1) {
		box(wood, 0, 0.938, 0, 0.152, 1.846, 0.151);
		for (let s of sides) {
			box(s === 1 ? oak : tan, s * 0.141, 1.242 + s * 0.265, 0.109, 1.438, 0.426, 0.145, s * 0.055);
			gem(cream, s * 0.818, 1.269 + s * 0.265, 0.118, 0.489, 0.439, 0.148);
		}
	} else {
		for (let i = -1; i <= 1; i++) {
			let x = i * 0.536,
				z = i === 0 ? -0.243 : 0.174;
			tube(0xb75639, x, 0.324, z, 0.426, 0.572, 0.423, 1.378);
			tube(tan, x, 0.591, z, 0.684, 0.133, 0.67);
			for (let j = -1; j <= 1; j++) {
				let q = x + j * 0.174,
					h = (i === 0 ? 1.403 : 1.023) + rand() * 0.211;
				beam(green, [x, 0.632, z], [q, h, z], 0.044);
				ball(green, q, h - 0.197, z, 0.143, 0.289, 0.153, -j * 0.583);
				ball([rose, brass, purple][i + 1], q, h, z, 0.224, 0.255, 0.237);
			}
		}
	}
}
// Tres complementos originales: la acequia, la mesa y el arco del sendero.
function newProps(v) {
	if (v === 3) {
		box(wood, 0, 0.085, 0, 2.46, 0.17, 0.55);
		box(oak, 0, 1.04, -0.136, 2.39, 0.117, 0.16);
		for (let s of sides) box(wood, s * 1.132, 0.621, -0.136, 0.135, 1.219, 0.147);
		return;
	}
	if (v === 0) {
		for (let s of sides) {
			box(wood, s * 0.76, 0.68, 0, 0.19, 1.36, 0.21);
			box(brass, s * 0.76, 1.39, 0, 0.24, 0.11, 0.25);
		}
		for (let i = 0; i < 5; i++) box(oak, 0, 0.135 + i * 0.222, 0, 1.39, 0.208, 0.151);
		box(coal, 0, 1.21, 0, 1.66, 0.12, 0.23);
		gem(aqua, 0, 1.22, 0.14, 0.27, 0.39, 0.09);
	} else if (v === 1) {
		for (let s of sides) for (let t of sides) box(wood, s * 0.59, 0.38, t * 0.29, 0.114, 0.76, 0.117);
		box(oak, 0, 0.78, 0, 1.597, 0.142, 0.94);
		for (let s of sides) box(cream, s * 0.202, 0.926, 0, 0.421, 0.094, 0.642, s * 0.16);
		box(red, 0, 0.944, 0.201, 0.05, 0.031, 0.418);
	} else {
		for (let s of sides) {
			box(rock, s * 1.58, 1.47, 0, 0.51, 2.94, 0.54);
			box(cream, s * 1.58, 2.93, 0, 0.71, 0.265, 0.68);
			box(cream, s * 1.58, 0.22, 0, 0.75, 0.44, 0.71);
			box(red, s * 1.58, 2.213, 0.306, 0.33, 0.915, 0.077);
			gem(brass, s * 1.58, 2.216, 0.373, 0.235, 0.357, 0.069);
		}
		box(wood, 0, 3.213, 0, 3.989, 0.326, 0.601);
		gem(aqua, 0, 3.293, 0.321, 0.58, 0.813, 0.267);
	}
}
const factories = [hero, tree, home, water, lamp, furniture, bridge, beast, equipment, npc, patch, props, newProps];
export function make(k, v) {
	return armar(() => factories[k](v), v);
}
/** Arma una pieza nueva con las mismas formas y colores de los modelos. */
export function armar(dibujar, semilla = 0) {
	group = new T.Group();
	seed = 700 + semilla;
	dibujar();
	return group;
}
export { box, ball, gem, tube, beam, lock, roof, rand };
function mouse() {
	const fur = 0x92828b,
		pink = 0xff9c98;
	ball(fur, 0, 0.491, -0.24, 0.92, 0.87, 1.52);
	for (let s of sides) {
		for (let z of [-0.53, 0.36]) ball(pink, s * 0.296, 0.112, z, 0.197, 0.203, 0.35);
		ball(fur, s * 0.44, 1.077, 0.164, 0.587, 0.641, 0.146, -s * 0.233, s * 0.35);
		ball(pink, s * 0.45, 1.082, 0.219, 0.459, 0.491, 0.097, -s * 0.233, s * 0.35);
	}
	ball(red, 0, 0.63, 0.24, 0.991, 0.872, 0.342);
	ball(red, 0.439, 0.556, 0.24, 0.26, 0.254, 0.29);
	lock(red, [0.41, 0.561, 0.21], [0.61, 0.21, -0.21], 0.11, 0.085);
	ball(fur, 0, 0.74, 0.525, 0.974, 0.905, 0.871);
	beam(fur, [0, 0.732, 0.619], [0, 0.554, 1.311], 0.837, 0.137);
	ball(cream, 0, 0.466, 0.916, 0.541, 0.26, 0.621);
	ball(pink, 0, 0.579, 1.316, 0.199, 0.151, 0.164);
	for (let s of sides) {
		ball(coal, s * 0.304, 0.807, 0.85, 0.164, 0.215, 0.151);
		ball(ivory, s * 0.309, 0.855, 0.912, 0.055, 0.061, 0.042);
		for (let i = -1; i <= 1; i++)
			beam(coal, [s * 0.126, 0.552 + i * 0.04, 1.104], [s * 0.668, 0.574 + i * 0.14, 1.05 + i * 0.084], 0.024, 0.48);
	}
	const points = [
		[0, 0.47, -0.878],
		[-0.25, 0.241, -1.215],
		[-0.846, 0.135, -1.29],
		[-1.195, 0.14, -0.881],
		[-1.105, 0.232, -0.415],
		[-0.879, 0.38, -0.281],
	].map((a) => new T.Vector3(...a));
	mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 22, 0.048, 7, false), pink, 0, 0, 0, 1, 1, 1);
}
