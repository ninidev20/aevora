// El pueblo en 3D en un Chrome de verdad, con pantalla de celular y dedos: caminar tocando, arrastrar,
// pellizcar, minimapa, hablar, hornear, abrir la compuerta, diario, folio, traje, ocaso, la pelea
// del sendero (con dedos y con teclado) y guardado. También metido en un marco, como lo abre la app de Claude.
// Se corre en GitHub Actions: bun run pagina && node pruebas/navegador/pueblo3d.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';

mkdirSync('fotos', { recursive: true });
const comprimida = gzipSync(readFileSync('salida/pueblo.html'));
const marco = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;height:200vh}header{height:56px;background:#333}iframe{border:0;width:100%;height:calc(100vh - 56px);display:block}</style><header></header><iframe id="f" src="/p" sandbox="allow-scripts allow-same-origin"></iframe>';
createServer((q, r) => {
	r.setHeader('content-type', 'text/html; charset=utf-8');
	if (q.url.startsWith('/marco')) return r.end(marco);
	r.setHeader('content-encoding', 'gzip');
	r.end(comprimida);
}).listen(8123);
// Sin tarjeta gráfica en el servidor: WebGL 2 por programa.
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let malas = 0;
const prueba = (n, ok, d = '') => {
	console.log(ok ? '✓' : '✗', n, d);
	if (!ok) malas++;
};
async function foto(p, n) {
	const im = await p.screenshot({ type: 'jpeg', quality: 74 });
	writeFileSync(`fotos/${n}.jpg`, im);
	if (process.env.FOTOS_EN_REGISTRO) console.log('FOTO', n, im.toString('base64'));
}
const solo = process.argv[2];
const CASOS = [['390', 390, 844, 3, '/p'], ['360', 360, 780, 3, '/p'], ['320', 320, 640, 2, '/p'], ['marco', 390, 844, 3, '/marco'], ['escritorio', 1280, 800, 1, '/p']];
for (const [nombre, w, h, dpr, ruta] of CASOS.filter((k) => !solo || k[0] === solo)) {
	const movil = nombre !== 'escritorio';
	const completo = nombre === '360' || nombre === 'escritorio';
	const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: movil, hasTouch: movil });
	const p = await c.newPage();
	p.setDefaultTimeout(90000);
	const errores = [];
	p.on('pageerror', (e) => errores.push(e.message));
	p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && errores.push(m.text()));
	await p.goto('http://localhost:8123' + ruta);
	const f = ruta === '/p' ? p.mainFrame() : await (await p.waitForSelector('#f')).contentFrame();
	const oy = ruta === '/p' ? 0 : 56;
	await f.waitForFunction(() => window.muestra?.medidas.completo > 0);
	console.log(`— ${nombre}`, JSON.stringify(await f.evaluate(() => ({ ...window.muestra.medidas, ...window.muestra.escena.medida }))));
	await p.waitForTimeout(500);
	await foto(p, `${nombre}-inicio`);
	const quieto = () => f.waitForFunction(() => window.muestra.yo.estado === 'reposo', null, { polling: 100 });
	const tocar = async (x, y) => (movil ? p.touchscreen.tap(x, y + oy) : p.mouse.click(x, y + oy));
	const donde = () => f.evaluate(() => window.muestra.yo.casilla);
	/** Lleva al personaje cerca sin esperar el camino entero (aquí todo va lento sin tarjeta gráfica). */
	const saltar = (x, y) => f.evaluate(([a, b]) => { const m = window.muestra; m.yo.detener(); m.yo.x = a + 0.5; m.yo.y = b + 0.5; m.vista.x = a; m.vista.y = b; }, [x, y]);
	const ir = async (id, dx = 0, dy = 3) => {
		const [x, y] = await f.evaluate((k) => window.muestra.mapa.ancla(k).tile, id);
		const cerca = await f.evaluate(([a, b, u, v]) => { const m = window.muestra.mapa; for (let r = 1; r < 5; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) > 0.9 && !m.bloqueada(a + i, b + j)) return [a + i, b + j]; return [a + u, b + v]; }, [x, y, dx, dy]);
		await saltar(...cerca);
		await f.evaluate((q) => window.muestra.caminarA(q), [x, y]);
		await quieto();
		await f.waitForFunction((k) => window.muestra.sesion.estado.ancla === k, id);
		await p.waitForTimeout(700);
	};
	const boton = async (t) => {
		await f.click(`button:text-is("${t}")`);
		await p.waitForTimeout(250);
	};
	const dentro = async (que) => {
		const cajas = await f.evaluate(() => [...document.querySelectorAll('button, .caja, h1, .mini')].map((q) => ({ n: q.textContent.trim().slice(0, 18) || q.className, r: q.getBoundingClientRect() })).filter((q) => q.r.width).map((q) => [q.n, q.r.left, q.r.right, q.r.top, q.r.height]));
		const fuera = cajas.filter((q) => q[1] < -0.5 || q[2] > w + 0.5);
		prueba(`nada se sale de la pantalla (${que})`, !fuera.length, fuera.length ? JSON.stringify(fuera) : '');
	};

	/** La pelea del sendero, de verdad: tocar para moverse, apuntar, pegar, aguantar, ganar, perder y salir. */
	const vista = () => f.evaluate(() => { const v = window.muestra.combate.vista; return v && { fin: v.fin, ocupada: v.ocupada, hab: v.hab, segundos: v.segundos, p: v.p, intento: v.p.seres.find((s) => s.id === 'piedra')?.intento ?? null, previa: v.previas.find((q) => q.id === v.blanco) ?? null, previas: v.previas, blanco: v.blanco, juega: v.juega, practica: window.muestra.combate.practica }; });
	const libre = () => f.waitForFunction(() => { const v = window.muestra.combate.vista; return v && !v.ocupada; }, null, { polling: 100 });
	const ser = (v, id) => v.p.seres.find((s) => s.id === id);
	/** Cambia algo de la pelea para no jugarla entera: solo en la prueba. */
	const forzar = (q) => f.evaluate((q) => { const c = window.muestra.combate; const p = c.vista.p; for (const [k, v] of Object.entries(q.seres ?? {})) Object.assign(p.seres.find((s) => s.id === k), v); if ('intento' in q) p.seres.find((s) => s.id === 'piedra').intento = q.intento; c.elegir('tajo'); c.elegir(null); }, q);
	const enCampo = (x, y, alto = 0) => f.evaluate(([x, y, a]) => { return window.muestra.pantallaDe(x + 0.5, y + 0.5, a); }, [x, y, alto]);
	const cerrojo = async (sel) => { await f.click(sel); await p.waitForTimeout(120); };
	/** Congela el dibujo justo en el golpe y le toma la foto. */
	const instante = async (n, desde = 0.02) => {
		await f.evaluate((d) => new Promise((ya) => { const fin = performance.now() + 9000; const ver = () => (window.muestra.escena.pelea.camara.sacude > d || performance.now() > fin ? ((window.muestra.pausa.quieto = true), ya()) : requestAnimationFrame(ver)); ver(); }), desde);
		await p.waitForTimeout(60);
		await foto(p, `${nombre}-${n}`);
		await f.evaluate(() => (window.muestra.pausa.quieto = false));
	};
	async function probarPelea() {
		await ir('arco_pueblo');
		await boton('Observar');
		prueba('observar enseña su ficha sin pelear', /Aguante/.test(await f.textContent('[role=dialog]')) && !(await vista()));
		await dentro('ficha');
		await foto(p, `${nombre}-ficha`);
		await boton('Cerrar');
		await boton('Pelear');
		await libre();
		await dentro('pelea');
		await foto(p, `${nombre}-pelea-1`);
		let v = await vista();
		const tapado = await f.evaluate(() => { const m = window.muestra; return m.campo.casillas.filter(([x, y]) => { const q = m.pantallaDe(x + 0.5, y + 0.5); return document.elementFromPoint(q.x, q.y)?.id !== 'pueblo'; }).map(String); });
		prueba('casi todo el campo se ve y se puede tocar', tapado.length <= 12, `${tapado.length} tapadas: ${tapado.join(' ')}`);
		const mal = await f.evaluate(() => { const m = window.muestra; const r = document.querySelector('#pueblo').getBoundingClientRect(); return m.campo.casillas.filter(([x, y]) => { const q = m.pantallaDe(x + 0.5, y + 0.5); const w = m.escena.tocar(((q.x - r.left) / r.width) * 2 - 1, 1 - ((q.y - r.top) / r.height) * 2); return Math.floor(w.x) !== x || Math.floor(w.y) !== y; }).map(String); });
		// Las que quedan justo detrás de una peña no se ven: ahí se toca la peña.
		const detras = mal.filter((k) => { const [x, y] = k.split(',').map(Number); return ![[36, 10], [35, 10], [35, 11], [40, 6], [41, 6], [41, 5], [41, 12]].some(([a, b]) => a >= x - 1 && a - x <= 1 && b > y && b - y <= 2); });
		prueba('tocar cada casilla que se ve, también las altas, da en ella', !detras.length && mal.length < 9, mal.join(' '));
		// Moverse.
		const yo = ser(v, 'yo');
		const a = [yo.x, yo.y - 1];
		if (movil) {
			const q = await enCampo(...a);
			await tocar(q.x, q.y);
		} else await p.keyboard.press('KeyW');
		await p.waitForTimeout(100);
		await libre();
		v = await vista();
		prueba(movil ? 'tocar una casilla mueve y gasta pasos' : 'la tecla de arriba mueve una casilla', String([ser(v, 'yo').x, ser(v, 'yo').y]) === String(a) && v.p.pasos === 3, `${a} ${v.p.pasos}`);
		// Apuntar y pegar con lo que llegue.
		if (!movil) {
			// Desde lejos avisa; un paso más y ya llega.
			await p.keyboard.press('Digit3');
			await p.waitForTimeout(300);
			prueba('si no llega, lo dice', /no llega/.test(await f.textContent('.consejo')));
			for (let i = 0; i < 3 && !(await vista()).previa; i++) {
				await p.keyboard.press('KeyW');
				await p.waitForTimeout(100);
				await libre();
				await p.keyboard.press('Digit3');
				await p.waitForTimeout(300);
			}
		}
		if (movil) {
			for (let i = 0; i < 4; i++) {
				const r = ser(v, 'piedra');
				const q = await enCampo(r.x, r.y, 0.9);
				await tocar(q.x, q.y);
				await p.waitForTimeout(250);
				if ((await vista()).previa) break;
				await f.evaluate(() => window.muestra.combate.paso(0, -1));
				await libre();
			}
		}
		await p.waitForTimeout(400);
		v = await vista();
		prueba('apunta y dice cuánto daño haría', !!v.previa && !!v.hab, JSON.stringify(v.previa));
		await dentro('apuntando');
		await foto(p, `${nombre}-pelea-2`);
		if (v.previa) {
			const antes = ser(v, 'piedra').vida;
			if (movil) await cerrojo('.pegar');
			else await p.keyboard.press('Space');
			await instante('golpe-1');
			await libre();
			const d = await vista();
			prueba('el golpe quita lo que decía', ser(d, 'piedra').vida === antes - v.previa.daño, `${antes} − ${v.previa.daño}`);
			prueba('pegar entrena el ataque', d.practica.ataque >= 1);
		}
		// El rival juega y se aguanta.
		const encima = await f.evaluate(() => { const m = window.muestra; const e = document.querySelector('.vida.rival').getBoundingClientRect(); const a = m.combate.sobre('piedra'); return { dx: Math.abs(e.left + e.width / 2 - a.x), dy: a.y - e.bottom, dentro: e.top > 0 && e.left > 0 && e.right < innerWidth, texto: document.querySelector('.vida.rival').textContent.trim() }; });
		prueba('la vida del rival va encima de él, con su número', encima.dx < 8 && encima.dy > -8 && encima.dy < 40 && encima.dentro && Number(encima.texto) > 0, JSON.stringify(encima));
		if (movil) await cerrojo('button:has-text("Terminar turno")');
		else await p.keyboard.press('Space');
		await p.waitForTimeout(250);
		await dentro('hacia dónde');
		await foto(p, `${nombre}-mirar`);
		prueba('al terminar pregunta hacia dónde quedas', (await f.locator('.rumbos button').count()) === 4);
		if (movil) {
			// La flecha del suelo también vale: se toca la casilla de abajo.
			const a = ser(await vista(), 'yo');
			const q = await enCampo(a.x, a.y + 1);
			await tocar(q.x, q.y);
		} else await p.keyboard.press('KeyS');
		await p.waitForTimeout(100);
		prueba('quedas mirando hacia donde escogiste', String(ser(await vista(), 'yo').mira) === '0,1', String(ser(await vista(), 'yo').mira));
		await p.waitForTimeout(700);
		await foto(p, `${nombre}-rival`);
		await libre();
		v = await vista();
		prueba('después de la piedra vuelve tu turno', v.p.turno === 2 && v.p.pasos === 4 && v.segundos > 50);
		await forzar({ intento: { tipo: 'lluvia', faltan: 2, dir: [0, 0], linea: [], piezas: [0, 2] } });
		await p.waitForTimeout(400);
		await foto(p, `${nombre}-conjuro`);
		await cerrojo('.quien');
		await dentro('mi ficha');
		await foto(p, `${nombre}-mi-ficha`);
		await boton('Cerrar');
		// La piedra juega sus turnos de verdad hasta que conjura.
		await forzar({ intento: null, seres: { yo: { vida: 60 } } });
		for (let i = 0; i < 8 && (await vista()).intento?.tipo !== 'lluvia' && !(await vista()).fin; i++) {
			await f.evaluate(() => { const c = window.muestra.combate; c.vista.p.seres[0].vida = 60; c.ordenar({ t: 'terminar' }); });
			await libre();
		}
		prueba('la piedra conjura por su cuenta y lo avisa', (await vista()).intento?.tipo === 'lluvia' && /Conjura/.test(await f.textContent('.consejo')));
		await p.waitForTimeout(500);
		await foto(p, `${nombre}-conjuro-real`);
		// Un tajo y una embestida, congelados en el golpe.
		await forzar({ intento: null });
		for (const h of ['tajo', 'embestida']) {
			const hecho = await f.evaluate((h) => { const c = window.muestra.combate; const p = c.vista.p; const [a, r] = p.seres; p.accion = true; p.pasos = 4; a.mana = 12; const k = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [r.x + x, r.y + y]); for (const [x, y] of k) if ((x === a.x && y === a.y) || c.ordenar({ t: 'mover', a: [x, y] })) return true; return false; }, h);
			await libre();
			if (hecho && (await f.evaluate((h) => { const c = window.muestra.combate; const r = c.vista.p.seres[1]; return c.ordenar({ t: 'usar', hab: h, en: [r.x, r.y] }); }, h))) await instante(h);
			await libre();
		}
		// Por la espalda: la previa lo dice y el golpe lo cobra.
		await forzar({ intento: null });
		const porAtras = await f.evaluate(() => { const c = window.muestra.combate; const q = c.vista.p; const [a, r] = q.seres; q.accion = true; a.mana = 12; r.estados = []; r.mira = [r.x - a.x, r.y - a.y].map((n) => Math.sign(n)); if (r.mira[0]) r.mira[1] = 0; const h = c.vista.orden.find((id) => { c.elegir(null); c.elegir(id); return c.vista.blanco; }); return h && { ...c.vista.previas[0], vida: r.vida }; });
		prueba('la previa enseña la espalda en porcentaje', !!porAtras && porAtras.flanco === 'espalda' && /espalda \+30 %/.test(await f.textContent('.previa')), JSON.stringify(porAtras));
		await p.waitForTimeout(400);
		await foto(p, `${nombre}-espalda-previa`);
		await cerrojo('.pegar');
		await instante('espalda');
		await libre();
		prueba('por la espalda pega más', ser(await vista(), 'piedra').vida <= porAtras.vida - porAtras.daño);
		// Se gana…
		await forzar({ intento: null, seres: { piedra: { vida: 1, estados: [] }, yo: { mana: 12 } } });
		for (let i = 0; i < 6 && !(v = await vista()).fin; i++) {
			await f.evaluate(() => { const c = window.muestra.combate; const r = c.vista.p.seres[1]; for (const h of ['flecha', 'chispa', 'flecha-raiz', 'tajo', 'embestida']) if (c.ordenar({ t: 'usar', hab: h, en: [r.x, r.y] })) return; c.ordenar({ t: 'terminar' }); });
			await libre();
		}
		prueba('se gana', v.fin === 'gana' || (await vista()).fin === 'gana');
		await dentro('ganar');
		await foto(p, `${nombre}-gana`);
		prueba('ganar queda en la partida y en el diario', await f.evaluate(() => { const q = window.muestra.sesion.estado.partida; return q.victorias === 1 && q.diario.includes('duelo') && !q.combate; }));
		// …se pierde…
		await boton('Otra vez');
		await libre();
		prueba('otra vez: vuelve entera y más fuerte', ser(await vista(), 'piedra').vidaMax > 108);
		await forzar({ intento: { tipo: 'lluvia', faltan: 1, dir: [0, 0], linea: [], piezas: [0, 1, 2] }, seres: { yo: { vida: 1 } } });
		await cerrojo('button:has-text("Terminar turno")');
		await cerrojo('button:has-text("Hacia la piedra")');
		await instante('lluvia');
		await libre();
		prueba('se pierde', (await vista()).fin === 'pierde');
		await foto(p, `${nombre}-pierde`);
		const pr = (await vista()).practica;
		// …y se retira uno.
		await boton('Otra vez');
		await libre();
		await boton('Retirarse');
		await f.waitForFunction(() => !window.muestra.combate.vista);
		prueba('retirarse no quita nada y deja caminar', await f.evaluate((q) => { const m = window.muestra; const c = m.yo.casilla; const g = JSON.parse(localStorage.getItem('3d.aevora.practica')); return !m.mapa.bloqueada(...c) && g.ataque === q.ataque && g.aguante === q.aguante; }, pr), JSON.stringify(pr));
		await p.waitForTimeout(600);
		await foto(p, `${nombre}-sendero`);
	}

	/** Que se lean todas las barras: ninguna encima de otra, ninguna fuera de la pantalla. */
	const barras = async (que) => {
		const q = await f.evaluate(() => {
			const l = [...document.querySelectorAll('.encima:not(.fuera)')].map((e) => ({ id: e.dataset.id, r: e.getBoundingClientRect() }));
			const malas = [];
			for (const [i, a] of l.entries()) {
				if (a.r.left < 0 || a.r.right > innerWidth || a.r.top < 0) malas.push(`${a.id} se sale`);
				for (const b of l.slice(i + 1)) if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) malas.push(`${a.id} con ${b.id}`);
			}
			return { n: l.length, malas };
		});
		prueba(`las ${q.n} barras se leen sin encimarse (${que})`, q.n > 0 && !q.malas.length, q.malas.join(', '));
	};
	/** La manada del campo de flores: primero solo, después con tres personajes. */
	async function probarManada() {
		await saltar(118, 22);
		await p.waitForTimeout(300);
		await f.evaluate(() => window.muestra.caminarA([118, 27]));
		await quieto();
		await p.waitForTimeout(1200);
		prueba('en el campo de flores sale la manada', (await f.textContent('#prado')) === 'La manada de las flores' && (await f.evaluate(() => window.muestra.vecinos.filter((v) => /tortuga|polilla/.test(v.id)).length)) === 3);
		await dentro('manada');
		await foto(p, `${nombre}-manada-paseo`);
		await boton('Tortuga');
		await dentro('ficha de la tortuga');
		await foto(p, `${nombre}-ficha-tortuga`);
		await boton('Cerrar');
		await boton('Pelear');
		await libre();
		await p.waitForTimeout(500);
		await dentro('pelea con la manada');
		await foto(p, `${nombre}-manada-1`);
		let v = await vista();
		prueba('entras solo contra tres, con el orden de turnos a la vista', v.p.seres.length === 4 && (await f.locator('.turnos li').count()) === 4);
		await barras('al empezar');
		const tapado = await f.evaluate(() => { const m = window.muestra; return m.campo.casillas.filter(([x, y]) => { const q = m.pantallaDe(x + 0.5, y + 0.5); return document.elementFromPoint(q.x, q.y)?.id !== 'pueblo'; }).map(String); });
		prueba('casi todo el prado se ve y se puede tocar', tapado.length <= 12, `${tapado.length} tapadas: ${tapado.join(' ')}`);
		// Las pongo a tiro: una pegada, otra a dos casillas y la polilla detrás de la segunda.
		await f.evaluate(() => { const c = window.muestra.combate; const s = Object.fromEntries(c.vista.p.seres.map((q) => [q.id, q])); Object.assign(s.yo, { x: 117, y: 28, mana: 12 }); Object.assign(s['tortuga-1'], { x: 117, y: 30, mira: [0, -1] }); Object.assign(s['tortuga-2'], { x: 119, y: 28, mira: [1, 0] }); Object.assign(s['polilla-1'], { x: 117, y: 32, mira: [0, 1] }); const a = window.muestra.escena.pelea.actores; for (const q of Object.values(s)) Object.assign(a[q.id], { x: q.x + 0.5, y: q.y + 0.5 }); c.elegir('tajo'); c.elegir(null); });
		await f.evaluate(() => window.muestra.combate.elegir('flecha'));
		await p.waitForTimeout(500);
		v = await vista();
		prueba('la flecha alcanza a dos y un cuerpo tapa a la tercera', v.previas.map((q) => q.id).sort().join() === 'tortuga-1,tortuga-2', JSON.stringify(v.previas.map((q) => [q.id, q.daño])));
		prueba('de primero apunta a la que más le duele', v.blanco === 'tortuga-2' && v.previa.flanco === 'espalda', v.blanco);
		await foto(p, `${nombre}-manada-blancos`);
		await barras('apuntando');
		if (movil) {
			const q = await enCampo(117, 30, 0.7);
			await tocar(q.x, q.y);
		} else await p.keyboard.press('Tab');
		await p.waitForTimeout(250);
		prueba('se puede cambiar de blanco', (await vista()).blanco === 'tortuga-1', (await vista()).blanco);
		const vida = ser(v, 'tortuga-1').vida;
		if (movil) await cerrojo('.pegar');
		else await p.keyboard.press('Space');
		await instante('manada-golpe');
		await libre();
		prueba('le pega a la que escogiste', ser(await vista(), 'tortuga-1').vida < vida && ser(await vista(), 'tortuga-2').vida === ser(v, 'tortuga-2').vida);
		await cerrojo('button:has-text("Terminar turno")');
		await cerrojo('button:has-text("A la más cercana")');
		const t0 = Date.now();
		await f.waitForFunction(() => /polilla/.test(window.muestra.combate.vista?.juega ?? ''), null, { polling: 30 }).catch(() => {});
		await p.waitForTimeout(350);
		await foto(p, `${nombre}-manada-polen`);
		await libre();
		v = await vista();
		prueba('las tres juegan seguidas y vuelve tu turno', v.p.turno === 2 && v.p.de === 'yo' && ser(v, 'yo').vida < 60, `${Date.now() - t0} ms, vida ${ser(v, 'yo').vida}`);
		prueba('el polen quita un paso', v.p.pasos === 3 && /polen/i.test(await f.textContent('.consejo')), String(v.p.pasos));
		await barras('después de su turno');
		await foto(p, `${nombre}-manada-2`);
		await boton('Retirarse');
		await f.waitForFunction(() => !window.muestra.combate.vista);
		await p.waitForTimeout(500);
		// El adelanto del escuadrón.
		await f.evaluate(() => { const m = window.muestra; m.yo.x = 118.5; m.yo.y = 27.5; });
		await p.waitForTimeout(500);
		await boton('Tú y 2 más');
		prueba('avisa que es un adelanto del escuadrón', /Adelanto del escuadrón/.test(await f.textContent('.nota')));
		await dentro('escoger cuántos');
		await foto(p, `${nombre}-escuadron-escoger`);
		await boton('Pelear');
		await libre();
		await p.waitForTimeout(500);
		v = await vista();
		prueba('entran tres contra cinco', v.p.seres.filter((q) => !q.bando).length === 3 && v.p.seres.filter((q) => q.bando).length === 5);
		await dentro('escuadrón');
		await barras('tres contra cinco');
		await foto(p, `${nombre}-escuadron-1`);
		await f.evaluate(() => window.muestra.combate.quedar(null));
		await p.waitForTimeout(1500);
		await foto(p, `${nombre}-escuadron-rival`);
		await libre();
		v = await vista();
		prueba('después le toca a tu segundo personaje', v.p.de === 'yo-2' && v.p.pasos >= 3 && /Suri/.test(await f.textContent('.quien')), v.p.de);
		await barras('turno del segundo');
		await foto(p, `${nombre}-escuadron-2`);
		await f.evaluate(() => { const c = window.muestra.combate; const q = c.vista.p.seres; const yo = q.find((s) => s.id === 'yo-2'); q.filter((s) => s.bando).forEach((s, i) => (s.vida = i ? 0 : 1)); const r = q.find((s) => s.bando && s.vida); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (window.muestra.campo.nivel(r.x + dx, r.y + dy) !== null && !q.some((s) => s !== yo && s.vida > 0 && s.x === r.x + dx && s.y === r.y + dy)) { yo.x = r.x + dx; yo.y = r.y + dy; break; } c.ordenar({ t: 'usar', hab: 'tajo', en: [r.x, r.y] }); });
		await instante('manada-ultimo');
		await libre();
		prueba('al caer la última se gana', (await vista()).fin === 'gana' && /manada se fue/.test(await f.textContent('#fin')));
		await dentro('ganar a la manada');
		await foto(p, `${nombre}-manada-gana`);
		await boton('Volver');
		await p.waitForTimeout(600);
		prueba('al volver caminas y la manada pasea otra vez', await f.evaluate(() => { const m = window.muestra; return !m.combate.vista && !m.mapa.bloqueada(...m.yo.casilla) && m.vecinos.filter((v) => /tortuga|polilla/.test(v.id) && v.figura.visible).length === 3; }));
		await foto(p, `${nombre}-manada-despues`);
	}

	/** De la fuente al claro: se cruza el arco de glicinas caminando, y se practican los pasos. */
	async function probarClaro() {
		await saltar(76, 14);
		await p.waitForTimeout(700);
		await foto(p, `${nombre}-glicinas`);
		await f.evaluate(() => window.muestra.caminarA([84, 14]));
		await quieto();
		await p.waitForTimeout(500);
		prueba('al cruzar el arco cambian el nombre y el mapa', /fuente al claro/.test(await f.textContent('header')));
		for (const [n, x, y] of [['fuente', 90, 18], ['forja', 92, 7], ['arroyo', 104, 14], ['poza', 96, 29], ['flores', 119, 32]]) {
			await saltar(x, y);
			await p.waitForTimeout(1300);
			await foto(p, `${nombre}-${n}`);
		}
		await saltar(122, 18);
		await p.waitForTimeout(1300);
		await dentro('claro');
		await foto(p, `${nombre}-runas`);
		await boton('Practicar pasos');
		await p.waitForTimeout(400);
		await foto(p, `${nombre}-pasos`);
		if (movil) {
			const q = await f.evaluate(() => window.muestra.pantallaDe(122.5, 16.5));
			await tocar(q.x, q.y);
		} else {
			await p.keyboard.press('KeyW');
			await p.waitForTimeout(100);
			await quieto();
			await p.keyboard.press('ArrowUp');
		}
		await p.waitForTimeout(100);
		await quieto();
		prueba('dar pasos los gasta', String(await donde()) === '122,16' && (await f.evaluate(() => window.muestra.pasos.vista.pasos)) === 2, `${await donde()} ${await f.evaluate(() => window.muestra.pasos.vista.pasos)}`);
		await boton('Otro turno');
		prueba('otro turno devuelve los cuatro pasos', /Turno 2 · quedan 4/.test(await f.textContent('#pasos')));
		await boton('Salir');
		const m = await f.evaluate(() => { const r = document.querySelector('.mini').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }; });
		await tocar(m.x, m.y);
		await p.waitForTimeout(300);
		prueba('el mapa de esta zona también hace caminar', await f.evaluate(() => (window.muestra.yo.destino?.[0] ?? 0) > 84));
		await f.evaluate(() => window.muestra.yo.detener());
		await f.click('[aria-label="Pasar al ocaso"]');
		await saltar(122, 18);
		await p.waitForTimeout(1200);
		await foto(p, `${nombre}-runas-ocaso`);
		await f.click('[aria-label="Pasar al día"]');
	}

	const nitido = await f.evaluate((d) => { const q = document.querySelector('#pueblo'); return (q.getBoundingClientRect().width * d) / q.width; }, dpr);
	prueba('cada píxel del arte mide un número entero', Math.abs(nitido - Math.round(nitido)) < 0.001, String(nitido));
	await dentro('ir a');
	const antes = await donde();
	prueba('empieza en la entrada del pueblo', String(antes) === '38,66', String(antes));
	// Una casilla cercana que se vea libre, como la elegiría un dedo.
	const meta = await f.evaluate(([x, y]) => {
		const m = window.muestra;
		for (const [a, b] of [[1, -4], [0, -3], [1, -2], [0, -5], [1, -6]]) {
			const q = m.pantallaDe(x + a + 0.5, y + b + 0.5);
			if (document.elementFromPoint(q.x, q.y)?.id === 'pueblo') return [x + a, y + b];
		}
		return [x, y];
	}, antes);
	const visto = await f.evaluate(() => { const m = window.muestra; const q = m.pantallaDe(m.yo.x, m.yo.y, 1); return document.elementFromPoint(q.x, q.y)?.id; });
	prueba('la tarjeta no tapa al personaje', visto === 'pueblo');
	const q = await f.evaluate(([x, y]) => window.muestra.pantallaDe(x + 0.5, y + 0.5), meta);
	await tocar(q.x, q.y);
	await p.waitForTimeout(350);
	prueba('camina al tocar', await f.evaluate(() => window.muestra.yo.estado === 'caminando'));
	await quieto();
	prueba('llega a la casilla tocada', String(await donde()) === String(meta), `${antes} → ${await donde()}`);

	if (movil) {
		const cdp = await c.newCDPSession(p);
		const toque = (type, puntos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: puntos.map(([x, y], id) => ({ x, y: y + oy, id })) });
		const v0 = await f.evaluate(() => [window.muestra.vista.x, window.muestra.vista.y]);
		await toque('touchStart', [[w * 0.75, h * 0.5]]);
		for (let k = 1; k <= 10; k++) await toque('touchMove', [[w * 0.75 - k * 12, h * 0.5]]);
		const v1 = await f.evaluate(() => [window.muestra.vista.x, window.muestra.vista.y]);
		await toque('touchEnd', []);
		prueba('arrastrar mueve la vista', Math.hypot(v1[0] - v0[0], v1[1] - v0[1]) > 1, Math.hypot(v1[0] - v0[0], v1[1] - v0[1]).toFixed(1));
		prueba('arrastrar no hace caminar', String(await donde()) === String(meta));
		prueba('la página no se desplaza', (await p.evaluate(() => scrollY)) === 0);
		const z0 = await f.evaluate(() => window.muestra.zoom());
		await toque('touchStart', [[w * 0.4, h * 0.4], [w * 0.6, h * 0.4]]);
		for (let k = 1; k <= 8; k++) await toque('touchMove', [[w * 0.4 - k * 7, h * 0.4], [w * 0.6 + k * 7, h * 0.4]]);
		await toque('touchEnd', []);
		prueba('pellizcar acerca', (await f.evaluate(() => window.muestra.zoom())) > z0);
		while ((await f.evaluate(() => window.muestra.zoom())) > z0) await f.click('[aria-label="Alejar"]');
	}
	// Tocar una escalera o la terraza cuenta la altura.
	await saltar(38, 29);
	await p.waitForTimeout(900);
	await foto(p, `${nombre}-escalera`);
	const alto = await f.evaluate(() => { const m = window.muestra; const s = m.pantallaDe(38.5, 20.5); const r = document.querySelector('#pueblo').getBoundingClientRect(); const w = m.escena.tocar(((s.x - r.left) / r.width) * 2 - 1, 1 - ((s.y - r.top) / r.height) * 2); return [w.x, w.y]; });
	prueba('tocar la terraza da en la terraza', Math.hypot(alto[0] - 38.5, alto[1] - 20.5) < 0.5, alto.map((n) => n.toFixed(1)).join(','));

	await ir('nela');
	prueba('sale la tarjeta de Nela', (await f.textContent('#lugar')) === 'Nela');
	await boton('Hablar');
	await dentro('Nela');
	await foto(p, `${nombre}-molino`);

	if (completo) {
		await ir('galo');
		await boton('Hablar');
		await ir('pasarela_molino');
		await boton('Examinar');
		await ir('compuerta_vieja');
		await boton('Abrir compuerta');
		await p.waitForTimeout(900);
		await foto(p, `${nombre}-compuerta`);
		await saltar(29, 33);
		await p.waitForTimeout(1500);
		await foto(p, `${nombre}-rueda`);
		await ir('horno');
		await boton('Amasar');
		await boton('Añadir leña');
		await boton('Hornear');
		prueba('hornear da un pan', (await f.evaluate(() => window.muestra.sesion.estado.partida.pan)) === 1);
		await foto(p, `${nombre}-horno`);
		await ir('mesa_molino');
		await boton('Abrir folio');
		await dentro('folio');
		await foto(p, `${nombre}-folio`);
		await f.click('[data-foco]');
		await probarPelea();
		for (const [n, x, y] of [['cascada', 21, 33], ['puente', 15, 40], ['barrio', 49, 16], ['huerto', 66, 45], ['plaza', 38, 41], ['tapado', 51, 26]]) {
			await saltar(x, y);
			await p.waitForTimeout(1300);
			await foto(p, `${nombre}-${n}`);
		}
		await probarClaro();
		await probarManada();
		await f.click('[aria-label="Pasar al ocaso"]');
		await saltar(36, 40);
		await p.waitForTimeout(1200);
		await foto(p, `${nombre}-ocaso`);
		await f.click('[aria-label="Pasar al día"]');
		await boton('Traje');
		await boton('Explorador');
		await p.waitForTimeout(400);
		await dentro('traje');
		await foto(p, `${nombre}-traje`);
		await boton('Traje');
	}
	if (nombre === '320') {
		await probarPelea();
		await probarClaro();
		await probarManada();
		await f.click('nav button:has-text("Ir a")');
		await boton('Más lugares');
		await dentro('más lugares');
		await foto(p, '320-lugares');
	}
	await f.click('nav button:has-text("Diario")');
	await dentro('diario');
	await foto(p, `${nombre}-diario`);
	await f.click('[data-foco]');
	// Minimapa: tocarlo hace caminar.
	await saltar(38, 44);
	const m = await f.evaluate(() => { const r = document.querySelector('.mini').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.55 }; });
	await tocar(m.x, m.y);
	await p.waitForTimeout(300);
	prueba('tocar el minimapa hace caminar', await f.evaluate(() => !!window.muestra.yo.destino));
	await f.evaluate(() => window.muestra.yo.detener());
	await p.waitForTimeout(500);
	const guardado = await f.evaluate(() => window.muestra.sesion.estado.partida.diario.length);
	if (ruta === '/p') {
		await p.reload();
		await p.waitForFunction(() => window.muestra?.medidas.completo > 0);
		prueba('al volver, la partida sigue', (await p.evaluate(() => window.muestra.sesion.estado.partida.diario.length)) === guardado && guardado > 0, String(guardado));
	}
	prueba('sin errores en la consola', !errores.length, errores.slice(0, 3).join(' | '));
	await c.close();
}
if (!solo) {
	// Carga en 4G lento con un procesador cuatro veces más lento.
	const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
	const p = await c.newPage();
	const cdp = await c.newCDPSession(p);
	await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: 750 * 128 });
	await p.goto('http://localhost:8123/p');
	await p.waitForFunction(() => window.muestra?.medidas.completo > 0, null, { timeout: 90000 });
	const m = await p.evaluate(() => window.muestra.medidas);
	console.log(`CARGA 4G lenta: ${Math.round(comprimida.length / 1024)} KiB · primer cuadro ${(m.primerCuadro / 1000).toFixed(2)} s · pueblo completo ${(m.completo / 1000).toFixed(2)} s`);
}
console.log(malas ? `${malas} pruebas fallaron` : 'Todo pasó');
await b.close();
process.exit(malas ? 1 : 0);
