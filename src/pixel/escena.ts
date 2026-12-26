// Dibuja la plaza en un lienzo chico (un píxel del lienzo es un píxel del arte) que el CSS agranda
// por un número entero, para que todos los píxeles midan lo mismo.
import sitios from './atlas.json';
import type { Caminante } from '../nucleo/movimiento';
import type { Partida } from '../nucleo/partida';
import type { Pose } from '../juego/sprite';
import { Andar } from './andar';
import { alza, CLARO, LIMITE, type Cosa, type MundoPixel } from './mundo';
import { aIso, SueloPixel } from './suelo';
import { Vecino } from './vecinos';

type Sitio = [x: number, y: number, w: number, h: number, px: number, py: number];
const S = sitios as unknown as Record<string, Sitio>;
const TINTA = '#371332';
/** Las vistas hacia la izquierda son el espejo de estas. */
const DEL_OTRO_LADO: Partial<Record<Pose['vista'], Pose['vista']>> = { SW: 'SE', W: 'E', NW: 'NE' };

export interface Vista {
	/** Centro de la cámara en píxeles del mundo. */
	u: number;
	v: number;
	w: number;
	h: number;
}

interface Alto {
	c: Cosa;
	u: number;
	v: number;
	clave: number;
	/** 0 en el pueblo; 1 y 2 en el bosque, cada vez más oscuro. */
	lejos: number;
}

interface Mota {
	u: number;
	v: number;
	vida: number;
	dura: number;
	tipo: 'petalo' | 'humo';
	s: number;
}

function lejania(c: Cosa): number {
	const d = Math.max(LIMITE[0] - c.i, c.i - LIMITE[2], LIMITE[1] - 1 - c.j, c.j - LIMITE[3]);
	return d <= 0 ? 0 : d <= 4 ? 1 : 2;
}

export class Escena {
	readonly suelo: SueloPixel;
	private altos: Alto[];
	private atlas: CanvasImageSource | null = null;
	private lejanos: CanvasImageSource[] = [];
	/** Todo blanco: el destello de quien recibe un golpe. */
	private blanco: CanvasImageSource | null = null;
	private golpe = { quien: '' as '' | 'yo' | 'piedra', t: -9, vida: 4, rival: 4 };
	private andar: Andar;
	private pose: Pose;
	private motas: Mota[] = [];
	readonly vecinos: Vecino[];
	private rueda = 0;

	constructor(
		private readonly mundo: MundoPixel,
		private readonly yo: Caminante
	) {
		this.suelo = new SueloPixel(mundo.mapa, mundo.cosas);
		this.altos = mundo.cosas
			.map((c) => ({ c, ...aIso(c.i + c.a / 2, c.j + c.b / 2), clave: c.i + c.a / 2 + c.j + c.b / 2 - (c.sombra === null && c.id.startsWith('z-') ? 0.4 : 0), lejos: lejania(c) }))
			.sort((a, b) => a.clave - b.clave);
		this.andar = new Andar(yo);
		this.pose = this.andar.actualizar(yo, 0);
		this.vecinos = [new Vecino('nela', mundo.mapa.ancla('nela').tile), new Vecino('galo', mundo.mapa.ancla('galo').tile), new Vecino('piedra', null)];
	}

	usarAtlas(im: CanvasImageSource & { width: number; height: number }): void {
		this.atlas = im;
		// Dos copias más oscuras para el bosque del fondo, así el pueblo resalta.
		const copia = (color: string) => {
			const c = document.createElement('canvas');
			c.width = im.width;
			c.height = im.height;
			const g = c.getContext('2d')!;
			g.drawImage(im, 0, 0);
			g.globalCompositeOperation = 'source-atop';
			g.fillStyle = color;
			g.fillRect(0, 0, c.width, c.height);
			return c;
		};
		this.lejanos = [0.26, 0.46].map((fuerza) => copia(`rgba(28, 44, 78, ${fuerza})`));
		this.blanco = copia('#fff6e0');
	}
	get lista(): boolean {
		return this.atlas !== null;
	}

