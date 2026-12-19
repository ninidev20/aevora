// Proyección isométrica 2:1 con casillas de 64 × 32 px (propuesta de Arais). El este del mundo va
// abajo a la derecha y el sur abajo a la izquierda. Un solo sistema de coordenadas continuo.
export const MEDIO_ANCHO = 32;
export const MEDIO_ALTO = 16;

export interface Camara {
	/** Centro de la vista en píxeles isométricos (sin zoom). */
	x: number;
	y: number;
	zoom: number;
	ancho: number;
	alto: number;
}

export const aIso = (x: number, y: number) => ({ x: (x - y) * MEDIO_ANCHO, y: (x + y) * MEDIO_ALTO });

export const aPantalla = (cam: Camara, x: number, y: number) => {
	const p = aIso(x, y);
	return { x: (p.x - cam.x) * cam.zoom + cam.ancho / 2, y: (p.y - cam.y) * cam.zoom + cam.alto / 2 };
};

export const aMundo = (cam: Camara, sx: number, sy: number) => {
	const ix = (sx - cam.ancho / 2) / cam.zoom + cam.x;
	const iy = (sy - cam.alto / 2) / cam.zoom + cam.y;
	const a = ix / MEDIO_ANCHO;
	const b = iy / MEDIO_ALTO;
	return { x: (a + b) / 2, y: (b - a) / 2 };
};
