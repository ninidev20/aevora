import { expect, test } from 'bun:test';
import { alcance, aguanta, alcanza, ANDAR, BASE, conFlanco, empezar, enPie, ESCUADRON, ESCUADRON_JEFE, flanco, FLANCO, franja, habilidad, HABILIDADES, lejos, manadaDe, manadaPara, ordenar, ordenDe, PASOS, piedraDe, previa, quien, rivalDe, ser, seVen, tiene, type Orden, type Pelea, type Ser, type Suceso } from '../src/nucleo/pelea';
import { crearCampo } from '../src/pueblo3d/campo';
import { crearCombate } from '../src/pueblo3d/combate';
import { crearPueblo, PENAS } from '../src/pueblo3d/trazado';

const { mapa } = crearPueblo();
const c = crearCampo(mapa);
const cero = { ataque: 0, aguante: 0 };
const sola = (yo: [number, number], piedra: [number, number], practica = cero, pan = 1, victorias = 0) => empezar({ grupo: [{ id: 'yo', nombre: 'Tú', en: yo, practica }], rivales: [{ clase: 'piedra', en: piedra }], pan, victorias });
/** Tú contra la piedra; `suyo` cambia cosas de ella (lo que prepara, por ejemplo). */
const nueva = (yo: [number, number], piedra: [number, number], mas: Partial<Pelea> = {}, suyo: Partial<Ser> = {}): Pelea => {
	const p = { ...sola(yo, piedra), ...mas };
	Object.assign(ser(p, 'piedra'), suyo);
	return p;
};
const usar = (hab: string, en: [number, number]): Orden => ({ t: 'usar', hab, en });
const fin: Orden = { t: 'terminar' };
const tipos = (s: Suceso[]) => s.map((q) => q.t);

