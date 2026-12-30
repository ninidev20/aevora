// La pelea por turnos: recibe un estado y una orden, y devuelve el estado nuevo con la lista de lo que
// pasó, en orden; la escena la va contando. Las reglas y de quién es cada idea están en ./pelea-base.ts.
import {
	alAndar, alcance, alcanza, BASE, camino, carrera, clave, desarmar, empujar, girar, habilidad, hacia, lista, manadaDe, ocupa, PAN, PASOS, pegar, piedraDe, POCION, poner, previa,
	quien, quitar, rivalDe, tiene, type Campo, type Orden, type Pelea, type Practica, type Punto, type Rival, type Ser, type Suceso
} from './pelea-base';
import { guardarse, TURNOS } from './rivales';

export * from './pelea-base';

export interface Entrada {
	/** Quienes entran. El primero es «yo»: su práctica es la que se guarda. */
	grupo: { id: string; nombre: string; en: Punto; practica: Practica }[];
	rivales: { clase: Rival; en: Punto }[];
	pan: number;
	victorias: number;
}
const NOMBRE: Record<Rival, string> = { piedra: 'Piedra con cristales', tortuga: 'Tortuga de musgo', polilla: 'Polilla de hojas' };
const PUESTO = { x: 0, y: 0, estados: [] as Ser['estados'], arma: 'espada' as const, intento: null, conjuro: 0, tiro: 0, entreno: 0 };

/** Se alternan los lados: a cada persona le siguen los rivales que le tocan. */
export function ordenDe(grupo: string[], rivales: string[]): string[] {
	const [g, r] = [grupo.length, rivales.length];
	return grupo.flatMap((id, i) => [id, ...rivales.slice(Math.floor((i * r) / g), Math.floor(((i + 1) * r) / g))]);
}

export function empezar(o: Entrada): Pelea {
	const cerca = (a: Punto, l: { en: Punto }[]) => [...l].sort((m, n) => Math.hypot(m.en[0] - a[0], m.en[1] - a[1]) - Math.hypot(n.en[0] - a[0], n.en[1] - a[1]))[0].en;
	const mirar = (a: Punto, l: { en: Punto }[]) => (([x, y]) => hacia({ x: a[0], y: a[1] }, { x, y }))(cerca(a, l));
	const gente = o.grupo.map((q): Ser => ({
		...structuredClone(PUESTO), id: q.id, clase: 'persona', nombre: q.nombre, bando: 0, x: q.en[0], y: q.en[1], mira: mirar(q.en, o.rivales),
		vida: BASE.vidaMax, vidaMax: BASE.vidaMax, mana: BASE.manaMax, manaMax: BASE.manaMax, ataque: BASE.ataque + q.practica.ataque, aguante: BASE.aguante + q.practica.aguante
	}));
	const van: Partial<Record<Rival, number>> = {};
	const contra = o.rivales.map((q): Ser => {
		const f = q.clase === 'piedra' ? piedraDe(o.victorias) : manadaDe(q.clase, o.grupo[0].practica, o.grupo.length);
		const n = (van[q.clase] = (van[q.clase] ?? 0) + 1);
		return { ...structuredClone(PUESTO), id: q.clase === 'piedra' ? q.clase : `${q.clase}-${n}`, clase: q.clase, nombre: NOMBRE[q.clase], bando: 1, x: q.en[0], y: q.en[1], mira: mirar(q.en, o.grupo), vida: f.vidaMax, mana: 0, manaMax: 0, ...f };
	});
	return {
		turno: 1,
		de: gente[0].id,
		seres: [...gente, ...contra],
		orden: ordenDe(gente.map((s) => s.id), contra.map((s) => s.id)),
		pasos: PASOS,
		accion: true,
		pan: Math.min(1 + gente.length, o.pan),
		pocion: gente.length,
		practica: { ...o.grupo[0].practica },
		fin: null
	};
}

