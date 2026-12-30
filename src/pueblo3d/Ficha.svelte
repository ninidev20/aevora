<script lang="ts">
	// La ficha de cualquiera que participa: lo que tiene, lo que le pasa, por qué y hasta cuándo. En la
	// tuya además se ordenan las habilidades.
	import { aguanta, ALTURA, BASE, habilidad, piedraDe, ser, type Ser } from '../nucleo/pelea';
	import type { Combate, Vista } from './combate';
	import Icono from './Icono.svelte';

	let { id, combate, v, victorias, cerrar, foco }: { id: string; combate: Combate; v: Vista | null; victorias: number; cerrar: () => void; foco: (el: HTMLElement) => () => void } = $props();
	const quieta: Ser = $derived.by(() => {
		const r = piedraDe(victorias);
		return { id: 'piedra', nombre: 'Piedra con cristales', bando: 1, x: 0, y: 0, vida: r.vidaMax, mana: 0, manaMax: 0, estados: [], ...r };
	});
	const s = $derived(v ? ser(v.p, id) : quieta);
	const mia = $derived(id === 'yo');
	const DICE: Record<string, [string, string]> = {
		cubierto: ['En guardia', 'Aguantas el doble y no te pueden empujar. Hasta tu próximo turno.'],
		aturdida: ['Aturdida', 'No aguanta nada y pierde su próximo turno.'],
		conjurando: ['Conjura', 'No se mueve mientras sostiene la lluvia de cristales. Si rompes todos los cristales, se aturde.'],
		cristal: ['Piel de cristal', 'Las flechas no le hacen nada. Le dura dos turnos suyos.'],
		furia: ['Furiosa', 'Con un tercio de vida o menos pega más, camina más y conjura más seguido.']
	};
	const intento = $derived(!mia && v?.p.intento);
</script>

<div class="fondo">
	<div class="caja" role="dialog" aria-modal="true" aria-labelledby="ficha" {@attach foco}>
		<h2 id="ficha">{mia ? 'Tu ficha' : s.nombre}</h2>
		{#if !mia}<p>Una roca vieja que cuida el claro. Pega de cerca, rueda en línea recta y a veces conjura.{victorias ? ` Ya le ganaste ${victorias} ${victorias === 1 ? 'vez' : 'veces'} y cada vez vuelve más fuerte.` : ''}</p>{/if}
		<dl>
			<div><dt>Vida</dt><dd>{s.vida} de {s.vidaMax}</dd></div>
			{#if s.manaMax}<div><dt>Maná</dt><dd>{s.mana} de {s.manaMax}</dd></div>{/if}
			<div><dt>Ataque</dt><dd>{s.ataque}{#if mia && s.ataque > BASE.ataque}<small>{BASE.ataque} + {s.ataque - BASE.ataque} de práctica</small>{/if}</dd></div>
			<div><dt>Aguante</dt><dd>{aguanta(s)}{#if aguanta(s) !== s.aguante}<small>normal {s.aguante}</small>{:else if mia && s.aguante > BASE.aguante}<small>{BASE.aguante} + {s.aguante - BASE.aguante} de práctica</small>{/if}</dd></div>
		</dl>
		{#each s.estados as e (e.id)}<p class="estado"><b>{DICE[e.id][0]}.</b> {DICE[e.id][1]}</p>{/each}
		{#if intento}<p class="estado"><b>{intento.tipo === 'rodar' ? 'Prepara: rodar.' : 'Prepara: lluvia de cristales.'}</b> {intento.tipo === 'rodar' ? 'Sigue la línea roja, empuja dos casillas y se aturde si choca con una roca.' : `Cae ${intento.faltan === 2 ? 'en dos turnos' : 'al terminar este turno'} sobre las franjas rojas.`}</p>{/if}
		{#if mia}
			<p>El daño es lo que pega uno menos lo que aguanta el otro. Desde arriba pegas {ALTURA} más. Cada golpe que das sube tu ataque, y cada uno que recibes, tu aguante.</p>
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
