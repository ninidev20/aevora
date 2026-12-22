// Señales y huellas de la primera sesión dibujadas en el mundo (canvas, formas simples):
// quién está (Nela, Galo, el muñeco del sendero), dónde hay algo que hacer (un rombo que late sobre
// el ancla) y lo que cambió (golpes que dejan de oírse, la rueda que gira, el pan en la bandeja, la
// cinta del entrenamiento, la rueda de prueba en la mesa). Lee la partida; no la cambia.
import type { Mapa } from '../nucleo/mapa';
import { esLugar, opciones, type Partida } from '../nucleo/partida';
import { aPantalla, type Camara } from './iso';
import { aldeano } from './kit';
import { PIEZAS } from '../nucleo/pueblo';

export interface Adorno {
	/** Profundidad (x + y del punto de apoyo) para ordenarlo con casas y personajes. */
	clave: number;
	pintar: () => void;
}

export interface Contexto {
	partida: Partida;
	tiempo: number;
	reducido: boolean;
	/** Ancla donde está quieto el personaje: su señal no late. */
	ancla: string | null;
	/** Dónde está quien juega (casillas), para que Nela y Galo lo miren. */
	jugador?: { x: number; y: number };
}

/** Anclas que ya dieron todo lo que tenían en esta sesión: su señal se apaga. */
export function agotada(p: Partida, id: string): boolean {
	const d = p.diario;
	switch (id) {
		case 'nela':
		case 'galo':
		case 'patio_bruma':
		case 'corredor_seco':
		case 'baranda':
		case 'pasarela_molino':
			return d.includes(id);
		case 'caja_servicio':
			return d.includes('eco');
		case 'compuerta_vieja':
			return d.includes('molino');
		case 'mesa_molino':
			return d.includes('magia');
		default:
			return false;
	}
}

