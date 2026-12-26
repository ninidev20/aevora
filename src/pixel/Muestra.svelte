<script lang="ts">
	// Lo que va encima del lienzo: el nombre, el aviso de que las piezas son provisionales, los
	// botones de acercar y la tarjeta del lugar donde está parado el personaje.
	import type { Estado, Sesion } from '../juego/sesion';
	import { NOMBRES, pista } from '../nucleo/partida';

	let { sesion, zoom, visibles }: { sesion: Sesion; zoom: (d: number) => void; visibles: ReadonlySet<string> } = $props();
	// svelte-ignore state_referenced_locally
	let e: Estado = $state(sesion.estado);
	$effect(() => {
		const quitar = sesion.subscribe((v) => (e = v));
		return () => void quitar();
	});
	let ayuda = $state(true);
	const aqui = $derived(e.ancla && visibles.has(e.ancla) ? e.ancla : null);
	$effect(() => {
		if (aqui) ayuda = false;
	});
</script>

<header>
	<h1>Aevora</h1>
	<p>Muestra en pixel art, con piezas provisionales</p>
</header>

<div class="zoom">
	<button type="button" onclick={() => zoom(1)} aria-label="Acercar">+</button>
	<button type="button" onclick={() => zoom(-1)} aria-label="Alejar">−</button>
</div>

{#if aqui}
	<section class="caja" aria-labelledby="lugar">
		<h2 id="lugar">{NOMBRES[aqui]}{#if aqui === 'horno' && e.partida.pan}<span>Pan: {e.partida.pan}</span>{/if}</h2>
		{#if e.anuncio}
			{#key e.turno}<p role="status">{e.anuncio}</p>{/key}
		{:else if aqui === 'horno'}
			<p>{pista(e.partida)}</p>
		{/if}
		<div class="opciones">
			{#each e.acciones as a (a)}
				<button type="button" onclick={() => sesion.actuar(a)}>{a}</button>
			{/each}
		</div>
	</section>
{:else if ayuda}
	<section class="caja ayuda">
		<p>Toca el suelo para caminar. Donde veas un rombo turquesa hay algo que hacer.</p>
		<div class="opciones"><button type="button" onclick={() => (ayuda = false)}>Entendido</button></div>
	</section>
{/if}

<style>
	header {
		position: fixed;
		top: max(10px, env(safe-area-inset-top));
		left: 12px;
		right: 64px;
		pointer-events: none;
		color: #fff6e0;
		text-shadow: 2px 2px 0 #3a2234, -1px 1px 0 #3a2234, 1px -1px 0 #3a2234, -1px -1px 0 #3a2234;
	}
	h1 {
		margin: 0;
		font: 700 24px/1 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
		letter-spacing: 0.04em;
	}
	header p {
		margin: 5px 0 0;
		font-size: 13px;
		font-weight: 600;
	}
	button {
		min-height: 44px;
		padding: 0 14px;
		border: 0;
		border-radius: 3px;
		background: #ffd66b;
		color: #3a2234;
		font: 700 15px/1 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
		box-shadow: inset 0 -4px 0 #dd9d3f, 0 0 0 3px #3a2234;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:active {
		box-shadow: inset 0 4px 0 #dd9d3f, 0 0 0 3px #3a2234;
	}
	button:focus-visible {
		outline: 3px solid #7ff5e4;
		outline-offset: 4px;
	}
	.zoom {
		position: fixed;
		top: max(12px, env(safe-area-inset-top));
		right: 14px;
		display: grid;
		gap: 9px;
	}
	.zoom button {
		width: 44px;
		padding: 0;
		font-size: 22px;
		background: #fbeccb;
		box-shadow: inset 0 -4px 0 #d9bd95, 0 0 0 3px #3a2234;
	}
	.caja {
		position: fixed;
		left: 50%;
		bottom: max(16px, env(safe-area-inset-bottom));
		transform: translateX(-50%);
		width: min(440px, calc(100vw - 28px));
		padding: 13px 15px 16px;
		background: #fbeccb;
		color: #3a2234;
		border-radius: 4px;
		box-shadow: inset 0 0 0 3px #e2c18e, 0 0 0 3px #3a2234, 0 7px 0 rgba(40, 24, 56, 0.35);
	}
	h2 {
		display: flex;
		justify-content: space-between;
		margin: 0 0 6px;
		font: 700 18px/1.2 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
	}
	h2 span {
		font-size: 15px;
		color: #9a5a22;
	}
	.caja p {
		margin: 0 0 13px;
		font-size: 15px;
		line-height: 1.4;
	}
	.opciones {
		display: flex;
		flex-wrap: wrap;
		gap: 11px;
	}
	.opciones button {
		flex: 1 1 auto;
	}
</style>