test('el campo usa el mismo mapa: peñas con altura, estante de armas como obstáculo', () => {
	for (const [x, y, n] of PENAS) expect(c.nivel(x, y)).toBe(n);
	expect(c.obstaculo(41, 9)).toBe(true);
	expect(c.nivel(20, 9)).toBeNull();
	expect(c.casillas.length).toBeGreaterThan(60);
});
test('el daño es lo que pega uno menos lo que aguanta el otro, y la previa lo dice exacto', () => {
	const p = nueva([38, 8], [39, 8]);
	const [yo, r] = p.seres;
	const q = previa(c, p, yo, r, habilidad('tajo'));
	expect(q.daño).toBe(BASE.ataque + habilidad('tajo').bono - piedraDe(0).aguante);
	expect(ser(ordenar(c, p, usar('tajo', [39, 8])).p, 'piedra').vida).toBe(r.vida - q.daño);
});
test('la altura no cambia el daño: las peñas son para moverse y cubrirse', () => {
	const d = (p: Pelea) => previa(c, p, p.seres[0], p.seres[1], habilidad('tajo')).daño;
	const [arriba, abajo, llano] = [nueva([36, 10], [37, 10]), nueva([37, 10], [36, 10]), nueva([38, 8], [39, 8])];
	expect([d(arriba), d(abajo)]).toEqual([d(llano), d(llano)]);
});
test('de lado y por la espalda duele más, en porcentaje y al menos un punto', () => {
	const a = { x: 5, y: 5, mira: [0, 1] as [number, number] };
	expect([[5, 7], [7, 5], [3, 5], [5, 3], [6, 6], [6, 4], [4, 2], [9, 7]].map(([x, y]) => flanco(a, { x, y }))).toEqual(['frente', 'lado', 'lado', 'espalda', 'frente', 'lado', 'espalda', 'lado']);
	expect([conFlanco(20, 'frente'), conFlanco(20, 'lado'), conFlanco(20, 'espalda')]).toEqual([20, 23, 26]);
	expect([conFlanco(2, 'lado'), conFlanco(2, 'espalda'), conFlanco(0, 'espalda'), conFlanco(-4, 'espalda')]).toEqual([3, 3, 0, 0]);
	expect(FLANCO.espalda).toBeGreaterThan(FLANCO.lado);
	const p = nueva([38, 8], [39, 8]);
	const base = previa(c, p, p.seres[0], p.seres[1], habilidad('tajo')).daño;
	ser(p, 'piedra').mira = [1, 0];
	const q = previa(c, p, p.seres[0], p.seres[1], habilidad('tajo'));
	expect(q).toMatchObject({ flanco: 'espalda', daño: Math.round(base * 1.3) });
	expect(ordenar(c, p, usar('tajo', [39, 8])).sucesos.find((s) => s.t === 'golpe')).toMatchObject({ flanco: 'espalda', daño: q.daño });
});
test('tú escoges hacia dónde quedas: girar es gratis y vale también para lo que recibes', () => {
	const p = nueva([38, 8], [39, 8], { pasos: 0, accion: false });
	const daño = (hacia?: [number, number]) => (ordenar(c, p, { t: 'terminar', hacia }).sucesos.find((s) => s.t === 'golpe') as { daño: number; flanco: string });
	expect(daño([1, 0]).daño).toBe(daño().daño);
	expect(ordenar(c, p, { t: 'girar', hacia: [0, 1] }).p.seres[0].mira).toEqual([0, 1]);
	expect(ordenar(c, p, { t: 'girar', hacia: [1, 1] }).sucesos).toEqual([]);
	// Si le das la espalda, la busca.
	expect(daño([-1, 0]).flanco).toBe('espalda');
	expect(daño([-1, 0]).daño).toBeGreaterThan(daño([1, 0]).daño);
});
test('la piedra se cuida al cerrar su turno: ganarle la espalda cuesta los cuatro pasos', () => {
	const p = ordenar(c, nueva([38, 8], [39, 8]), fin).p;
	const [yo, r] = p.seres;
	const costos = [...alcance(c, p, yo, 9).values()].filter((q) => Math.abs(q.x - r.x) + Math.abs(q.y - r.y) === 1 && flanco(r, q) === 'espalda').map((q) => q.costo);
	expect(Math.min(...costos)).toBeGreaterThanOrEqual(PASOS);
	// Mientras conjura no se voltea.
	const q = nueva([38, 8], [38, 5], {}, { intento: { tipo: 'lluvia', faltan: 2, dir: [0, 0], linea: [], piezas: [0, 1, 2] }, conjuro: 1 });
	ser(q, 'piedra').estados.push({ id: 'conjurando', turnos: 0 });
	ser(q, 'piedra').mira = [0, -1];
	expect(ser(ordenar(c, q, fin).p, 'piedra').mira).toEqual([0, -1]);
});
test('subir cuesta un paso más y no se suben dos niveles de un salto', () => {
	const p = nueva([37, 10], [39, 5]);
	const a = alcance(c, p, p.seres[0], PASOS);
	expect(a.get('36,10')!.costo).toBe(2);
	expect(a.get('35,10')!.costo).toBe(4);
	expect(a.get('39,5')).toBeUndefined();
	const q = nueva([34, 9], [39, 5]);
	expect(alcance(c, q, q.seres[0], 1).size).toBeGreaterThan(0);
});
test('cambiar de arma no gasta el turno y solo hay una acción', () => {
	const p = nueva([38, 8], [38, 5]);
	const a = ordenar(c, p, usar('flecha', [38, 5]));
	expect(tipos(a.sucesos).slice(0, 2)).toEqual(['arma', 'golpe']);
	expect(a.p.pasos).toBe(PASOS);
	expect(ordenar(c, a.p, usar('flecha', [38, 5])).sucesos).toEqual([]);
	expect(ordenar(c, a.p, { t: 'mover', a: [38, 9] }).sucesos.length).toBe(1);
});
test('el maná no se rellena por turno', () => {
	let p = nueva([38, 9], [38, 5]);
	p = ordenar(c, p, usar('embestida', [38, 5])).p;
	const queda = ser(p, 'yo').mana;
	expect(queda).toBe(BASE.manaMax - habilidad('embestida').mana);
	p = ordenar(c, p, fin).p;
	expect(ser(p, 'yo').mana).toBe(queda);
});
test('pegar sube el ataque; recibir, el aguante; con un tercio de vida o menos, el doble', () => {
	const p = nueva([38, 8], [39, 8]);
	expect(ordenar(c, p, usar('tajo', [39, 8])).p.practica).toEqual({ ataque: 1, aguante: 0 });
	const q = structuredClone(p);
	ser(q, 'yo').vida = BASE.vidaMax / 3;
	expect(ordenar(c, q, usar('tajo', [39, 8])).p.practica.ataque).toBe(2);
	const r = ordenar(c, p, fin);
	expect(r.p.practica.aguante).toBe(1);
	expect(tipos(r.sucesos)).toContain('topetazo');
});
test('la carrera se anuncia, y si se estrella contra una roca se aturde y no aguanta nada', () => {
	const p = nueva([38, 13], [39, 10], {}, { intento: { tipo: 'rodar', faltan: 1, dir: [-1, 0], linea: [[38, 10], [37, 10]], piezas: [] } });
	const r = ordenar(c, p, fin);
	expect(r.sucesos.find((s) => s.t === 'rodar')).toMatchObject({ choca: true });
	expect(tiene(ser(r.p, 'piedra'), 'aturdida')).toBe(true);
	expect(aguanta(ser(r.p, 'piedra'))).toBe(0);
	const s = ordenar(c, r.p, fin);
	expect(tipos(s.sucesos)).not.toContain('topetazo');
	expect(tiene(ser(s.p, 'piedra'), 'aturdida')).toBe(false);
});
test('el conjuro se desarma por piezas: cada golpe salva la franja donde estás', () => {
	const p = nueva([38, 8], [38, 5], {}, { intento: { tipo: 'lluvia', faltan: 2, dir: [0, 0], linea: [], piezas: [0, 1, 2] }, conjuro: 1 });
	const a = ordenar(c, p, usar('flecha', [38, 5]));
	expect(ser(a.p, 'piedra').intento!.piezas).toEqual([0, 2]);
	const b = ordenar(c, ordenar(c, a.p, fin).p, fin);
	expect(b.sucesos.find((s) => s.t === 'lluvia')).toEqual({ t: 'lluvia', de: 'piedra', franjas: [0, 2] });
	expect(ser(b.p, 'yo').vida).toBe(BASE.vidaMax);
	// Con «Deshilar» caen dos más y se rompe del todo.
	const d = ordenar(c, ordenar(c, a.p, fin).p, usar('deshilar', [38, 5]));
	expect(tipos(d.sucesos)).toContain('desarmado');
	expect(ser(d.p, 'piedra').intento).toBeNull();
	expect(tiene(ser(d.p, 'piedra'), 'aturdida')).toBe(true);
	expect([franja(c, 34), franja(c, 38), franja(c, 42)]).toEqual([0, 1, 2]);
});
test('al enfurecerse se cubre de cristal: la flecha se puede usar y hace 0', () => {
	const p = nueva([38, 8], [38, 5]);
	ser(p, 'piedra').estados.push({ id: 'cristal', turnos: 2 });
	const q = previa(c, p, p.seres[0], p.seres[1], habilidad('flecha'));
	expect(q).toMatchObject({ daño: 0, inmune: true });
	const r = ordenar(c, p, usar('flecha', [38, 5]));
	expect(r.sucesos.find((s) => s.t === 'golpe')).toMatchObject({ daño: 0, inmune: true });
	expect(r.p.practica.ataque).toBe(0);
});
test('cubrirse dobla el aguante, evita el empujón y se acaba en tu próximo turno', () => {
	const r = ordenar(c, ordenar(c, nueva([38, 8], [39, 8]), { t: 'cubrirse' }).p, fin);
	expect(r.sucesos.find((s) => s.t === 'golpe')).toMatchObject({ daño: piedraDe(0).ataque - BASE.aguante * 2 });
	expect(tipos(r.sucesos)).not.toContain('empuje');
	expect(tiene(ser(r.p, 'yo'), 'cubierto')).toBe(false);
});
test('empujar contra una roca duele otra vez; caer de una peña solo mueve', () => {
	const r = ordenar(c, nueva([38, 10], [37, 10]), usar('embestida', [37, 10]));
	expect(r.sucesos.find((s) => s.t === 'empuje')).toMatchObject({ choque: true, daño: BASE.ataque + 1 - piedraDe(0).aguante });
	const s = ordenar(c, nueva([35, 10], [36, 10]), usar('embestida', [36, 10]));
	expect(s.sucesos.find((q) => q.t === 'empuje')).toMatchObject({ caida: 1, choque: false, daño: 0 });
});
test('una peña más alta tapa la flecha', () => {
	expect(seVen(c, [34, 10], [38, 10])).toBe(false);
	expect(seVen(c, [38, 8], [38, 5])).toBe(true);
});
test('retirarse termina sin perder nada, en cualquier momento de tu turno', () => {
	const r = ordenar(c, nueva([38, 8], [39, 8]), { t: 'retirarse' });
	expect(r.p.fin).toBe('retirada');
	expect(ordenar(c, r.p, fin).sucesos).toEqual([]);
});
/** Quien solo se acerca y da tajos. */
function torpe(practica: typeof cero, victorias = 0) {
	let p = sola([38, 12], [39, 5], practica, 0, victorias);
	const T = habilidad('tajo');
	for (let i = 0; i < 300 && !p.fin; i++) {
		const [yo, r] = p.seres;
		const d = (q: { x: number; y: number }) => Math.abs(q.x - r.x) + Math.abs(q.y - r.y);
		let s = ordenar(c, p, usar('tajo', [r.x, r.y]));
		if (!s.sucesos.length && p.accion) {
			const m = [...alcance(c, p, yo, p.pasos).values()].sort((a, b) => d(a) - d(b) || a.costo - b.costo)[0];
			s = ordenar(c, p, { t: 'mover', a: [m.x, m.y] });
		}
		if (!s.sucesos.length) s = ordenar(c, p, fin);
		p = s.p;
		for (const q of p.seres) if (q.vida > 0) expect(c.nivel(q.x, q.y)).not.toBeNull();
	}
	expect(T.mana).toBe(0);
	return p;
}
test('la primera pelea dura entre seis y ocho turnos jugando normal, y la práctica se queda', () => {
	const uno = torpe(cero);
	expect(uno.fin).toBe('gana');
	expect(uno.turno).toBeGreaterThanOrEqual(6);
	expect(uno.turno).toBeLessThanOrEqual(8);
	expect(uno.practica.ataque).toBeGreaterThan(0);
	// Quien se queda parado pierde.
	let p = sola([38, 12], [39, 5], cero, 0);
	for (let i = 0; i < 20 && !p.fin; i++) p = ordenar(c, p, fin).p;
	expect(p.fin).toBe('pierde');
});
test('la misma orden da siempre lo mismo y no toca el estado anterior', () => {
	const p = nueva([38, 8], [38, 5]);
	const copia = structuredClone(p);
	expect(ordenar(c, p, usar('flecha', [38, 5]))).toEqual(ordenar(c, p, usar('flecha', [38, 5])));
	expect(p).toEqual(copia);
});
test('la sesión de pelea: apunta, confirma, corre el reloj, guarda la práctica y el orden', () => {
	const datos = new Map<string, string>();
	const almacen = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
	const cuenta: Suceso[] = [];
	const escena = { abrir() {}, cerrar() {}, marcar() {}, marcarDedo() {}, mirar() {}, escoger() {}, gastar() {}, contando: false, contar: (s: unknown[], f: () => void) => (cuenta.push(...(s as Suceso[])), f()) };
	let cerro: unknown = null;
	const hacer = () => crearCombate({ escena, almacen, pantalla: () => ({ x: 0, y: 0 }), sobre: () => null, alComer() {}, alGanar() {}, alCerrar: (p) => (cerro = p) });
	const k = hacer();
	const entrada = { campo: c, grupo: [{ id: 'yo', nombre: 'Tú', en: [38, 8] as [number, number] }], rivales: [{ clase: 'piedra' as const, en: [39, 8] as [number, number] }], pan: 0, victorias: 0 };
	k.abrir(entrada);
	k.elegir('tajo');
	expect(k.vista!.previas[0].daño).toBe(14);
	k.elegir('tajo');
	expect(k.vista!.p.accion).toBe(false);
	expect(JSON.parse(datos.get('aevora.practica')!).ataque).toBe(1);
	k.mover('flecha', -1);
	const turno = k.vista!.p.turno;
	k.girar();
	expect(k.vista!.girando).toBe(true);
	k.girar(false);
	k.cuadro(61);
	expect(k.vista!.p.turno).toBe(turno + 1);
	k.ordenar({ t: 'retirarse' });
	expect(k.vista).toBeNull();
	expect(cerro).not.toBeNull();
	const otra = hacer();
	expect(otra.practica.ataque).toBe(k.practica.ataque);
	otra.abrir(entrada);
	expect(otra.vista!.orden[1]).toBe('flecha');
	expect(HABILIDADES.length).toBe(6);
});

