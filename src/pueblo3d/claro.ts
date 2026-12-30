// «De la fuente al claro», replanteada para 3D al este del barrio alto. El agua de la fuente cruza
// la plaza, cae por el borde y el arroyo guía hasta el claro de las runas. Trazado: propuesta de
// Klarihel a partir de la zona de Arais (plaza alta, forja, escalera, arroyo, puente y claro).
import { aTramo, ruido, TERRAZA } from './base';

/** El paso entre el pueblo y esta zona, bajo el arco de glicinas. */
export const PASO = { x: 79.4, y: 14.4 };
export const FUENTE = { x: 90, y: 14 };
/** El claro de las runas: centro y radio donde se practica. */
export const CENTRO = { x: 122.5, y: 16.5, r: 6.2 };
/** Hasta dónde llega la zona por el sur (más allá, monte). */
export const FIN = 44;

const bordeEste = (y: number) => (y > 5 && y < 18 ? 98 : 98 + Math.round(1.7 * Math.sin(y / 2.6)));
const bordeSur = (x: number) => (x < 82 ? 21 : 22 + Math.round(1.3 * Math.sin(x / 3)));
export const nivelClaro = (x: number, y: number) => (y < bordeSur(x) && x < bordeEste(y) ? TERRAZA : 0);

/** El canal de piedra: de la fuente, por la plaza, hasta el borde. */
const enCanal = (x: number, y: number) => (x === 90 && y >= 8 && y <= 11) || (y === 8 && x >= 90 && x < 98);
/** El arroyo de abajo, de la caída a la poza. */
export const ARROYO: readonly [number, number][] = [[99.2, 8.5], [104.5, 7.6], [108.8, 10], [110, 16], [108, 21.5], [104, 26], [97.5, 30.5], [92, 33.5]];
export const SALTO = { x: 98, y: 8.5 };
export const POZA = { x: 91, y: 34 };
export const alArroyo = (x: number, y: number) => {
	let d = 99;
	for (let k = 1; k < ARROYO.length; k++) d = Math.min(d, aTramo(x, y, ...ARROYO[k - 1], ...ARROYO[k]));
	return d;
};
const agua = (x: number, y: number) => Math.min(alArroyo(x, y) - 1.15, Math.hypot(x - 100.2, y - 8.5) - 1.8, (Math.hypot((x - POZA.x) / 4.6, (y - POZA.y) / 3.1) - 1) * 3.1);

const SENDEROS = [
	[80, 14, 86, 14, 1.4],
	[104, 13.5, 106, 13.5, 1.6],
	[113, 13.5, 117, 15.4, 1.5],
	[105, 14.4, 104, 19, 1.1],
	[104, 19, 99.4, 24.6, 1.1],
	[99.4, 24.6, 95.4, 28, 1.1],
	[109, 25.5, 114.6, 28, 1.2],
	[121.6, 22, 118.6, 27.6, 1.2],
	[114.6, 28, 119, 31, 1.4],
	[119, 31, 120.4, 36, 1.2]
] as const;

export function sueloClaro(x: number, y: number): 'pasto' | 'tierra' | 'losa' | 'arena' | 'arroyo' | 'desague' {
	const cx = Math.floor(x);
	const cy = Math.floor(y);
	if (y > FIN + 4 || y < -20) return 'pasto';
	if (enCanal(cx, cy)) return 'desague';
	const d = nivelClaro(cx, cy) === 0 ? agua(cx + 0.5, cy + 0.5) : 9;
	if (d < 0) return 'arroyo';
	const m = (ruido(x * 1.3, y * 1.3, 7) - 0.5) * 0.5;
	if (((x - FUENTE.x) / 7) ** 2 + ((y - FUENTE.y) / 5.6) ** 2 < 1) return 'losa';
	if (x > 88 && x < 98 && Math.abs(y - 13.5) < 2.2) return 'losa';
	if (x > 90.6 && x < 95.4 && y > 6 && y < 8) return 'losa';
	const r = Math.hypot(x - CENTRO.x, y - CENTRO.y);
	// Un anillo de losas y ocho rayos gastados: el dibujo que une las runas.
	if (r < 1.7 || (r > 4.6 && r < 5.5)) return 'losa';
	if (r < 4.6 && Math.abs(Math.sin(Math.atan2(y - CENTRO.y, x - CENTRO.x) * 4 + 0.4)) * r < 1.1) return 'tierra';
	for (const [ax, ay, bx, by, a] of SENDEROS) if (aTramo(x, y, ax, ay, bx, by) < a + m) return 'tierra';
	if (d < 0.8 + m) return 'arena';
	return 'pasto';
}

/** Hasta dónde llega el monte. */
export function bosqueClaro(x: number, y: number, m: number): boolean {
	if (y > FIN || y < 1.8 + m || x > 132.4 - m) return true;
	if (x < 80.6 + m) return true;
	// Rincones tupidos que cierran la vista detrás de las casas y alrededor del claro.
	if (x < 84 && y > 21) return true;
	if (y > FIN - 3 - m) return true;
	return x > 110 && y < 5.4 + m;
}

