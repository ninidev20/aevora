<script lang="ts">
	// La barra de vida de quien pelea, para llevar encima de la cabeza: lo que queda, el pedazo que se
	// acaba de perder y, al apuntar, lo que se perdería.
	let { id, rival, queda, max, daño = 0 }: { id: string; rival: boolean; queda: number; max: number; daño?: number } = $props();
	const pct = (n: number) => `${(n / max) * 100}%`;
	const quita = $derived(Math.min(queda, daño));
</script>

<div class={['vida', { rival, poca: queda * 3 <= max, fuera: !queda }]} data-id={id}>
	<i class="perdida" style:width={pct(queda)}></i>
	<i class="llena" style:width={pct(queda)}></i>
	{#if quita}<i class="quita" style:left={pct(queda - quita)} style:width={pct(quita)}></i>{/if}
	<b>{queda}</b>
</div>

<style>
	.vida {
		position: absolute;
		top: 0;
		left: 0;
		width: 58px;
		height: 15px;
		overflow: hidden;
		background: #0c1c25;
		border: 1.5px solid #0c1c25;
		border-radius: 5px;
		box-shadow: 0 0 0 1px #fff3d7aa;
		will-change: transform;
	}
	.vida.rival {
		width: 66px;
	}
	.vida i {
		position: absolute;
		inset: 0 auto 0 0;
	}
	.vida .llena {
		background: linear-gradient(#8fe07a, #4ea64f);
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
	.vida.fuera {
		opacity: 0;
		transition: opacity 0.4s 0.6s;
	}
</style>
