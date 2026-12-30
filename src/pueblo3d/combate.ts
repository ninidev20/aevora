// Lleva la pelea: pasa los toques y teclas a las reglas (../nucleo/pelea.ts), le da los sucesos a la
// escena para que los cuente y publica lo que la interfaz muestra. El reloj solo corre en tu turno,
// con la escena quieta y la página a la vista.
import {
	alcance, alcanza, aguanta, camino, empezar, habilidad, HABILIDADES, lista, ocupa, ordenar, PASOS, previa, SEGUNDOS, ser,
	type Orden, type Pelea, type Practica, type Punto
} from '../nucleo/pelea';
import type { Almacen } from '../nucleo/guardado';
import type { crearCampo } from './campo';
import { despertar, sonar } from './sonido';

export interface Flotante { n: number; x: number; y: number; texto: string; clase: string }
export interface Previa { x: number; y: number; daño: number; pega: number; aguanta: number; altura: number; hab: string }
export interface Vista {
	p: Pelea;
	/** Vida que se muestra: baja cuando el golpe llega, no cuando se decide. */
	vidas: Record<string, number>;
	mana: number;
	hab: string | null;
	/** ¿Está la escena contando algo? Mientras tanto no se aceptan órdenes. */
	ocupada: boolean;
	segundos: number;
	flotantes: Flotante[];
	letrero: { texto: string; de: string; n: number } | null;
	previa: Previa | null;
	aviso: string;
	orden: string[];
	/** Con cuánto entró: para contar al final lo que practicó. */
	entro: Practica;
	fin: Pelea['fin'];
}
interface Escena3d {
	abrir(c: unknown, p: Pelea, aviso: (a: Record<string, unknown>) => void): void;
	cerrar(): void;
	marcar(m: Record<string, Punto[]>): void;
	marcarDedo(ruta: Punto[], dedo: Punto[]): void;
	contar(s: unknown[], fin: () => void): void;
	contando: boolean;
}
export interface OpcionesCombate {
	campo: ReturnType<typeof crearCampo>;
	escena: Escena3d;
	almacen: Pick<Almacen, 'getItem' | 'setItem'> | null;
	pantalla: (x: number, y: number, alto: number) => { x: number; y: number };
	alComer: () => void;
	alGanar: () => void;
	alCerrar: (yo: Punto, piedra: Punto) => void;
}
const CLAVE = 'aevora.practica';
const TODAS = HABILIDADES.map((h) => h.id);