// --- Varios por bando y la manada del campo de flores ----------------------------------------------------
const prado = crearCampo(mapa, 'flores');
const PUESTOS: [number, number][] = [[116, 30], [118, 30], [117, 32], [115, 32], [119, 32], [114, 30], [118, 33], [116, 33]];
const ENTRAN: [number, number][] = [[117, 26], [115, 26], [119, 26], [116, 25], [118, 25], [117, 25]];
const contra = (n: number, practica = cero, pan = 0) => empezar({ grupo: ENTRAN.slice(0, n).map((en, i) => ({ id: i ? `yo-${i + 1}` : 'yo', nombre: '', en, practica })), rivales: manadaPara(n).map((clase, i) => ({ clase, en: PUESTOS[i] })), pan, victorias: 0 });
const poner = (p: Pelea, id: string, q: Partial<Ser>) => void Object.assign(ser(p, id), q);
/** Cada personaje se acerca al más cercano y le da lo que más le duela de lo que alcanza. */
function jugar(p: Pelea, tope = 400) {
	for (let i = 0; i < tope && !p.fin; i++) {
		const yo = quien(p);
		const golpes = enPie(p, 1).flatMap((r) => HABILIDADES.filter((h) => h.mana <= yo.mana && alcanza(prado, p, yo, h, [r.x, r.y])).map((h) => ({ h, r, d: previa(prado, p, yo, r, h).daño - h.mana })));
		const g = p.accion && golpes.sort((a, b) => b.d - a.d)[0];
		let s = g ? ordenar(prado, p, usar(g.h.id, [g.r.x, g.r.y])) : { p, sucesos: [] };
		if (!s.sucesos.length && p.accion) {
			const r = rivalDe(p, yo);
			const m = [...alcance(prado, p, yo, p.pasos).values()].sort((a, b) => lejos(a, r) - lejos(b, r) || a.costo - b.costo)[0];
			s = ordenar(prado, p, { t: 'mover', a: [m.x, m.y] });
		}
		p = s.sucesos.length ? s.p : ordenar(prado, p, fin).p;
		const vivos = p.seres.filter((q) => q.vida > 0).map((q) => `${q.x},${q.y}`);
		expect(new Set(vivos).size).toBe(vivos.length);
		for (const q of p.seres) if (q.vida > 0) expect(prado.nivel(q.x, q.y)).not.toBeNull();
	}
	return p;
}
test('el escuadrón es de seis, y de doce contra jefes; la manada se ajusta a cuántos entran', () => {
	expect([ESCUADRON, ESCUADRON_JEFE]).toEqual([6, 12]);
	expect([1, 2, 3, 6, 9].map((n) => manadaPara(n).length)).toEqual([3, 4, 5, 8, 8]);
	for (const n of [1, 2, 3, 6]) expect(new Set(manadaPara(n))).toEqual(new Set(['tortuga', 'polilla']));
	expect(manadaDe('tortuga', cero, 3).vidaMax).toBeGreaterThan(manadaDe('tortuga', cero).vidaMax);
	// Practicar siempre se nota: la manada sube menos que tú.
	const mucho = manadaDe('tortuga', { ataque: 40, aguante: 40 });
	const antes = manadaDe('tortuga', cero);
	expect(mucho.aguante - antes.aguante).toBeLessThan(40);
	expect(mucho.ataque - antes.ataque).toBeLessThan(40);
});
test('los turnos se alternan por lados, y quien cayó no juega', () => {
	expect(ordenDe(['a'], ['1', '2', '3'])).toEqual(['a', '1', '2', '3']);
	expect(ordenDe(['a', 'b', 'c'], ['1', '2', '3', '4', '5'])).toEqual(['a', '1', 'b', '2', '3', 'c', '4', '5']);
	const p = contra(2);
	poner(p, 'tortuga-1', { vida: 0 });
	const r = ordenar(prado, p, fin);
	expect(r.sucesos.filter((s) => s.t === 'turno').map((s) => (s as { de: string }).de)).toEqual(['tortuga-2', 'yo-2']);
	expect(r.p.turno).toBe(1);
	expect(ordenar(prado, r.p, fin).p.turno).toBe(2);
});
test('con flechas, los cuerpos tapan; la chispa pasa por encima', () => {
	const p = contra(1);
	poner(p, 'yo', { x: 117, y: 28 });
	poner(p, 'tortuga-1', { x: 117, y: 30 });
	poner(p, 'polilla-1', { x: 117, y: 31 });
	expect(alcanza(prado, p, ser(p, 'yo'), habilidad('flecha'), [117, 30])).toBe(true);
	expect(alcanza(prado, p, ser(p, 'yo'), habilidad('flecha'), [117, 31])).toBe(false);
	expect(alcanza(prado, p, ser(p, 'yo'), habilidad('chispa'), [117, 31])).toBe(true);
});
test('empujar a una contra otra les duele a las dos', () => {
	const p = contra(1);
	poner(p, 'yo', { x: 117, y: 28 });
	poner(p, 'tortuga-1', { x: 117, y: 29 });
	poner(p, 'tortuga-2', { x: 117, y: 30 });
	const r = ordenar(prado, p, usar('embestida', [117, 29]));
	expect(r.sucesos.find((s) => s.t === 'empuje')).toMatchObject({ choque: true, contra: 'tortuga-2' });
	expect(r.sucesos.find((s) => s.t === 'golpe' && s.con === 'choque')).toMatchObject({ a: 'tortuga-2' });
	expect(ser(r.p, 'tortuga-2').vida).toBeLessThan(ser(p, 'tortuga-2').vida);
});
test('dos papeles: la tortuga se acerca y muerde, la polilla se queda lejos y quita un paso', () => {
	const p = contra(1);
	poner(p, 'yo', { x: 117, y: 28 });
	poner(p, 'tortuga-1', { x: 117, y: 30 });
	const r = ordenar(prado, p, fin);
	const muerde = r.sucesos.find((s) => s.t === 'golpe' && s.con === 'mordida');
	expect(muerde).toBeDefined();
	const [yo, m] = [ser(r.p, 'yo'), ser(r.p, 'polilla-1')];
	expect(lejos(yo, m)).toBeGreaterThanOrEqual(2);
	expect(r.sucesos.some((s) => s.t === 'golpe' && s.con === 'polen')).toBe(true);
	expect(r.p.pasos).toBe(PASOS - 1);
	expect(tiene(ser(ordenar(prado, r.p, { t: 'retirarse' }).p, 'yo'), 'polen')).toBe(true);
	for (const s of r.sucesos) if (s.t === 'mover') expect(s.ruta.length - 1).toBeLessThanOrEqual(ANDAR.tortuga);
	// Malherida, se guarda una sola vez.
	const q = contra(1);
	poner(q, 'tortuga-1', { vida: 5 });
	const uno = ordenar(prado, q, fin).p;
	expect(tiene(ser(uno, 'tortuga-1'), 'cubierto')).toBe(true);
	expect(tiene(ser(ordenar(prado, uno, fin).p, 'tortuga-1'), 'cubierto')).toBe(false);
});
test('recibir entrena una vez por ronda, y solo si dolió', () => {
	const p = contra(1);
	for (const [id, x, y] of [['tortuga-1', 116, 26], ['tortuga-2', 118, 26]] as const) poner(p, id, { x, y });
	const r = ordenar(prado, p, fin);
	expect(r.sucesos.filter((s) => s.t === 'golpe').length).toBeGreaterThan(1);
	expect(r.p.practica.aguante).toBe(1);
	const q = structuredClone(p);
	poner(q, 'yo', { aguante: 99 });
	expect(ordenar(prado, q, fin).p.practica.aguante).toBe(0);
});
test('la manada se gana con un solo personaje, y también con dos, tres y seis; quedarse quieto pierde', () => {
	for (const n of [1, 2, 3, 6]) {
		const p = jugar(contra(n));
		expect(p.fin).toBe('gana');
		expect(p.turno).toBeGreaterThanOrEqual(3);
		expect(p.turno).toBeLessThanOrEqual(10);
	}
	let p = contra(1);
	for (let i = 0; i < 30 && !p.fin; i++) p = ordenar(prado, p, fin).p;
	expect(p.fin).toBe('pierde');
});
test('en escuadrón, si cae uno siguen los demás y solo se guarda tu práctica', () => {
	const p = contra(2);
	poner(p, 'yo', { x: 117, y: 28, vida: 1, mira: [0, 1] });
	poner(p, 'tortuga-1', { x: 117, y: 29 });
	const r = ordenar(prado, p, fin);
	expect(tipos(r.sucesos)).toContain('cae');
	expect(r.p.fin).toBeNull();
	expect(r.p.de).toBe('yo-2');
	poner(r.p, 'tortuga-1', { x: ser(r.p, 'yo-2').x + 1, y: ser(r.p, 'yo-2').y });
	const s = ordenar(prado, r.p, usar('tajo', [ser(r.p, 'tortuga-1').x, ser(r.p, 'tortuga-1').y]));
	expect(s.sucesos.find((q) => q.t === 'practica')).toMatchObject({ id: 'yo-2' });
	expect(s.p.practica).toEqual(r.p.practica);
});
