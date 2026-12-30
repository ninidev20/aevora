// Los campos de pelea, sacados del mismo mapa por el que se camina: lo que bloquea el paso es
// obstáculo y las peñas dan altura.
import type { Mapa } from '../nucleo/mapa';
import { franja, type Campo, type Punto } from '../nucleo/pelea';
import { SITIOS, type Sitio } from './trazado';

export interface CampoPuesto extends Campo {
	sitio: Sitio;
	franja(x: number): number;
	/** Alto del suelo y centro, para la escena y la cámara. */
	suelo: number;
	centro: Punto;
}
export function crearCampo(mapa: Mapa, sitio: Sitio = 'arco'): CampoPuesto {
	const { x0, y0, x1, y1, dentro, penas, suelo } = SITIOS[sitio];
	const nivel = (x: number, y: number) => {
		if (!dentro(x, y)) return null;
		const pena = penas.find((p) => p[0] === x && p[1] === y);
		return pena ? pena[2] : mapa.bloqueada(x, y) ? null : 0;
	};
	const casillas: Punto[] = [];
	for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (nivel(x, y) !== null) casillas.push([x, y]);
	const campo: Campo = { nivel, casillas, obstaculo: (x, y) => dentro(x, y) && nivel(x, y) === null };
	return { ...campo, sitio, suelo, centro: [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2], franja: (x) => franja(campo, x) };
}
