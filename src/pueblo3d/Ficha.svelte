<script lang="ts">
	// La ficha de cualquiera que participa: lo que tiene, lo que le pasa, por qué y hasta cuándo. En la
	// tuya además se ordenan las habilidades.
	import { aguanta, BASE, FLANCO, habilidad, manadaDe, piedraDe, ser, type Rival, type Ser } from '../nucleo/pelea';
	import type { Combate, Vista } from './combate';
	import Icono from './Icono.svelte';

	let { id, combate, v, victorias, cerrar, foco }: { id: string; combate: Combate; v: Vista | null; victorias: number; cerrar: () => void; foco: (el: HTMLElement) => () => void } = $props();
	const NOMBRE: Record<Rival, string> = { piedra: 'Piedra con cristales', tortuga: 'Tortuga de musgo', polilla: 'Polilla de hojas' };
	const COMO: Record<Rival, string> = {
		piedra: 'Una roca vieja que cuida el claro. Pega de cerca, lanza cristales, rueda en línea recta y a veces conjura.',
		tortuga: 'Lleva musgo por caparazón y una bellota que ya brotó. Se te acerca y muerde. Cuando le queda poca vida se guarda una vez, y ahí aguanta el doble.',
		polilla: 'Un copo de pelusa con alas de hoja. Se queda lejos y sopla polen, que te quita un paso del próximo turno. Una roca o un cuerpo de por medio la tapan.'
	};
	const clase = $derived((id.split('-')[0] === 'yo' ? 'persona' : id.split('-')[0]) as Ser['clase']);
	const mia = $derived(clase === 'persona');
	/** Sin pelea: cómo saldría ahora mismo. */
	const quieta: Ser = $derived.by(() => {
		const r = clase === 'tortuga' || clase === 'polilla' ? manadaDe(clase, combate.practica) : piedraDe(victorias);
		return { id, clase, nombre: NOMBRE[clase as Rival] ?? '', bando: 1, x: 0, y: 0, vida: r.vidaMax, mira: [0, 1], mana: 0, manaMax: 0, estados: [], arma: 'espada', intento: null, conjuro: 0, tiro: 0, entreno: 0, ...r };
	});
	const s = $derived((v && ser(v.p, id)) || quieta);
	const DICE: Record<string, [string, string]> = {
		cubierto: ['En guardia', 'Aguantas el doble y no te pueden empujar. Hasta tu próximo turno.'],
		aturdida: ['Aturdida', 'No aguanta nada y pierde su próximo turno.'],
		conjurando: ['Conjura', 'No se mueve mientras sostiene la lluvia de cristales. Si rompes todos los cristales, se aturde.'],
		cristal: ['Piel de cristal', 'Las flechas no le hacen nada. Le dura dos turnos suyos.'],
		polen: ['Polen', 'El próximo turno tiene un paso menos.'],
		furia: ['Furiosa', 'Con un tercio de vida o menos pega más, camina más y conjura más seguido.']
	};
	const intento = $derived(!mia && s.intento);
</script>

