// La sesión jugable: une la partida, el guardado y la interacción por proximidad con el caminante.
// Sin DOM: la interfaz (Svelte, cargada después) se suscribe a `estado` y llama a estas funciones.
//
// Interacción por proximidad: una acción solo aparece con el personaje quieto sobre la casilla del
// ancla. Nunca por un destino futuro ni a través de paredes, y cambiar de destino la quita (el
// personaje deja de estar quieto). Mientras hay un panel abierto no se aceptan órdenes de caminar.
import type { Casilla, Mapa } from '../nucleo/mapa';
import type { Caminante } from '../nucleo/movimiento';
import { actuar as aplicar, esLugar, faseRival, opciones, registrarMagia, type LugarId, type Partida } from '../nucleo/partida';
import { probar, type Ensayo } from '../nucleo/folio';
import { AVISO_TEMPORAL, cargar, guardar, type Almacen } from '../nucleo/guardado';

export type Panel = 'diario' | 'folio' | 'duelo';

/** Las cuatro sugerencias de «Cerca de aquí» (ancla de destino). */
export const CERCA: readonly { texto: string; ancla: LugarId }[] = [
	{ texto: 'Oigo golpes', ancla: 'nela' },
	{ texto: 'Probar el horno', ancla: 'horno' },
	{ texto: 'Descifrar un folio', ancla: 'mesa_molino' },
	{ texto: 'Entrenar', ancla: 'arco_pueblo' }
];

export interface Estado {
	partida: Partida;
	/** Ancla donde está quieto el personaje (solo en el arco), o null. */
	ancla: LugarId | null;
	/** Acciones disponibles en esa ancla (más «Abrir folio» en la mesa del molino). */
	acciones: string[];
	panel: Panel | null;
	/** Última respuesta del mundo a una acción. */
	anuncio: string;
	/** De qué ancla es el anuncio (se borra al irse). */
	anuncioDe: LugarId | null;
	aviso: string | null;
	temporal: boolean;
	formulas: string[];
	/** Mostrar la tarjeta «Cerca de aquí». */
	cerca: boolean;
	/** Último ensayo del folio (para su dibujo). */
	ensayo: Ensayo | null;
	/** Cambia cada vez que se pide una acción: la interfaz lo usa para anunciar aunque el texto se repita. */
	turno: number;
}

type Oyente = (e: Estado) => void;

export interface OpcionesSesion {
	mapa: Mapa;
	inicio: Casilla;
	almacen: Almacen | null;
	/** Cómo pedir caminar (el mismo camino que un toque). */
	caminar: (c: Casilla) => void;
}

