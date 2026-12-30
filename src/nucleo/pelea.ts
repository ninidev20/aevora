// La pelea por turnos y casillas: solo reglas, sin pantalla. Recibe un estado y una orden, y devuelve
// el estado nuevo con la lista de lo que pasó, en orden; la escena la va contando. No usa azar ni
// reloj: el mismo estado con la misma orden da siempre lo mismo (así podrá resolverla un servidor).
//
// De Ricardo: daño = lo que pega uno menos lo que aguanta el otro; con un tercio de vida o menos cada
// golpe entrena el doble; el maná no se rellena por turno; cambiar de arma no gasta el turno; todas
// las habilidades están a mano; quien pelea tiene ficha de estados; el rival avisa lo que conjura y se
// le puede desarmar por piezas; 60 segundos por turno; pegar de lado o por la espalda hace más daño,
// en porcentaje; cada quien escoge hacia dónde queda mirando; la altura no cambia el daño; la vida va
// encima de cada quien; las batallas serán contra manadas y rara vez uno contra uno.
// Propuesta de Klarihel, por probar: cuatro pasos y una acción por turno, los valores, los nombres de
// las habilidades, los porcentajes de lado y espalda, y la maña de la piedra.

export type Punto = readonly [number, number];
export type Arma = 'espada' | 'arco' | 'baculo';
export type EstadoId = 'cubierto' | 'aturdida' | 'conjurando' | 'cristal' | 'furia';

export const SEGUNDOS = 60;
export const PASOS = 4;
/** Cuánto más duele, en porcentaje, según por dónde llega el golpe. */
export const FLANCO = { frente: 0, lado: 15, espalda: 30 } as const;
export type Flanco = keyof typeof FLANCO;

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
	/** Hacia dónde mira: una de las cuatro direcciones. */
	mira: Punto;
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
	{ id: 'embestida', nombre: 'Embestida', arma: 'espada', mana: 4, bono: 14, forma: 'carrera', min: 1, max: 4, empuja: 2, piezas: 1, texto: 'Corres en línea recta y empujas dos casillas. Si choca con una roca, le duele otra vez.' },
	{ id: 'flecha', nombre: 'Flecha', arma: 'arco', mana: 0, bono: 7, forma: 'tiro', min: 2, max: 5, empuja: 0, piezas: 1, texto: 'De lejos. Necesita ver al rival.' },
	{ id: 'flecha-raiz', nombre: 'Flecha honda', arma: 'arco', mana: 3, bono: 12, forma: 'tiro', min: 2, max: 6, empuja: 1, piezas: 1, texto: 'Una flecha pesada que empuja una casilla.' },
	{ id: 'chispa', nombre: 'Chispa', arma: 'baculo', mana: 1, bono: 8, forma: 'rango', min: 1, max: 3, empuja: 0, piezas: 1, texto: 'Un destello corto que pasa por encima de las rocas.' },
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
	/** Último turno en que lanzó un cristal. */
	tiro: number;
	practica: Practica;
	fin: null | 'gana' | 'pierde' | 'retirada';
}

export type Suceso =
	| { t: 'turno'; de: string; turno: number }
	| { t: 'mover'; id: string; ruta: Punto[] }
	| { t: 'girar'; id: string; mira: Punto }
	| { t: 'arma'; arma: Arma }
	| { t: 'correr'; id: string; ruta: Punto[] }
	| { t: 'golpe'; de: string; a: string; con: string; daño: number; vida: number; inmune?: boolean; flanco: Flanco; mata: boolean }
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

export type Orden = { t: 'mover'; a: Punto } | { t: 'usar'; hab: string; en: Punto } | { t: 'cubrirse' } | { t: 'pan' } | { t: 'pocion' } | { t: 'girar'; hacia: Punto } | { t: 'terminar'; hacia?: Punto } | { t: 'retirarse' };

