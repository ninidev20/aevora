// El folio I del grimorio: un banco de ensayo donde se arma una fórmula con tres piezas (prefijo,
// raíz y final) y se ve qué hace. Adaptado de la maqueta de Arais (folio/motor.mjs). Ocho fórmulas
// posibles; solo una mueve la rueda de prueba, y los resultados parciales dicen qué cambiar.
// La rueda es de la mesa: no abre la compuerta del mundo.

export const PIEZAS = [
	['', 'sei'],
	['kar', 'velar'],
	['el', 'ri']
] as const;

export type Efecto = 'agua' | 'fuego' | 'mecha' | 'llama' | 'rueda' | 'salpica';
export type Seleccion = [string, string, string];

export interface Lanzamiento {
	formula: string;
	efecto: Efecto;
	texto: string;
}

const TEXTOS: Record<Efecto, string> = {
	agua: 'Encuentras el agua en la acequia. El chorro sigue cayendo fuera del canal.',
	fuego: 'Detectas fuego en el farol. El canal sigue seco.',
	mecha: 'La llama se afina y atraviesa el aro del farol. ¿Qué raíz cambiarías para guiar el agua?',
	llama: 'La llama se curva hacia el aro y roza el metal. El agua sigue su curso.',
	salpica: '¡El agua gira! El chorro es demasiado ancho y se derrama. Compara con la llama que pasa por el aro.',
	rueda: 'El chorro cruza la ranura. La rueda de prueba gira. Anotas el descubrimiento.'
};

export function lanzar(sel: readonly string[]): Lanzamiento {
	if (!Array.isArray(sel) || sel.length !== 3 || !PIEZAS.every((v, i) => (v as readonly string[]).includes(sel[i]))) throw new Error('Fórmula incompleta');
	const [s, r, f] = sel;
	const agua = r === 'velar';
	const formula = sel.filter(Boolean).join('-');
	const efecto: Efecto = f === 'el' ? (agua ? 'agua' : 'fuego') : !agua ? (s ? 'mecha' : 'llama') : s ? 'rueda' : 'salpica';
	return { formula, efecto, texto: (s && f === 'el' ? 'Concentras la búsqueda en un punto. ' : '') + TEXTOS[efecto] };
}

export interface Ensayo extends Lanzamiento {
	/** Primera vez que esta fórmula mueve la rueda. */
	primera: boolean;
	historial: string[];
}

/** Lanza y anota la fórmula en el historial de ensayos (sin repetir). */
export function probar(historial: readonly string[], sel: readonly string[]): Ensayo {
	const r = lanzar(sel);
	const prev = new Set(historial);
	const primera = r.efecto === 'rueda' && !prev.has(r.formula);
	prev.add(r.formula);
	if (!primera && r.efecto === 'rueda') r.texto = 'El agua vuelve a mover la rueda. Ya anotaste esta fórmula.';
	return { ...r, primera, historial: [...prev] };
}

/** Una fórmula de este folio, tal como se guarda en el historial. */
export const esFormula = (x: unknown): x is string => typeof x === 'string' && /^(sei-)?(kar|velar)-(el|ri)$/.test(x);

/** Los tres ejemplos ilustrados del copista. */
export const EJEMPLOS = [
	{ palabra: 'kar-el', texto: 'Localiza una llama.' },
	{ palabra: 'velar-el', texto: 'Localiza agua.' },
	{ palabra: 'sei-kar-ri', texto: 'Guía la llama por un aro estrecho.' }
] as const;