<div class="fondo">
	<div class="caja" role="dialog" aria-modal="true" aria-labelledby="ficha" {@attach foco}>
		<h2 id="ficha">{id === 'yo' ? 'Tu ficha' : s.nombre}</h2>
		{#if !mia}<p>{COMO[clase as Rival]}{clase === 'piedra' && victorias ? ` Ya le ganaste ${victorias} ${victorias === 1 ? 'vez' : 'veces'} y cada vez vuelve más fuerte.` : ''}</p>{/if}
		<dl>
			<div><dt>Vida</dt><dd>{s.vida} de {s.vidaMax}</dd></div>
			{#if s.manaMax}<div><dt>Maná</dt><dd>{s.mana} de {s.manaMax}</dd></div>{/if}
			<div><dt>Ataque</dt><dd>{s.ataque}{#if mia && s.ataque > BASE.ataque}<small>{BASE.ataque} + {s.ataque - BASE.ataque} de práctica</small>{/if}</dd></div>
			<div><dt>Aguante</dt><dd>{aguanta(s)}{#if aguanta(s) !== s.aguante}<small>normal {s.aguante}</small>{:else if mia && s.aguante > BASE.aguante}<small>{BASE.aguante} + {s.aguante - BASE.aguante} de práctica</small>{/if}</dd></div>
		</dl>
		{#if !mia}<p class="mapa"><svg viewBox="0 0 60 60" aria-hidden="true"><rect x="17" y="17" width="26" height="26" rx="4" /><path class="f" d="M30 57l-8-9h16z" /><path class="l" d="M8 19h4v24H8zM48 19h4v24h-4z" /><path class="e" d="M17 5h26v7H17z" /></svg><span>De <b class="f">frente</b>, el daño normal. De <b class="l">lado</b>, {FLANCO.lado} % más. Por la <b class="e">espalda</b>, {FLANCO.espalda} % más. Al cerrar su turno se voltea para cuidarse{clase === 'piedra' ? '; mientras conjura o está aturdida, no' : ''}.</span></p>{/if}
		{#each s.estados as e (e.id)}<p class="estado"><b>{clase === 'tortuga' && e.id === 'cubierto' ? 'Se guarda' : DICE[e.id][0]}.</b> {clase === 'tortuga' && e.id === 'cubierto' ? 'Aguanta el doble y no la puedes empujar hasta que le toque.' : DICE[e.id][1]}</p>{/each}
		{#if intento}<p class="estado"><b>{intento.tipo === 'rodar' ? 'Prepara: rodar.' : 'Prepara: lluvia de cristales.'}</b> {intento.tipo === 'rodar' ? 'Sigue la línea roja, empuja dos casillas y se aturde si choca con una roca.' : `Cae ${intento.faltan === 2 ? 'en dos turnos' : 'al terminar este turno'} sobre las franjas rojas.`}</p>{/if}
		{#if mia}
			<p>El daño es lo que pega uno menos lo que aguanta el otro. De lado duele {FLANCO.lado} % más y por la espalda, {FLANCO.espalda} % más: fíjate hacia dónde quedas al terminar. Cada golpe que das sube tu ataque, y cada uno que recibes, tu aguante.</p>
			<h3>Ordena tus habilidades</h3>
			<ol>
				{#each v?.orden ?? [] as h, i (h)}
					<li><Icono id={h} /><span>{habilidad(h).nombre}</span><button type="button" class="suave" disabled={!i} onclick={() => combate.mover(h, -1)} aria-label={`Subir ${habilidad(h).nombre}`}>↑</button><button type="button" class="suave" disabled={i === 5} onclick={() => combate.mover(h, 1)} aria-label={`Bajar ${habilidad(h).nombre}`}>↓</button></li>
				{/each}
			</ol>
		{/if}
		<button type="button" class="cierra" data-foco onclick={cerrar}>Cerrar</button>
	</div>
</div>

<style>
	.fondo {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 12px;
		background: #0e213480;
		pointer-events: auto;
	}
	.caja {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
		width: min(420px, 100%);
		max-height: 100%;
		overflow: auto;
		padding: 14px 15px 16px;
		background: var(--panel);
		border: 1px solid #ffe4a361;
		border-radius: 14px;
		touch-action: pan-y;
	}
	h2,
	p,
	dl,
	ol {
		margin: 0;
	}
	h3 {
		margin: 4px 0 0;
		font: 700 16px/1.2 Georgia, serif;
	}
	p {
		font-size: 14.5px;
		line-height: 1.4;
	}
	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 7px;
	}
	dl div {
		padding: 7px 10px;
		background: #1d4150;
		border-radius: 9px;
	}
	dt {
		font-size: 12px;
		opacity: 0.8;
	}
	dd {
		margin: 0;
		font: 700 18px/1.2 Georgia, serif;
	}
	small {
		display: block;
		font: 500 12px/1.3 system-ui, sans-serif;
		color: #ffd98a;
	}
	.mapa {
		display: flex;
		align-items: center;
		gap: 11px;
	}
	.mapa svg {
		flex: none;
		width: 62px;
		height: 62px;
		fill: #96909a;
	}
	.mapa .f {
		fill: #fff6e0;
		color: #fff6e0;
	}
	.mapa .l {
		fill: #ffb52e;
		color: #ffb52e;
	}
	.mapa .e {
		fill: #ff7a52;
		color: #ff7a52;
	}
	.estado {
		padding: 7px 10px;
		background: #2f6a6c66;
		border-radius: 9px;
	}
	ol {
		display: grid;
		gap: 5px;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14.5px;
	}
	li span {
		flex: 1;
	}
	li button {
		width: 44px;
		padding: 0;
	}
	li .suave {
		background: #1d4150;
		border-color: #f1d7a866;
		box-shadow: 0 3px 0 #0f2630;
		color: #fff3d7;
	}
	li button:disabled {
		opacity: 0.4;
	}
</style>
