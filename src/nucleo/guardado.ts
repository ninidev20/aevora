// Guardado local de la partida: una sola entrada versionada en el almacenamiento del navegador
// con la casilla (validada contra el mapa), el estado de la partida, las fórmulas ensayadas en el
// folio y la fecha. Se escribe tras cada acción y cada parada, nunca en cada cuadro.
// Si el almacenamiento no está disponible, la partida sigue en memoria y se avisa.
// No toca otras entradas: si encuentra datos que no entiende, los copia aparte antes de escribir.
import type { Casilla, Mapa } from './mapa';
import { esFormula } from './folio';
import { MUNDO_ESCALA } from './escala';
import { nueva, validar, type Partida } from './partida';

export const CLAVE = 'aevora.partida';
export const FORMATO = 'aevora.partida';
export const VERSION = 1;

export interface Almacen {
	getItem(clave: string): string | null;
	setItem(clave: string, valor: string): void;
}

export interface Guardado {
	partida: Partida;
	casilla: Casilla;
	formulas: string[];
	/** No había partida guardada (o no se pudo leer). */
	nueva: boolean;
	/** Algo que contar a quien juega (modo temporal, datos que no se pudieron leer). */
	aviso: string | null;
	/** El almacenamiento falló: la partida vive solo en memoria. */
	temporal: boolean;
}

export const AVISO_TEMPORAL = 'Este navegador no deja guardar: la partida sigue, pero se perderá al cerrar.';

export function casillaValida(mapa: Mapa, c: unknown): c is Casilla {
	return Array.isArray(c) && c.length === 2 && c.every((n) => Number.isSafeInteger(n)) && mapa.dentro(c[0], c[1]) && !mapa.bloqueada(c[0], c[1]);
}

export function cargar(almacen: Almacen | null, mapa: Mapa, inicio: Casilla): Guardado {
	const base: Guardado = { partida: nueva(), casilla: inicio, formulas: [], nueva: true, aviso: null, temporal: false };
	if (!almacen) return { ...base, aviso: AVISO_TEMPORAL, temporal: true };
	let crudo: string | null;
	try {
		crudo = almacen.getItem(CLAVE);
	} catch {
		return { ...base, aviso: AVISO_TEMPORAL, temporal: true };
	}
	if (crudo === null) return base;
	let x: Record<string, unknown> | null = null;
	try {
		const v = JSON.parse(crudo);
		if (v && typeof v === 'object') x = v;
	} catch {
		/* se respalda abajo */
	}
	if (!x || x.formato !== FORMATO || x.v !== VERSION) {
		// Versión desconocida o datos rotos: se guardan aparte, tal cual, antes de empezar de nuevo.
		const ok = respaldar(almacen, crudo);
		return { ...base, aviso: ok ? 'No pude leer la partida anterior: la guardé aparte y empiezas de nuevo.' : 'No pude leer la partida anterior: empiezas de nuevo.' };
	}
	const partida = validar(x.partida);
	const formulas = Array.isArray(x.formulas) ? [...new Set(x.formulas.filter(esFormula))] : [];
	// Una posición guardada con otra escala del mundo (o sin escala) no se usa: se vuelve al inicio
	// y se conserva todo lo demás de la partida.
	const mismaEscala = x.mundo === MUNDO_ESCALA;
	const casilla = mismaEscala && casillaValida(mapa, x.casilla) ? ([x.casilla[0], x.casilla[1]] as Casilla) : inicio;
	return { partida, casilla, formulas, nueva: false, aviso: null, temporal: false };
}

function respaldar(almacen: Almacen, crudo: string): boolean {
	try {
		const clave = `${CLAVE}.respaldo.${new Date().toISOString().slice(0, 19)}`;
		if (almacen.getItem(clave) === null) almacen.setItem(clave, crudo);
		return true;
	} catch {
		return false;
	}
}

/** Escribe la partida. Devuelve false si el almacenamiento no aceptó (lleno, bloqueado). */
export function guardar(almacen: Almacen | null, datos: { partida: Partida; casilla: Casilla; formulas: readonly string[] }, fecha = new Date()): boolean {
	if (!almacen) return false;
	try {
		almacen.setItem(
			CLAVE,
			JSON.stringify({ formato: FORMATO, v: VERSION, fecha: fecha.toISOString(), mundo: MUNDO_ESCALA, casilla: [datos.casilla[0], datos.casilla[1]], partida: datos.partida, formulas: datos.formulas })
		);
		return true;
	} catch {
		return false;
	}
}

/** El almacenamiento del navegador, o null si ni siquiera se deja leer. */
export function almacenDelNavegador(): Almacen | null {
	try {
		const a = globalThis.localStorage;
		return a ?? null;
	} catch {
		return null;
	}
}
