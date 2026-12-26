<script lang="ts">
	// Entrenamiento del sendero: barra táctica compacta. El combate se ve en las casillas del mapa
	// (rival, distancia, alcance e intención); aquí quedan vida, intención, acciones y la retirada.
	// Es un entrenamiento simplificado, no el sistema táctico final.
	import { faseRival, opciones, pista, VIDA_MAX, type Partida } from '../nucleo/partida';
	let { partida, anuncio, turno, actuar, cerrar }: { partida: Partida; anuncio: string; turno: number; actuar: (a: string) => void; cerrar: () => void } = $props();
	const acciones = $derived(opciones(partida, 'arco_pueblo'));
	const fase = $derived(faseRival(partida));
	const intencion = ['Golpe cercano', 'Guardia', 'Carga'];
	const ayuda: Record<string, string> = {
		Atacar: 'Golpe cercano: 2 de daño si estás a una casilla.',
		Cubrirse: 'Te proteges de su golpe este turno.',
		Retroceder: 'Te alejas una casilla: su golpe no te alcanza.',
		Acercarse: 'Vuelves a una casilla de distancia.',
		Retirarse: 'Terminas el entrenamiento sin perder nada.'
	};
</script>

<section class="duelo" aria-labelledby="duelo-titulo">
	<div class="cabeza">
		<h2 id="duelo-titulo">Entrenamiento del sendero</h2>
		{#if partida.combate}<span class="dist">{partida.distancia === 1 ? 'A 1 casilla' : 'A 2 casillas'}</span>{/if}
	</div>
	<div class="vidas">
		<span>Tú <b class="pips" aria-label={`${partida.vida} de ${VIDA_MAX}`}>{'●'.repeat(partida.vida)}<i>{'○'.repeat(VIDA_MAX - partida.vida)}</i></b></span>
		<span>Rival <b class="pips rival" aria-label={`${partida.rival} de 4`}>{'●'.repeat(partida.rival)}<i>{'○'.repeat(4 - partida.rival)}</i></b></span>
	</div>
	{#if partida.combate}
		<p class="intencion"><b>{intencion[fase]}:</b> {pista(partida)}</p>
		{#key turno}{#if anuncio && anuncio !== pista(partida)}<p class="anuncio" role="status">{anuncio}</p>{/if}{/key}
		<div class="opciones">
			{#each acciones as a, i (a)}
				<button type="button" class={{ salida: a === 'Retirarse' }} title={ayuda[a]} data-foco={i === 0 ? true : undefined} onclick={() => actuar(a)}>{a}</button>
			{/each}
		</div>
	{:else}
		{#key turno}<p class="anuncio" role="status">{anuncio}</p>{/key}
		<div class="opciones"><button type="button" class="principal" data-foco onclick={cerrar}>Volver al sendero</button></div>
	{/if}
</section>

<style>
	.duelo {
		display: grid;
		gap: 4px;
	}
	.cabeza {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
	}
	.dist {
		font-size: 13px;
		color: var(--vivo, #7ff5e4);
		white-space: nowrap;
	}
	.vidas {
		display: flex;
		gap: 16px;
		font-size: 14px;
	}
	.pips {
		color: var(--vivo, #7ff5e4);
		letter-spacing: 2px;
	}
	.pips.rival {
		color: var(--peligro, #e94f37);
	}
	.pips i {
		font-style: normal;
		opacity: 0.45;
	}
	p {
		margin: 2px 0;
		font-size: 14px;
	}
	.intencion b {
		color: var(--acento, #f2c14e);
	}
	.anuncio {
		color: var(--vivo, #7ff5e4);
	}
	.opciones {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 4px;
	}
	.salida {
		border-color: rgba(242, 193, 78, 0.8) !important;
	}
</style>
