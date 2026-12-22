// La partida de la primera sesión jugable: investigación del capítulo I, horno, folio y sendero.
// Adaptado de la propuesta de Arais (Aevora-Primera-Jugable, demo.ts): mismas reglas, tipos del
// repo y textos para la interfaz. Sin pantalla ni almacenamiento: la interfaz pregunta qué se puede
// hacer en un ancla (`opciones`) y aplica una acción (`actuar`), que devuelve una partida nueva.
// Estas banderas son de la demo: no marcan como terminadas las misiones oficiales del arco.

export interface Partida {
	v: 1;
	/** Claves de notas y logros, en el orden en que se anotaron. */
	diario: string[];
	pan: number;
	/** 0 = la masa se desgarra; 1 = amasada. */
	masa: number;
	/** 0 = piedra fría; 1 = dorada (la buena); 2 = humea. */
	horno: number;
	/** Hornadas hechas (cambia el calor inicial de la siguiente). */
	lote: number;
	combate: boolean;
	vida: number;
	rival: number;
	turno: number;
	/** 1 = cerca; 2 = lejos. */
	distancia: number;
	victorias: number;
}

export function nueva(): Partida {
	return { v: 1, diario: [], pan: 0, masa: 0, horno: 0, lote: 0, combate: false, vida: 4, rival: 4, turno: 0, distancia: 1, victorias: 0 };
}

export const VIDA_MAX = 4;

/** Las anclas donde se puede hacer algo en esta sesión (IDs de mundo-arco-01.json). */
export const LUGARES = ['nela', 'patio_bruma', 'corredor_seco', 'baranda', 'caja_servicio', 'galo', 'pasarela_molino', 'compuerta_vieja', 'horno', 'mesa_molino', 'arco_pueblo'] as const;
export type LugarId = (typeof LUGARES)[number];

/** Nombre corto para la interfaz. */
export const NOMBRES: Record<LugarId, string> = {
	nela: 'Nela',
	patio_bruma: 'Patio de la bruma',
	corredor_seco: 'Corredor seco',
	baranda: 'Baranda',
	caja_servicio: 'Caja de servicio',
	galo: 'Galo',
	pasarela_molino: 'Pasarela del molino',
	compuerta_vieja: 'Compuerta vieja',
	horno: 'Horno',
	mesa_molino: 'Mesa del molino',
	arco_pueblo: 'Sendero del arco'
};

export const esLugar = (id: string): id is LugarId => (LUGARES as readonly string[]).includes(id);

const NOTAS: Record<string, string> = {
	nela: 'Nela oyó dos golpes. ¿De dónde viene el segundo?',
	patio_bruma: 'En el patio, el segundo golpe llega con retraso.',
	corredor_seco: 'En el corredor seco solo oyes el primero.',
	baranda: 'La baranda vibra al llegar el segundo golpe.',
	caja_servicio: 'La varilla está suelta. Se ven dos marcas en el metal.',
	galo: 'Galo cerró la compuerta cuando oyó el golpe.',
	pasarela_molino: 'Hay agua antes de la compuerta. El canal de entrada está seco.'
};
const LOGROS: Record<string, string> = {
	eco: 'La varilla golpeaba la baranda. Ahora solo se oye un golpe.',
	pan: 'Primera hornada. El pan queda en tu bolsa.',
	molino: 'El canal vuelve a llenarse y la rueda gira.',
	magia: 'Has aprendido a guiar un flujo estrecho.',
	duelo: 'Ganaste el entrenamiento del sendero.'
};
const own = (o: object, k: string) => Object.hasOwn(o, k);

/** Las anotaciones del cuaderno, en texto. */
export function diario(p: Partida): string[] {
	return p.diario.map((k) => NOTAS[k] ?? LOGROS[k]);
}

/** Lo que se ve: masa y calor en el horno, o la intención del rival en el sendero. */
export function pista(p: Partida): string {
	if (p.combate)
		return ['El rival prepara un golpe cercano.', 'El rival se acercará si estás lejos. De cerca contraatacará si lo golpeas.', 'Carga un golpe fuerte.'][p.turno % 3];
	return ['La masa se desgarra.', 'La masa se estira sin romperse.'][p.masa] + ' ' + ['La piedra sigue fría.', 'La piedra está dorada.', 'Las brasas humean.'][p.horno];
}

/** Fase del rival en el sendero: 0 golpe cercano, 1 guardia (contraataca), 2 carga. */
export const faseRival = (p: Partida) => p.turno % 3;

export function opciones(p: Partida, l: string): string[] {
	if (p.combate) return l === 'arco_pueblo' ? ['Atacar', 'Cubrirse', p.distancia === 1 ? 'Retroceder' : 'Acercarse', 'Retirarse'] : [];
	if (own(NOTAS, l)) return [l === 'nela' || l === 'galo' ? 'Hablar' : 'Examinar', ...(l === 'caja_servicio' && !p.diario.includes('eco') ? ['Ajustar varilla'] : [])];
	if (l === 'compuerta_vieja' && !p.diario.includes('molino')) return ['Abrir compuerta'];
	if (l === 'horno') return ['Amasar', 'Añadir leña', 'Ventilar', 'Hornear'];
	if (l === 'arco_pueblo') return ['Entrenar'];
	return [];
}

export interface Resultado {
	p: Partida;
	texto: string;
}