export function crearSesion(o: OpcionesSesion) {
	const leido = cargar(o.almacen, o.mapa, o.inicio);
	let ultimaCasilla: Casilla = leido.casilla;
	let quieto = true;
	const oyentes = new Set<Oyente>();
	let e: Estado = {
		partida: leido.partida,
		ancla: null,
		acciones: [],
		panel: leido.partida.combate ? 'duelo' : null,
		anuncio: '',
		anuncioDe: null,
		aviso: leido.aviso,
		temporal: leido.temporal,
		formulas: leido.formulas,
		cerca: leido.nueva,
		ensayo: null,
		turno: 0
	};

	const cambiar = (parcial: Partial<Estado>) => {
		e = { ...e, ...parcial };
		for (const f of oyentes) f(e);
	};

	const persistir = () => {
		if (e.temporal) return;
		if (!guardar(o.almacen, { partida: e.partida, casilla: ultimaCasilla, formulas: e.formulas })) cambiar({ temporal: true, aviso: AVISO_TEMPORAL });
	};

	const accionesEn = (p: Partida, l: LugarId | null): string[] => {
		if (!l) return [];
		const a = opciones(p, l);
		return l === 'mesa_molino' && !p.combate ? [...a, 'Abrir folio'] : a;
	};

	const anclaEn = (c: Casilla): LugarId | null => {
		for (const a of o.mapa.anclas) if (esLugar(a.id) && o.mapa.enAncla(a, c[0], c[1])) return a.id;
		return null;
	};

	return {
		/** Dónde aparece quien juega (la última parada guardada, validada con el mapa). */
		casillaInicial: leido.casilla,
		get estado() {
			return e;
		},
		/** Contrato de store de Svelte. */
		subscribe(f: Oyente) {
			oyentes.add(f);
			f(e);
			return () => oyentes.delete(f);
		},
		/** ¿Se aceptan órdenes de caminar? No con un panel abierto. */
		puedeCaminar: () => e.panel === null,

		/** Cada cuadro: detecta paradas (y guarda) y si el personaje está quieto sobre un ancla. */
		cuadro(c: Caminante, enArco: boolean) {
			const ahoraQuieto = c.estado === 'reposo';
			const casilla = c.casilla;
			if (enArco && ahoraQuieto && (!quieto || casilla[0] !== ultimaCasilla[0] || casilla[1] !== ultimaCasilla[1])) {
				ultimaCasilla = casilla;
				persistir();
			}
			quieto = ahoraQuieto;
			const ancla = enArco && ahoraQuieto ? anclaEn(casilla) : null;
			if (ancla !== e.ancla) {
				const sigue = ancla && ancla === e.anuncioDe;
				cambiar({ ancla, acciones: accionesEn(e.partida, ancla), anuncio: sigue ? e.anuncio : '', anuncioDe: sigue ? e.anuncioDe : null });
			}
		},

		/** Aplica una acción en el ancla donde está quieto (o en el sendero, si hay duelo en curso). */
		actuar(accion: string) {
			const l: LugarId | null = e.partida.combate ? 'arco_pueblo' : e.ancla;
			if (!l) return;
			if (accion === 'Abrir folio') {
				if (l === 'mesa_molino') cambiar({ panel: 'folio' });
				return;
			}
			const r = aplicar(e.partida, l, accion);
			const panel: Panel | null = r.p.combate ? 'duelo' : e.panel === 'duelo' ? 'duelo' : e.panel;
			cambiar({ partida: r.p, acciones: accionesEn(r.p, e.ancla), anuncio: r.texto, anuncioDe: e.ancla, panel, turno: e.turno + 1 });
			persistir();
		},

		/** Lanza una fórmula en el folio. Solo la rueda la anota como aprendida. */
		ensayar(sel: readonly string[]) {
			if (e.panel !== 'folio') return null;
			const r = probar(e.formulas, sel);
			const partida = r.efecto === 'rueda' ? registrarMagia(e.partida, 'mesa_molino', r.formula) : e.partida;
			cambiar({ partida, formulas: r.historial, ensayo: r, turno: e.turno + 1 });
			persistir();
			return r;
		},

		/** Cambia la partida desde fuera (la pelea en 3D: pan comido, victorias) y la guarda. */
		anotar(f: (p: Partida) => void) {
			const partida = structuredClone(e.partida);
			f(partida);
			cambiar({ partida, acciones: accionesEn(partida, e.ancla) });
			persistir();
		},

		abrir(panel: Panel) {
			if (panel === 'folio' && e.ancla !== 'mesa_molino') return;
			if (e.partida.combate) return;
			cambiar({ panel, cerca: false });
		},
		/** Cierra el panel. Un duelo en curso solo se deja con «Retirarse». */
		cerrar() {
			if (e.panel === 'duelo' && e.partida.combate) return;
			cambiar({ panel: null, ensayo: e.panel === 'folio' ? null : e.ensayo });
		},
		mostrarCerca(v: boolean) {
			cambiar({ cerca: v });
		},
		/** «Cerca de aquí»: caminar hasta el ancla (orienta y camina, no abre nada). */
		irA(ancla: LugarId) {
			if (!this.puedeCaminar()) return;
			cambiar({ cerca: false });
			o.caminar(o.mapa.ancla(ancla).tile);
		},
		descartarAviso() {
			cambiar({ aviso: null });
		},
		/** Para el dibujo del sendero. */
		faseRival: () => faseRival(e.partida)
	};
}

export type Sesion = ReturnType<typeof crearSesion>;