const DIRS: readonly Punto[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clave = (x: number, y: number) => `${x},${y}`;
const lejos = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tiene = (s: Ser, id: EstadoId) => s.estados.some((e) => e.id === id);
export const alLimite = (s: Ser) => s.vida * 3 <= s.vidaMax;
/** Lo que de verdad aguanta ahora, con sus estados. */
export const aguanta = (s: Ser) => (tiene(s, 'aturdida') ? 0 : tiene(s, 'cubierto') ? s.aguante * 2 : s.aguante);
export const ser = (p: Pelea, id: string) => p.seres.find((s) => s.id === id)!;
/** El rival en pie más cercano. */
export const rivalDe = (p: Pelea, s: Ser) => p.seres.filter((o) => o.bando !== s.bando && o.vida > 0).sort((a, b) => lejos(a, s) - lejos(b, s))[0];
/** La dirección, de las cuatro, que mejor apunta de un sitio a otro. */
export function hacia(a: { x: number; y: number }, b: { x: number; y: number }, si: Punto = [0, 1]): Punto {
	const [dx, dy] = [b.x - a.x, b.y - a.y];
	if (!dx && !dy) return si;
	return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}
/** Por dónde le llega a `a` un golpe que viene de `de`. En diagonal exacta, gana quien se defiende. */
export function flanco(a: { x: number; y: number; mira: Punto }, de: { x: number; y: number }): Flanco {
	const [dx, dy] = [de.x - a.x, de.y - a.y];
	const frente = dx * a.mira[0] + dy * a.mira[1];
	const lado = Math.abs(dx * a.mira[1] - dy * a.mira[0]);
	return frente >= lado ? 'frente' : -frente > lado ? 'espalda' : 'lado';
}
/** La regla de Ricardo (lo que pega menos lo que aguanta), y encima el porcentaje; siempre se nota al menos un punto. */
export function conFlanco(base: number, f: Flanco): number {
	if (base <= 0) return 0;
	return FLANCO[f] ? Math.max(base + 1, Math.round(base * (1 + FLANCO[f] / 100))) : base;
}
export const ocupa = (p: Pelea, x: number, y: number) => p.seres.find((s) => s.vida > 0 && s.x === x && s.y === y);

/** El rival crece con cada victoria: así sigue siendo un reto para quien ya practicó. */
export const piedraDe = (victorias: number) => ({ vidaMax: 108 + 14 * victorias, ataque: 22 + 5 * victorias, aguante: 10 + 7 * victorias });
export const BASE = { vidaMax: 60, manaMax: 12, ataque: 14, aguante: 8 };

const DE_FRENTE = (a: Punto, b: Punto) => hacia({ x: a[0], y: a[1] }, { x: b[0], y: b[1] });
export function empezar(o: { yo: Punto; piedra: Punto; practica: Practica; pan: number; victorias: number }): Pelea {
	const r = piedraDe(o.victorias);
	return {
		turno: 1,
		de: 'yo',
		seres: [
			{ id: 'yo', nombre: 'Tú', bando: 0, x: o.yo[0], y: o.yo[1], mira: DE_FRENTE(o.yo, o.piedra), vida: BASE.vidaMax, vidaMax: BASE.vidaMax, mana: BASE.manaMax, manaMax: BASE.manaMax, ataque: BASE.ataque + o.practica.ataque, aguante: BASE.aguante + o.practica.aguante, estados: [] },
			{ id: 'piedra', nombre: 'Piedra con cristales', bando: 1, x: o.piedra[0], y: o.piedra[1], mira: DE_FRENTE(o.piedra, o.yo), vida: r.vidaMax, vidaMax: r.vidaMax, mana: 0, manaMax: 0, ataque: r.ataque, aguante: r.aguante, estados: [] }
		],
		pasos: PASOS,
		accion: true,
		arma: 'espada',
		pan: Math.min(2, o.pan),
		pocion: 1,
		intento: null,
		conjuro: 0,
		tiro: 0,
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
export function previa(c: Campo, p: Pelea, de: Ser, a: Ser, h: Habilidad): { daño: number; pega: number; aguanta: number; flanco: Flanco; inmune: boolean } {
	const desde = h.forma === 'carrera' ? carrera(c, p, de, [a.x, a.y])?.at(-1) ?? ([de.x, de.y] as Punto) : ([de.x, de.y] as Punto);
	const f = flanco(a, { x: desde[0], y: desde[1] });
	const pega = de.ataque + h.bono;
	const no = inmune(a, h);
	return { daño: no ? 0 : conFlanco(pega - aguanta(a), f), pega, aguanta: aguanta(a), flanco: f, inmune: no };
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
			alAndar(yo, s.at(-1)!);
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
			// Para pegar hay que mirar: de paso, quedas de frente a quien le pegaste.
			yo.mira = hacia(yo, a);
			pegar(c, p, s, yo, a, h.id, q.daño, q.flanco, q.inmune);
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
		case 'girar':
			// Girar es gratis, con pasos o sin ellos.
			if (!girar(s, yo, o.hacia)) return nada;
			break;
		case 'terminar':
			girar(s, yo, o.hacia ?? hacia(yo, rivalDe(p, yo) ?? yo, yo.mira));
			turnoPiedra(c, p, s);
			if (!p.fin) {
				guardarse(c, p, s, ser(p, 'piedra'), yo);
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

const alAndar = (a: Ser, e: Suceso) => {
	if (e.t !== 'mover' || e.ruta.length < 2) return;
	const [q, r] = e.ruta.slice(-2);
	[a.x, a.y] = r;
	a.mira = [r[0] - q[0], r[1] - q[1]];
};
function girar(s: Suceso[], a: Ser, m: Punto): boolean {
	if (!DIRS.some((d) => d[0] === m[0] && d[1] === m[1]) || (a.mira[0] === m[0] && a.mira[1] === m[1])) return false;
	a.mira = [m[0], m[1]];
	s.push({ t: 'girar', id: a.id, mira: a.mira });
	return true;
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
function pegar(c: Campo, p: Pelea, s: Suceso[], de: Ser, a: Ser, con: string, daño: number, f: Flanco = 'frente', no = false) {
	const mata = herir(p, s, a, daño);
	s.push({ t: 'golpe', de: de.id, a: a.id, con, daño, vida: a.vida, inmune: no || undefined, flanco: f, mata });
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
	// Chocar con una roca es otro golpe; caer de una peña solo te cambia de sitio.
	const daño = choque ? Math.max(0, de.ataque - aguanta(a)) : 0;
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
/**
 * Con qué lado se queda al cerrar su turno: el que más pasos te cueste rodear. Quien va a rodar mira
 * hacia donde rodará, y quien conjura o está aturdido no se voltea: ahí se le gana la espalda.
 */
function guardarse(c: Campo, p: Pelea, s: Suceso[], a: Ser, yo: Ser) {
	if (tiene(a, 'conjurando') || tiene(a, 'aturdida')) return;
	if (p.intento?.tipo === 'rodar') return void girar(s, a, p.intento.dir);
	const tuyas = [...alcance(c, p, yo, PASOS).values()].filter((q) => lejos(q, a) === 1);
	const peor = (m: Punto) => Math.max(0, ...tuyas.map((q) => FLANCO[flanco({ x: a.x, y: a.y, mira: m }, q)] - q.costo * 3));
	const directo = hacia(a, yo, a.mira);
	const mejor = [directo, ...DIRS].reduce((m, d) => (peor(d) < peor(m) ? d : m));
	girar(s, a, mejor);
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
			{
				const f = flanco(yo, a);
				pegar(c, p, s, a, yo, 'rodar', conFlanco(a.ataque + 4 + furia - aguanta(yo), f), f);
			}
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
		alAndar(a, s.at(-1)!);
	};
	const opciones = [...r.values()].sort((m, n) => m.costo - n.costo || m.y - n.y || m.x - n.x);
	// Te busca la espalda y, si le queda a mano, el lado. Furiosa rodea aunque le cueste más.
	const gana = (q: { x: number; y: number; costo: number }) => FLANCO[flanco(yo, q)] - q.costo * (furia ? 5 : 9);
	const cerca = opciones.filter(junto).sort((m, n) => gana(n) - gana(m) || m.costo - n.costo)[0];
	const toca = p.turno >= 2 && p.turno - p.conjuro >= (furia ? 3 : 5);
	if (toca || (!cerca && p.turno - p.conjuro >= 3 && c.nivel(yo.x, yo.y)! > 0)) {
		p.conjuro = p.turno;
		p.intento = { tipo: 'lluvia', faltan: 2, linea: [], dir: [0, 0], piezas: [0, 1, 2] };
		girar(s, a, hacia(a, yo, a.mira));
		poner(s, a, 'conjurando', 0);
		s.push({ t: 'anuncia', intento: structuredClone(p.intento) });
		return pasar();
	}
	if (cerca) {
		ir(cerca);
		const dir: Punto = [Math.sign(yo.x - a.x), Math.sign(yo.y - a.y)];
		s.push({ t: 'topetazo', hacia: dir });
		a.mira = dir;
		const f = flanco(yo, a);
		pegar(c, p, s, a, yo, 'topetazo', conFlanco(a.ataque + furia - aguanta(yo), f), f);
		if (!p.fin) empujar(c, p, s, a, yo, dir, 1);
		return pasar();
	}
	// No llega: un turno sí y uno no te lanza un cristal, así que huir para siempre no sirve.
	const punteria = opciones.filter((q) => lejos(q, yo) <= 5 && seVen(c, [q.x, q.y], [yo.x, yo.y])).sort((m, n) => lejos(m, yo) - lejos(n, yo) || m.costo - n.costo)[0];
	if (punteria && p.turno - p.tiro >= 2) {
		p.tiro = p.turno;
		ir(punteria);
		a.mira = hacia(a, yo);
		const f = flanco(yo, a);
		pegar(c, p, s, a, yo, 'cristal', conFlanco(a.ataque - 5 + furia - aguanta(yo), f), f);
		return pasar();
	}
	// Si no, busca quedar en línea para rodar; si no, se acerca.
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
