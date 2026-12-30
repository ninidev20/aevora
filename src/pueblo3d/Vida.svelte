<script lang="ts">
	// Lo que cada quien lleva encima de la cabeza: su vida, el pedazo que se acaba de perder y, al
	// apuntarle, cuánto se le iría. En manada es más angosta para que quepan todas en un teléfono.
	import type { Ser } from '../nucleo/pelea';
	import type { Previa } from './combate';

	let { s, queda, previa, blanco, angosta, tinte }: { s: Ser; queda: number; previa: Previa | undefined; blanco: boolean; angosta: boolean; tinte: string | undefined } = $props();
	const pct = (n: number) => `${(n / s.vidaMax) * 100}%`;
	const quita = $derived(Math.min(queda, previa?.daño ?? 0));
</script>

<div class={['encima', { angosta, fuera: !queda, blanco }]} data-id={s.id} style:--tinte={tinte}>
	{#if previa}
		<div class={['previa', { chica: !blanco }]} role={blanco ? 'status' : undefined}>
			<b>−{previa.daño}</b>
			{#if blanco}
				<small>{previa.pega} − {previa.aguanta}</small>
				{#if previa.masque}<small class={previa.flanco}>{previa.flanco} +{previa.masque} %</small>{/if}
			{/if}
		</div>
	{/if}
	<div class={['vida', { rival: s.bando === 1, poca: queda * 3 <= s.vidaMax }]}>
		<i class="perdida" style:width={pct(queda)}></i>
		<i class="llena" style:width={pct(queda)}></i>
		{#if quita}<i class="quita" style:left={pct(queda - quita)} style:width={pct(quita)}></i>{/if}
		<b>{queda}</b>
	</div>
	<span class="hilo"></span>
</div>

<style>
	.encima {
		position: absolute;
		top: 0;
		left: 0;
		display: grid;
		justify-items: center;
		gap: 4px;
		will-change: transform;
	}
	.blanco {
		z-index: 2;
	}
	.vida {
		position: relative;
		width: 58px;
		height: 15px;
		overflow: hidden;
		background: #0c1c25;
		border: 1.5px solid #0c1c25;
		border-radius: 5px;
		box-shadow: 0 0 0 1px #fff3d7aa;
	}
	.vida.rival {
		width: 66px;
	}
	.angosta .vida {
		width: 42px;
	}
	.blanco .vida {
		box-shadow: 0 0 0 2px #ffdb8b;
	}
	.vida i {
		position: absolute;
		inset: 0 auto 0 0;
	}
	.vida .llena {
		background: var(--tinte, #6cc465);
		background: linear-gradient(color-mix(in srgb, var(--tinte, #6cc465), #fff 25%), var(--tinte, #5fb45c));
		transition: width 0.12s;
	}
	.vida.poca .llena {
		background: linear-gradient(#ffc25c, #ee7b3d);
	}
	.vida.rival .llena {
		background: linear-gradient(#ff8a78, #cf3f33);
	}
	/* El pedazo que se acaba de perder: se queda un instante en claro y luego baja. */
	.vida .perdida {
		background: #fff3c4;
		transition: width 0.45s 0.4s cubic-bezier(0.5, 0, 0.6, 1);
	}
	.vida .quita {
		background: #fff3c4;
		animation: late 0.7s infinite alternate;
	}
	@keyframes late {
		from {
			opacity: 0.95;
		}
		to {
			opacity: 0.25;
		}
	}
	.vida b {
		position: relative;
		display: block;
		font: 800 11.5px/12px system-ui, sans-serif;
		text-align: center;
		color: #fff;
		text-shadow: 0 0 2px #000, 0 1px 2px #000, 0 0 3px #000;
	}
	/* Si se corrió para no taparse con otra, un hilo la une a su dueño. */
	.hilo {
		position: absolute;
		top: 100%;
		width: 2px;
		height: var(--hilo, 0);
		background: #fff3d7;
		box-shadow: 0 0 0 1px #0c1c25aa;
	}
	.fuera {
		opacity: 0;
		transition: opacity 0.4s 0.5s;
	}
	.previa {
		display: grid;
		justify-items: center;
		gap: 2px;
		padding: 5px 9px;
		background: #14303cf2;
		border: 1px solid #ffdb8b;
		border-radius: 9px;
		white-space: nowrap;
	}
	.previa.chica {
		padding: 1px 5px;
		border-color: #f1d7a866;
		border-radius: 6px;
	}
	.previa b {
		font: 800 21px/1 system-ui, sans-serif;
		color: #ffd23f;
	}
	.chica b {
		font-size: 13px;
		color: #fff3d7;
	}
	.previa small {
		font: 600 11px/1.35 system-ui, sans-serif;
		color: #fff3d7;
	}
	.previa small.lado {
		color: #ffb52e;
	}
	.previa small.espalda {
		color: #ff8a52;
	}
</style>
