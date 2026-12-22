<script lang="ts">
	// Interfaz de la primera sesión: «Cerca de aquí», la tarjeta de acciones del ancla donde está
	// quieto el personaje, el diario, la bolsa y los paneles del folio y del sendero. Nada se abre
	// por obligación: todo es opcional y se puede cerrar.
	import { tick } from 'svelte';
	import type { Sesion, Estado } from '../juego/sesion';
	import { CERCA } from '../juego/sesion';
	import { NOMBRES, pista } from '../nucleo/partida';
	import Diario from './Diario.svelte';
	import Duelo from './Duelo.svelte';
	import Horno from './Horno.svelte';

	let { sesion }: { sesion: Sesion } = $props();
	// svelte-ignore state_referenced_locally
	let e: Estado = $state(sesion.estado);
	$effect(() => {
		const quitar = sesion.subscribe((v) => (e = v));
		return () => void quitar();
	});

	/** Confirmación antes de empezar el entrenamiento. */
	let confirmar = $state(false);
	let abridor: HTMLElement | null = null;
	let panelPrevio: Estado['panel'] = null;
	let panelEl: HTMLElement | null = $state(null);

	// Al abrir un panel, el foco entra; al cerrarlo, vuelve a quien lo abrió.
	$effect(() => {
		const p = e.panel;
		if (p && !panelPrevio) {
			abridor = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			tick().then(() => panelEl?.querySelector<HTMLElement>('[data-foco]')?.focus());
		} else if (!p && panelPrevio) {
			if (abridor?.isConnected) abridor.focus();
			else document.querySelector<HTMLElement>('#interfaz .chips button')?.focus();
		}
		panelPrevio = p;
	});
	$effect(() => {
		if (e.ancla !== 'arco_pueblo') confirmar = false;
	});

	function accion(a: string) {
		if (a === 'Entrenar') {
			confirmar = true;
			return;
		}
		sesion.actuar(a);
	}

	function tecla(ev: KeyboardEvent) {
		if (ev.key !== 'Escape') return;
		if (confirmar) confirmar = false;
		else if (e.panel) sesion.cerrar();
		else if (e.cerca) sesion.mostrarCerca(false);
	}

	let cargaFolio: Promise<typeof import('./Folio.svelte')> | null = null;
	const folio = () => (cargaFolio ??= import('./Folio.svelte'));
</script>

<svelte:window onkeydown={tecla} />

