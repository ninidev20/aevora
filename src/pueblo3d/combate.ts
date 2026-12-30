// Lleva la pelea: pasa los toques y teclas a las reglas (../nucleo/pelea.ts), le da los sucesos a la
// escena para que los cuente y publica lo que la interfaz muestra. El reloj solo corre en tu turno,
// con la escena quieta y la página a la vista.
import {
	alcance, alcanza, aguanta, camino, empezar, enPie, flanco, FLANCO, habilidad, HABILIDADES, hacia, lejos, lista, ocupa, ordenar, PASOS, previa, quien, rivalDe, SEGUNDOS, ser, seVen,
	type Entrada, type Flanco, type Orden, type Pelea, type Practica, type Punto
} from '../nucleo/pelea';
import type { Almacen } from '../nucleo/guardado';
import type { CampoPuesto } from './campo';
import { despertar, sonar } from './sonido';

export interface Flotante { n: number; x: number; y: number; texto: string; clase: string }
/** Lo que le haría a un rival la habilidad elegida. */
export interface Previa { id: string; daño: number; pega: number; aguanta: number; flanco: Flanco; masque: number; mata: boolean }
export interface Vista {
	p: Pelea;
	/** Vida que se muestra: baja cuando el golpe llega, no cuando se decide. */
	vidas: Record<string, number>;
	manas: Record<string, number>;
	/** De quién se está contando el turno. */
	juega: string;
	hab: string | null;
	/** ¿Está la escena contando algo? Mientras tanto no se aceptan órdenes. */
	ocupada: boolean;
	segundos: number;
	flotantes: Flotante[];
	letrero: { texto: string; de: string; n: number } | null;
	/** Una por cada rival al que llega lo elegido, y a cuál le toca si confirmas. */
	previas: Previa[];
	blanco: string | null;
	/** Se está escogiendo hacia dónde quedar mirando, para terminar el turno. */
	girando: boolean;
	aviso: string;
	orden: string[];
	/** Con cuánto entró: para contar al final lo que practicó. */
	entro: Practica;
	fin: Pelea['fin'];
}
interface Escena3d {
	abrir(c: CampoPuesto, p: Pelea, aviso: (a: Record<string, unknown>) => void): void;
	cerrar(): void;
	marcar(m: Record<string, Punto[]>): void;
	marcarDedo(ruta: Punto[], dedo: Punto[]): void;
	contar(s: unknown[], fin: () => void): void;
	mirar(s: unknown[]): void;
	escoger(c: Punto | null): void;
	gastar(si: boolean): void;
	contando: boolean;
}
export interface OpcionesCombate {
	escena: Escena3d;
	almacen: Pick<Almacen, 'getItem' | 'setItem'> | null;
	pantalla: (x: number, y: number, alto: number) => { x: number; y: number };
	/** Dónde queda en pantalla lo que está encima de alguien. */
	sobre: (id: string) => { x: number; y: number } | null;
	alComer: () => void;
	alGanar: (c: CampoPuesto) => void;
	alCerrar: (p: Pelea, c: CampoPuesto) => void;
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
	let c: CampoPuesto;
	const conVida = (p: Pelea) => Object.fromEntries(p.seres.map((s) => [s.id, s.vida]));
	const conMana = (p: Pelea) => Object.fromEntries(p.seres.map((s) => [s.id, s.mana]));

