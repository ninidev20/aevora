// La sesión jugable con el movimiento real: interacción por proximidad, paneles que suspenden el
// caminar, guardado tras cada acción y parada, recarga y almacenamiento bloqueado. Recorridos de
// 02-PRUEBAS.md de Arais que no necesitan pantalla.
import { describe, expect, test } from 'bun:test';
import type { Casilla } from '../src/nucleo/mapa';
import { Caminante } from '../src/nucleo/movimiento';
import { CLAVE, type Almacen } from '../src/nucleo/guardado';
import { crearSesion } from '../src/juego/sesion';
import { anc, mapa, plano } from './apoyo';

class Memoria implements Almacen {
	datos = new Map<string, string>();
	escrituras = 0;
	getItem(k: string) {
		return this.datos.get(k) ?? null;
	}
	setItem(k: string, v: string) {
		this.escrituras++;
		this.datos.set(k, v);
	}
}

/** Abre el juego como main.ts: la sesión, el personaje donde se dejó y el bucle a 60 Hz. */
function abrir(almacen: Almacen | null) {
	let c!: Caminante;
	const s = crearSesion({ mapa, inicio: anc('inicio'), almacen, caminar: (d) => s.puedeCaminar() && c.irA(d) });
	c = new Caminante(mapa, s.casillaInicial);
	const correr = (segundos: number) => {
		for (let t = 0; t < segundos; t += 1 / 60) {
			c.avanzar(1 / 60);
			s.cuadro(c, true);
		}
	};
	/** Caminar hasta llegar (o el límite). */
	const ir = (destino: Casilla, limite = 90) => {
		s.puedeCaminar() && c.irA(destino);
		for (let t = 0; t < limite && (t === 0 || c.estado === 'caminando'); t += 1 / 60) {
			c.avanzar(1 / 60);
			s.cuadro(c, true);
		}
		s.cuadro(c, true);
	};
	s.cuadro(c, true);
	return { s, c, correr, ir };
}