	private poner(ctx: CanvasRenderingContext2D, id: string, u: number, v: number, lejos = 0, espejo = false, destello = false): void {
		const s = S[id];
		const de = destello ? this.blanco : lejos ? this.lejanos[lejos - 1] : this.atlas;
		if (!s || !de) return;
		if (espejo) {
			ctx.save();
			ctx.translate(u + 1, v);
			ctx.scale(-1, 1);
			ctx.drawImage(de, s[0], s[1], s[2], s[3], -s[4], -s[5], s[2], s[3]);
			ctx.restore();
		} else ctx.drawImage(de, s[0], s[1], s[2], s[3], u - s[4], v - s[5], s[2], s[3]);
	}

	/** ¿Se tocó a Nela, a Galo o la boca del horno? Devuelve el ancla a la que hay que ir. */
	tocado(u: number, v: number): string | null {
		for (const q of this.vecinos) {
			const p = aIso(q.x, q.y);
			// A la piedra se la encara desde el arco.
			if (Math.abs(u - p.u) < (q.ancla ? 10 : 18) && v < p.v + 4 && v > p.v - 44) return q.ancla ? q.id : 'arco_pueblo';
		}
		const h = this.altos.find((a) => a.c.id === 'horno')!;
		return Math.abs(u - h.u) < 18 && v > h.v - 32 && v < h.v + 11 ? 'horno' : null;
	}

	dibujar(ctx: CanvasRenderingContext2D, vista: Vista, t: number, dt: number, p: Partida, senales: string[], quieto: boolean, ms: number): void {
		const { w, h } = vista;
		const u0 = Math.round(vista.u - w / 2);
		const v0 = Math.round(vista.v - h / 2);
		ctx.imageSmoothingEnabled = false;
		ctx.fillStyle = '#a3bd3f';
		ctx.fillRect(0, 0, w, h);
		this.suelo.agua(p.diario.includes('molino'));
		this.suelo.dibujar(ctx, u0, v0, w, h, ms);
		if (!quieto) this.suelo.reflejos(ctx, u0, v0, w, h, t);
		this.suelo.corriente(ctx, u0, v0, quieto ? 0 : t);

		// Destino: un rombo del tamaño de la casilla.
		if (this.yo.destino) {
			const d = aIso(this.yo.destino[0] + 0.5, this.yo.destino[1] + 0.5);
			this.rombo(ctx, Math.round(d.u) - u0, Math.round(d.v) - v0, quieto ? 0 : Math.floor(t * 5) % 2, '#fff1c4');
		}

		this.pose = this.andar.actualizar(this.yo, t);
		this.duelo(p, t);
		for (const q of this.vecinos) {
			if (q.id === 'piedra' && p.combate) q.plantar(CLARO[0] + 0.5, CLARO[1] - p.distancia - 0.6, dt); // ocupa casi dos casillas
			else q.actualizar(dt, this.yo, quieto);
		}
		const yo = aIso(this.yo.x, this.yo.y);
		yo.v -= alza(this.yo.x, this.yo.y);
		if (p.combate) this.casillasDeDuelo(ctx, p, u0, v0, quieto ? 0 : t);
		const visibles = this.altos.filter((a) => a.u > u0 - 80 && a.u < u0 + w + 80 && a.v > v0 - 40 && a.v < v0 + h + 130);
		// Personajes: cada uno va después de la última pieza que le queda detrás.
		const gente: { x: number; y: number; tras: number; pintar: () => void }[] = [
			...this.vecinos.map((q) => ({ x: q.x, y: q.y, tras: -1, pintar: () => this.vecino(ctx, q, u0, v0, quieto) })),
			{ x: this.yo.x, y: this.yo.y, tras: -1, pintar: () => this.viajero(ctx, u0, v0, 1) }
		];
		for (const g of gente) {
			visibles.forEach((a, n) => {
				const { i, j, a: la, b: lb } = a.c;
				const delante = g.x >= i + la - 0.05 || g.y >= j + lb - 0.05;
				const detras = g.x <= i + 0.05 || g.y <= j + 0.05;
				if (delante && detras ? g.x + g.y > a.clave : delante) g.tras = n;
			});
		}
		gente.sort((a, b) => a.tras - b.tras || a.x + a.y - b.x - b.y);
		this.rueda += p.diario.includes('molino') && !quieto ? dt * 5 : 0;
		let k = 0;
		visibles.forEach((a, n) => {
			while (k < gente.length && gente[k].tras < n) gente[k++].pintar();
			this.pieza(ctx, a, u0, v0, p, t);
		});
		while (k < gente.length) gente[k++].pintar();

		// Si algo alto tapa a quien juega, su silueta se sigue viendo.
		const mio = gente.find((g) => g.x === this.yo.x && g.y === this.yo.y)!;
		const pie = { u: Math.round(yo.u), v: Math.round(yo.v) };
		const tapado = visibles.some((a, n) => {
			if (n <= mio.tras) return false;
			const s = S[a.c.id];
			if (!s || s[3] < 45 || a.c.id.startsWith('puente')) return false;
			const x = Math.round(a.u + (a.c.dx ?? 0)) - s[4];
			const y = Math.round(a.v + (a.c.dy ?? 0)) - s[5];
			return x + 8 < pie.u + 8 && x + s[2] - 8 > pie.u - 8 && y + 6 < pie.v && y + s[3] > pie.v - 30;
		});
		if (tapado) {
			ctx.globalAlpha = 0.45;
			this.viajero(ctx, u0, v0, 0);
			ctx.globalAlpha = 1;
		}

		if (!p.diario.includes('eco') && !quieto) this.ondas(ctx, u0, v0, t);
		for (const id of senales) this.senal(ctx, id, u0, v0, quieto ? 0 : t);
		if (!quieto) this.aire(ctx, visibles, u0, v0, dt);
	}

