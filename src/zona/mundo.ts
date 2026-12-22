// La zona «De la fuente al claro» como mundo del juego: lo que main.ts necesita para caminar en
// ella con los mismos controles y la misma cámara que en el arco. Se carga aparte (import
// dinámico), así que no pesa en la primera carga del arco.
import type { Casilla } from '../nucleo/mapa';
import { Caminante } from '../nucleo/movimiento';
import type { Camara } from '../juego/iso';
import { alzaDe, cargarPiezas, casillaEnPantalla, dibujarZona, medidas, ordenDeCarga, type EscenaZona } from './dibujo-zona';
import { crearMapa, destinoPara, INICIO, LUGARES_ZONA, terreno } from './zona';
export { INICIO };

export const mapa = crearMapa();
export const principal = new Caminante(mapa, INICIO);
export const lugares = LUGARES_ZONA;
export { alzaDe, casillaEnPantalla, destinoPara, dibujarZona, medidas, type EscenaZona };

const MINI: Record<string, string> = { '+': '#d9bf96', '.': '#8fb35c', '~': '#3f9aa8', '=': '#94704a', e: '#a99a72' };
export const colorMini = (x: number, y: number) => (mapa.esHuella(x, y) && terreno(x, y) !== 'e' ? '#9b6b4f' : (MINI[terreno(x, y)] ?? '#8fb35c'));

/** Pide primero lo que se ve desde donde está quien juega; el campo, después. */
export function cargar(carpeta: string, cam: Camara, desde: Casilla, plaza: 'nueva' | 'anterior', alPrimeraTanda: () => void): Promise<void> {
	const { orden, vista } = ordenDeCarga(desde, cam.ancho, cam.alto, cam.zoom, plaza);
	return cargarPiezas(carpeta, orden, vista, alPrimeraTanda);
}