// --- Aplicar una orden -----------------------------------------------------------------------------
export function ordenar(c: Campo, antes: Pelea, o: Orden): { p: Pelea; sucesos: Suceso[] } {
	const p = structuredClone(antes);
	const s: Suceso[] = [];
	const yo = quien(p);
	const nada = { p: antes, sucesos: [] };
	if (p.fin) return nada;
	if (o.t === 'retirarse') {
		p.fin = 'retirada';
		s.push({ t: 'fin', como: 'retirada' });
		return { p, sucesos: s };
	}
	if (yo.bando !== 0) return nada;
	switch (o.t) {
		case 'mover': {
			const a = alcance(c, p, yo, p.pasos);
			const q = a.get(clave(o.a[0], o.a[1]));
			if (!q || !q.costo) return nada;
			s.push({ t: 'mover', id: yo.id, ruta: camino(a, q.x, q.y) });
			alAndar(yo, s.at(-1)!);
			p.pasos -= q.costo;
			break;
		}
		case 'usar': {
			const h = habilidad(o.hab);
			const a = ocupa(p, o.en[0], o.en[1]);
			if (!h || !lista(p, h) || !a || a.bando === yo.bando || !alcanza(c, p, yo, h, o.en)) return nada;
			if (yo.arma !== h.arma) s.push({ t: 'arma', id: yo.id, arma: (yo.arma = h.arma) });
			p.accion = false;
			yo.mana -= h.mana;
			const antesDe: Punto = [yo.x, yo.y];
			const q = previa(c, p, yo, a, h);
			if (h.forma === 'carrera') {
				const ruta = carrera(c, p, yo, o.en)!;
				if (ruta.length > 1) s.push({ t: 'correr', id: yo.id, ruta });
				[yo.x, yo.y] = ruta.at(-1)!;
			}
			// Para pegar hay que mirar: de paso, quedas de frente a quien le pegaste.
			yo.mira = hacia(yo, a);
			pegar(c, p, s, yo, a, h.id, q.daño, q.flanco, q.inmune);
			if (a.intento?.tipo === 'lluvia' && a.vida > 0) desarmar(c, p, s, a, h.piezas, antesDe[0]);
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
			s.push({ t: 'cura', id: yo.id, que: 'vida', cuanto });
			break;
		}
		case 'pocion': {
			if (!p.accion || !p.pocion || yo.mana >= yo.manaMax) return nada;
			p.accion = false;
			p.pocion--;
			const cuanto = Math.min(POCION, yo.manaMax - yo.mana);
			yo.mana += cuanto;
			s.push({ t: 'cura', id: yo.id, que: 'mana', cuanto });
			break;
		}
		case 'girar':
			// Girar es gratis, con pasos o sin ellos.
			if (!girar(s, yo, o.hacia)) return nada;
			break;
		case 'terminar':
			girar(s, yo, o.hacia ?? hacia(yo, rivalDe(p, yo) ?? yo, yo.mira));
			quitar(s, yo, 'polen');
			seguir(c, p, s);
	}
	return { p, sucesos: s };
}
/** Pasa el turno: juegan los rivales que sigan y se detiene en quien le toque a una persona. */
function seguir(c: Campo, p: Pelea, s: Suceso[]) {
	while (!p.fin) {
		const i = p.orden.indexOf(p.de) + 1;
		if (i === p.orden.length) p.turno++;
		p.de = p.orden[i % p.orden.length];
		const a = quien(p);
		if (a.vida <= 0) continue;
		if (a.bando === 0) {
			quitar(s, a, 'cubierto');
			p.pasos = PASOS - (tiene(a, 'polen') ? 1 : 0);
			p.accion = true;
			s.push({ t: 'turno', de: a.id, turno: p.turno });
			return;
		}
		s.push({ t: 'turno', de: a.id, turno: p.turno });
		TURNOS[a.clase as Rival](c, p, s, a);
		if (!p.fin && a.vida > 0) guardarse(c, p, s, a);
	}
}