	private pieza(ctx: CanvasRenderingContext2D, a: Alto, u0: number, v0: number, p: Partida, t: number): void {
		const u = Math.round(a.u + (a.c.dx ?? 0)) - u0;
		const v = Math.round(a.v + (a.c.dy ?? 0)) - v0;
		if (a.c.id === 'molino') {
			this.poner(ctx, 'molino', u, v);
			// El eje sale de la pared a (−15, −13) del centro de la huella; la rueda va por delante.
			this.poner(ctx, `rueda-${Math.floor(this.rueda) % 6}`, u - 20, v - 10);
			// Con agua, la rueda salpica donde toca el canal.
			if (p.diario.includes('molino'))
				for (let n = 0; n < 16; n++) {
					const f = (t * 1.7 + n * 0.37) % 1;
					ctx.fillStyle = n % 3 ? '#e9fffb' : '#a8f0ee';
					ctx.fillRect(u - 34 + ((n * 7) % 27), v + 15 - Math.round(((n * 7) % 27) * -0.12 + Math.sin(f * Math.PI) * (2 + (n % 3))), n % 2 ? 2 : 3, n % 4 ? 1 : 2);
				}
			return;
		}
		if (a.c.id === 'compuerta') return this.compuerta(ctx, u, v, p.diario.includes('molino'));
		if (a.c.id !== 'horno') return this.poner(ctx, a.c.id, u, v, a.lejos);
		// El horno se enciende con la leña, y el pan recién hecho queda en la repisa.
		this.poner(ctx, p.horno === 0 ? 'horno-apagado' : 'horno-encendido', u, v);
		const fu = u - 6;
		const fv = v - 3;
		if (p.horno) {
			const n = Math.floor(t * 7);
			ctx.fillStyle = '#ffe27a';
			ctx.fillRect(fu - 3 + (n % 3) * 2, fv - 4 - (n % 2), 2, 3);
			ctx.fillStyle = '#fff3c9';
			ctx.fillRect(fu + 1 + (n % 4), fv - 3, 1, 2);
			// Demasiada leña: sale humo de la boca del horno.
			if (p.horno === 2) {
				ctx.fillStyle = '#d8cdd2';
				for (let k = 0; k < 3; k++) {
					const f = (t * 0.5 + k / 3) % 1;
					const r = 1 + Math.floor(f * 3);
					ctx.fillRect(Math.round(fu + 2 + Math.sin(f * 6 + k) * 3) - r, Math.round(fv - 8 - f * 22) - r, r * 2, r * 2);
				}
			}
		}
		for (let n = 0; n < Math.min(3, p.pan); n++) {
			ctx.fillStyle = TINTA;
			ctx.fillRect(fu - 7 + n * 6, fv + n, 7, 4);
			ctx.fillStyle = '#e6a653';
			ctx.fillRect(fu - 6 + n * 6, fv + 1 + n, 5, 2);
			ctx.fillStyle = '#ffd99a';
			ctx.fillRect(fu - 5 + n * 6, fv + 1 + n, 2, 1);
		}
	}

