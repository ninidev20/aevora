// Vista de prueba de la base B en la plaza del pueblo del molino (losas de x 35-45, y 84-91, con
// una casa de 2 × 2 en x 40-41, y 86-87). Cinco personajes más esperan quietos alrededor de esa
// casa para revisar oclusión, escala y orden por los pies; con quien juega son seis. Se puede
// tocar a cualquiera para manejarlo.
import type { Casilla, Mapa } from '../nucleo/mapa';
import { Caminante } from '../nucleo/movimiento';
import type { Mira } from './avatar';

export interface Puesto {
	casilla: Casilla;
	mira: Mira;
}

export const PUESTOS_PLAZA: readonly Puesto[] = [
	{ casilla: [40, 85], mira: 1 }, // detrás de la casa: la casa lo tapa
	{ casilla: [41, 88], mira: -1 }, // delante de la casa
	{ casilla: [37, 89], mira: 1 },
	{ casilla: [43, 90], mira: -1 },
	{ casilla: [36, 86], mira: 1 }
];

export function poblarPlaza(mapa: Mapa): { caminante: Caminante; mira: Mira }[] {
	return PUESTOS_PLAZA.map((p) => {
		if (mapa.bloqueada(p.casilla[0], p.casilla[1])) throw new Error(`Puesto bloqueado: ${p.casilla}`);
		return { caminante: new Caminante(mapa, p.casilla), mira: p.mira };
	});
}