<div class="capa">
	{#if e.aviso}
		<div class="aviso" role="status">
			<span>{e.aviso}</span>
			<button type="button" onclick={() => sesion.descartarAviso()} aria-label="Cerrar aviso">×</button>
		</div>
	{/if}

	{#if !e.panel}
		{#if e.cerca}
			<section class="tarjeta cerca" aria-labelledby="cerca-titulo">
				<div class="cabeza">
					<h2 id="cerca-titulo">Cerca de aquí</h2>
					<button type="button" class="cerrar" onclick={() => sesion.mostrarCerca(false)} aria-label="Cerrar sugerencias">×</button>
				</div>
				<div class="opciones">
					{#each CERCA as c (c.ancla)}
						<button type="button" onclick={() => sesion.irA(c.ancla)}>{c.texto}</button>
					{/each}
				</div>
			</section>
		{:else if e.ancla}
			<section class="tarjeta accion" aria-labelledby="accion-titulo">
				<h2 id="accion-titulo">{NOMBRES[e.ancla]}</h2>
				{#if e.ancla === 'horno'}
					<Horno partida={e.partida} texto={pista(e.partida)} />
				{/if}
				{#if e.anuncio}
					{#key e.turno}<p class="anuncio" role="status">{e.anuncio}</p>{/key}
				{/if}
				{#if confirmar}
					<p>¿Empezar el entrenamiento? Puedes retirarte cuando quieras sin perder nada.</p>
					<div class="opciones">
						<button
							type="button"
							class="principal"
							onclick={() => {
								confirmar = false;
								sesion.actuar('Entrenar');
							}}>Empezar</button
						>
						<button type="button" onclick={() => (confirmar = false)}>Ahora no</button>
					</div>
				{:else}
					<div class="opciones">
						{#each e.acciones as a (a)}
							<button type="button" onclick={() => accion(a)} onpointerenter={() => a === 'Abrir folio' && folio()}>{a}</button>
						{/each}
					</div>
				{/if}
			</section>
		{/if}
	{/if}

	{#if e.panel !== 'duelo'}
	<div class="chips">
		<button type="button" onclick={() => sesion.mostrarCerca(!e.cerca)} aria-pressed={e.cerca} disabled={!!e.panel}>Cerca de aquí</button>
		<button type="button" onclick={() => sesion.abrir('diario')} disabled={!!e.panel}>Diario{e.partida.diario.length ? ` · ${e.partida.diario.length}` : ''}</button>
		<span class="bolsa" title="Tu bolsa">Pan {e.partida.pan}</span>
		{#if e.temporal}<span class="temporal" title="La partida no se está guardando">Sin guardar</span>{/if}
	</div>
	{/if}

	{#if e.panel === 'duelo'}
		<!-- El sendero no tapa el mapa: el combate se lee en las casillas. -->
		<div class="tarjeta tactica" bind:this={panelEl} role="region" aria-label="Entrenamiento del sendero">
			<Duelo partida={e.partida} anuncio={e.anuncio} turno={e.turno} actuar={(a: string) => sesion.actuar(a)} cerrar={() => sesion.cerrar()} />
		</div>
	{:else if e.panel}
		<div class="fondo">
			<div class="panel" bind:this={panelEl} role="dialog" aria-modal="true" aria-label={e.panel === 'diario' ? 'Diario' : 'Folio I'}>
				{#if e.panel === 'diario'}
					<Diario estado={e} cerrar={() => sesion.cerrar()} />
				{:else if e.panel === 'folio'}
					{#await folio()}
						<p class="cargando" data-foco tabindex="-1">Abriendo el folio…</p>
					{:then m}
						<m.default formulas={e.formulas} ensayo={e.ensayo} aprendida={e.partida.diario.includes('magia')} ensayar={(s: string[]) => sesion.ensayar(s)} cerrar={() => sesion.cerrar()} />
					{:catch}
						<p data-foco tabindex="-1">El folio no cargó. Revisa la conexión.</p>
						<button type="button" onclick={() => sesion.cerrar()}>Cerrar</button>
					{/await}
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.capa {
		position: fixed;
		inset: 0;
		pointer-events: none;
		font: 15px/1.35 system-ui, sans-serif;
		color: #fff4d6;
	}
	.capa :global(button) {
		font: inherit;
		font-weight: 600;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 22px;
		border: 1px solid rgba(127, 245, 228, 0.6);
		background: rgba(20, 28, 34, 0.92);
		color: #fff4d6;
		cursor: pointer;
	}
	.capa :global(button:focus-visible) {
		outline: 3px solid #f2c14e;
		outline-offset: 2px;
	}
	.capa :global(button:disabled) {
		opacity: 0.5;
		cursor: default;
	}
	.capa :global(button.principal) {
		background: #7ff5e4;
		color: #14202a;
		border-color: #7ff5e4;
	}
	.capa :global(h2) {
		margin: 0;
		font: 600 17px/1.2 Georgia, serif;
	}
	.tarjeta,
	.chips,
	.aviso,
	.fondo {
		pointer-events: auto;
	}
	.tarjeta {
		position: absolute;
		left: 10px;
		right: 10px;
		bottom: calc(118px + env(safe-area-inset-bottom));
		max-width: 420px;
		margin: 0 auto;
		max-height: calc(100dvh - 300px);
		min-height: 0;
		overflow: auto;
		background: rgba(20, 28, 34, 0.94);
		border: 1px solid rgba(242, 193, 78, 0.45);
		border-radius: 14px;
		padding: 10px 12px 12px;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
	}
	.tarjeta .cabeza {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.tarjeta p {
		margin: 6px 0;
	}
	.anuncio {
		color: #7ff5e4;
	}
	.opciones {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 8px;
	}
	.cerrar {
		min-width: 44px;
		padding: 0 !important;
		font-size: 20px !important;
	}
	.chips {
		position: absolute;
		left: 10px;
		right: 10px;
		bottom: calc(64px + env(safe-area-inset-bottom));
		display: flex;
		gap: 6px;
		align-items: center;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.chips > * {
		flex: none;
	}
	.bolsa,
	.temporal {
		padding: 4px 10px;
		border-radius: 12px;
		background: rgba(20, 28, 34, 0.85);
		font-size: 13px;
		white-space: nowrap;
	}
	.temporal {
		color: #f2c14e;
	}
	.aviso {
		position: absolute;
		top: calc(150px + env(safe-area-inset-top));
		left: 10px;
		right: 10px;
		max-width: 420px;
		margin: 0 auto;
		display: flex;
		gap: 8px;
		align-items: center;
		background: #3a2a14;
		border: 1px solid #f2c14e;
		border-radius: 12px;
		padding: 6px 6px 6px 12px;
		font-size: 14px;
	}
	.aviso span {
		flex: 1;
	}
	.fondo {
		position: absolute;
		inset: 0;
		background: rgba(8, 14, 18, 0.55);
		display: flex;
		align-items: flex-end;
		justify-content: center;
		padding: max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom));
	}
	.panel {
		width: 100%;
		max-width: 560px;
		max-height: 100%;
		overflow: auto;
		background: #14202a;
		border: 1px solid rgba(242, 193, 78, 0.5);
		border-radius: 16px;
		padding: 12px;
	}
	.tactica {
		bottom: calc(64px + env(safe-area-inset-bottom));
		max-height: calc(100dvh - 200px);
		border-color: rgba(233, 79, 55, 0.6);
	}
	.cargando {
		padding: 20px;
		text-align: center;
	}
</style>
