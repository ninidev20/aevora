// Lo que main.ts usa de los módulos en JavaScript de la escena.
import type { Partida } from '../nucleo/partida';
import type { Caminante } from '../nucleo/movimiento';

interface Lugar { x: number; y: number; alto: number }
interface Vecino { id: string; x: number; y: number; espera: number; figura: unknown }
/** Con qué cuerpo sale alguien a pelear y desde dónde llega. */
export interface Figura { figura: unknown; cuerpo?: unknown; x: number; y: number; h: number }
export interface EscenaPueblo {
	vecinos: Vecino[];
	criaturaDe(id: string): Vecino;
	companero(i: number, traje: number): { figura: unknown };
	marcarPasos(l: (readonly [number, number])[]): void;
	pelea: {
		abrir(c: unknown, p: unknown, aviso: (a: Record<string, unknown>) => void, figuras: Record<string, Figura>): void;
		cerrar(): void;
		marcar(m: Record<string, unknown[]>): void;
		marcarDedo(ruta: unknown[], dedo: unknown[]): void;
		contar(s: unknown[], fin: () => void): void;
		reducir(r: boolean): void;
		mirar(s: unknown[]): void;
		escoger(c: readonly [number, number] | null): void;
		gastar(si: boolean): void;
		contando: boolean;
		camara: { foco: [number, number] | null };
		actores: Record<string, { x: number; y: number; h: number; alto: number; ido: boolean }>;
	};
	viajero: { figura: unknown; vestir(v: number): void };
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