	private compuerta(ctx: CanvasRenderingContext2D, u: number, v: number, abierta: boolean): void {
		const caja = (x: number, y: number, w: number, h: number, color: string) => {
			ctx.fillStyle = TINTA;
			ctx.fillRect(u + x - 1, v + y - 1, w + 2, h + 2);
			ctx.fillStyle = color;
			ctx.fillRect(u + x, v + y, w, h);
		};
		caja(-11, -23, 3, 23, '#c9783f');
		caja(7, -23, 3, 23, '#a9582f');
		caja(-7, abierta ? -20 : -12, 13, 10, '#e39955');
		ctx.fillStyle = '#8a5633';
		for (let k = 0; k < 3; k++) ctx.fillRect(u - 7, v + (abierta ? -18 : -10) + k * 3, 13, 1);
		caja(-12, -26, 23, 3, '#eda766');
	}

	private vecino(ctx: CanvasRenderingContext2D, q: Vecino, u0: number, v0: number, quieto: boolean): void {
		const o = aIso(q.x, q.y);
		const u = Math.round(o.u) - u0;
		const v = Math.round(o.v) - v0;
		if (q.id === 'piedra') {
			this.sombraPies(ctx, u, v, 14);
			const hace = this.reloj - this.golpe.t;
			// Al golpear se le va encima un instante; al recibir, destella.
			const e = this.golpe.quien === 'yo' && hace < 0.22 ? 5 : 0;
			this.poner(ctx, q.pieza(quieto), u - e, v + e, 0, false, this.golpe.quien === 'piedra' && hace < 0.14);
			if (this.enDuelo) this.vidas(ctx, u, v - 46, this.golpe.rival);
			return;
		}
		this.sombraPies(ctx, u, v);
		this.poner(ctx, q.pieza(quieto), u, v, 0, q.espejo);
	}

	private viajero(ctx: CanvasRenderingContext2D, u0: number, v0: number, sombra: number): void {
		const o = aIso(this.yo.x, this.yo.y);
		const u = Math.round(o.u) - u0;
		const v = Math.round(o.v - alza(this.yo.x, this.yo.y)) - v0;
		if (sombra) this.sombraPies(ctx, u, v);
		if (!this.atlas) {
			// Mientras llegan las piezas: una figurita sencilla que ya camina.
			ctx.fillStyle = TINTA;
			ctx.fillRect(u - 6, v - 31, 12, 31);
			ctx.fillStyle = '#3d74a3';
			ctx.fillRect(u - 5, v - 18, 10, 10);
			ctx.fillStyle = '#f0c49a';
			ctx.fillRect(u - 5, v - 27, 10, 8);
			ctx.fillStyle = '#5a3328';
			ctx.fillRect(u - 5, v - 30, 10, 4);
			return;
		}
		const { andar, vista, fotograma } = this.pose;
		const dibujada = DEL_OTRO_LADO[vista];
		this.poner(ctx, `v-${andar}-${dibujada ?? vista}-${fotograma}`, u, v, 0, !!dibujada, this.golpe.quien === 'yo' && this.reloj - this.golpe.t < 0.14);
	}

	private enDuelo = false;
	private reloj = 0;

