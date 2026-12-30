// La maña de cada rival en su turno. Usa las mismas reglas que quien juega y nunca hace trampa: camina
// lo que puede, ve lo que puede y avisa lo grande antes de hacerlo. Propuesta de Klarihel, por probar.
import {
	aguanta, alAndar, alcance, alLimite, ANDAR, apuntar, camino, conFlanco, DIRS, empujar, enPie, FLANCO, flanco, franja, girar, hacia, lejos, linea,
	ocupa, PASOS, pegar, POLEN, poner, quitar, rivalDe, seVen, tiene, type Campo, type Pelea, type Punto, type Rival, type Ser, type Suceso
} from './pelea-base';

type Mana = (c: Campo, p: Pelea, s: Suceso[], a: Ser) => void;

/**
 * Con qué lado se queda al cerrar su turno: el que más pasos te cueste rodear. Quien va a rodar mira
 * hacia donde rodará, y quien conjura o está aturdido no se voltea: ahí se le gana la espalda.
 */
export function guardarse(c: Campo, p: Pelea, s: Suceso[], a: Ser) {
	if (tiene(a, 'conjurando') || tiene(a, 'aturdida')) return;
	if (a.intento?.tipo === 'rodar') return void girar(s, a, a.intento.dir);
	const yo = rivalDe(p, a);
	if (!yo) return;
	const tuyas = enPie(p, 0).flatMap((q) => [...alcance(c, p, q, PASOS).values()]).filter((q) => lejos(q, a) === 1);
	const peor = (m: Punto) => Math.max(0, ...tuyas.map((q) => FLANCO[flanco({ x: a.x, y: a.y, mira: m }, q)] - q.costo * 3));
	const directo = hacia(a, yo, a.mira);
	const mejor = [directo, ...DIRS].reduce((m, d) => (peor(d) < peor(m) ? d : m));
	girar(s, a, mejor);
}
function piedra(c: Campo, p: Pelea, s: Suceso[], a: Ser) {
	const yo = rivalDe(p, a);
	const pasar = () => {
		for (const e of [...a.estados]) if (e.id === 'cristal' && --e.turnos <= 0) quitar(s, a, 'cristal');
	};
	if (tiene(a, 'aturdida')) {
		a.intento = null;
		quitar(s, a, 'aturdida');
		return pasar();
	}
	const furia = tiene(a, 'furia') ? 4 : 0;
	const t = a.intento;
	if (t?.tipo === 'lluvia') {
		if (--t.faltan > 0) return pasar();
		a.intento = null;
		quitar(s, a, 'conjurando');
		s.push({ t: 'lluvia', de: a.id, franjas: t.piezas });
		for (const q of enPie(p, 0)) if (t.piezas.includes(franja(c, q.x))) pegar(c, p, s, a, q, 'lluvia', Math.max(0, a.ataque + 12 + furia - aguanta(q)));
		if (p.fin) return;
		return pasar();
	}
	if (t?.tipo === 'rodar') {
		a.intento = null;
		const ruta: Punto[] = [[a.x, a.y]];
		let da: Ser | undefined;
		for (const [x, y] of t.linea) {
			if ((da = ocupa(p, x, y))) break;
			[a.x, a.y] = [x, y];
			ruta.push([x, y]);
		}
		const [x, y] = [a.x + t.dir[0], a.y + t.dir[1]];
		const roca = !da && (c.obstaculo(x, y) || (c.nivel(x, y) ?? 0) > c.nivel(a.x, a.y)!);
		s.push({ t: 'rodar', de: a.id, ruta, choca: roca });
		if (da) {
			const f = flanco(da, a);
			pegar(c, p, s, a, da, 'rodar', conFlanco(a.ataque + 4 + furia - aguanta(da), f), f);
			if (da.vida > 0) empujar(c, p, s, a, da, t.dir, 2);
		} else if (roca) poner(s, a, 'aturdida', 1);
		if (p.fin || roca || da) return pasar();
	}
	// Sin nada pendiente: se acerca y, si llega, pega de una vez.
	const pasos = furia ? 4 : 3;
	const r = alcance(c, p, a, pasos);
	const junto = (q: { x: number; y: number }) => lejos(q, yo) === 1 && Math.abs(c.nivel(q.x, q.y)! - c.nivel(yo.x, yo.y)!) <= 1;
	const ir = (q: { x: number; y: number }) => {
		if (q.x === a.x && q.y === a.y) return;
		s.push({ t: 'mover', id: a.id, ruta: camino(r, q.x, q.y) });
		alAndar(a, s.at(-1)!);
	};
	const opciones = [...r.values()].sort((m, n) => m.costo - n.costo || m.y - n.y || m.x - n.x);
	// Te busca la espalda y, si le queda a mano, el lado. Furiosa rodea aunque le cueste más.
	const gana = (q: { x: number; y: number; costo: number }) => FLANCO[flanco(yo, q)] - q.costo * (furia ? 5 : 9);
	const cerca = opciones.filter(junto).sort((m, n) => gana(n) - gana(m) || m.costo - n.costo)[0];
	const toca = p.turno >= 2 && p.turno - a.conjuro >= (furia ? 3 : 5);
	if (toca || (!cerca && p.turno - a.conjuro >= 3 && c.nivel(yo.x, yo.y)! > 0)) {
		a.conjuro = p.turno;
		a.intento = { tipo: 'lluvia', faltan: 2, linea: [], dir: [0, 0], piezas: [0, 1, 2] };
		girar(s, a, hacia(a, yo, a.mira));
		poner(s, a, 'conjurando', 0);
		s.push({ t: 'anuncia', de: a.id, intento: structuredClone(a.intento) });
		return pasar();
	}
	if (cerca) {
		ir(cerca);
		const dir: Punto = [Math.sign(yo.x - a.x), Math.sign(yo.y - a.y)];
		s.push({ t: 'topetazo', de: a.id, a: yo.id, hacia: dir });
		a.mira = dir;
		const f = flanco(yo, a);
		pegar(c, p, s, a, yo, 'topetazo', conFlanco(a.ataque + furia - aguanta(yo), f), f);
		if (yo.vida > 0) empujar(c, p, s, a, yo, dir, 1);
		return pasar();
	}
	// No llega: un turno sí y uno no te lanza un cristal, así que huir para siempre no sirve.
	const punteria = opciones.filter((q) => lejos(q, yo) <= 5 && seVen(c, [q.x, q.y], [yo.x, yo.y], { ...p, seres: p.seres.filter((k) => k !== a) })).sort((m, n) => lejos(m, yo) - lejos(n, yo) || m.costo - n.costo)[0];
	if (punteria && p.turno - a.tiro >= 2) {
		a.tiro = p.turno;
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
		apuntar(c, s, a, dir);
	} else ir(opciones.sort((m, n) => lejos(m, yo) - lejos(n, yo) || m.costo - n.costo)[0]);
	pasar();
}

