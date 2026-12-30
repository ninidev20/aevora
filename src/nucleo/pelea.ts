// La pelea por turnos y casillas: solo reglas, sin pantalla. Recibe un estado y una orden, y devuelve
// el estado nuevo con la lista de lo que pasó, en orden; la escena la va contando. No usa azar ni
// reloj: el mismo estado con la misma orden da siempre lo mismo (así podrá resolverla un servidor).
//
// De Ricardo: daño = lo que pega uno menos lo que aguanta el otro; con un tercio de vida o menos cada
// golpe entrena el doble; el maná no se rellena por turno; cambiar de arma no gasta el turno; todas
// las habilidades están a mano; quien pelea tiene ficha de estados; el rival avisa lo que conjura y se
// le puede desarmar por piezas; 60 segundos por turno.
// Propuesta de Klarihel, por probar: cuatro pasos y una acción por turno, los valores, los nombres de
// las habilidades, lo que hace la altura y la maña de la piedra.

export type Punto = readonly [number, number];
export type Arma = 'espada' | 'arco' | 'baculo';
export type EstadoId = 'cubierto' | 'aturdida' | 'conjurando' | 'cristal' | 'furia';

export const SEGUNDOS = 60;
export const PASOS = 4;
/** Subir un nivel cuesta un paso más; pegar desde arriba suma esto y desde abajo lo resta. */
export const ALTURA = 4;

/** El campo: nivel de cada casilla (0, 1, 2) o null si no se pisa. */
export interface Campo {
	nivel(x: number, y: number): number | null;
	/** Lo que no se pisa por ser roca o cosa (y no el borde del campo): ahí se estrella la piedra. */
	obstaculo(x: number, y: number): boolean;
	casillas: readonly Punto[];
}

export interface EstadoActivo {
	id: EstadoId;
	/** Turnos que le quedan; 0 = hasta que cambie la condición. */
	turnos: number;
}
export interface Ser {
	id: string;
	nombre: string;
	/** 0 = quien juega y aliados; 1 = rivales. */
	bando: 0 | 1;
	x: number;
	y: number;
	vida: number;
	vidaMax: number;
	mana: number;
	manaMax: number;
	ataque: number;
	aguante: number;
	estados: EstadoActivo[];
}

export interface Habilidad {
	id: string;
	nombre: string;
	arma: Arma;
	mana: number;
	/** Lo que suma al ataque. */
	bono: number;
	/** cruz: en línea recta sin obstáculos, llega hasta el rival; rango: a esa distancia. */
	forma: 'cerca' | 'carrera' | 'tiro' | 'rango';
	min: number;
	max: number;
	empuja: number;
	/** Piezas de conjuro que desarma. */
	piezas: number;
	texto: string;
}
export const HABILIDADES: readonly Habilidad[] = [
	{ id: 'tajo', nombre: 'Tajo', arma: 'espada', mana: 0, bono: 10, forma: 'cerca', min: 1, max: 1, empuja: 0, piezas: 1, texto: 'Un golpe firme a la casilla de al lado.' },
	{ id: 'embestida', nombre: 'Embestida', arma: 'espada', mana: 4, bono: 14, forma: 'carrera', min: 1, max: 4, empuja: 2, piezas: 1, texto: 'Corres en línea recta y empujas dos casillas. Contra una roca o cuesta abajo duele más.' },
	{ id: 'flecha', nombre: 'Flecha', arma: 'arco', mana: 0, bono: 4, forma: 'tiro', min: 2, max: 5, empuja: 0, piezas: 1, texto: 'De lejos. Necesita ver al rival.' },
	{ id: 'flecha-raiz', nombre: 'Flecha honda', arma: 'arco', mana: 3, bono: 9, forma: 'tiro', min: 2, max: 6, empuja: 1, piezas: 1, texto: 'Una flecha pesada que empuja una casilla.' },
	{ id: 'chispa', nombre: 'Chispa', arma: 'baculo', mana: 1, bono: 7, forma: 'rango', min: 1, max: 3, empuja: 0, piezas: 1, texto: 'Un destello corto que pasa por encima de las rocas.' },
	{ id: 'deshilar', nombre: 'Deshilar', arma: 'baculo', mana: 3, bono: 2, forma: 'rango', min: 1, max: 4, empuja: 0, piezas: 2, texto: 'Pega poco, pero desarma dos piezas de lo que el rival conjura.' }
];
export const habilidad = (id: string) => HABILIDADES.find((h) => h.id === id)!;

