// La base de la pelea por turnos y casillas: datos, preguntas y efectos. Quién juega y cuándo está en
// ./pelea.ts, y la maña de cada rival en ./rivales.ts. Aquí no hay pantalla, azar ni reloj: el mismo
// estado con la misma orden da siempre lo mismo (así podrá resolverla un servidor).
//
// De Ricardo: daño = lo que pega uno menos lo que aguanta el otro; con un tercio de vida o menos cada
// golpe entrena el doble; el maná no se rellena por turno; cambiar de arma no gasta el turno; todas
// las habilidades están a mano; quien pelea tiene ficha de estados; el rival avisa lo que conjura y se
// le puede desarmar por piezas; 60 segundos por turno; pegar de lado o por la espalda hace más daño,
// en porcentaje; cada quien escoge hacia dónde queda mirando; la altura no cambia el daño; la vida va
// encima de cada quien; las batallas son contra manadas y rara vez uno contra uno; escuadrones de seis,
// y de doce contra jefes especiales, con amigos o llevando varios personajes; se ajusta a cuántos entran.
// Propuesta de Klarihel, por probar: cuatro pasos y una acción por turno, los valores, los nombres de
// las habilidades, los porcentajes de lado y espalda, el orden de turnos y la maña de cada rival.

export type Punto = readonly [number, number];
export type Arma = 'espada' | 'arco' | 'baculo';
export type EstadoId = 'cubierto' | 'aturdida' | 'conjurando' | 'cristal' | 'furia' | 'polen';
export type Rival = 'piedra' | 'tortuga' | 'polilla';
export type Clase = 'persona' | Rival;

/** Cuántos entran de un lado: seis en lo normal, doce contra jefes especiales (decidido por Ricardo). */
export const ESCUADRON = 6;
export const ESCUADRON_JEFE = 12;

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
	clase: Clase;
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
	/** Con qué arma está (solo quienes juegan). */
	arma: Arma;
	/** Lo que prepara y ya avisó. */
	intento: Intento | null;
	/** Último turno en que conjuró, y último en que hizo su tiro o su maña especial. */
	conjuro: number;
	tiro: number;
	/** Última ronda en que recibir le entrenó el aguante: una vez por ronda, aunque le peguen varias. */
	entreno: number;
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
	{ id: 'flecha', nombre: 'Flecha', arma: 'arco', mana: 0, bono: 7, forma: 'tiro', min: 2, max: 5, empuja: 0, piezas: 1, texto: 'De lejos. Necesita ver al rival: rocas y cuerpos tapan.' },
	{ id: 'flecha-raiz', nombre: 'Flecha honda', arma: 'arco', mana: 3, bono: 12, forma: 'tiro', min: 2, max: 6, empuja: 1, piezas: 1, texto: 'Una flecha pesada que empuja una casilla.' },
	{ id: 'chispa', nombre: 'Chispa', arma: 'baculo', mana: 1, bono: 8, forma: 'rango', min: 1, max: 3, empuja: 0, piezas: 1, texto: 'Un destello corto que pasa por encima de rocas y cuerpos.' },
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
	/** Ronda: sube cuando ya jugaron todos. */
	turno: number;
	/** De quién es el turno. */
	de: string;
	seres: Ser[];
	/** En qué orden juegan, por id. */
	orden: string[];
	pasos: number;
	/** ¿Queda la acción de este turno? */
	accion: boolean;
	/** Panes y pociones: los comparte el escuadrón. */
	pan: number;
	pocion: number;
	/** Lo practicado por «yo», que se guarda al salir. */
	practica: Practica;
	fin: null | 'gana' | 'pierde' | 'retirada';
}

