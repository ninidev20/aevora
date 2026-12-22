// El mapa del arco: lee mundo-arco-01.json (formato aevora.arc-blockout.v1) y responde qué casilla
// se puede pisar. Un solo sistema de coordenadas: X crece al este, Y al sur, base cero.
// Bloquean el terreno de `blockingTerrain` (canal ~ y roca ^) y las huellas '#' de `collisionGrid`.

export type Casilla = readonly [x: number, y: number];

export interface Ancla {
	id: string;
	tile: [number, number];
	kind: string;
	navigationRequiresQuest: boolean;
	/** Con el mundo ampliado (escala.ts): bloque [x0, y0, x1, y1] donde cuenta como estar en el ancla. */
	area?: [number, number, number, number];
}

export interface DatosMundo {
	format: string;
	dimensions: [number, number];
	tileIds: Record<string, string>;
	blockingTerrain: string[];
	collisionGrid: string[];
	terrain: string[];
	markers: Ancla[];
	/** Clase de cada huella '#': 'E' edificio, 'M' muro, 'P' pieza pequeña (escala.ts). */
	tiposHuella?: string[];
}

export class Mapa {
	readonly ancho: number;
	readonly alto: number;
	readonly anclas: readonly Ancla[];
	private readonly suelo: string[];
	private readonly bloqueo: Uint8Array;
	private readonly huella: Uint8Array;
	private readonly tipos: string[] | null;

	constructor(datos: DatosMundo) {
		if (datos.format !== 'aevora.arc-blockout.v1') throw new Error(`Formato desconocido: ${datos.format}`);
		const [ancho, alto] = datos.dimensions;
		if (datos.terrain.length !== alto || datos.collisionGrid.length !== alto) {
			throw new Error('El terreno o la colisión no tienen las filas del mapa');
		}
		this.ancho = ancho;
		this.alto = alto;
		this.suelo = datos.terrain;
		this.anclas = datos.markers;
		this.tipos = datos.tiposHuella ?? null;
		this.bloqueo = new Uint8Array(ancho * alto);
		this.huella = new Uint8Array(ancho * alto);
		const bloquea = new Set(datos.blockingTerrain);
		for (let y = 0; y < alto; y++) {
			const t = datos.terrain[y];
			const c = datos.collisionGrid[y];
			if (t.length !== ancho || c.length !== ancho) throw new Error(`Fila ${y} con ancho distinto de ${ancho}`);
			for (let x = 0; x < ancho; x++) {
				const i = y * ancho + x;
				if (c[x] === '#') this.huella[i] = 1;
				if (bloquea.has(t[x]) || c[x] === '#') this.bloqueo[i] = 1;
			}
		}
	}

	dentro(x: number, y: number): boolean {
		return x >= 0 && y >= 0 && x < this.ancho && y < this.alto;
	}

	/** Fuera del mapa cuenta como bloqueado: nadie sale por los bordes. */
	bloqueada(x: number, y: number): boolean {
		if (!this.dentro(x, y)) return true;
		return this.bloqueo[y * this.ancho + x] === 1;
	}

	/** Casilla ocupada por la huella de un edificio (se dibuja como caja). */
	esHuella(x: number, y: number): boolean {
		return this.dentro(x, y) && this.huella[y * this.ancho + x] === 1;
	}

	/** 'E' edificio, 'M' muro o 'P' pieza pequeña; '' si la casilla no es huella. */
	tipoHuella(x: number, y: number): string {
		if (!this.esHuella(x, y)) return '';
		return this.tipos ? this.tipos[y][x] : 'E';
	}

	/** ¿La casilla está en el ancla? Con el mundo ampliado vale todo el bloque del ancla. */
	enAncla(a: Ancla, x: number, y: number): boolean {
		if (!a.area) return a.tile[0] === x && a.tile[1] === y;
		const [x0, y0, x1, y1] = a.area;
		return x >= x0 && x <= x1 && y >= y0 && y <= y1;
	}

	terreno(x: number, y: number): string {
		return this.dentro(x, y) ? this.suelo[y][x] : '^';
	}

	ancla(id: string): Ancla {
		const a = this.anclas.find((m) => m.id === id);
		if (!a) throw new Error(`No existe el ancla ${id}`);
		return a;
	}
}
