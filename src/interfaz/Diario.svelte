<script lang="ts">
	// El cuaderno: lo que se oyó, vio y logró, la bolsa y las fórmulas del folio.
	import type { Estado } from '../juego/sesion';
	import { diario } from '../nucleo/partida';
	let { estado, cerrar }: { estado: Estado; cerrar: () => void } = $props();
	const notas = $derived(diario(estado.partida));
	const aprendida = $derived(estado.partida.diario.includes('magia'));
</script>

<div class="cabeza">
	<h2>Diario</h2>
	<button type="button" class="cerrar" data-foco onclick={cerrar}>Cerrar</button>
</div>
{#if notas.length}
	<ol>
		{#each notas as n, i (i)}<li>{n}</li>{/each}
	</ol>
{:else}
	<p class="vacio">Todavía no anotaste nada. Lo que escuches, examines o logres queda aquí.</p>
{/if}
<h3>Bolsa</h3>
<p>{estado.partida.pan === 0 ? 'Sin pan todavía.' : estado.partida.pan === 1 ? '1 pan.' : `${estado.partida.pan} panes.`}{estado.partida.victorias ? ` Entrenamientos ganados: ${estado.partida.victorias}.` : ''}</p>
<h3>Folio I</h3>
{#if estado.formulas.length}
	<p>Ensayadas: {estado.formulas.join(' · ')}</p>
	{#if aprendida}<p>Aprendida: <b>sei-velar-ri</b>, guía un flujo estrecho.</p>{/if}
{:else}
	<p class="vacio">Sin ensayos. El folio está en la mesa del molino.</p>
{/if}
<p class="guardado">{estado.temporal ? 'La partida no se está guardando en este navegador.' : 'Se guarda en este dispositivo.'}</p>

<style>
	.cabeza {
		display: flex;
		justify-content: space-between;
		align-items: center;
		position: sticky;
		top: -12px;
		background: var(--panel, #14202a);
		padding: 4px 0;
	}
	h3 {
		margin: 14px 0 4px;
		font: 600 15px Georgia, serif;
		color: var(--acento, #f2c14e);
	}
	ol {
		margin: 8px 0;
		padding-left: 22px;
	}
	li {
		margin: 4px 0;
	}
	p {
		margin: 4px 0;
	}
	.vacio,
	.guardado {
		opacity: 0.75;
		font-size: 14px;
	}
	.guardado {
		margin-top: 12px;
	}
</style>