export function crearCombate(o: OpcionesCombate) {
	const oyentes = new Set<(v: Vista | null) => void>();
	let v: Vista | null = null;
	let serie = 0;
	let practica: Practica = { ataque: 0, aguante: 0 };
	let orden = [...TODAS];
	try {
		const g = JSON.parse(o.almacen?.getItem(CLAVE) ?? '{}');
		const bien = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
		if (bien(g.ataque) && bien(g.aguante)) practica = { ataque: g.ataque, aguante: g.aguante };
		if (Array.isArray(g.orden) && g.orden.length === TODAS.length && TODAS.every((h) => g.orden.includes(h))) orden = g.orden;
	} catch {
		/* se empieza de cero */
	}
	const guardar = () => {
		try {
			o.almacen?.setItem(CLAVE, JSON.stringify({ v: 1, ...practica, orden }));
		} catch {
			/* sin guardar */
		}
	};
	const cambiar = (q: Partial<Vista>) => {
		if (!v) return;
		v = { ...v, ...q };
		for (const f of oyentes) f(v);
	};
	const c = o.campo;

	/** Pinta las casillas según lo que se está decidiendo. */
	function marcar() {
		if (!v) return;
		const { p, hab } = v;
		const yo = ser(p, 'yo');
		const m: Record<string, Punto[]> = {};
		if (p.intento && !p.fin) m.peligro = p.intento.tipo === 'rodar' ? p.intento.linea : c.casillas.filter(([x]) => p.intento!.piezas.includes(c.franja(x)));
		if (!v.ocupada && !p.fin && p.de === 'yo') {
			if (hab) {
				const h = habilidad(hab);
				const q = c.casillas.filter((k) => alcanza(c, p, yo, h, k));
				m.alcance = [...q];
				m.blanco = q.filter(([x, y]) => ocupa(p, x, y)?.bando === 1);
			} else m.mover = [...alcance(c, p, yo, p.pasos).values()].filter((k) => k.costo).map((k) => [k.x, k.y] as Punto);
		}
		o.escena.marcar(m);
	}
	function calcularPrevia(): Previa | null {
		if (!v?.hab || v.ocupada) return null;
		const yo = ser(v.p, 'yo');
		const h = habilidad(v.hab);
		const r = v.p.seres.find((s) => s.bando === 1 && s.vida > 0 && alcanza(c, v!.p, yo, h, [s.x, s.y]));
		if (!r) return null;
		const q = previa(c, v.p, yo, r, h);
		const s = o.pantalla(r.x + 0.5, r.y + 0.5, 2.2);
		return { x: s.x, y: s.y, daño: q.daño, pega: q.pega, aguanta: q.aguanta, altura: q.altura, hab: h.nombre };
	}
	function aviso(a: Record<string, unknown>) {
		if (!v) return;
		if (a.letrero) cambiar({ letrero: { texto: String(a.letrero), de: String(a.de), n: ++serie } });
		else if (a.vida) cambiar({ vidas: { ...v.vidas, [String(a.vida)]: Number(a.queda) } });
		else if (a.cura) cambiar({ vidas: { ...v.vidas, yo: ser(v.p, 'yo').vida }, mana: ser(v.p, 'yo').mana });
		else if (a.practica) {
			practica = { ...v.p.practica };
			guardar();
		} else if (a.texto) {
			const s = o.pantalla(Number(a.x), Number(a.y), Number(a.h));
			const n = ++serie;
			cambiar({ flotantes: [...v.flotantes.slice(-7), { n, x: s.x, y: s.y, texto: String(a.texto), clase: String(a.clase) }] });
			setTimeout(() => v && cambiar({ flotantes: v.flotantes.filter((f) => f.n !== n) }), 1300);
		}
	}
	function dar(q: Orden): boolean {
		if (!v || v.ocupada || v.p.fin) return false;
		despertar();
		const pan = v.p.pan;
		const r = ordenar(c, v.p, q);
		if (!r.sucesos.length) return false;
		if (r.p.pan < pan) o.alComer();
		if (r.p.fin === 'gana') o.alGanar();
		practica = { ...r.p.practica };
		guardar();
		const nuevo = r.p.turno !== v.p.turno;
		cambiar({ p: r.p, hab: null, previa: null, ocupada: true, mana: ser(r.p, 'yo').mana, aviso: '', ...(nuevo ? { segundos: SEGUNDOS } : {}) });
		marcar();
		o.escena.contar(r.sucesos, () => {
			if (!v) return;
			cambiar({ ocupada: false, fin: v.p.fin, vidas: Object.fromEntries(v.p.seres.map((s) => [s.id, s.vida])) });
			if (v.p.fin === 'retirada') return api.cerrar();
			marcar();
		});
		return true;
	}

	const api = {
		get vista() {
			return v;
		},
		get practica() {
			return practica;
		},
		subscribe(f: (v: Vista | null) => void) {
			oyentes.add(f);
			f(v);
			return () => oyentes.delete(f);
		},
		abrir(q: { yo: Punto; piedra: Punto; pan: number; victorias: number }) {
			despertar();
			const p = empezar({ ...q, practica });
			v = {
				p, vidas: Object.fromEntries(p.seres.map((s) => [s.id, s.vida])), mana: ser(p, 'yo').mana, hab: null, ocupada: true, segundos: SEGUNDOS, flotantes: [],
				letrero: null, previa: null, aviso: '', orden, entro: { ...practica }, fin: null
			};
			o.escena.abrir(c, p, aviso);
			cambiar({});
			o.escena.contar([{ t: 'turno', de: 'yo', turno: 1 }], () => {
				cambiar({ ocupada: false });
				marcar();
			});
		},
		cerrar() {
			if (!v) return;
			const [a, b] = [ser(v.p, 'yo'), ser(v.p, 'piedra')];
			o.escena.cerrar();
			v = null;
			for (const f of oyentes) f(null);
			o.alCerrar([a.x, a.y], [b.x, b.y]);
		},
		/** Un botón de habilidad: la primera vez apunta, la segunda pega. */
		elegir(id: string | null) {
			if (!v || v.ocupada || v.p.fin) return;
			despertar();
			if (id && !lista(v.p, habilidad(id))) return;
			if (id && id === v.hab && v.previa) {
				const r = ser(v.p, 'piedra');
				dar({ t: 'usar', hab: id, en: [r.x, r.y] });
				return;
			}
			sonar('toque');
			cambiar({ hab: id === v.hab ? null : id, aviso: '' });
			const q = calcularPrevia();
			cambiar({ previa: q, aviso: v.hab && !q ? 'Desde aquí no llega. Muévete y vuelve a apuntar.' : '' });
			marcar();
		},
		/** Un toque en el campo. Devuelve true si se tocó al rival sin nada que hacerle (para ver su ficha). */
		tocar(x: number, y: number): boolean {
			if (!v || v.ocupada || v.p.fin) return false;
			const yo = ser(v.p, 'yo');
			const r = ocupa(v.p, x, y);
			if (r?.bando === 1) {
				if (v.hab && alcanza(c, v.p, yo, habilidad(v.hab), [x, y])) dar({ t: 'usar', hab: v.hab, en: [x, y] });
				else {
					// Sin nada elegido se apunta con lo primero que llegue, en tu orden.
					const h = v.p.accion ? v.orden.map(habilidad).find((q) => lista(v!.p, q) && alcanza(c, v!.p, yo, q, [x, y])) : undefined;
					if (h) api.elegir(h.id);
					else if (v.p.accion) cambiar({ aviso: 'Desde aquí no le llegas. Acércate un poco.' });
					else return true;
				}
				return false;
			}
			if (v.hab) api.elegir(null);
			else if (v.aviso) cambiar({ aviso: '' });
			dar({ t: 'mover', a: [x, y] });
			return false;
		},
		/** Con ratón: el camino hasta la casilla que se señala. */
		senalar(x: number, y: number) {
			if (!v || v.ocupada || v.p.fin || v.hab) return o.escena.marcarDedo([], []);
			const a = alcance(c, v.p, ser(v.p, 'yo'), v.p.pasos);
			const l = camino(a, x, y);
			o.escena.marcarDedo(l.slice(1, -1), l.length > 1 ? [l.at(-1)!] : []);
		},
		paso(dx: number, dy: number) {
			if (!v) return;
			const yo = ser(v.p, 'yo');
			if (v.hab) api.elegir(null);
			dar({ t: 'mover', a: [yo.x + dx, yo.y + dy] });
		},
		ordenar: dar,
		/** Cambia de sitio una habilidad en la barra. */
		mover(id: string, d: number) {
			const i = orden.indexOf(id);
			const j = i + d;
			if (i < 0 || j < 0 || j >= orden.length) return;
			orden = [...orden];
			[orden[i], orden[j]] = [orden[j], orden[i]];
			guardar();
			cambiar({ orden });
		},
		/** Cada cuadro: el reloj del turno y dónde va la previsualización. */
		cuadro(dt: number) {
			if (!v || v.p.fin) return;
			if (v.previa) {
				const q = calcularPrevia();
				if (q && (Math.abs(q.x - v.previa.x) > 1 || Math.abs(q.y - v.previa.y) > 1)) cambiar({ previa: q });
			}
			if (v.ocupada || v.p.de !== 'yo') return;
			const antes = v.segundos;
			const ahora = Math.max(0, antes - dt);
			v.segundos = ahora;
			if (Math.ceil(ahora) !== Math.ceil(antes)) {
				if (ahora < 10) sonar('reloj');
				cambiar({ segundos: ahora });
			}
			if (ahora === 0) dar({ t: 'terminar' });
		},
		aguanta,
		PASOS
	};
	return api;
}
export type Combate = ReturnType<typeof crearCombate>;