describe('primera sesión', () => {
	test('partida nueva: sugerencias, sin panel, sin acciones lejos de un ancla', () => {
		const { s } = abrir(new Memoria());
		expect(s.estado.cerca).toBe(true);
		expect(s.estado.panel).toBeNull();
		expect(s.estado.ancla).toBeNull();
	});

	test('cerrar sugerencias y caminar al faro sin bloqueos ni folio', () => {
		const { s, c, ir } = abrir(new Memoria());
		s.mostrarCerca(false);
		ir(anc('faro_entrada'), 240);
		expect(c.casilla).toEqual(anc('faro_entrada'));
		expect(s.estado.panel).toBeNull();
		expect(s.estado.ensayo).toBeNull();
	});

	test('cambiar de destino antes de llegar al horno no abre el horno a distancia', () => {
		const { s, c, correr } = abrir(new Memoria());
		s.irA('horno');
		let vioHorno = false;
		for (let t = 0; t < 1.2; t += 1 / 60) {
			c.avanzar(1 / 60);
			s.cuadro(c, true);
			if (s.estado.ancla) vioHorno = true;
		}
		expect(c.estado).toBe('caminando');
		c.irA(anc('mesa_molino'));
		correr(30);
		expect(vioHorno).toBe(false);
		expect(s.estado.ancla).toBe('mesa_molino');
		expect(s.estado.acciones).toContain('Abrir folio');
	});

	test('hornada, recarga y segunda hornada: dos panes, una anotación, cero duelos', () => {
		const almacen = new Memoria();
		let j = abrir(almacen);
		j.ir(anc('horno'));
		expect(j.s.estado.ancla).toBe('horno');
		for (const a of ['Amasar', 'Añadir leña', 'Hornear']) j.s.actuar(a);
		expect(j.s.estado.partida.pan).toBe(1);
		// Recargar la página: aparece en el horno con la partida guardada.
		j = abrir(almacen);
		expect(j.c.casilla).toEqual(anc('horno'));
		expect(j.s.estado.cerca).toBe(false);
		expect(j.s.estado.ancla).toBe('horno');
		for (const a of ['Amasar', 'Ventilar', 'Hornear']) j.s.actuar(a);
		expect(j.s.estado.partida.pan).toBe(2);
		expect(j.s.estado.partida.diario).toEqual(['pan']);
		expect(j.s.estado.partida.victorias).toBe(0);
	});

	test('compuerta abierta sigue activa tras recargar, sin lanzar hechizos', () => {
		const almacen = new Memoria();
		let j = abrir(almacen);
		j.ir(anc('pasarela_molino'));
		j.s.actuar('Examinar');
		j.ir(anc('galo'));
		j.s.actuar('Hablar');
		j.ir(anc('compuerta_vieja'));
		j.s.actuar('Abrir compuerta');
		j = abrir(almacen);
		expect(j.s.estado.partida.diario).toContain('molino');
		expect(j.s.estado.formulas).toEqual([]);
	});

	test('folio: velar-ri salpica, sei-velar-ri anota la fórmula; la compuerta real no cambia', () => {
		const { s, ir } = abrir(new Memoria());
		ir(anc('mesa_molino'));
		s.actuar('Abrir folio');
		expect(s.estado.panel).toBe('folio');
		expect(s.ensayar(['', 'velar', 'ri'])?.efecto).toBe('salpica');
		expect(s.estado.partida.diario).not.toContain('magia');
		expect(s.ensayar(['sei', 'velar', 'ri'])?.efecto).toBe('rueda');
		expect(s.estado.partida.diario).toContain('magia');
		expect(s.estado.partida.diario).not.toContain('molino');
		expect(s.estado.formulas).toEqual(['velar-ri', 'sei-velar-ri']);
		s.cerrar();
		expect(s.estado.panel).toBeNull();
	});

	test('el folio solo se abre en la mesa del molino', () => {
		const { s } = abrir(new Memoria());
		s.abrir('folio');
		expect(s.estado.panel).toBeNull();
		expect(s.ensayar(['sei', 'velar', 'ri'])).toBeNull();
	});

	test('con un panel abierto no se aceptan órdenes de caminar', () => {
		const { s, c } = abrir(new Memoria());
		s.abrir('diario');
		expect(s.puedeCaminar()).toBe(false);
		s.irA('horno');
		expect(c.destino).toBeNull();
		s.cerrar();
		expect(s.puedeCaminar()).toBe(true);
	});

	test('sendero: derrota anticipada, victoria y retirada sin perder nada; duelo pendiente se restaura', () => {
		const almacen = new Memoria();
		let j = abrir(almacen);
		j.ir(anc('horno'));
		for (const a of ['Amasar', 'Añadir leña', 'Hornear']) j.s.actuar(a);
		j.ir(anc('arco_pueblo'));
		for (const a of ['Entrenar', 'Atacar', 'Atacar', 'Atacar']) j.s.actuar(a);
		expect(j.s.estado.partida.vida).toBe(0);
		expect(j.s.estado.partida.combate).toBe(false);
		j.s.cerrar();
		for (const a of ['Entrenar', 'Atacar', 'Cubrirse', 'Atacar']) j.s.actuar(a);
		expect(j.s.estado.partida.victorias).toBe(1);
		j.s.cerrar();
		j.s.actuar('Entrenar');
		j.s.actuar('Atacar');
		// Cerrar la página en mitad del entrenamiento: vuelve con el sendero abierto.
		j = abrir(almacen);
		expect(j.s.estado.partida.combate).toBe(true);
		expect(j.s.estado.panel).toBe('duelo');
		expect(j.s.puedeCaminar()).toBe(false);
		j.s.cerrar(); // no se cierra sin retirarse
		expect(j.s.estado.panel).toBe('duelo');
		j.s.actuar('Retirarse');
		expect(j.s.estado.partida.combate).toBe(false);
		expect(j.s.estado.partida.pan).toBe(1);
		expect(j.s.estado.partida.diario).toEqual(['pan', 'duelo']);
	});
});