	/** Pinta las casillas según lo que se está decidiendo. */
	function marcar() {
		if (!v) return;
		const { p, hab } = v;
		const yo = quien(p);
		const m: Record<string, Punto[]> = {};
		if (!p.fin) m.peligro = enPie(p, 1).flatMap(({ intento: t }) => (!t ? [] : t.tipo === 'rodar' ? t.linea : c.casillas.filter(([x]) => t.piezas.includes(c.franja(x)))));
		if (!v.ocupada && !p.fin && yo.bando === 0) {
			if (hab) {
				const h = habilidad(hab);
				const q = c.casillas.filter((k) => alcanza(c, p, yo, h, k));
				m.alcance = [...q];
				m.blanco = v.previas.map(({ id }) => ser(p, id)).map((s) => [s.x, s.y] as Punto);
				const b = v.blanco && ser(p, v.blanco);
				if (b) m.elegido = [[b.x, b.y]];
			} else if (!v.girando) {
				// Por dónde le duele más al rival más cercano: ámbar de lado, rojo por la espalda.
				const junto: Record<Flanco, Punto[]> = { frente: [], lado: [], espalda: [] };
				const r = rivalDe(p, yo);
				if (r)
					for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
						const k: Punto = [r.x + dx, r.y + dy];
						if (c.nivel(...k) !== null && !ocupa(p, ...k)) junto[flanco(r, { x: k[0], y: k[1] })].push(k);
					}
				m.flancoLado = junto.lado;
				m.flancoEspalda = junto.espalda;
				m.mover = [...alcance(c, p, yo, p.pasos).values()].filter((k) => k.costo).map((k) => [k.x, k.y] as Punto);
			}
		}
		o.escena.marcar(m);
		o.escena.escoger(v.girando && !v.ocupada ? [yo.x, yo.y] : null);
	}
	/** Lo que haría la habilidad elegida a cada rival que alcanza, y a cuál apunta: el que cae o el que más pierde. */
	function apuntar(hab: string | null, prefiere: string | null = null): Pick<Vista, 'hab' | 'previas' | 'blanco' | 'aviso'> {
		if (!v || !hab) return { hab: null, previas: [], blanco: null, aviso: '' };
		const [p, yo, h] = [v.p, quien(v.p), habilidad(hab)];
		const previas = enPie(p, 1).filter((s) => alcanza(c, p, yo, h, [s.x, s.y])).map((s): Previa => {
			const q = previa(c, p, yo, s, h);
			return { id: s.id, daño: q.daño, pega: q.pega, aguanta: q.aguanta, flanco: q.flanco, masque: FLANCO[q.flanco], mata: q.daño >= s.vida };
		});
		const blanco = previas.find((q) => q.id === prefiere) ?? [...previas].sort((m, n) => Number(n.mata) - Number(m.mata) || n.daño - m.daño)[0];
		const tapado = !previas.length && h.forma === 'tiro' && enPie(p, 1).some((s) => lejos(s, yo) >= h.min && lejos(s, yo) <= h.max && !seVen(c, [yo.x, yo.y], [s.x, s.y], p));
		return { hab, previas, blanco: blanco?.id ?? null, aviso: previas.length ? '' : tapado ? 'Algo lo tapa. Muévete hasta verlo.' : 'Desde aquí no llega. Muévete y vuelve a apuntar.' };
	}
	function aviso(a: Record<string, unknown>) {
		if (!v) return;
		if (a.turno) cambiar({ juega: String(a.turno) });
		else if (a.letrero) cambiar({ letrero: { texto: String(a.letrero), de: String(a.de), n: ++serie } });
		else if (a.vida) {
			const id = String(a.vida);
			cambiar({ vidas: { ...v.vidas, [id]: Number(a.queda) } });
			// Al pasar de la mitad se le notan los golpes.
			if (id === 'piedra' && Number(a.queda) * 2 <= ser(v.p, id).vidaMax && Number(a.queda) > 0) o.escena.gastar(true);
		}
		else if (a.cura) {
			const q = ser(v.p, String(a.cura));
			cambiar({ vidas: { ...v.vidas, [q.id]: v.vidas[q.id] + (a.que === 'vida' ? Number(a.cuanto) : 0) }, manas: { ...v.manas, [q.id]: q.mana } });
		}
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
		if (r.p.fin === 'gana') o.alGanar(c);
		practica = { ...r.p.practica };
		guardar();
		const nuevo = r.p.turno !== v.p.turno || r.p.de !== v.p.de;
		cambiar({ p: r.p, ...apuntar(null), girando: false, ocupada: true, manas: conMana(r.p), ...(nuevo ? { segundos: SEGUNDOS } : {}) });
		marcar();
		o.escena.contar(r.sucesos, () => {
			if (!v) return;
			cambiar({ ocupada: false, fin: v.p.fin, juega: v.p.de, vidas: conVida(v.p) });
			o.escena.mirar(v.p.seres);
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
		/** Entran quienes diga `grupo` (el primero eres tú, con tu práctica; los demás la comparten y no la guardan). */
		abrir(q: { campo: CampoPuesto; grupo: { id: string; nombre: string; en: Punto }[]; rivales: Entrada['rivales']; pan: number; victorias: number }) {
			despertar();
			c = q.campo;
			const p = empezar({ ...q, grupo: q.grupo.map((g) => ({ ...g, practica })) });
			v = {
				p, vidas: conVida(p), manas: conMana(p), juega: p.de, hab: null, ocupada: true, segundos: SEGUNDOS, flotantes: [],
				letrero: null, previas: [], blanco: null, girando: false, aviso: '', orden, entro: { ...practica }, fin: null
			};
			o.escena.abrir(c, p, aviso);
			cambiar({});
			o.escena.contar([{ t: 'llegar' }, { t: 'turno', de: 'yo', turno: 1 }], () => {
				cambiar({ ocupada: false });
				marcar();
			});
		},
		cerrar() {
			if (!v) return;
			const { p } = v;
			o.escena.cerrar();
			v = null;
			for (const f of oyentes) f(null);
			o.alCerrar(p, c);
		},
		/** Un botón de habilidad: la primera vez apunta, la segunda pega. */
		elegir(id: string | null) {
			if (!v || v.ocupada || v.p.fin) return;
			despertar();
			if (id && !lista(v.p, habilidad(id))) return;
			if (id && id === v.hab && v.blanco) return api.pegarle(v.blanco);
			sonar('toque');
			if (v.girando) cambiar({ girando: false });
			cambiar(apuntar(id === v.hab ? null : id));
			marcar();
		},
		pegarle(id: string) {
			if (!v?.hab) return;
			const r = ser(v.p, id);
			dar({ t: 'usar', hab: v.hab, en: [r.x, r.y] });
		},
		/** Apunta a otro de los que alcanza: a uno en particular, o al siguiente. */
		apuntarA(id?: string) {
			if (!v?.hab || v.ocupada || !v.previas.length) return;
			const i = v.previas.findIndex((q) => q.id === v!.blanco);
			sonar('toque');
			cambiar({ blanco: id ?? v.previas[(i + 1) % v.previas.length].id });
			marcar();
		},
		/** Un toque en el campo. Devuelve true si se tocó al rival sin nada que hacerle (para ver su ficha). */
		tocar(x: number, y: number): boolean {
			if (!v || v.ocupada || v.p.fin) return false;
			const yo = quien(v.p);
			if (v.girando) {
				// Vale tocar la flecha o cualquier casilla hacia ese lado; tocarte a ti lo deja.
				if (x === yo.x && y === yo.y) api.girar(false);
				else api.quedar(hacia(yo, { x, y }, yo.mira));
				return false;
			}
			const r = ocupa(v.p, x, y);
			if (r?.bando === 1) {
				// Apunta y confirma: el primer toque lo escoge y el segundo le pega.
				if (v.hab && v.blanco === r.id) api.pegarle(r.id);
				else if (v.hab && v.previas.some((q) => q.id === r.id)) api.apuntarA(r.id);
				else {
					// Sin nada elegido se apunta con lo primero que llegue, en tu orden.
					const h = v.p.accion ? v.orden.map(habilidad).find((q) => lista(v!.p, q) && alcanza(c, v!.p, yo, q, [x, y])) : undefined;
					if (h) {
						if (v.hab !== h.id) api.elegir(h.id);
						api.apuntarA(r.id);
					}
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
			if (!v || v.ocupada || v.p.fin || v.hab || v.girando) return o.escena.marcarDedo([], []);
			const a = alcance(c, v.p, quien(v.p), v.p.pasos);
			const l = camino(a, x, y);
			o.escena.marcarDedo(l.slice(1, -1), l.length > 1 ? [l.at(-1)!] : []);
		},
		paso(dx: number, dy: number) {
			if (!v) return;
			if (v.girando) return void api.quedar([dx, dy]);
			const yo = quien(v.p);
			if (v.hab) api.elegir(null);
			dar({ t: 'mover', a: [yo.x + dx, yo.y + dy] });
		},
		ordenar: dar,
		/** Terminar el turno pregunta primero hacia dónde quedas mirando. */
		girar(si = true) {
			if (!v || v.ocupada || v.p.fin) return;
			despertar();
			sonar('toque');
			cambiar({ girando: si, ...apuntar(null) });
			marcar();
		},
		/** Con esa mirada se cierra el turno; sin dirección, de frente al rival más cercano. */
		quedar(m: Punto | null) {
			if (!v) return;
			const yo = quien(v.p);
			dar({ t: 'terminar', hacia: m ?? hacia(yo, rivalDe(v.p, yo) ?? yo, yo.mira) });
		},
		sobre: o.sobre,
		/** El rival en pie más cercano a quien juega. */
		cercano: () => (v ? (rivalDe(v.p, quien(v.p))?.id ?? null) : null),
		/** Hacia dónde apunta en la pantalla cada una de las cuatro direcciones, en grados. */
		rumbos() {
			if (!v) return [];
			const yo = quien(v.p);
			const q = o.pantalla(yo.x + 0.5, yo.y + 0.5, 0);
			return ([[0, -1], [1, 0], [0, 1], [-1, 0]] as Punto[]).map((m) => {
				// El suelo plano: las cuatro direcciones giran con la cámara, no con el terreno.
				const r = { x: q.x + m[0] * Math.cos(0.59) + m[1] * -Math.sin(0.59), y: q.y + (m[0] * Math.sin(0.59) + m[1] * Math.cos(0.59)) * 0.588 };
				return { m, grados: (Math.atan2(r.y - q.y, r.x - q.x) * 180) / Math.PI };
			});
		},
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
		/** Cada cuadro: corre el reloj del turno. */
		cuadro(dt: number) {
			if (!v || v.p.fin) return;
			if (v.ocupada) return;
			const antes = v.segundos;
			const ahora = Math.max(0, antes - dt);
			v.segundos = ahora;
			if (Math.ceil(ahora) !== Math.ceil(antes)) {
				if (ahora < 10) sonar('reloj');
				cambiar({ segundos: ahora });
			}
			if (ahora === 0) api.quedar(null);
		},
		aguanta,
		PASOS
	};
	return api;
}
export type Combate = ReturnType<typeof crearCombate>;