export const PAN = 18;
export const POCION = 8;

export interface Intento {
	tipo: 'rodar' | 'lluvia';
	/** Turnos de la piedra que faltan para que caiga. */
	faltan: number;
	/** rodar: las casillas de la línea, en orden. */
	linea: Punto[];
	dir: Punto;
	/** lluvia: franjas que siguen en pie (0 izquierda, 1 centro, 2 derecha). */
	piezas: number[];
}
export interface Practica {
	ataque: number;
	aguante: number;
}
export interface Pelea {
	turno: number;
	de: string;
	seres: Ser[];
	pasos: number;
	/** ¿Queda la acción de este turno? */
	accion: boolean;
	arma: Arma;
	pan: number;
	pocion: number;
	intento: Intento | null;
	/** Último turno en que la piedra conjuró. */
	conjuro: number;
	practica: Practica;
	fin: null | 'gana' | 'pierde' | 'retirada';
}

export type Suceso =
	| { t: 'turno'; de: string; turno: number }
	| { t: 'mover'; id: string; ruta: Punto[] }
	| { t: 'arma'; arma: Arma }
	| { t: 'correr'; id: string; ruta: Punto[] }
	| { t: 'golpe'; de: string; a: string; con: string; daño: number; vida: number; inmune?: boolean; altura: number; mata: boolean }
	| { t: 'empuje'; id: string; ruta: Punto[]; choque: boolean; caida: number; daño: number; vida: number; mata: boolean }
	| { t: 'practica'; que: keyof Practica; puntos: number; total: number }
	| { t: 'estado'; id: string; estado: EstadoId; pone: boolean }
	| { t: 'anuncia'; intento: Intento }
	| { t: 'pieza'; franja: number; quedan: number }
	| { t: 'desarmado' }
	| { t: 'rodar'; ruta: Punto[]; choca: boolean }
	| { t: 'topetazo'; hacia: Punto }
	| { t: 'lluvia'; franjas: number[] }
	| { t: 'cura'; id: string; que: 'vida' | 'mana'; cuanto: number }
	| { t: 'fin'; como: NonNullable<Pelea['fin']> };

export type Orden = { t: 'mover'; a: Punto } | { t: 'usar'; hab: string; en: Punto } | { t: 'cubrirse' } | { t: 'pan' } | { t: 'pocion' } | { t: 'terminar' } | { t: 'retirarse' };