	/** Sigue el entrenamiento para mostrar quién recibió el golpe. */
	private duelo(p: Partida, t: number): void {
		this.reloj = t;
		if (p.combate && !this.enDuelo) Object.assign(this.golpe, { quien: '', vida: p.vida, rival: p.rival });
		if (this.enDuelo || p.combate) {
			if (p.rival < this.golpe.rival) Object.assign(this.golpe, { quien: 'piedra', t });
			else if (p.vida < this.golpe.vida) Object.assign(this.golpe, { quien: 'yo', t });
			this.golpe.vida = p.vida;
			this.golpe.rival = p.rival;
			this.andar.mirar(-Math.PI / 2);
		}
		this.enDuelo = p.combate;
	}

	/** Lo que alcanza tu golpe (turquesa) y dónde caerá el suyo (rojo) o su guardia (ámbar). */
	private casillasDeDuelo(ctx: CanvasRenderingContext2D, p: Partida, u0: number, v0: number, t: number): void {
		const [x, y] = CLARO;
		const fase = p.turno % 3;
		const pinta = (cy: number, color: string, fuerza: number) => {
			const o = aIso(x + 0.5, cy + 0.5);
			const u = Math.round(o.u) - u0;
			const v = Math.round(o.v) - v0;
			ctx.fillStyle = color;
			ctx.globalAlpha = fuerza;
			for (let k = 0; k < 11; k++) {
				const m = (k < 6 ? k : 10 - k) * 2 + 1;
				ctx.fillRect(u - m, v - 5 + k, m * 2, 1);
			}
			ctx.globalAlpha = 1;
			this.rombo(ctx, u, v, 0, color);
		};
		pinta(y - 1, fase === 1 && p.distancia === 2 ? '#ffc94d' : '#7ff5e4', 0.35);
		if (fase !== 1 && p.distancia === 1) pinta(y, '#f0503c', (fase === 2 ? 0.5 : 0.32) + Math.sin(t * 6) * 0.1);
	}

	private vidas(ctx: CanvasRenderingContext2D, u: number, v: number, quedan: number): void {
		for (let n = 0; n < 4; n++) {
			ctx.fillStyle = TINTA;
			ctx.fillRect(u - 12 + n * 6, v, 6, 6);
			ctx.fillStyle = n < quedan ? '#f0503c' : '#8d6871';
			ctx.fillRect(u - 11 + n * 6, v + 1, 4, 4);
			if (n < quedan) {
				ctx.fillStyle = '#ffb199';
				ctx.fillRect(u - 11 + n * 6, v + 1, 2, 1);
			}
		}
	}

	/** Los dos golpes que se oyen en la baranda, hasta que se ajusta la varilla. */
	private ondas(ctx: CanvasRenderingContext2D, u0: number, v0: number, t: number): void {
		const [x, y] = this.mundo.mapa.ancla('baranda').tile;
		const o = aIso(x + 0.5, y + 1.4);
		const ciclo = (t % 2.6) / 2.6;
		for (const [k, color] of [[ciclo, '#ffd66b'], [ciclo - 0.2, '#f0503c']] as const) {
			if (k < 0 || k > 0.4) continue;
			const r = 4 + (k / 0.4) * 16;
			ctx.fillStyle = color;
			ctx.globalAlpha = 1 - k / 0.4;
			for (let n = 0; n < 40; n++) {
				const a = (n / 40) * Math.PI * 2;
				ctx.fillRect(Math.round(o.u + Math.cos(a) * r) - u0, Math.round(o.v - 8 + (Math.sin(a) * r) / 2) - v0, 2, 1);
			}
			ctx.globalAlpha = 1;
		}
	}

	private sombraPies(ctx: CanvasRenderingContext2D, u: number, v: number, mas = 0): void {
		ctx.fillStyle = 'rgba(40, 24, 56, 0.34)';
		for (const [y, w] of [[-2, 10], [-1, 14], [0, 16], [1, 14], [2, 8]] as const) ctx.fillRect(u - (w + mas) / 2 + 2, v + y, w + mas, 1);
	}

