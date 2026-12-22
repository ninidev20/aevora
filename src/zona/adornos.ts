// Adornos de la plaza de Arais: todo lo que se dibuja y no cambia el movimiento. Los props que sí
// lo cambian (casa, forja, fuente, árboles del campo...) son los de ZONA.props y su bloqueo está en
// `paso`; aquí solo cambia cómo se ven. Nada de esta lista intercepta toques ni bloquea casillas.
import { PLANO, PROPS, type Prop } from './zona';

/** Una pieza dibujada en (x, y) del juego (centro de casilla = entero + 0,5) con ancho en px. */
export interface Adorno {
	id: string;
	x: number;
	y: number;
	/** Ancho en px del juego con zoom 1. */
	ancho: number;
	/** Ancla [u, v]; si falta, la de la pieza. */
	ancla?: [number, number];
	voltea?: boolean;
}

/** Altura visual de un punto de adorno: la plaza arriba, el prado abajo y la ladera entre ambos. */
export const alturaAdorno = (x: number) => Math.max(0, Math.min(1, (14.5 - x) / 4));

const enJuego = ([id, x, y, ancho]: [string, number, number, number]): Adorno => ({ id, x: x + 0.5, y: y + 0.5, ancho });

/** Suelo de la plaza: parches grandes cada dos casillas, recortados al borde de la plaza. */
export const SUELO: readonly Adorno[] = PLANO.suelo.map(([id, x, y, ancho, voltea]) => ({ id, x: x + 0.5, y: y + 0.5, ancho, voltea }));
/** Hojas y pétalos sueltos sobre el suelo. */
export const DETALLES_SUELO: readonly Adorno[] = PLANO.detalles.map(enJuego);
/** Taludes y orillas de los bordes (fuera del tablero o en la banda bloqueada de la ladera). */
export const BORDES: readonly Adorno[] = PLANO.bordes.map(enJuego);
/** Arbustos, macetas y árboles de borde que se ordenan con el personaje, sin bloquear. */
export const GRUPOS: readonly Adorno[] = PLANO.grupos.map(enJuego);
/** Bosque de fondo, fuera del mapa: [id, u, v, ancho] en px proyectados desde (0, 0). */
export const FONDO = PLANO.fondo;

/** Los props que cambian el movimiento, con la escala de la plaza nueva cuando la tiene. */
export function propsPlazaNueva(): Adorno[] {
	const escala = PLANO.escala;
	const nuevos: Adorno[] = PLANO.conservar.map(([id, x, y]) => {
		const [ancho, u, v] = escala[id];
		return { id, x: x + 0.5, y: y + 0.5, ancho, ancla: [u, v] };
	});
	// El campo y el claro se conservan como estaban (x ≥ 14); los muros y rocas de x = 12 pasan a
	// ser bordes; los props de la plaza (x < 11) son los de `conservar` (el cerezo sale del tablero).
	const campo = PROPS.filter((p: Prop) => p.x >= 14).map((p) => ({ id: p.id, x: p.x + 0.5, y: p.y + 0.5, ancho: 0 }));
	return [...nuevos, ...campo];
}

/** Escalera y puente con su ancho de la plaza nueva. */
export const anchoNuevo = (id: string): number | undefined => PLANO.escala[id]?.[0];

/** Sombras de contacto en las fachadas y bajo las copas (casillas de la plaza). */
export const MANCHAS: readonly [number, number][] = [
	[1, 2], [2, 2], [3, 2], [6, 2], [8, 2], [9, 2], [1, 6], [1, 14], [7, 15], [1, 11], [4, 16], [10, 12], [10, 1]
];

/** Piezas del suelo de la plaza (van en la primera tanda si se ven). */
export const PIEZAS_SUELO = new Set(['sol', 'sombra-oeste', 'sombra-este', 'sombra-copa', 'losa', 'prado']);
