<script lang="ts">
	// Lo que va encima del lienzo: minimapa, acercar, la tarjeta del lugar, «Cerca de aquí», diario,
	// folio y entrenamiento. Usa los mismos paneles del juego con otro marco.
	import { tick } from 'svelte';
	import { CERCA, type Estado, type Sesion } from '../juego/sesion';
	import { NOMBRES, pista } from '../nucleo/partida';
	import Diario from '../interfaz/Diario.svelte';
	import Duelo from '../interfaz/Duelo.svelte';
	import Folio from '../interfaz/Folio.svelte';
	import type { Minimapa } from './minimapa';

	let { sesion, zoom, mini, irEnMini }: { sesion: Sesion; zoom: (d: number) => void; mini: Minimapa; irEnMini: (u: number, v: number) => void } = $props();
	// svelte-ignore state_referenced_locally
	let e: Estado = $state(sesion.estado);
	$effect(() => {
		const quitar = sesion.subscribe((v) => (e = v));
		return () => void quitar();
	});
	let confirmar = $state(false);
	$effect(() => {
		if (e.ancla !== 'arco_pueblo') confirmar = false;
	});
	/** El panel recibe el foco al abrirse y lo devuelve al cerrarse. */
	function foco(el: HTMLElement) {
		const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		void tick().then(() => el.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true }));
		return () => antes?.isConnected && antes.focus({ preventScroll: true });
	}
	const accion = (a: string) => (a === 'Entrenar' ? (confirmar = true) : sesion.actuar(a));
	function tocarMini(ev: MouseEvent) {
		const c = ev.currentTarget as HTMLCanvasElement;
		const r = c.getBoundingClientRect();
		irEnMini(((ev.clientX - r.left) / r.width) * c.width, ((ev.clientY - r.top) / r.height) * c.height);
	}
	function tecla(ev: KeyboardEvent) {
		if (ev.key !== 'Escape') return;
		if (confirmar) confirmar = false;
		else if (e.panel) sesion.cerrar();
		else if (e.cerca) sesion.mostrarCerca(false);
	}
</script>

<svelte:window onkeydown={tecla} />