export type Suceso =
	| { t: 'turno'; de: string; turno: number }
	| { t: 'mover'; id: string; ruta: Punto[] }
	| { t: 'girar'; id: string; mira: Punto }
	| { t: 'arma'; id: string; arma: Arma }
	| { t: 'correr'; id: string; ruta: Punto[] }
	| { t: 'golpe'; de: string; a: string; con: string; daño: number; vida: number; inmune?: boolean; flanco: Flanco; mata: boolean }
	| { t: 'empuje'; id: string; ruta: Punto[]; choque: boolean; caida: number; contra?: string; daño: number; vida: number; mata: boolean }
	| { t: 'cae'; id: string }
	| { t: 'practica'; id: string; que: keyof Practica; puntos: number; total: number }
	| { t: 'estado'; id: string; estado: EstadoId; pone: boolean }
	| { t: 'anuncia'; de: string; intento: Intento }
	| { t: 'pieza'; de: string; franja: number; quedan: number }
	| { t: 'desarmado'; de: string }
	| { t: 'rodar'; de: string; ruta: Punto[]; choca: boolean }
	| { t: 'topetazo'; de: string; a: string; hacia: Punto }
	| { t: 'lluvia'; de: string; franjas: number[] }
	| { t: 'cura'; id: string; que: 'vida' | 'mana'; cuanto: number }
	| { t: 'fin'; como: NonNullable<Pelea['fin']> };

export type Orden = { t: 'mover'; a: Punto } | { t: 'usar'; hab: string; en: Punto } | { t: 'cubrirse' } | { t: 'pan' } | { t: 'pocion' } | { t: 'girar'; hacia: Punto } | { t: 'terminar'; hacia?: Punto } | { t: 'retirarse' };