export function actuar(prev: Partida, l: string, a: string): Resultado {
	const p = structuredClone(prev);
	const tiene = (k: string) => p.diario.includes(k);
	const anotar = (k: string) => {
		if (!tiene(k)) p.diario.push(k);
	};
	const fin = (texto: string): Resultado => ({ p, texto });
	if (!opciones(p, l).includes(a)) return fin('Acción no disponible.');
	if (a === 'Hablar' || a === 'Examinar') {
		// Cambio sobre la propuesta: con el molino en marcha, Galo ya no habla de la compuerta cerrada.
		if (l === 'galo' && tiene('molino')) return fin('Galo mira la rueda: «Vuelve a cantar como antes. Gracias por escuchar al agua».');
		if (l === 'baranda' && tiene('eco')) return fin('La baranda está quieta. Solo llega el primer golpe.');
		anotar(l);
		return fin(NOTAS[l]);
	}
	if (a === 'Ajustar varilla') {
		if (!tiene(l) || !tiene('baranda') || !(tiene('patio_bruma') || tiene('corredor_seco'))) return fin('Examina la caja, toca la baranda y escucha en el patio o el corredor.');
		anotar('eco');
		return fin(LOGROS.eco);
	}
	if (a === 'Abrir compuerta') {
		if (!tiene('pasarela_molino') || !tiene('galo')) return fin('Comprueba el caudal en la pasarela y consulta a Galo.');
		anotar('molino');
		return fin(LOGROS.molino);
	}
	if (l === 'horno') {
		if (a === 'Amasar') p.masa = 1;
		if (a === 'Añadir leña') p.horno = Math.min(2, p.horno + 1);
		if (a === 'Ventilar') p.horno = Math.max(0, p.horno - 1);
		if (a === 'Hornear') {
			if (!p.masa) return fin('La masa se rompe. Trabájala un poco más.');
			if (p.horno !== 1) return fin(p.horno ? 'Demasiado humo. Ventila.' : 'Falta calor.');
			p.pan++;
			p.lote++;
			p.masa = 0;
			p.horno = p.lote % 2 ? 2 : 0;
			anotar('pan');
			return fin(`Obtienes un pan. ${p.pan === 1 ? 'Queda 1' : `Quedan ${p.pan}`} en tu bolsa.`);
		}
		return fin(pista(p));
	}
	if (a === 'Entrenar') {
		Object.assign(p, { combate: true, vida: VIDA_MAX, rival: 4, turno: 0, distancia: 1 });
		return fin(pista(p));
	}
	if (a === 'Retirarse') {
		p.combate = false;
		return fin('Regresas al sendero sin perder nada.');
	}
	const fase = p.turno % 3;
	if (a === 'Retroceder') p.distancia = 2;
	if (a === 'Acercarse') p.distancia = 1;
	if (a === 'Atacar' && p.distancia === 1) {
		if (fase === 1) p.vida = Math.max(0, p.vida - 2);
		else p.rival -= 2;
	}
	if (p.rival <= 0) {
		p.rival = 0;
		p.combate = false;
		p.victorias++;
		anotar('duelo');
		return fin(LOGROS.duelo);
	}
	if (fase === 1) p.distancia = 1;
	else if (p.distancia === 1 && a !== 'Cubrirse') p.vida -= fase === 2 ? 3 : 2;
	p.turno++;
	if (p.vida <= 0) {
		p.vida = 0;
		p.combate = false;
		return fin('Fin de la práctica. Puedes volver a intentar.');
	}
	return fin(pista(p));
}

/** Anota lo aprendido en el folio, solo si el ensayo movió la rueda en la mesa del molino. */
export function registrarMagia(prev: Partida, l: string, formula: string): Partida {
	const p = structuredClone(prev);
	if (l === 'mesa_molino' && !p.combate && formula === 'sei-velar-ri' && !p.diario.includes('magia')) p.diario.push('magia');
	return p;
}

/** Valida una partida leída del almacenamiento; ante cualquier duda, partida nueva. */
export function recuperar(raw: string | null): Partida {
	return validar(intentar(() => JSON.parse(raw ?? 'null')));
}

function intentar<T>(f: () => T): T | null {
	try {
		return f();
	} catch {
		return null;
	}
}

export function validar(x: unknown): Partida {
	const p = nueva();
	if (!x || typeof x !== 'object') return p;
	const o = x as Record<string, unknown>;
	if (o.v !== 1 || typeof o.combate !== 'boolean' || !Array.isArray(o.diario)) return p;
	if (!o.diario.every((k) => typeof k === 'string' && (own(NOTAS, k) || own(LOGROS, k)))) return p;
	if (new Set(o.diario).size !== o.diario.length) return p;
	for (const k of ['pan', 'masa', 'horno', 'lote', 'vida', 'rival', 'turno', 'distancia', 'victorias']) {
		if (!Number.isSafeInteger(o[k]) || (o[k] as number) < 0) return p;
	}
	const n = o as unknown as Partida;
	if (n.masa > 1 || n.horno > 2 || n.vida > VIDA_MAX || n.rival > 4 || ![1, 2].includes(n.distancia) || (n.combate && (!n.vida || !n.rival))) return p;
	return {
		v: 1,
		diario: [...n.diario],
		pan: n.pan,
		masa: n.masa,
		horno: n.horno,
		lote: n.lote,
		combate: n.combate,
		vida: n.vida,
		rival: n.rival,
		turno: n.turno,
		distancia: n.distancia,
		victorias: n.victorias
	};
}