// --- La manada del campo de flores --------------------------------------------------------------------
const andar = (r: ReturnType<typeof alcance>, s: Suceso[], a: Ser, q: { x: number; y: number }) => {
	if (q.x === a.x && q.y === a.y) return;
	s.push({ t: 'mover', id: a.id, ruta: camino(r, q.x, q.y) });
	alAndar(a, s.at(-1)!);
};
/** La que se acerca: camina derecho a quien tenga más a mano y muerde. Malherida, se guarda una vez en su caparazón. */
const tortuga: Mana = (c, p, s, a) => {
	if (tiene(a, 'cubierto')) quitar(s, a, 'cubierto');
	const r = alcance(c, p, a, ANDAR.tortuga);
	const opciones = [...r.values()].sort((m, n) => m.costo - n.costo || m.y - n.y || m.x - n.x);
	const junto = (q: { x: number; y: number }, b: Ser) => lejos(q, b) === 1 && Math.abs(c.nivel(q.x, q.y)! - c.nivel(b.x, b.y)!) <= 1;
	if (alLimite(a) && !a.tiro) {
		a.tiro = p.turno;
		return poner(s, a, 'cubierto', 1);
	}
	// Entre lo que alcanza, el golpe que más duele; a igual daño, el que menos cuesta.
	const golpes = enPie(p, 0).flatMap((b) => opciones.filter((q) => junto(q, b)).map((q) => ({ q, b, f: flanco(b, q) })));
	const mejor = golpes.sort((m, n) => conFlanco(a.ataque - aguanta(n.b), n.f) - conFlanco(a.ataque - aguanta(m.b), m.f) || m.q.costo - n.q.costo)[0];
	if (mejor) {
		const { q, b, f } = mejor;
		andar(r, s, a, q);
		a.mira = hacia(a, b, a.mira);
		s.push({ t: 'topetazo', de: a.id, a: b.id, hacia: a.mira });
		return pegar(c, p, s, a, b, 'mordida', conFlanco(a.ataque - aguanta(b), f), f);
	}
	const b = rivalDe(p, a);
	if (b) andar(r, s, a, opciones.sort((m, n) => lejos(m, b) - lejos(n, b) || m.costo - n.costo)[0]);
};
/** La que hostiga: vuela para quedar lejos y a la vista, y sopla polen. El polen quita un paso del próximo turno. */
const polilla: Mana = (c, p, s, a) => {
	const r = alcance(c, p, a, ANDAR.polilla);
	const otros = { ...p, seres: p.seres.filter((k) => k !== a) };
	const gente = enPie(p, 0);
	const aire = (q: { x: number; y: number }) => Math.min(...gente.map((b) => lejos(q, b)));
	const tiros = [...r.values()].flatMap((q) => gente.filter((b) => lejos(q, b) >= POLEN.min && lejos(q, b) <= POLEN.max && seVen(c, [q.x, q.y], [b.x, b.y], otros)).map((b) => ({ q, b })));
	// Primero a quien no tenga polen; después, el sitio con más aire de por medio.
	const mejor = tiros.sort((m, n) => Number(tiene(m.b, 'polen')) - Number(tiene(n.b, 'polen')) || aire(n.q) - aire(m.q) || m.q.costo - n.q.costo || m.q.y - n.q.y || m.q.x - n.q.x)[0];
	if (mejor) {
		const { q, b } = mejor;
		andar(r, s, a, q);
		a.mira = hacia(a, b, a.mira);
		const f = flanco(b, a);
		pegar(c, p, s, a, b, 'polen', conFlanco(a.ataque - aguanta(b), f), f);
		if (b.vida > 0) poner(s, b, 'polen', 0);
		return;
	}
	const b = rivalDe(p, a);
	if (!b) return;
	const cerca = aire(a) < POLEN.min;
	andar(r, s, a, [...r.values()].sort((m, n) => (cerca ? aire(n) - aire(m) : lejos(m, b) - lejos(n, b)) || m.costo - n.costo)[0]);
};

export const TURNOS: Record<Rival, Mana> = { piedra, tortuga, polilla };
