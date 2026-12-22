// Vista de prueba de la base B en la plaza del pueblo del molino (en el plano de Arais, losas de
// x 35-45, y 84-91, con el pozo de 2 × 2 en x 40-41, y 86-87). Cinco personajes más esperan quietos
// alrededor del pozo para revisar oclusión, escala y orden por los pies; con quien juega son seis.
// Se puede tocar a cualquiera para manejarlo. Las casillas son del plano y se llevan al mundo
// ampliado con escala.ts.
import type { Casilla, Mapa } from '../nucleo/mapa';
import { escalarCasilla } from '../nucleo/escala';
import { Caminante } from '../nucleo/movimiento';
import type { Mira } from './avatar';

export interface Puesto {
	casilla: Casilla;
	mira: Mira;
}

export const PUESTOS_PLAZA: readonly Puesto[] = [
	{ casilla: escalarCasilla([40, 85]), mira: 1 }, // detrás del pozo
	{ casilla: escalarCasilla([41, 88]), mira: -1 }, // delante del pozo
	{ casilla: escalarCasilla([37, 89]), mira: 1 },
	{ casilla: escalarCasilla([43, 90]), mira: -1 },
	{ casilla: escalarCasilla([36, 86]), mira: 1 }
];

export function poblarPlaza(mapa: Mapa): { caminante: Caminante; mira: Mira }[] {
	return PUESTOS_PLAZA.map((p) => {
		if (mapa.bloqueada(p.casilla[0], p.casilla[1])) throw new Error(`Puesto bloqueado: ${p.casilla}`);
		return { caminante: new Caminante(mapa, p.casilla), mira: p.mira };
	});
}