export function adornos(ctx: CanvasRenderingContext2D, cam: Camara, mapa: Mapa, c: Contexto): Adorno[] {
	const z = cam.zoom;
	const p = c.partida;
	const t = c.reducido ? 0 : c.tiempo;
	const lista: Adorno[] = [];
	const en = (x: number, y: number) => aPantalla(cam, x, y);
	const visible = (s: { x: number; y: number }) => s.x > -120 && s.x < cam.ancho + 120 && s.y > -160 && s.y < cam.alto + 120;
	const tile = (id: string) => mapa.ancla(id).tile;

	// Señal de interés sobre cada ancla jugable.
	for (const a of mapa.anclas) {
		if (!esLugar(a.id) || (!opciones(p, a.id).length && a.id !== 'mesa_molino')) continue;
		const [ax, ay] = a.tile;
		const s = en(ax + 0.5, ay + 0.5);
		if (!visible(s)) continue;
		const apagada = agotada(p, a.id);
		lista.push({
			clave: ax + ay + 1.02,
			pintar: () => {
				const late = apagada || c.ancla === a.id ? 0 : Math.sin(t * 3 + ax) * 3;
				const y = s.y - (34 + late) * z;
				const r = (apagada ? 3.5 : 6) * z;
				ctx.beginPath();
				ctx.moveTo(s.x, y - r);
				ctx.lineTo(s.x + r * 0.8, y);
				ctx.lineTo(s.x, y + r);
				ctx.lineTo(s.x - r * 0.8, y);
				ctx.closePath();
				ctx.fillStyle = apagada ? 'rgba(200,190,160,0.55)' : '#7ff5e4';
				ctx.fill();
				if (!apagada) {
					ctx.strokeStyle = 'rgba(20,28,34,0.8)';
					ctx.lineWidth = Math.max(1, 1.5 * z);
					ctx.stroke();
				}
			}
		});
	}

	// Nela y Galo, en la casilla al este de su ancla (se les habla desde el ancla, de lado).
	for (const [id, capa, pelo] of [
		['nela', '#a8584a', '#2f1d16'],
		['galo', '#55705a', '#d8d2c4']
	] as const) {
		const [x, y] = tile(id);
		const s = en(x + 1.5, y + 0.4);
		if (!visible(s)) continue;
		// Con el kit del molino, Nela y Galo miden lo que la base B y miran hacia quien juega.
		const j = c.jugador ? en(c.jugador.x, c.jugador.y) : s;
		const im = aldeano(id, j.x - s.x, (j.y - s.y) / Math.max(1, Math.abs(j.x - s.x)));
		const p = PIEZAS[`${id}-se`];
		lista.push({
			clave: x + y + 1.9,
			pintar: () => {
				if (!im || !p) return figura(ctx, s.x, s.y, z, capa, pelo);
				ctx.fillStyle = 'rgba(0,0,0,0.22)';
				ctx.beginPath();
				ctx.ellipse(s.x, s.y, 14 * z, 6 * z, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.drawImage(im, s.x - (im.naturalWidth / 2 / 2) * z, s.y - p.apoyo[1] * z, (im.naturalWidth / 2) * z, p.alto * z);
			}
		});
	}

	// Golpes en la caja de servicio: dos ondas hasta ajustar la varilla, después solo una.
	{
		const [x, y] = tile('baranda');
		const s = en(x + 0.5, y + 0.5);
		if (visible(s) && !c.reducido) {
			const dos = !p.diario.includes('eco');
			lista.push({
				clave: x + y + 1.5,
				pintar: () => {
					const ciclo = (t % 2.6) / 2.6;
					onda(ctx, s.x, s.y - 18 * z, z, ciclo, '#f2c14e');
					if (dos) onda(ctx, s.x, s.y - 18 * z, z, ciclo - 0.22, '#e94f37');
				}
			});
		}
	}

	// El agua que vuelve por la compuerta (la rueda ya es la del molino del kit, kit.ts).
	{
		const [x, y] = tile('compuerta_vieja');
		const s = en(x - 1.1, y + 0.2);
		if (visible(s)) {
			const gira = p.diario.includes('molino');
			lista.push({
				clave: x + y + 0.6,
				pintar: () => {
					if (gira) {
						ctx.strokeStyle = 'rgba(120,220,255,0.75)';
						ctx.lineWidth = 3 * z;
						ctx.setLineDash([6 * z, 5 * z]);
						ctx.lineDashOffset = -t * 30 * z;
						ctx.beginPath();
						ctx.moveTo(s.x + 40 * z, s.y - 26 * z);
						ctx.lineTo(s.x + 6 * z, s.y - 26 * z);
						ctx.stroke();
						ctx.setLineDash([]);
					}
				}
			});
		}
	}

	// El horno: el color del fuego según el calor y el pan en la bandeja.
	{
		const [x, y] = tile('horno');
		const s = en(x + 0.5, y + 0.1);
		if (visible(s)) {
			lista.push({
				clave: x + y + 0.2,
				pintar: () => {
					const color = ['#5b4a3a', '#f2a13e', '#8d8d8d'][p.horno];
					ctx.fillStyle = '#6e5a48';
					ctx.beginPath();
					ctx.ellipse(s.x, s.y - 6 * z, 18 * z, 9 * z, 0, 0, Math.PI * 2);
					ctx.fill();
					ctx.fillStyle = '#9b7b5f';
					ctx.beginPath();
					ctx.arc(s.x, s.y - 8 * z, 14 * z, Math.PI, 0);
					ctx.fill();
					ctx.fillStyle = color;
					ctx.beginPath();
					ctx.arc(s.x, s.y - 6 * z, 6 * z, Math.PI, 0);
					ctx.fill();
					if (p.horno === 2 && !c.reducido) {
						ctx.fillStyle = 'rgba(200,200,200,0.45)';
						for (let i = 0; i < 3; i++) {
							const k = (t * 0.6 + i / 3) % 1;
							ctx.beginPath();
							ctx.arc(s.x + Math.sin(k * 6 + i) * 4 * z, s.y - (24 + k * 30) * z, (3 + k * 5) * z, 0, Math.PI * 2);
							ctx.fill();
						}
					}
					// Bandeja con el pan horneado (hasta seis a la vista).
					const n = Math.min(6, p.pan);
					for (let i = 0; i < n; i++) {
						ctx.fillStyle = '#c98a3e';
						ctx.beginPath();
						ctx.ellipse(s.x + (22 + (i % 3) * 7) * z, s.y + (-2 + Math.floor(i / 3) * 4) * z, 4 * z, 2.6 * z, 0, 0, Math.PI * 2);
						ctx.fill();
					}
					if (p.pan > 6) etiqueta(ctx, s.x + 36 * z, s.y - 8 * z, z, `×${p.pan}`);
				}
			});
		}
	}

	// La mesa del molino: el folio y la rueda de prueba (gira si ya se aprendió la fórmula).
	{
		const [x, y] = tile('mesa_molino');
		const s = en(x + 0.15, y + 0.15);
		if (visible(s)) {
			lista.push({
				clave: x + y + 0.3,
				pintar: () => {
					ctx.fillStyle = '#7a5a3e';
					ctx.fillRect(s.x - 14 * z, s.y - 14 * z, 28 * z, 6 * z);
					ctx.fillRect(s.x - 12 * z, s.y - 8 * z, 3 * z, 8 * z);
					ctx.fillRect(s.x + 9 * z, s.y - 8 * z, 3 * z, 8 * z);
					ctx.fillStyle = '#efdfbb';
					ctx.fillRect(s.x - 11 * z, s.y - 18 * z, 10 * z, 5 * z);
					rueda(ctx, s.x + 6 * z, s.y - 21 * z, 6 * z, p.diario.includes('magia') ? t * 2.5 : 0, '#e6b576');
				}
			});
		}
	}

	// El sendero: el muñeco de práctica o, durante el entrenamiento, el combate en las casillas.
	{
		const [x, y] = tile('arco_pueblo');
		if (p.combate) lista.push(...combate(ctx, cam, x, y, p, t));
		const s = en(x + 0.5, y - 0.6);
		if (visible(s) && !p.combate) {
			lista.push({
				clave: x + y - 0.1,
				pintar: () => {
					ctx.strokeStyle = '#6b4a2b';
					ctx.lineWidth = 3 * z;
					ctx.beginPath();
					ctx.moveTo(s.x, s.y);
					ctx.lineTo(s.x, s.y - 34 * z);
					ctx.moveTo(s.x - 12 * z, s.y - 24 * z);
					ctx.lineTo(s.x + 12 * z, s.y - 24 * z);
					ctx.stroke();
					ctx.fillStyle = '#c9b48a';
					ctx.beginPath();
					ctx.ellipse(s.x, s.y - 22 * z, 7 * z, 10 * z, 0, 0, Math.PI * 2);
					ctx.fill();
					ctx.beginPath();
					ctx.arc(s.x, s.y - 37 * z, 6 * z, 0, Math.PI * 2);
					ctx.fill();
					if (p.victorias > 0) {
						ctx.fillStyle = '#e94f37';
						ctx.beginPath();
						ctx.moveTo(s.x + 2 * z, s.y - 30 * z);
						ctx.lineTo(s.x + 14 * z, s.y - 26 * z + Math.sin(t * 4) * 2 * z);
						ctx.lineTo(s.x + 2 * z, s.y - 22 * z);
						ctx.fill();
					}
				}
			});
		}
	}
	return lista;
}

/** Casilla del rival: al norte de quien entrena, a la distancia del duelo. */
export const casillaRival = (x: number, y: number, p: Partida): [number, number] => [x, y - p.distancia];

/**
 * El entrenamiento en las casillas del mapa: el rival a una o dos casillas, el alcance del golpe
 * cercano (turquesa), la casilla donde caerá su golpe (rojo, más fuerte si carga) o su guardia
 * (escudo), y su vida sobre la cabeza.
 */
function combate(ctx: CanvasRenderingContext2D, cam: Camara, x: number, y: number, p: Partida, t: number): Adorno[] {
	const z = cam.zoom;
	const fase = p.turno % 3;
	const [rx, ry] = casillaRival(x, y, p);
	const suelo: Adorno = {
		clave: -1e9,
		pintar: () => {
			// Alcance del golpe cercano: la casilla de delante.
			casilla(ctx, cam, x, y - 1, 'rgba(127,245,228,0.18)', '#7ff5e4');
			// Lo que hará el rival en su turno.
			if (fase !== 1 && p.distancia === 1) {
				const pulso = 0.35 + Math.sin(t * 6) * 0.12;
				casilla(ctx, cam, x, y, fase === 2 ? `rgba(233,79,55,${pulso + 0.15})` : `rgba(233,79,55,${pulso})`, '#e94f37');
			}
			if (fase === 1 && p.distancia === 2) casilla(ctx, cam, x, y - 1, 'rgba(242,193,78,0.25)', '#f2c14e');
		}
	};
	const s = aPantalla(cam, rx + 0.5, ry + 0.5);
	const rival: Adorno = {
		clave: rx + ry + 1,
		pintar: () => {
			figura(ctx, s.x, s.y, z, fase === 2 ? '#b8362a' : '#7a2f3a', '#1d1410');
			if (fase === 1) {
				ctx.strokeStyle = '#f2c14e';
				ctx.lineWidth = 3 * z;
				ctx.beginPath();
				ctx.arc(s.x + 9 * z, s.y - 16 * z, 8 * z, -Math.PI / 2, Math.PI / 2);
				ctx.stroke();
			}
			if (fase === 2) etiqueta(ctx, s.x + 10 * z, s.y - 46 * z, z, '¡!');
			for (let i = 0; i < 4; i++) {
				ctx.fillStyle = i < p.rival ? '#e94f37' : 'rgba(255,255,255,0.25)';
				ctx.beginPath();
				ctx.arc(s.x + (i - 1.5) * 7 * z, s.y - 46 * z, 2.6 * z, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	};
	return [suelo, rival];
}

function casilla(ctx: CanvasRenderingContext2D, cam: Camara, x: number, y: number, relleno: string, borde: string) {
	const z = cam.zoom;
	const n = aPantalla(cam, x, y);
	const hw = 32 * z;
	const hh = 16 * z;
	ctx.beginPath();
	ctx.moveTo(n.x, n.y + 2 * z);
	ctx.lineTo(n.x + hw - 3 * z, n.y + hh);
	ctx.lineTo(n.x, n.y + hh * 2 - 2 * z);
	ctx.lineTo(n.x - hw + 3 * z, n.y + hh);
	ctx.closePath();
	ctx.fillStyle = relleno;
	ctx.fill();
	ctx.strokeStyle = borde;
	ctx.lineWidth = Math.max(1.5, 2 * z);
	ctx.stroke();
}

function figura(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, capa: string, pelo: string) {
	ctx.fillStyle = 'rgba(0,0,0,0.25)';
	ctx.beginPath();
	ctx.ellipse(x, y, 10 * z, 5 * z, 0, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = capa;
	ctx.beginPath();
	ctx.moveTo(x - 8 * z, y - 3 * z);
	ctx.quadraticCurveTo(x - 9 * z, y - 25 * z, x, y - 27 * z);
	ctx.quadraticCurveTo(x + 9 * z, y - 25 * z, x + 8 * z, y - 3 * z);
	ctx.closePath();
	ctx.fill();
	ctx.fillStyle = '#e8c39c';
	ctx.beginPath();
	ctx.arc(x, y - 32 * z, 6.5 * z, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = pelo;
	ctx.beginPath();
	ctx.arc(x, y - 34 * z, 6.5 * z, Math.PI, Math.PI * 2);
	ctx.fill();
}

function onda(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, k: number, color: string) {
	if (k < 0 || k > 0.5) return;
	const f = k / 0.5;
	ctx.strokeStyle = color;
	ctx.globalAlpha = 1 - f;
	ctx.lineWidth = 2.5 * z;
	ctx.beginPath();
	ctx.ellipse(x, y, (6 + f * 26) * z, (3 + f * 13) * z, 0, 0, Math.PI * 2);
	ctx.stroke();
	ctx.globalAlpha = 1;
}

function rueda(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, giro: number, color: string) {
	ctx.strokeStyle = color;
	ctx.lineWidth = Math.max(1.5, r * 0.16);
	ctx.beginPath();
	ctx.ellipse(x, y, r * 0.55, r, 0, 0, Math.PI * 2);
	ctx.stroke();
	ctx.beginPath();
	for (let i = 0; i < 4; i++) {
		const a = giro + (i * Math.PI) / 4;
		ctx.moveTo(x - Math.cos(a) * r * 0.55, y - Math.sin(a) * r);
		ctx.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r);
	}
	ctx.stroke();
}

function etiqueta(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, texto: string) {
	ctx.font = `600 ${Math.round(Math.max(10, 11 * z))}px system-ui, sans-serif`;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.lineWidth = 3;
	ctx.strokeStyle = 'rgba(20,28,34,0.85)';
	ctx.strokeText(texto, x, y);
	ctx.fillStyle = '#fff4d6';
	ctx.fillText(texto, x, y);
}
