// Los sonidos de la pelea, hechos al momento con Web Audio: no se descarga nada. El navegador solo deja
// sonar después de un toque, así que el audio se abre con la primera orden de quien juega.
let ctx: AudioContext | null = null;
let salida: GainNode;
let ruidoBase: AudioBuffer;
let mudo = false;

export const silenciar = (v: boolean) => {
	mudo = v;
	if (ctx) salida.gain.value = v ? 0 : 0.5;
};
export function despertar(): void {
	if (mudo && !ctx) return;
	try {
		if (!ctx) {
			ctx = new AudioContext();
			const junta = ctx.createDynamicsCompressor();
			salida = ctx.createGain();
			salida.gain.value = mudo ? 0 : 0.5;
			salida.connect(junta).connect(ctx.destination);
			ruidoBase = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
			const d = ruidoBase.getChannelData(0);
			for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
		}
		if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
	} catch {
		ctx = null;
	}
}
function tono(tipo: OscillatorType, de: number, a: number, dura: number, vol: number, en = 0): void {
	const t = ctx!.currentTime + en;
	const o = ctx!.createOscillator();
	const g = ctx!.createGain();
	o.type = tipo;
	o.frequency.setValueAtTime(de, t);
	o.frequency.exponentialRampToValueAtTime(Math.max(20, a), t + dura);
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
	o.connect(g).connect(salida);
	o.start(t);
	o.stop(t + dura + 0.02);
}
function ruido(filtro: BiquadFilterType, de: number, a: number, dura: number, vol: number, en = 0, q = 1): void {
	const t = ctx!.currentTime + en;
	const s = ctx!.createBufferSource();
	s.buffer = ruidoBase;
	const f = ctx!.createBiquadFilter();
	f.type = filtro;
	f.Q.value = q;
	f.frequency.setValueAtTime(de, t);
	f.frequency.exponentialRampToValueAtTime(Math.max(30, a), t + dura);
	const g = ctx!.createGain();
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
	g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
	s.connect(f).connect(g).connect(salida);
	s.start(t, Math.random() * 0.5, dura + 0.05);
}
const campana = (hz: number, vol: number, en = 0, dura = 0.5) => {
	tono('sine', hz, hz * 0.995, dura, vol, en);
	tono('sine', hz * 2.76, hz * 2.75, dura * 0.5, vol * 0.4, en);
};
const SONIDOS: Record<string, () => void> = {
	toque: () => tono('triangle', 620, 760, 0.06, 0.12),
	paso: () => ruido('lowpass', 900, 300, 0.07, 0.22),
	salto: () => tono('sine', 240, 430, 0.12, 0.14),
	aire: () => ruido('bandpass', 700, 3200, 0.14, 0.4, 0, 1.4),
	tajo: () => {
		// Metal contra piedra: chasquido, cuerpo grave y un filo que queda sonando.
		ruido('highpass', 2600, 1400, 0.09, 0.7);
		tono('sine', 190, 52, 0.2, 0.9);
		tono('square', 1480, 1100, 0.07, 0.1);
		campana(2100, 0.07, 0.01, 0.3);
	},
	fuerte: () => {
		ruido('lowpass', 2400, 160, 0.34, 0.9);
		tono('sine', 150, 34, 0.42, 1);
		tono('triangle', 90, 40, 0.3, 0.6);
	},
	espalda: () => {
		ruido('bandpass', 900, 220, 0.2, 1);
		tono('square', 220, 46, 0.26, 0.5);
		campana(1480, 0.16, 0.02, 0.5);
	},
	cuerda: () => {
		tono('triangle', 300, 150, 0.13, 0.4);
		ruido('bandpass', 2600, 900, 0.09, 0.25);
	},
	clavada: () => {
		ruido('highpass', 1800, 900, 0.06, 0.5);
		tono('sine', 260, 90, 0.1, 0.6);
	},
	chispa: () => {
		tono('sawtooth', 500, 1700, 0.16, 0.12);
		campana(1320, 0.12, 0.08, 0.35);
	},
	zas: () => {
		ruido('bandpass', 4200, 900, 0.16, 0.5, 0, 0.8);
		campana(990, 0.16, 0, 0.4);
		tono('sine', 220, 70, 0.15, 0.6);
	},
	dolor: () => {
		tono('sine', 170, 48, 0.24, 0.9);
		ruido('lowpass', 1500, 260, 0.16, 0.6);
		tono('sawtooth', 330, 190, 0.12, 0.1);
	},
	escudo: () => {
		campana(660, 0.25, 0, 0.5);
		ruido('highpass', 3000, 2000, 0.05, 0.4);
		tono('sine', 140, 80, 0.12, 0.5);
	},
	cubrir: () => campana(520, 0.16, 0, 0.4),
	nada: () => campana(1900, 0.1, 0, 0.25),
	rodar: () => {
		ruido('lowpass', 260, 700, 0.5, 0.8);
		tono('sine', 60, 95, 0.5, 0.5);
	},
	conjuro: () => [392, 466, 622, 784].forEach((f, i) => campana(f, 0.11, i * 0.09, 0.9)),
	quiebra: () => {
		[2300, 3100, 2700, 3900].forEach((f, i) => campana(f, 0.12, i * 0.035, 0.3));
		ruido('highpass', 5000, 3000, 0.2, 0.35);
	},
	lluvia: () => {
		for (let i = 0; i < 9; i++) campana(1500 + ((i * 577) % 1700), 0.07, i * 0.045, 0.22);
		ruido('lowpass', 3000, 200, 0.5, 0.7, 0.2);
	},
	pan: () => [523, 659, 784].forEach((f, i) => tono('triangle', f, f, 0.16, 0.2, i * 0.07)),
	sube: () => [784, 1047].forEach((f, i) => tono('triangle', f, f, 0.11, 0.13, i * 0.06)),
	turno: () => [392, 587].forEach((f, i) => tono('triangle', f, f, 0.16, 0.2, i * 0.09)),
	rival: () => [262, 208].forEach((f, i) => tono('triangle', f, f, 0.2, 0.22, i * 0.1)),
	reloj: () => tono('square', 1050, 1000, 0.03, 0.07),
	polen: () => {
		ruido('bandpass', 1800, 5200, 0.24, 0.35, 0, 0.7);
		campana(1175, 0.07, 0.03, 0.4);
	},
	cae: () => {
		tono('triangle', 420, 120, 0.24, 0.35);
		ruido('highpass', 2400, 5000, 0.18, 0.22, 0.12);
	},
	furia: () => {
		tono('sawtooth', 70, 150, 0.6, 0.3);
		ruido('lowpass', 300, 1500, 0.6, 0.6);
	},
	gana: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tono('triangle', f, f, 0.42, 0.22, i * 0.12)),
	pierde: () => [392, 349, 294, 220].forEach((f, i) => tono('triangle', f, f * 0.98, 0.42, 0.2, i * 0.17))
};
export function sonar(que: string): void {
	if (!ctx || mudo || ctx.state !== 'running') return;
	SONIDOS[que]?.();
}
/** Un toque de vibración en el teléfono, si lo permite. */
export function vibrar(ms: number | number[]): void {
	if (!mudo) navigator.vibrate?.(ms);
}
