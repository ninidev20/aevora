// El pueblo en pixel art en un Chrome de verdad, con pantalla de celular y dedos: caminar tocando,
// arrastrar, pellizcar, hablar con Nela, hornear, minimapa, puente, diario, folio y entrenamiento. También metida en un marco, como la abre la app
// de Claude. Se corre en GitHub Actions: bun run pagina && node pruebas/navegador/pixel.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';

mkdirSync('fotos', { recursive: true });
const pagina = readFileSync('salida/pixel.html');
const comprimida = gzipSync(pagina);
const marco = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;height:200vh}header{height:56px;background:#333}iframe{border:0;width:100%;height:calc(100vh - 56px);display:block}</style><header></header><iframe id="f" src="/p" sandbox="allow-scripts allow-same-origin"></iframe>';
const s = createServer((q, r) => {
	r.setHeader('content-type', 'text/html; charset=utf-8');
	if (q.url.startsWith('/marco')) return r.end(marco);
	r.setHeader('content-encoding', 'gzip');
	r.end(comprimida);
}).listen(8123);
const b = await chromium.launch();
let malas = 0;
const prueba = (n, ok, d = '') => {
	console.log(ok ? '✓' : '✗', n, d);
	if (!ok) malas++;
};
async function foto(p, n) {
	const im = await p.screenshot({ type: 'jpeg', quality: 72 });
	writeFileSync(`fotos/${n}.jpg`, im);
	if (process.env.FOTOS_EN_REGISTRO) console.log('FOTO', n, im.toString('base64'));
}
const quieto = (f) => f.waitForFunction(() => window.muestra.yo.estado === 'reposo', null, { timeout: 40000, polling: 50 });

for (const [nombre, w, h, dpr, ruta] of [['390', 390, 844, 3, '/p'], ['360', 360, 780, 3, '/p'], ['320', 320, 640, 2, '/p'], ['marco', 390, 844, 3, '/marco'], ['escritorio', 1280, 800, 1, '/p']]) {
	const movil = nombre !== 'escritorio';
	const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: movil, hasTouch: movil });
	const p = await c.newPage();
	const errores = [];
	p.on('pageerror', (e) => errores.push(e.message));
	p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && errores.push(m.text()));
	await p.goto('http://localhost:8123' + ruta);
	const f = ruta === '/p' ? p.mainFrame() : await (await p.waitForSelector('#f')).contentFrame();
	const oy = ruta === '/p' ? 0 : 56;
	await f.waitForFunction(() => window.muestra?.medidas.piezas > 0 && window.muestra.medidas.sueloCompleto > 0);
	console.log(`— ${nombre}`, JSON.stringify(await f.evaluate(() => ({ ...window.muestra.medidas, escala: window.muestra.escala }))));
	await p.waitForTimeout(400);
	await foto(p, `${nombre}-inicio`);
	const tocar = async (x, y) => (movil ? p.touchscreen.tap(x, y + oy) : p.mouse.click(x, y + oy));
	const donde = () => f.evaluate(() => window.muestra.yo.casilla);

	// Los píxeles del arte caen en píxeles enteros de la pantalla.
	const nitido = await f.evaluate((d) => { const q = document.querySelector('#pixel'); return (q.getBoundingClientRect().width * d) / q.width; }, dpr);
	prueba('cada píxel del arte mide un número entero', Math.abs(nitido - Math.round(nitido)) < 0.001, String(nitido));

	// Tocar el suelo camina hasta esa casilla.
	const antes = await donde();
	const meta = [antes[0] + 1, antes[1] - 5];
	const q = await f.evaluate(([x, y]) => window.muestra.pantallaDe(x, y), meta);
	await tocar(q.x, q.y);
	await p.waitForTimeout(500);
	prueba('empieza en la entrada con «Cerca de aquí»', String(antes) === '124,298');
	prueba('camina al tocar', await f.evaluate(() => window.muestra.yo.estado === 'caminando'));
	await foto(p, `${nombre}-caminando`);
	await quieto(f);
	prueba('llega a la casilla tocada', String(await donde()) === String(meta), `${antes} → ${await donde()}`);

	if (movil) {
		// Arrastrar mueve la vista y no hace caminar.
		const cdp = await c.newCDPSession(p);
		const toque = (type, puntos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: puntos.map(([x, y], id) => ({ x, y: y + oy, id })) });
		const v0 = await f.evaluate(() => window.muestra.vista.u);
		await toque('touchStart', [[w * 0.7, h * 0.45]]);
		for (let k = 1; k <= 10; k++) await toque('touchMove', [[w * 0.7 - k * 12, h * 0.45]]);
		const v1 = await f.evaluate(() => window.muestra.vista.u);
		await toque('touchEnd', []);
		prueba('arrastrar mueve la vista', v1 - v0 > 20, `${Math.round(v1 - v0)} px`);
		prueba('arrastrar no hace caminar', String(await donde()) === String(meta) && (await f.evaluate(() => window.muestra.yo.estado)) === 'reposo');
		prueba('la página no se desplaza', (await p.evaluate(() => scrollY)) === 0);
		const e0 = await f.evaluate(() => window.muestra.escala);
		await toque('touchStart', [[w * 0.4, h * 0.4], [w * 0.6, h * 0.4]]);
		for (let k = 1; k <= 8; k++) await toque('touchMove', [[w * 0.4 - k * 8, h * 0.4], [w * 0.6 + k * 8, h * 0.4]]);
		await toque('touchEnd', []);
		prueba('pellizcar acerca', (await f.evaluate(() => window.muestra.escala)) > e0);
		while ((await f.evaluate(() => window.muestra.escala)) > e0) await f.click('.zoom button:first-child');
	}

	// Hablar con Nela: se toca a ella, el personaje va y sale su tarjeta.
	await f.evaluate(() => window.muestra.caminarA([119, 268]));
	await quieto(f);
	await p.waitForTimeout(500);
	// Ella pasea: se la toca donde esté.
	const n = await f.evaluate(() => { const q = window.muestra.vecinos.find((v) => v.id === 'nela'); return window.muestra.pantallaDe(q.x - 0.5, q.y - 0.5); });
	await tocar(n.x, n.y - 25);
	await p.waitForTimeout(200);
	await quieto(f);
	await f.waitForSelector('.caja h2', { timeout: 5000 }).catch(() => {});
	prueba('la tarjeta de Nela sale al llegar', (await f.locator('.caja h2').textContent().catch(() => '')) === 'Nela');
	await f.click('.caja .opciones button');
	prueba('Nela contesta', /dos golpes/.test(await f.locator('.caja [role=status]').textContent()));
	await p.waitForTimeout(500);
	await foto(p, `${nombre}-nela`);

	// El horno: amasar, leña y pan.
	await f.evaluate(() => window.muestra.caminarA(window.muestra.mapa.ancla('horno').tile));
	await quieto(f);
	await p.waitForTimeout(700);
	for (const a of ['Amasar', 'Añadir leña', 'Hornear']) await f.click(`.caja .opciones button:text-is("${a}")`);
	prueba('sale el pan', /Obtienes un pan/.test(await f.locator('.caja [role=status]').textContent()));
	await p.waitForTimeout(400);
	await foto(p, `${nombre}-horno`);
	// Abrir la compuerta llena el canal de entrada y echa a andar la rueda.
	for (const [ancla, boton] of [['galo', 'Hablar'], ['pasarela_molino', 'Examinar'], ['compuerta_vieja', 'Abrir compuerta']]) {
		await f.evaluate((id) => window.muestra.caminarA(window.muestra.mapa.ancla(id).tile), ancla);
		await quieto(f);
		await f.click(`.caja .opciones button:text-is("${boton}")`, { timeout: 5000 });
	}
	prueba('la compuerta se abre', await f.evaluate(() => window.muestra.sesion.estado.partida.diario.includes('molino')));
	await f.evaluate(() => window.muestra.caminarA([109, 268]));
	await quieto(f);
	await p.waitForTimeout(800);
	await foto(p, `${nombre}-rueda`);
	await f.click('nav button:has-text("Cerca de aquí")');
	await p.waitForTimeout(700);
	await foto(p, `${nombre}-cerca`);
	const cajas = await f.evaluate(() => [...document.querySelectorAll('button, .caja, h1, nav span, .mini')].map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim().slice(0, 20), r.left, r.right, r.bottom, r.height]; }).filter((r) => r[1] < -0.5 || r[2] > innerWidth + 0.5 || r[3] > innerHeight + 0.5));
	prueba('nada se sale de la pantalla', cajas.length === 0, JSON.stringify(cajas));

	await f.click('nav button:has-text("Cerca de aquí")');
	// Nela, Galo y la piedra dan su vuelta cuando no hay nadie cerca.
	await f.evaluate(() => window.muestra.caminarA([122, 275]));
	await quieto(f);
	const giran = await f.evaluate(() => new Promise((ok) => { const v = window.muestra.vecinos, a = v.map((q) => [q.x, q.y]), se = new Set(); const t = performance.now(); const m = setInterval(() => { v.forEach((q, i) => Math.hypot(q.x - a[i][0], q.y - a[i][1]) > 0.3 && se.add(q.id)); if (se.size === 3 || performance.now() - t > 20000) { clearInterval(m); ok([...se].sort().join()); } }, 60); }));
	prueba('los tres pasean', giran === 'galo,nela,piedra', giran);
	await foto(p, `${nombre}-paseo`);

	// El minimapa lleva a donde se toca, y el puente se cruza por encima.
	const enMini = await f.evaluate(() => { const c = document.querySelector('.mini'), r = c.getBoundingClientRect(); return { x: r.left + ((107.5 - 88 - (281.5 - 228) + 76) / c.width) * r.width, y: r.top + (((107.5 - 88 + 281.5 - 228) / 2 + 6) / c.height) * r.height }; });
	await tocar(enMini.x, enMini.y);
	await p.waitForTimeout(150);
	const rumbo = await f.evaluate(() => window.muestra.yo.destino);
	prueba('tocar el minimapa camina hasta ahí', !!rumbo && Math.hypot(rumbo[0] - 107, rumbo[1] - 281) < 3, String(rumbo));
	await quieto(f);
	await f.evaluate(() => window.muestra.caminarA([91, 281]));
	await f.waitForFunction(() => window.muestra.yo.x < 98, null, { timeout: 20000, polling: 30 });
	await foto(p, `${nombre}-puente`);
	await quieto(f);
	prueba('cruza el puente', String(await donde()) === '91,281');

	// Diario, folio y entrenamiento con los paneles del juego.
	await f.click('nav button:has-text("Diario")');
	prueba('el diario tiene las notas', /dos golpes/.test(await f.locator('[role=dialog]').textContent()) && /Primera hornada/.test(await f.locator('[role=dialog]').textContent()));
	await foto(p, `${nombre}-diario`);
	await f.click('[role=dialog] button:has-text("Cerrar")');
	await f.evaluate(() => window.muestra.caminarA(window.muestra.mapa.ancla('mesa_molino').tile));
	await quieto(f);
	await f.click('.opciones button:text-is("Abrir folio")', { timeout: 5000 });
	await f.click('[role=dialog] button:text-is("sei")');
	await f.click('[role=dialog] button:text-is("velar")');
	await f.click('[role=dialog] button:text-is("ri")');
	await f.click('[role=dialog] button:has-text("Lanzar")');
	prueba('el folio mueve la rueda', await f.evaluate(() => window.muestra.sesion.estado.partida.diario.includes('magia')));
	await foto(p, `${nombre}-folio`);
	await f.click('[role=dialog] button:text-is("Cerrar folio")');
	await f.evaluate(() => window.muestra.caminarA(window.muestra.mapa.ancla('arco_pueblo').tile));
	await quieto(f);
	await f.click('.opciones button:text-is("Entrenar")', { timeout: 5000 });
	await f.click('.opciones button:text-is("Empezar")');
	await p.waitForTimeout(300);
	await quieto(f);
	await p.waitForTimeout(3000);
	await foto(p, `${nombre}-sendero`);
	for (const a of ['Atacar', 'Cubrirse', 'Cubrirse', 'Atacar']) if (await f.evaluate(() => window.muestra.sesion.estado.partida.combate)) await f.click(`.opciones button:text-is("${a}")`);
	prueba('se gana el entrenamiento', await f.evaluate(() => window.muestra.sesion.estado.partida.victorias === 1));
	await f.click('.opciones button:text-is("Volver al sendero")');

	// Al volver a abrir, la partida sigue donde estaba.
	if (ruta === '/p') {
		const fin = await donde();
		await p.reload();
		await f.waitForFunction(() => window.muestra?.medidas.piezas > 0);
		prueba('guarda la partida y el lugar', String(await donde()) === String(fin) && (await f.evaluate(() => window.muestra.sesion.estado.partida.pan === 1 && window.muestra.sesion.estado.partida.diario.length >= 6)), String(await donde()));
	}

	// Fluidez caminando con el procesador cuatro veces más lento.
	const lento = await c.newCDPSession(p);
	await lento.send('Emulation.setCPUThrottlingRate', { rate: movil ? 4 : 1 });
	await f.evaluate(() => window.muestra.caminarA([126, 256]));
	await p.waitForTimeout(500);
	await foto(p, `${nombre}-trota`);
	const cps = await f.evaluate(() => new Promise((ok) => { const a = window.muestra.medidas.cuadros, t = performance.now(); setTimeout(() => ok(((window.muestra.medidas.cuadros - a) * 1000) / (performance.now() - t)), 3000); }));
	await lento.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	prueba('va fluido', cps > 25, `${cps.toFixed(0)} cuadros por segundo`);
	prueba('sin errores', errores.length === 0, errores.join(' | '));
	await c.close();
}

// Primera carga con red 4G lenta y procesador cuatro veces más lento.
{
	const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
	const p = await c.newPage();
	const cdp = await c.newCDPSession(p);
	await cdp.send('Network.enable');
	await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
	await p.goto('http://localhost:8123/p');
	await p.waitForFunction(() => window.muestra?.medidas.piezas > 0 && window.muestra.medidas.sueloCompleto > 0);
	const m = await p.evaluate(() => window.muestra.medidas);
	console.log(`CARGA 4G lenta: ${(comprimida.length / 1024).toFixed(0)} KiB · primer cuadro ${(m.primerCuadro / 1000).toFixed(2)} s · piezas ${(m.piezas / 1000).toFixed(2)} s · suelo completo ${(m.sueloCompleto / 1000).toFixed(2)} s`);
	await c.close();
}
await b.close();
s.close();
console.log(malas ? `${malas} pruebas fallaron` : 'Todo pasó');
process.exit(malas ? 1 : 0);
