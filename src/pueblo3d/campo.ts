// El campo de la pelea, sacado del mismo mapa por el que se camina: lo que bloquea el paso es
// obstáculo y las peñas dan altura.
import type { Mapa } from '../nucleo/mapa';
import { franja, type Campo, type Punto } from '../nucleo/pelea';
import { CAMPO, enCampo, PENAS } from './trazado';

export function crearCampo(mapa: Mapa): Campo & { franja: (x: number) => number } {
	const nivel = (x: number, y: number) => {
		if (!enCampo(x, y)) return null;
		const pena = PENAS.find((p) => p[0] === x && p[1] === y);
		return pena ? pena[2] : mapa.bloqueada(x, y) ? null : 0;
	};
	const casillas: Punto[] = [];
	for (let y = CAMPO.y0; y <= CAMPO.y1; y++) for (let x = CAMPO.x0; x <= CAMPO.x1; x++) if (nivel(x, y) !== null) casillas.push([x, y]);
	const campo: Campo = { nivel, casillas, obstaculo: (x, y) => enCampo(x, y) && nivel(x, y) === null };
	return { ...campo, franja: (x) => franja(campo, x) };
}