<div class="todo">
	<header>
		<h1>Aevora</h1>
		<p>El pueblo del molino</p>
	</header>

	<div class="lado">
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<canvas class="mini" aria-label="Mapa del pueblo. Toca un punto para caminar hasta ahí." {@attach (c) => mini.montar(c)} onclick={tocarMini}></canvas>
		<div class="zoom">
			<button type="button" onclick={() => zoom(-1)} aria-label="Alejar">−</button>
			<button type="button" onclick={() => zoom(1)} aria-label="Acercar">+</button>
		</div>
	</div>

	{#if e.panel === 'duelo'}
		<div class="abajo">
			<div class="caja" role="region" aria-label="Entrenamiento del sendero" {@attach foco}>
				<Duelo partida={e.partida} anuncio={e.anuncio} turno={e.turno} actuar={(a: string) => sesion.actuar(a)} cerrar={() => sesion.cerrar()} />
			</div>
		</div>
	{:else if !e.panel}
		<div class="abajo">
			{#if e.aviso}
				<section class="caja aviso" role="status">
					<p>{e.aviso}</p>
					<button type="button" onclick={() => sesion.descartarAviso()}>Entendido</button>
				</section>
			{/if}
			{#if e.cerca}
				<section class="caja" aria-labelledby="cerca">
					<h2 id="cerca">Cerca de aquí</h2>
					<p>Toca el suelo para caminar, o elige a dónde ir. Donde veas un rombo turquesa hay algo que hacer.</p>
					<div class="opciones pares">
						{#each CERCA as c (c.ancla)}<button type="button" onclick={() => sesion.irA(c.ancla)}>{c.texto}</button>{/each}
					</div>
				</section>
			{:else if e.ancla}
				<section class="caja" aria-labelledby="lugar">
					<h2 id="lugar">{NOMBRES[e.ancla]}</h2>
					{#if confirmar}
						<p>¿Empezar el entrenamiento? Puedes retirarte cuando quieras sin perder nada.</p>
					{:else if e.anuncio}
						{#key e.turno}<p role="status">{e.anuncio}</p>{/key}
					{:else if e.ancla === 'horno'}
						<p>{pista(e.partida)}</p>
					{/if}
					<div class="opciones">
						{#if confirmar}
							<button type="button" onclick={() => { confirmar = false; sesion.actuar('Entrenar'); }}>Empezar</button>
							<button type="button" class="suave" onclick={() => (confirmar = false)}>Ahora no</button>
						{:else}
							{#each e.acciones as a (a)}<button type="button" onclick={() => accion(a)}>{a}</button>{/each}
						{/if}
					</div>
				</section>
			{/if}
			<nav>
				<button type="button" class="suave" aria-pressed={e.cerca} onclick={() => sesion.mostrarCerca(!e.cerca)}>Cerca de aquí</button>
				<button type="button" class="suave" onclick={() => sesion.abrir('diario')}>Diario{e.partida.diario.length ? ` · ${e.partida.diario.length}` : ''}</button>
				<span>Pan: {e.partida.pan}</span>
			</nav>
		</div>
	{:else}
		<div class="fondo">
			<div class="caja hoja-grande" role="dialog" aria-modal="true" aria-label={e.panel === 'diario' ? 'Diario' : 'Folio I'} {@attach foco}>
				{#if e.panel === 'diario'}
					<Diario estado={e} cerrar={() => sesion.cerrar()} />
				{:else}
					<Folio formulas={e.formulas} ensayo={e.ensayo} aprendida={e.partida.diario.includes('magia')} ensayar={(s: string[]) => sesion.ensayar(s)} cerrar={() => sesion.cerrar()} />
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.todo {
		--panel: #fbeccb;
		--acento: #96521c;
		--vivo: #0f6f68;
		--peligro: #c2321f;
		--tinta: #3a2234;
		position: fixed;
		inset: 0;
		pointer-events: none;
		color: var(--tinta);
	}
	header {
		position: absolute;
		top: max(12px, env(safe-area-inset-top));
		left: 14px;
		color: #fff6e0;
		text-shadow: 2px 2px 0 #3a2234, -1px 1px 0 #3a2234, 1px -1px 0 #3a2234, -1px -1px 0 #3a2234;
	}
	h1 {
		margin: 0;
		font: 700 24px/1 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
		letter-spacing: 0.04em;
	}
	header p {
		max-width: calc(100vw - 196px);
		margin: 5px 0 0;
		font-size: 13px;
		font-weight: 600;
	}
	.todo :global(button) {
		min-height: 44px;
		padding: 0 14px;
		border: 0;
		border-radius: 3px;
		background: #ffd66b;
		color: var(--tinta);
		font: 700 15px/1.1 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
		box-shadow: inset 0 -4px 0 #dd9d3f, 0 0 0 3px var(--tinta);
		cursor: pointer;
		touch-action: manipulation;
		pointer-events: auto;
	}
	.todo :global(button:active) {
		box-shadow: inset 0 4px 0 #dd9d3f, 0 0 0 3px var(--tinta);
	}
	.todo :global(button:focus-visible) {
		outline: 3px solid #7ff5e4;
		outline-offset: 4px;
	}
	.todo .suave,
	.zoom button {
		background: #fbeccb;
		box-shadow: inset 0 -4px 0 #d9bd95, 0 0 0 3px var(--tinta);
	}
	.lado {
		position: absolute;
		top: max(10px, env(safe-area-inset-top));
		right: 12px;
		display: grid;
		justify-items: end;
		gap: 10px;
	}
	.mini {
		display: block;
		width: 152px;
		image-rendering: pixelated;
		pointer-events: auto;
		cursor: pointer;
		filter: drop-shadow(2px 0 0 #371332) drop-shadow(-2px 0 0 #371332) drop-shadow(0 2px 0 #371332) drop-shadow(0 -2px 0 #371332);
	}
	.zoom {
		display: flex;
		gap: 9px;
	}
	.zoom button {
		width: 44px;
		padding: 0;
		font-size: 22px;
	}
	.abajo {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(14px, env(safe-area-inset-bottom));
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 14px;
		padding: 0 14px;
	}
	.caja {
		width: min(440px, 100%);
		max-height: calc(100dvh - 260px);
		overflow: auto;
		padding: 13px 15px 16px;
		background: var(--panel);
		border-radius: 4px;
		box-shadow: inset 0 0 0 3px #e2c18e, 0 0 0 3px var(--tinta), 0 7px 0 rgba(40, 24, 56, 0.35);
		pointer-events: auto;
	}
	.todo :global(h2) {
		margin: 0 0 6px;
		font: 700 18px/1.2 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
	}
	.caja > p {
		margin: 0 0 13px;
		font-size: 15px;
		line-height: 1.4;
	}
	.opciones,
	.caja :global(.opciones) {
		display: flex;
		flex-wrap: wrap;
		gap: 11px;
		padding: 3px;
	}
	.opciones button,
	.caja :global(.opciones button) {
		flex: 1 1 auto;
	}
	.opciones.pares {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.todo .pares button {
		padding: 6px 8px;
		font-size: 14px;
	}
	.caja :global(.piezas),
	.caja :global(.piezas > div) {
		gap: 11px;
	}
	.caja :global(h3) {
		font: 700 16px/1.2 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif;
	}
	.aviso {
		display: flex;
		gap: 12px;
		align-items: center;
	}
	.aviso p {
		margin: 0;
	}
	nav {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		width: min(440px, 100%);
	}
	.todo nav button {
		padding: 0 12px;
		white-space: nowrap;
	}
	nav span {
		padding: 8px 10px;
		background: var(--tinta);
		color: #ffd66b;
		border-radius: 3px;
		font-weight: 700;
		font-size: 14px;
		white-space: nowrap;
	}
	.fondo {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: end center;
		padding: max(12px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom));
		background: rgba(40, 24, 56, 0.5);
		pointer-events: auto;
	}
	.hoja-grande {
		width: min(560px, 100%);
		max-height: 100%;
	}
	@media (max-width: 350px) {
		nav {
			gap: 8px;
		}
		.todo nav button {
			padding: 0 6px;
			font-size: 13px;
		}
		nav span {
			padding: 8px 7px;
			font-size: 13px;
		}
	}
	@media (min-width: 900px) {
		.mini {
			width: 304px;
		}
		.fondo {
			place-items: center;
		}
	}
</style>