export const DIRS: readonly Punto[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const clave = (x: number, y: number) => `${x},${y}`;
export const lejos = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tiene = (s: Ser, id: EstadoId) => s.estados.some((e) => e.id === id);
export const alLimite = (s: Ser) => s.vida * 3 <= s.vidaMax;
/** Lo que de verdad aguanta ahora, con sus estados. */
export const aguanta = (s: Ser) => (tiene(s, 'aturdida') ? 0 : tiene(s, 'cubierto') ? s.aguante * 2 : s.aguante);
export const ser = (p: Pelea, id: string) => p.seres.find((s) => s.id === id)!;
/** De quién es el turno. */
export const quien = (p: Pelea) => ser(p, p.de);
export const enPie = (p: Pelea, bando: 0 | 1) => p.seres.filter((s) => s.bando === bando && s.vida > 0);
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

/** La piedra crece con cada victoria: así sigue siendo un reto para quien ya practicó. */
export const piedraDe = (victorias: number) => ({ vidaMax: 108 + 14 * victorias, ataque: 22 + 5 * victorias, aguante: 10 + 7 * victorias });
export const BASE = { vidaMax: 60, manaMax: 12, ataque: 14, aguante: 8 };
/** Cuántos pasos da cada criatura por turno. */
export const ANDAR: Record<Rival, number> = { piedra: 3, tortuga: 3, polilla: 3 };
/** A qué distancia le gusta quedar a la polilla, y desde cuánto alcanza. */
export const POLEN = { min: 2, max: 4 };
/**
 * Las de la manada van a la par de lo que practicaste, sin alcanzarlo del todo: practicar siempre se
 * nota. Y se ajustan a cuántos entran: salen más (manadaPara) y aguantan algo más cada una.
 */
export function manadaDe(clase: 'tortuga' | 'polilla', q: Practica, personas = 1) {
	const [a, d] = [Math.floor(q.aguante * 0.8), Math.floor(q.ataque * 0.7)];
	const vida = (n: number) => Math.round((n + d) * (1 + 0.25 * (personas - 1)));
	return clase === 'tortuga' ? { vidaMax: vida(40), ataque: 18 + a, aguante: 7 + d } : { vidaMax: vida(26), ataque: 16 + a, aguante: 3 + d };
}
/** Tres criaturas para quien entra solo y una más por cada persona del escuadrón. Dos se acercan por cada una que hostiga. */
export function manadaPara(personas: number): ('tortuga' | 'polilla')[] {
	const n = 2 + Math.max(1, Math.min(ESCUADRON, personas));
	return Array.from({ length: n }, (_, i) => (i % 5 === 2 || i % 5 === 3 ? 'polilla' : 'tortuga'));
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

/** ¿Se ven? Una roca más alta que los dos tapa. Con la pelea a la mano, también tapa quien esté en medio. */
export function seVen(c: Campo, a: Punto, b: Punto, p?: Pelea): boolean {
	const tope = Math.max(c.nivel(a[0], a[1]) ?? 0, c.nivel(b[0], b[1]) ?? 0);
	const n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 4;
	for (let i = 1; i < n; i++) {
		const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
		const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
		if ((x === a[0] && y === a[1]) || (x === b[0] && y === b[1])) continue;
		const h = c.nivel(x, y);
		if (h === null ? c.obstaculo(x, y) : h > tope) return false;
		if (p && ocupa(p, x, y)) return false;
	}
	return true;
}

/** Por dónde corre una embestida desde `s` hasta quedar junto a la casilla; null si no llega. */
export function carrera(c: Campo, p: Pelea, s: Ser, en: Punto): Punto[] | null {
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
	return h.forma === 'rango' || seVen(c, [s.x, s.y], en, p);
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
export const lista = (p: Pelea, h: Habilidad) => !p.fin && quien(p).bando === 0 && p.accion && quien(p).mana >= h.mana;

/** De qué franja del campo es una columna: tres partes de oeste a este. */
export function franja(c: Campo, x: number): number {
	const xs = c.casillas.map((q) => q[0]);
	const [a, b] = [Math.min(...xs), Math.max(...xs) + 1];
	return Math.max(0, Math.min(2, Math.floor(((x - a) / (b - a)) * 3)));
}

// --- Efectos: cambian el estado y anotan lo que pasó --------------------------------------------------
export const alAndar = (a: Ser, e: Suceso) => {
	if (e.t !== 'mover' || e.ruta.length < 2) return;
	const [q, r] = e.ruta.slice(-2);
	[a.x, a.y] = r;
	a.mira = [r[0] - q[0], r[1] - q[1]];
};
export function girar(s: Suceso[], a: Ser, m: Punto): boolean {
	if (!DIRS.some((d) => d[0] === m[0] && d[1] === m[1]) || (a.mira[0] === m[0] && a.mira[1] === m[1])) return false;
	a.mira = [m[0], m[1]];
	s.push({ t: 'girar', id: a.id, mira: a.mira });
	return true;
}
export function poner(s: Suceso[], a: Ser, id: EstadoId, turnos: number) {
	const e = a.estados.find((q) => q.id === id);
	if (e) e.turnos = Math.max(e.turnos, turnos);
	else {
		a.estados.push({ id, turnos });
		s.push({ t: 'estado', id: a.id, estado: id, pone: true });
	}
}
export function quitar(s: Suceso[], a: Ser, id: EstadoId) {
	if (!tiene(a, id)) return;
	a.estados = a.estados.filter((e) => e.id !== id);
	s.push({ t: 'estado', id: a.id, estado: id, pone: false });
}
/** Practicar: pegar sube el ataque y recibir sube el aguante. Al límite, el doble. */
function entrenar(p: Pelea, s: Suceso[], a: Ser, que: keyof Practica) {
	const puntos = alLimite(a) && a.vida > 0 ? 2 : 1;
	if (a.id === 'yo') p.practica[que] += puntos;
	a[que] += puntos;
	s.push({ t: 'practica', id: a.id, que, puntos, total: a[que] });
}
function herir(a: Ser, daño: number): boolean {
	a.vida = Math.max(0, a.vida - daño);
	return a.vida === 0;
}
function trasHerir(p: Pelea, s: Suceso[], a: Ser) {
	if (a.vida <= 0) {
		a.intento = null;
		a.estados = [];
		s.push({ t: 'cae', id: a.id });
		// Se acaba cuando no queda nadie en pie de un lado.
		if (!p.fin && !enPie(p, a.bando).length) {
			p.fin = a.bando ? 'gana' : 'pierde';
			s.push({ t: 'fin', como: p.fin });
		}
	} else if (a.clase === 'piedra' && alLimite(a) && !tiene(a, 'furia')) {
		poner(s, a, 'furia', 0);
		poner(s, a, 'cristal', 2);
	}
}
export function pegar(c: Campo, p: Pelea, s: Suceso[], de: Ser, a: Ser, con: string, daño: number, f: Flanco = 'frente', no = false) {
	const mata = herir(a, daño);
	s.push({ t: 'golpe', de: de.id, a: a.id, con, daño, vida: a.vida, inmune: no || undefined, flanco: f, mata });
	if (de.bando === 0 && daño > 0) entrenar(p, s, de, 'ataque');
	if (a.bando === 0 && daño > 0 && !mata && a.entreno !== p.turno) {
		a.entreno = p.turno;
		entrenar(p, s, a, 'aguante');
	}
	trasHerir(p, s, a);
}
export function empujar(c: Campo, p: Pelea, s: Suceso[], de: Ser, a: Ser, [dx, dy]: Punto, n: number) {
	if (tiene(a, 'cubierto') || (!dx && !dy)) return;
	// En diagonal manda el eje más largo: aquí siempre llega ya en cruz o se elige el horizontal.
	if (dx && dy) dy = 0;
	const ruta: Punto[] = [[a.x, a.y]];
	let choque = false;
	let contra: Ser | undefined;
	let caida = 0;
	for (let i = 0; i < n && !choque; i++) {
		const [x, y] = [a.x + dx, a.y + dy];
		const h = c.nivel(x, y);
		const mio = c.nivel(a.x, a.y)!;
		contra = ocupa(p, x, y);
		if (h === null || h > mio || contra) {
			choque = h !== null || c.obstaculo(x, y);
			break;
		}
		caida += mio - h;
		[a.x, a.y] = [x, y];
		ruta.push([x, y]);
	}
	// Chocar con una roca o con alguien es otro golpe; caer de una peña solo te cambia de sitio.
	const daño = choque ? Math.max(0, de.ataque - aguanta(a)) : 0;
	if (ruta.length === 1 && !choque) return;
	const mata = herir(a, daño);
	s.push({ t: 'empuje', id: a.id, ruta, choque, caida, contra: contra?.id, daño, vida: a.vida, mata });
	// Si ya había anunciado una carrera, moverla se la estropea.
	if (a.vida > 0 && a.intento?.tipo === 'rodar') apuntar(c, s, a, a.intento.dir);
	trasHerir(p, s, a);
	// Una criatura contra otra de su lado: a las dos les duele.
	if (contra && contra.bando === a.bando && de.bando !== a.bando) pegar(c, p, s, de, contra, 'choque', Math.max(0, de.ataque - aguanta(contra)));
}
export function desarmar(c: Campo, p: Pelea, s: Suceso[], a: Ser, n: number, x: number) {
	const t = a.intento!;
	for (let i = 0; i < n && t.piezas.length; i++) {
		// Primero cae la franja donde estás parado: tú decides dónde queda a salvo.
		const mia = franja(c, x);
		const f = t.piezas.includes(mia) ? mia : t.piezas[0];
		t.piezas = t.piezas.filter((q) => q !== f);
		s.push({ t: 'pieza', de: a.id, franja: f, quedan: t.piezas.length });
	}
	if (!t.piezas.length) {
		a.intento = null;
		quitar(s, a, 'conjurando');
		s.push({ t: 'desarmado', de: a.id });
		poner(s, a, 'aturdida', 1);
	}
}
/** La línea por la que rodaría desde donde está. */
export function linea(c: Campo, a: Ser, [dx, dy]: Punto): Punto[] {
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
export function apuntar(c: Campo, s: Suceso[], a: Ser, dir: Punto) {
	a.intento = { tipo: 'rodar', faltan: 1, linea: linea(c, a, dir), dir, piezas: [] };
	s.push({ t: 'anuncia', de: a.id, intento: structuredClone(a.intento) });
}