const DIRS: readonly Punto[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clave = (x: number, y: number) => `${x},${y}`;
const lejos = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tiene = (s: Ser, id: EstadoId) => s.estados.some((e) => e.id === id);
export const alLimite = (s: Ser) => s.vida * 3 <= s.vidaMax;
/** Lo que de verdad aguanta ahora, con sus estados. */
export const aguanta = (s: Ser) => (tiene(s, 'aturdida') ? 0 : tiene(s, 'cubierto') ? s.aguante * 2 : s.aguante);
export const ser = (p: Pelea, id: string) => p.seres.find((s) => s.id === id)!;
const rivalDe = (p: Pelea, s: Ser) => p.seres.find((o) => o.bando !== s.bando && o.vida > 0);
export const ocupa = (p: Pelea, x: number, y: number) => p.seres.find((s) => s.vida > 0 && s.x === x && s.y === y);

/** El rival crece con cada victoria: así sigue siendo un reto para quien ya practicó. */
export const piedraDe = (victorias: number) => ({ vidaMax: 116 + 16 * victorias, ataque: 25 + 5 * victorias, aguante: 10 + 7 * victorias });
export const BASE = { vidaMax: 60, manaMax: 12, ataque: 14, aguante: 8 };

export function empezar(o: { yo: Punto; piedra: Punto; practica: Practica; pan: number; victorias: number }): Pelea {
	const r = piedraDe(o.victorias);
	return {
		turno: 1,
		de: 'yo',
		seres: [
			{ id: 'yo', nombre: 'Tú', bando: 0, x: o.yo[0], y: o.yo[1], vida: BASE.vidaMax, vidaMax: BASE.vidaMax, mana: BASE.manaMax, manaMax: BASE.manaMax, ataque: BASE.ataque + o.practica.ataque, aguante: BASE.aguante + o.practica.aguante, estados: [] },
			{ id: 'piedra', nombre: 'Piedra con cristales', bando: 1, x: o.piedra[0], y: o.piedra[1], vida: r.vidaMax, vidaMax: r.vidaMax, mana: 0, manaMax: 0, ataque: r.ataque, aguante: r.aguante, estados: [] }
		],
		pasos: PASOS,
		accion: true,
		arma: 'espada',
		pan: Math.min(2, o.pan),
		pocion: 1,
		intento: null,
		conjuro: 0,
		practica: { ...o.practica },
		fin: null
	};
}

/** Hasta dónde se llega: casilla → [pasos gastados, desde qué casilla]. Subir cuesta más; más de un nivel no se sube. */
export function alcance(c: Campo, p: Pelea, s: Ser, pasos: number): Map<string, { x: number; y: number; costo: number; de: string | null }> {
	const r = new Map([[clave(s.x, s.y), { x: s.x, y: s.y, costo: 0, de: null as string | null }]]);
	const cola = [r.get(clave(s.x, s.y))!];
	while (cola.length) {
		cola.sort((a, b) => a.costo - b.costo);
		const q = cola.shift()!;
		if (r.get(clave(q.x, q.y))!.costo < q.costo) continue;
		for (const [dx, dy] of DIRS) {
			const [x, y] = [q.x + dx, q.y + dy];
			const n = c.nivel(x, y);
			if (n === null || ocupa(p, x, y)) continue;
			const sube = n - c.nivel(q.x, q.y)!;
			if (sube > 1) continue;
			const costo = q.costo + 1 + Math.max(0, sube);
			const antes = r.get(clave(x, y));
			if (costo > pasos || (antes && antes.costo <= costo)) continue;
			const v = { x, y, costo, de: clave(q.x, q.y) };
			r.set(clave(x, y), v);
			cola.push(v);
		}
	}
	return r;
}
export function camino(a: ReturnType<typeof alcance>, x: number, y: number): Punto[] {
	const l: Punto[] = [];
	for (let q = a.get(clave(x, y)); q; q = q.de ? a.get(q.de) : undefined) l.unshift([q.x, q.y]);
	return l;
}

/** ¿Se ven? Una roca más alta que los dos tapa. */
export function seVen(c: Campo, a: Punto, b: Punto): boolean {
	const tope = Math.max(c.nivel(a[0], a[1]) ?? 0, c.nivel(b[0], b[1]) ?? 0);
	const n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 4;
	for (let i = 1; i < n; i++) {
		const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
		const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
		if ((x === a[0] && y === a[1]) || (x === b[0] && y === b[1])) continue;
		const h = c.nivel(x, y);
		if (h === null ? c.obstaculo(x, y) : h > tope) return false;
	}
	return true;
}

/** Por dónde corre una embestida desde `s` hasta quedar junto a la casilla; null si no llega. */
function carrera(c: Campo, p: Pelea, s: Ser, en: Punto): Punto[] | null {
	const [dx, dy] = [Math.sign(en[0] - s.x), Math.sign(en[1] - s.y)];
	if ((dx !== 0) === (dy !== 0)) return null;
	const ruta: Punto[] = [[s.x, s.y]];
	let [x, y] = [s.x, s.y];
	while (x + dx !== en[0] || y + dy !== en[1]) {
		const n = c.nivel(x + dx, y + dy);
		if (n === null || n - c.nivel(x, y)! > 1 || ocupa(p, x + dx, y + dy)) return null;
		x += dx;
		y += dy;
		ruta.push([x, y]);
	}
	return Math.abs(c.nivel(en[0], en[1])! - c.nivel(x, y)!) <= 1 ? ruta : null;
}

/** ¿Alcanza esta habilidad esa casilla desde donde está? */
export function alcanza(c: Campo, p: Pelea, s: Ser, h: Habilidad, en: Punto): boolean {
	const d = Math.abs(en[0] - s.x) + Math.abs(en[1] - s.y);
	const n = c.nivel(en[0], en[1]);
	if (n === null || d < h.min || d > h.max) return false;
	if (h.forma === 'cerca') return Math.abs(n - c.nivel(s.x, s.y)!) <= 1;
	if (h.forma === 'carrera') return !!carrera(c, p, s, en);
	return h.forma === 'rango' || seVen(c, [s.x, s.y], en);
}

export const inmune = (a: Ser, h: { arma?: Arma }) => h.arma === 'arco' && tiene(a, 'cristal');

/** Cuánto haría: la cuenta completa, para mostrarla antes de pegar. */
export function previa(c: Campo, p: Pelea, de: Ser, a: Ser, h: Habilidad): { daño: number; pega: number; aguanta: number; altura: number; inmune: boolean } {
	const desde = h.forma === 'carrera' ? carrera(c, p, de, [a.x, a.y])?.at(-1) ?? ([de.x, de.y] as Punto) : ([de.x, de.y] as Punto);
	const altura = Math.sign(c.nivel(desde[0], desde[1])! - c.nivel(a.x, a.y)!) * ALTURA;
	const pega = de.ataque + h.bono + altura;
	const no = inmune(a, h);
	return { daño: no ? 0 : Math.max(0, pega - aguanta(a)), pega, aguanta: aguanta(a), altura, inmune: no };
}

/** ¿Se puede usar ahora? (Si apunta a algo inmune sí se puede: hace 0.) */
export const lista = (p: Pelea, h: Habilidad) => p.de === 'yo' && !p.fin && p.accion && ser(p, 'yo').mana >= h.mana;

/** De qué franja del campo es una columna: tres partes de oeste a este. */
export function franja(c: Campo, x: number): number {
	const xs = c.casillas.map((q) => q[0]);
	const [a, b] = [Math.min(...xs), Math.max(...xs) + 1];
	return Math.max(0, Math.min(2, Math.floor(((x - a) / (b - a)) * 3)));
}

// --- Aplicar una orden -----------------------------------------------------------------------------
export function ordenar(c: Campo, antes: Pelea, o: Orden): { p: Pelea; sucesos: Suceso[] } {
	const p = structuredClone(antes);
	const s: Suceso[] = [];
	const yo = ser(p, 'yo');
	const nada = { p: antes, sucesos: [] };
	if (p.fin) return nada;
	if (o.t === 'retirarse') {
		p.fin = 'retirada';
		s.push({ t: 'fin', como: 'retirada' });
		return { p, sucesos: s };
	}
	if (p.de !== 'yo') return nada;
	switch (o.t) {
		case 'mover': {
			const a = alcance(c, p, yo, p.pasos);
			const q = a.get(clave(o.a[0], o.a[1]));
			if (!q || !q.costo) return nada;
			s.push({ t: 'mover', id: 'yo', ruta: camino(a, q.x, q.y) });
			[yo.x, yo.y] = [q.x, q.y];
			p.pasos -= q.costo;
			break;
		}
		case 'usar': {
			const h = habilidad(o.hab);
			const a = ocupa(p, o.en[0], o.en[1]);
			if (!h || !lista(p, h) || !a || a.bando === yo.bando || !alcanza(c, p, yo, h, o.en)) return nada;
			if (p.arma !== h.arma) s.push({ t: 'arma', arma: (p.arma = h.arma) });
			p.accion = false;
			yo.mana -= h.mana;
			const antesDe: Punto = [yo.x, yo.y];
			const q = previa(c, p, yo, a, h);
			if (h.forma === 'carrera') {
				const ruta = carrera(c, p, yo, o.en)!;
				if (ruta.length > 1) s.push({ t: 'correr', id: 'yo', ruta });
				[yo.x, yo.y] = ruta.at(-1)!;
			}
			pegar(c, p, s, yo, a, h.id, q.daño, q.inmune, q.altura);
			if (p.intento?.tipo === 'lluvia' && a.id === 'piedra' && a.vida > 0) desarmar(c, p, s, a, h.piezas, antesDe[0]);
			if (h.empuja && a.vida > 0) empujar(c, p, s, yo, a, [Math.sign(a.x - yo.x), Math.sign(a.y - yo.y)], h.empuja);
			break;
		}
		case 'cubrirse':
			if (!p.accion) return nada;
			p.accion = false;
			poner(s, yo, 'cubierto', 1);
			break;
		case 'pan': {
			if (!p.accion || !p.pan || yo.vida >= yo.vidaMax) return nada;
			p.accion = false;
			p.pan--;
			const cuanto = Math.min(PAN, yo.vidaMax - yo.vida);
			yo.vida += cuanto;
			s.push({ t: 'cura', id: 'yo', que: 'vida', cuanto });
			break;
		}
		case 'pocion': {
			if (!p.accion || !p.pocion || yo.mana >= yo.manaMax) return nada;
			p.accion = false;
			p.pocion--;
			const cuanto = Math.min(POCION, yo.manaMax - yo.mana);
			yo.mana += cuanto;
			s.push({ t: 'cura', id: 'yo', que: 'mana', cuanto });
			break;
		}
		case 'terminar':
			turnoPiedra(c, p, s);
			if (!p.fin) {
				p.turno++;
				p.de = 'yo';
				p.pasos = PASOS;
				p.accion = true;
				if (tiene(yo, 'cubierto')) quitar(s, yo, 'cubierto');
				s.push({ t: 'turno', de: 'yo', turno: p.turno });
			}
	}
	return { p, sucesos: s };
}

function poner(s: Suceso[], a: Ser, id: EstadoId, turnos: number) {
	const e = a.estados.find((q) => q.id === id);
	if (e) e.turnos = Math.max(e.turnos, turnos);
	else {
		a.estados.push({ id, turnos });
		s.push({ t: 'estado', id: a.id, estado: id, pone: true });
	}
}
function quitar(s: Suceso[], a: Ser, id: EstadoId) {
	if (!tiene(a, id)) return;
	a.estados = a.estados.filter((e) => e.id !== id);
	s.push({ t: 'estado', id: a.id, estado: id, pone: false });
}
/** Practicar: pegar sube el ataque y recibir sube el aguante. Al límite, el doble. */
function entrenar(p: Pelea, s: Suceso[], que: keyof Practica) {
	const yo = ser(p, 'yo');
	const puntos = alLimite(yo) && yo.vida > 0 ? 2 : 1;
	p.practica[que] += puntos;
	yo[que] += puntos;
	s.push({ t: 'practica', que, puntos, total: yo[que] });
}
function herir(p: Pelea, s: Suceso[], a: Ser, daño: number): boolean {
	a.vida = Math.max(0, a.vida - daño);
	return a.vida === 0;
}
function trasHerir(p: Pelea, s: Suceso[], a: Ser) {
	if (a.vida <= 0) {
		p.intento = null;
		p.fin = a.bando ? 'gana' : 'pierde';
		s.push({ t: 'fin', como: p.fin });
	} else if (a.id === 'piedra' && alLimite(a) && !tiene(a, 'furia')) {
		poner(s, a, 'furia', 0);
		poner(s, a, 'cristal', 2);
	}
}
function pegar(c: Campo, p: Pelea, s: Suceso[], de: Ser, a: Ser, con: string, daño: number, no = false, altura = 0) {
	const mata = herir(p, s, a, daño);
	s.push({ t: 'golpe', de: de.id, a: a.id, con, daño, vida: a.vida, inmune: no || undefined, altura, mata });
	if (de.id === 'yo' && daño > 0) entrenar(p, s, 'ataque');
	if (a.id === 'yo' && !mata) entrenar(p, s, 'aguante');
	trasHerir(p, s, a);
}
function empujar(c: Campo, p: Pelea, s: Suceso[], de: Ser, a: Ser, [dx, dy]: Punto, n: number) {
	if (tiene(a, 'cubierto') || (!dx && !dy)) return;
	// En diagonal manda el eje más largo: aquí siempre llega ya en cruz o se elige el horizontal.
	if (dx && dy) dy = 0;
	const ruta: Punto[] = [[a.x, a.y]];
	let choque = false;
	let caida = 0;
	for (let i = 0; i < n && !choque; i++) {
		const [x, y] = [a.x + dx, a.y + dy];
		const h = c.nivel(x, y);
		const mio = c.nivel(a.x, a.y)!;
		if (h === null || h > mio || ocupa(p, x, y)) {
			choque = h !== null || c.obstaculo(x, y);
			break;
		}
		caida += mio - h;
		[a.x, a.y] = [x, y];
		ruta.push([x, y]);
	}
	const daño = choque || caida ? Math.max(0, de.ataque + (choque ? ALTURA : 0) + caida * ALTURA - aguanta(a)) : 0;
	const mata = herir(p, s, a, daño);
	if (ruta.length === 1 && !choque) return;
	s.push({ t: 'empuje', id: a.id, ruta, choque, caida, daño, vida: a.vida, mata });
	// Si ya había anunciado una carrera, moverla se la estropea.
	if (a.id === 'piedra' && p.intento?.tipo === 'rodar') apuntar(c, p, s, a, p.intento.dir);
	trasHerir(p, s, a);
}
function desarmar(c: Campo, p: Pelea, s: Suceso[], a: Ser, n: number, x: number) {
	const t = p.intento!;
	for (let i = 0; i < n && t.piezas.length; i++) {
		// Primero cae la franja donde estás parado: tú decides dónde queda a salvo.
		const mia = franja(c, x);
		const f = t.piezas.includes(mia) ? mia : t.piezas[0];
		t.piezas = t.piezas.filter((q) => q !== f);
		s.push({ t: 'pieza', franja: f, quedan: t.piezas.length });
	}
	if (!t.piezas.length) {
		p.intento = null;
		quitar(s, a, 'conjurando');
		s.push({ t: 'desarmado' });
		poner(s, a, 'aturdida', 1);
	}
}

// --- La piedra ---------------------------------------------------------------------------------------
/** La línea por la que rodaría desde donde está. */
function linea(c: Campo, a: Ser, [dx, dy]: Punto): Punto[] {
	const l: Punto[] = [];
	let [x, y] = [a.x, a.y];
	for (;;) {
		const n = c.nivel(x + dx, y + dy);
		if (n === null || n > c.nivel(x, y)!) return l;
		x += dx;
		y += dy;
		l.push([x, y]);
	}
}
function apuntar(c: Campo, p: Pelea, s: Suceso[], a: Ser, dir: Punto) {
	p.intento = { tipo: 'rodar', faltan: 1, linea: linea(c, a, dir), dir, piezas: [] };
	s.push({ t: 'anuncia', intento: structuredClone(p.intento) });
}
function turnoPiedra(c: Campo, p: Pelea, s: Suceso[]) {
	const a = ser(p, 'piedra');
	const yo = ser(p, 'yo');
	p.de = 'piedra';
	s.push({ t: 'turno', de: 'piedra', turno: p.turno });
	const pasar = () => {
		for (const e of [...a.estados]) if (e.id === 'cristal' && --e.turnos <= 0) quitar(s, a, 'cristal');
	};
	if (tiene(a, 'aturdida')) {
		p.intento = null;
		quitar(s, a, 'aturdida');
		return pasar();
	}
	const furia = tiene(a, 'furia') ? 4 : 0;
	const t = p.intento;
	if (t?.tipo === 'lluvia') {
		if (--t.faltan > 0) return pasar();
		p.intento = null;
		quitar(s, a, 'conjurando');
		s.push({ t: 'lluvia', franjas: t.piezas });
		if (t.piezas.includes(franja(c, yo.x))) pegar(c, p, s, a, yo, 'lluvia', Math.max(0, a.ataque + 12 + furia - aguanta(yo)));
		if (p.fin) return;
		return pasar();
	}
	if (t?.tipo === 'rodar') {
		p.intento = null;
		const ruta: Punto[] = [[a.x, a.y]];
		let da = false;
		for (const [x, y] of t.linea) {
			if (ocupa(p, x, y)) {
				da = true;
				break;
			}
			[a.x, a.y] = [x, y];
			ruta.push([x, y]);
		}
		const [x, y] = [a.x + t.dir[0], a.y + t.dir[1]];
		const roca = !da && (c.obstaculo(x, y) || (c.nivel(x, y) ?? 0) > c.nivel(a.x, a.y)!);
		s.push({ t: 'rodar', ruta, choca: roca });
		if (da) {
			pegar(c, p, s, a, yo, 'rodar', Math.max(0, a.ataque + 4 + furia - aguanta(yo)));
			if (!p.fin) empujar(c, p, s, a, yo, t.dir, 2);
		} else if (roca) poner(s, a, 'aturdida', 1);
		if (p.fin || roca || da) return pasar();
	}
	// Sin nada pendiente: se acerca y, si llega, pega de una vez.
	const pasos = furia ? 4 : 3;
	const r = alcance(c, p, a, pasos);
	const junto = (q: { x: number; y: number }) => lejos(q, yo) === 1 && Math.abs(c.nivel(q.x, q.y)! - c.nivel(yo.x, yo.y)!) <= 1;
	const ir = (q: { x: number; y: number }) => {
		if (q.x === a.x && q.y === a.y) return;
		s.push({ t: 'mover', id: 'piedra', ruta: camino(r, q.x, q.y) });
		[a.x, a.y] = [q.x, q.y];
	};
	const opciones = [...r.values()].sort((m, n) => m.costo - n.costo || m.y - n.y || m.x - n.x);
	const cerca = opciones.find(junto);
	const toca = p.turno >= 2 && p.turno - p.conjuro >= (furia ? 3 : 5);
	if (toca || (!cerca && p.turno - p.conjuro >= 3 && c.nivel(yo.x, yo.y)! > 0)) {
		p.conjuro = p.turno;
		p.intento = { tipo: 'lluvia', faltan: 2, linea: [], dir: [0, 0], piezas: [0, 1, 2] };
		poner(s, a, 'conjurando', 0);
		s.push({ t: 'anuncia', intento: structuredClone(p.intento) });
		return pasar();
	}
	if (cerca) {
		ir(cerca);
		const dir: Punto = [Math.sign(yo.x - a.x), Math.sign(yo.y - a.y)];
		s.push({ t: 'topetazo', hacia: dir });
		pegar(c, p, s, a, yo, 'topetazo', Math.max(0, a.ataque + furia + Math.sign(c.nivel(a.x, a.y)! - c.nivel(yo.x, yo.y)!) * ALTURA - aguanta(yo)));
		if (!p.fin) empujar(c, p, s, a, yo, dir, 1);
		return pasar();
	}
	// No llega: busca quedar en línea para rodar; si no, se acerca.
	const alinea = (q: { x: number; y: number }): Punto | null => {
		if ((q.x === yo.x) === (q.y === yo.y)) return null;
		const dir: Punto = [Math.sign(yo.x - q.x), Math.sign(yo.y - q.y)];
		return linea(c, { ...a, x: q.x, y: q.y }, dir).some(([x, y]) => x === yo.x && y === yo.y) ? dir : null;
	};
	const tiro = opciones.filter((q) => alinea(q)).sort((m, n) => lejos(m, yo) - lejos(n, yo) || m.costo - n.costo)[0];
	if (tiro) {
		const dir = alinea(tiro)!;
		ir(tiro);
		apuntar(c, p, s, a, dir);
	} else ir(opciones.sort((m, n) => lejos(m, yo) - lejos(n, yo) || m.costo - n.costo)[0]);
	pasar();
}