const G = Math.PI / 2;
const T = Math.PI * 2;
export const PIEDRAS_RUNA: readonly { x: number; y: number; giro: number }[] = [0.09, 0.2, 0.36, 0.62, 0.74, 0.87, 0.98].map((k) => ({ x: CENTRO.x + Math.sin(k * T) * 7.4, y: CENTRO.y + Math.cos(k * T) * 7, giro: Math.sin(k * T) * 0.5 }));

type Dato = [id: string, x: number, y: number, giro?: number, s?: number, alto?: number];
export const COSAS_CLARO: readonly Dato[] = [
	// Plaza alta.
	['surtidor', FUENTE.x, FUENTE.y],
	['casa-azul', 85, 6.6],
	['forja', 93, 3.6],
	['yunque', 96, 6.4, 0.3],
	['barriles', 89.2, 4.6, 0, 0.9],
	['puesto', 86.4, 19.2, Math.PI * 0 + 0.12],
	['banco', 84.4, 11, 0.5],
	['banco', 93.4, 18, Math.PI],
	['farol-cristal', 84.6, 16.6],
	['farol-cristal', 95, 10.4],
	['farol-cristal', 95.4, 17],
	['farol-bandera', 81.8, 11.2],
	['macetas', 87.6, 9.4],
	['macetas', 96.4, 17.6, G],
	['cerezo', 83, 18.6, 1, 1.15],
	['cerezo', 95.4, 20.2, 3, 1],
	['otono', 81.8, 8.4, 2, 1],
	['roble', 88.8, 2.4, 2, 1.1],
	['carreta', 91, 19.4, 0.2],
	// Junto al arroyo.
	['farol', 105, 10.4],
	['farol', 113.4, 11.4],
	['cartel', 105.6, 16.2],
	['banco', 106.6, 18.6, G],
	['cerezo', 102.4, 17.4, 2, 1.1],
	['otono', 113.2, 7.4, 1, 1.05],
	['roble', 101.2, 3.6, 4, 1.1],
	['pino', 105.6, 3.4, 1, 1.05],
	['roca', 103, 10, 0.5],
	['roca', 112.4, 19.4, 2],
	// La poza, al pie del corte.
	['banco', 96.6, 26.6, -0.5],
	['farol-cristal', 93.8, 28.6],
	['cerezo', 86.6, 28.4, 1, 1.2],
	['roble', 85.6, 36.6, 2, 1.1],
	['roca', 97, 36, 1.2],
	['otono', 101.6, 33.4, 3, 1],
	// El claro de las runas.
	...PIEDRAS_RUNA.map((p): Dato => ['runa', p.x, p.y, p.giro]),
	['piedras', CENTRO.x - 2.6, CENTRO.y - 2.4, 0.4],
	['piedras', CENTRO.x + 2.6, CENTRO.y + 1.6, 1.4],
	['tocon', CENTRO.x + 2.4, CENTRO.y - 3.4],
	['banco', 114.8, 19.6, G - 0.3],
	['roble', 131, 12, 2, 1.2],
	['cerezo', 131, 21.6, 2, 1.1],
	['pino', 115.6, 8.6, 2, 1.1],
	// El campo de flores.
	['colmenas', 124.6, 29.6, -0.2],
	['colmenas', 128, 32.6, -0.3, 0.92],
	['cerezo', 113.6, 34.8, 2, 1.3],
	['banco', 116.4, 36.4, 0.5],
	['farol', 122.4, 33.6],
	['espantapajaros', 125.4, 36.4, -0.3],
	['tocon', 111.4, 31.8],
	['roca', 129.6, 27.6, 1]
];

export const RINCONES_CLARO: readonly { id: string; nombre: string; tile: [number, number] }[] = [
	{ id: 'fuente', nombre: 'Plaza de la fuente', tile: [87, 16] },
	{ id: 'forja', nombre: 'La forja', tile: [92, 6] },
	{ id: 'poza', nombre: 'La poza', tile: [96, 29] },
	{ id: 'runas', nombre: 'Claro de las runas', tile: [122, 16] },
	{ id: 'flores', nombre: 'Campo de flores', tile: [119, 33] }
];
/** Donde el campo florece tupido. */
export const enFlores = (x: number, y: number) => ((x - 120) / 9.5) ** 2 + ((y - 33.4) / 6) ** 2 < 1;

// --- Practicar pasos, como en la zona de prueba: cuatro por turno, en cruz ---------------------------
export const ALCANCE = 4;
export const enClaro = (x: number, y: number) => Math.hypot(x + 0.5 - CENTRO.x, y + 0.5 - CENTRO.y) < CENTRO.r;
/** Casillas a las que se llega en `pasos` movimientos en cruz, sin salir del claro ni pisar piedras. */
export function alcance(bloqueada: (x: number, y: number) => boolean, desde: readonly [number, number], pasos = ALCANCE): Map<string, number> {
	const vistos = new Map<string, number>([[`${desde[0]},${desde[1]}`, 0]]);
	let borde: (readonly [number, number])[] = [desde];
	for (let d = 1; d <= pasos; d++) {
		const otra: [number, number][] = [];
		for (const [x, y] of borde)
			for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
				if (vistos.has(`${a},${b}`) || !enClaro(a, b) || bloqueada(a, b)) continue;
				vistos.set(`${a},${b}`, d);
				otra.push([a, b]);
			}
		borde = otra;
	}
	return vistos;
}
