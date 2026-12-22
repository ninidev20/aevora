<script lang="ts">
	// Masa y calor del horno, con dibujo y con la pista en texto (la misma de la partida).
	import type { Partida } from '../nucleo/partida';
	let { partida, texto }: { partida: Partida; texto: string } = $props();
	const fuego = ['#5b4a3a', '#f2a13e', '#8d8d8d'];
</script>

<div class="horno">
	<svg viewBox="0 0 120 44" aria-hidden="true">
		{#if partida.masa}
			<ellipse cx="30" cy="26" rx="22" ry="12" fill="#efd6a8" stroke="#b9925a" stroke-width="2" />
		{:else}
			<path d="M10 28 Q14 14 28 16 L31 22 L35 15 Q50 16 50 28 Q46 38 30 38 L27 31 L23 38 Q10 37 10 28Z" fill="#e3c796" stroke="#9c7745" stroke-width="2" />
		{/if}
		<path d="M70 38 Q70 8 92 8 Q114 8 114 38Z" fill="#9b7b5f" />
		<path d="M82 38 Q82 22 92 22 Q102 22 102 38Z" fill={fuego[partida.horno]} />
		{#if partida.horno === 2}
			<circle cx="96" cy="6" r="4" fill="#bbb" opacity=".7" /><circle cx="102" cy="2" r="3" fill="#ccc" opacity=".6" />
		{/if}
	</svg>
	<p>{texto}</p>
</div>

<style>
	.horno {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 6px 0;
	}
	svg {
		width: 110px;
		flex: none;
	}
	p {
		margin: 0;
		font-size: 14px;
		opacity: 0.9;
	}
</style>