	private rombo(ctx: CanvasRenderingContext2D, u: number, v: number, dentro: number, color: string): void {
		ctx.fillStyle = color;
		for (let k = dentro; k < 6; k++) {
			const x = (k - dentro) * 2;
			for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
				if (k > 1 && k < 4) continue;
				ctx.fillRect(u + (sx > 0 ? x : -x - 2), v + (sy > 0 ? 5 - k : k - 6), 2, 1);
			}
		}
	}

	/** Dónde está hoy un lugar del pueblo: Nela y Galo pasean. */
	lugar(id: string): { x: number; y: number } {
		const [x, y] = this.mundo.mapa.ancla(id).tile;
		return this.vecinos.find((q) => q.id === id) ?? { x: x + 0.5, y: y + 0.5 };
	}

	private senal(ctx: CanvasRenderingContext2D, id: string, u0: number, v0: number, t: number): void {
		const vecino = this.vecinos.find((q) => q.id === id);
		const [x, y] = this.mundo.mapa.ancla(id).tile;
		const o = vecino ? aIso(vecino.x, vecino.y) : aIso(x + 0.5, y + 0.5);
		const u = Math.round(o.u) - u0;
		const v = Math.round(o.v) - v0 - (vecino ? 43 : 17) - (Math.floor(t * 2.4 + x) % 2);
		ctx.fillStyle = TINTA;
		for (const [dy, w] of [[-5, 2], [-4, 4], [-3, 6], [-2, 8], [-1, 10], [0, 10], [1, 8], [2, 6], [3, 4], [4, 2]] as const) ctx.fillRect(u - w / 2, v + dy, w, 1);
		ctx.fillStyle = '#7ff5e4';
		for (const [dy, w] of [[-3, 2], [-2, 4], [-1, 6], [0, 6], [1, 4], [2, 2]] as const) ctx.fillRect(u - w / 2, v + dy, w, 1);
		ctx.fillStyle = '#e9fffb';
		ctx.fillRect(u - 2, v - 1, 2, 1);
	}

	/** Pétalos de los cerezos y humo de las chimeneas: poquitos píxeles que dan vida. */
	private aire(ctx: CanvasRenderingContext2D, visibles: Alto[], u0: number, v0: number, dt: number): void {
		for (const a of visibles) {
			if (a.c.id === 'cerezo' && Math.random() < dt * 0.9) this.motas.push({ u: a.u + Math.random() * 60 - 30, v: a.v - 41 - Math.random() * 26, vida: 0, dura: 5, tipo: 'petalo', s: Math.random() * 9 });
			if (a.c.id === 'panaderia' && Math.random() < dt * 3) this.motas.push({ u: a.u - S.panaderia[4] + S.panaderia[2] * 0.77, v: a.v - S.panaderia[5] - 2, vida: 0, dura: 3.2, tipo: 'humo', s: Math.random() * 9 });
		}
		this.motas = this.motas.filter((m) => (m.vida += dt) < m.dura).slice(-90);
		for (const m of this.motas) {
			const f = m.vida / m.dura;
			if (m.tipo === 'petalo') {
				const u = Math.round(m.u + m.vida * 9 + Math.sin(m.vida * 2.4 + m.s) * 5) - u0;
				const v = Math.round(m.v + m.vida * 14) - v0;
				ctx.fillStyle = f > 0.85 ? '#d98aa9' : '#ffc4d8';
				ctx.fillRect(u, v, Math.sin(m.vida * 6 + m.s) > 0 ? 2 : 1, 1);
			} else {
				const r = 2 + Math.floor(f * 4);
				const u = Math.round(m.u + f * 14 + Math.sin(m.s + f * 5) * 2) - u0;
				const v = Math.round(m.v - f * 34) - v0;
				ctx.fillStyle = f < 0.35 ? '#fff7ea' : f < 0.7 ? '#e9dfe0' : '#cfc6d3';
				ctx.globalAlpha = f < 0.75 ? 0.8 : 0.4;
				ctx.fillRect(u - r, v - r + 1, r * 2, r * 2 - 2);
				ctx.fillRect(u - r + 1, v - r, r * 2 - 2, r * 2);
				ctx.globalAlpha = 1;
			}
		}
	}

	/** Cuántas piezas ordena, para las medidas. */
	get piezas(): number {
		return this.altos.length;
	}
}
