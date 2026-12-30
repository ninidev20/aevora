// Lo que main.ts usa de los módulos en JavaScript de la escena.
import type { Partida } from '../nucleo/partida';
import type { Caminante } from '../nucleo/movimiento';

interface Lugar { x: number; y: number; alto: number }
export interface EscenaPueblo {
	vecinos: { id: string; x: number; y: number }[];
	viajero: { vestir(v: number): void };
	medir(ancho: number, alto: number, mitad: number): void;
	iluminar(ocaso: boolean): void;
	mirar(x: number, y: number, alto: number): void;
	readonly listos: boolean;
	empezar(ms: number): void;
	seguir(ms: number): void;
	tocar(nx: number, ny: number): { x: number; y: number };
	enPantalla(x: number, y: number, h?: number): { x: number; y: number };
	cuadro(dt: number, yo: Caminante, partida: Partida, lugares: Lugar[]): void;
	medida: { llamadas: number; triangulos: number };
}
export function crearEscena(lienzo: HTMLCanvasElement, mundo: unknown): EscenaPueblo;