describe('guardado', () => {
	test('se guarda tras cada parada y cada acción, no en cada cuadro', () => {
		const almacen = new Memoria();
		const { s, ir, correr } = abrir(almacen);
		ir(anc('horno'));
		const tras = almacen.escrituras;
		expect(tras).toBe(1);
		correr(5);
		expect(almacen.escrituras).toBe(tras);
		s.actuar('Amasar');
		expect(almacen.escrituras).toBe(tras + 1);
		const g = JSON.parse(almacen.getItem(CLAVE)!);
		expect(g.formato).toBe('aevora.partida');
		expect(g.v).toBe(1);
		expect(g.casilla).toEqual([...anc('horno')]);
		expect(typeof g.fecha).toBe('string');
	});

	test('casilla guardada inválida (agua o fuera del mapa) vuelve al inicio', () => {
		const almacen = new Memoria();
		abrir(almacen).ir(anc('horno'));
		const g = JSON.parse(almacen.getItem(CLAVE)!);
		almacen.setItem(CLAVE, JSON.stringify({ ...g, casilla: [...plano(30, 80)] })); // canal
		expect(mapa.bloqueada(...plano(30, 80))).toBe(true);
		expect(abrir(almacen).c.casilla).toEqual(anc('inicio'));
		almacen.setItem(CLAVE, JSON.stringify({ ...g, casilla: [999, 2] }));
		expect(abrir(almacen).c.casilla).toEqual(anc('inicio'));
	});

	test('una partida guardada antes de ampliar el pueblo conserva el pan y vuelve al inicio', () => {
		const almacen = new Memoria();
		const { s, ir } = abrir(almacen);
		ir(anc('horno'));
		s.actuar('Amasar');
		const g = JSON.parse(almacen.getItem(CLAVE)!);
		expect(g.mundo).toBe('arco-01×19/6');
		const { mundo: _, ...vieja } = g;
		almacen.setItem(CLAVE, JSON.stringify({ ...vieja, casilla: [46, 87] })); // el horno en el plano viejo
		const otra = abrir(almacen);
		expect(otra.c.casilla).toEqual(anc('inicio'));
		expect(otra.s.estado.partida.masa).toBe(1);
	});

	test('datos que no entiende: los respalda aparte y no borra entradas ajenas', () => {
		const almacen = new Memoria();
		almacen.setItem('otra.app', 'no tocar');
		almacen.setItem(CLAVE, '{"formato":"viejo"}');
		const { s, ir } = abrir(almacen);
		expect(s.estado.aviso).toContain('guardé aparte');
		const respaldo = [...almacen.datos.keys()].find((k) => k.startsWith(`${CLAVE}.respaldo.`));
		expect(respaldo && almacen.getItem(respaldo)).toBe('{"formato":"viejo"}');
		ir(anc('horno'));
		expect(almacen.getItem('otra.app')).toBe('no tocar');
		expect(JSON.parse(almacen.getItem(CLAVE)!).formato).toBe('aevora.partida');
	});

	test('almacenamiento bloqueado: se juega en memoria y se avisa', () => {
		const bloqueado: Almacen = {
			getItem: () => {
				throw new Error('SecurityError');
			},
			setItem: () => {
				throw new Error('SecurityError');
			}
		};
		const { s, ir } = abrir(bloqueado);
		expect(s.estado.temporal).toBe(true);
		expect(s.estado.aviso).toBeTruthy();
		ir(anc('horno'));
		s.actuar('Amasar');
		expect(s.estado.partida.masa).toBe(1);
	});

	test('almacenamiento lleno al escribir: pasa a modo temporal sin romper', () => {
		const lleno = new Memoria();
		lleno.setItem = () => {
			throw new Error('QuotaExceededError');
		};
		const { s, ir } = abrir(lleno);
		expect(s.estado.temporal).toBe(false);
		ir(anc('horno'));
		expect(s.estado.temporal).toBe(true);
		expect(s.estado.aviso).toBeTruthy();
	});
});
