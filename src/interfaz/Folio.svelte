<script lang="ts">
	// Folio I del grimorio, en la mesa del molino (adaptado de la maqueta de Arais). Se carga solo al
	// abrirlo. Tres ejemplos del copista, una pieza por columna y un banco de ensayo con una rueda
	// en miniatura: la rueda de la mesa, no la compuerta del mundo. Sin internet ni enemigos.
	import { EJEMPLOS, PIEZAS, type Ensayo, type Efecto } from '../nucleo/folio';
	let { formulas, ensayo, aprendida, ensayar, cerrar }: { formulas: string[]; ensayo: Ensayo | null; aprendida: boolean; ensayar: (s: string[]) => Ensayo | null; cerrar: () => void } = $props();

	let sel: string[] = $state(['', 'kar', 'el']);
	const efecto: Efecto | '' = $derived(ensayo?.efecto ?? (aprendida ? 'rueda' : ''));
	const formula = $derived(sel.filter(Boolean).join('-'));
	const resultado = $derived(ensayo?.texto ?? (aprendida ? 'Ya lograste mover la rueda. Puedes seguir experimentando.' : 'El agua cae antes de llegar a la ranura.'));

	const flujo = (e: Efecto | '') => (e === 'rueda' ? 'M99 54Q150 59 214 59T267 78' : e === 'salpica' ? 'M99 54Q170 57 182 62T172 134' : 'M99 54Q124 54 124 134');
	const ancho = (e: Efecto | '') => (e === 'rueda' ? 7 : e === 'salpica' ? 21 : 12);
</script>

<div class="cabeza">
	<div><small>AEVORA · FOLIO I</small><h2>El banco de ensayo</h2></div>
	<button type="button" data-foco onclick={cerrar}>Cerrar folio</button>
</div>
<p class="intro">Guía el agua por la ranura de piedra para mover la rueda de prueba. Puedes probar cuantas veces quieras.</p>

<div class="hoja">
	<section class="notas">
		<h3>Notas del copista</h3>
		{#each EJEMPLOS as ej, i (ej.palabra)}
			<div class="ejemplo">
				<svg viewBox="0 -25 100 100" aria-hidden="true">
					{#if i === 0}
						<path fill="#ffad46" d="M50 35Q31 33 48 11L50 20 56 6Q73 34 50 35Z" /><circle cx="50" cy="23" r="21" fill="none" stroke="#ffe299" stroke-dasharray="4 3" stroke-width="2" />
					{:else if i === 1}
						<path fill="#61ecdf" d="M50 9Q25 37 50 37Q75 37 50 9" /><circle cx="50" cy="23" r="21" fill="none" stroke="#ffe299" stroke-dasharray="4 3" stroke-width="2" />
					{:else}
						<ellipse cx="59" cy="23" rx="5" ry="16" stroke="#ffd891" stroke-width="3" fill="none" /><path d="M12 34Q27 22 86 22Q20 16 12 34" fill="#ffab37" />
					{/if}
				</svg>
				<div><b>{ej.palabra}</b>{ej.texto}</div>
			</div>
		{/each}
		<details>
			<summary>Una pista del margen</summary>
			<p>Compara las dos primeras inscripciones. ¿Qué cambia cuando el copista busca agua? Ahora mira el aro de la tercera.</p>
			<details>
				<summary>Otra pista</summary>
				<p>Conserva los dos extremos de la tercera fórmula. Cambia el centro por la raíz del agua.</p>
			</details>
		</details>
	</section>

	<section class="ensayo">
		<h3>Tu ensayo</h3>
		<svg class={['escena', { gira: efecto === 'rueda' }]} viewBox="0 0 360 150" role="img" aria-label="Farol, acequia, ranura y rueda de prueba">
			<rect width="360" height="150" fill="#173841" />
			<path fill="#31615d" d="M0 85L80 34 117 64 200 11 270 67 340 37 360 52V150H0Z" />
			<path fill="#132b34" d="M0 120Q90 139 180 120T360 120V150H0Z" />
			<path d="M0 138H360" stroke="#41868b" stroke-width="12" />
			<path d="M0 63H110V81H0M195 0H224V51H195ZM195 68H224V130H195Z" fill="#b7986c" stroke="#72533d" stroke-width="3" />
			<path d="M0 54H102" stroke="#68ede4" stroke-width="13" />
			<g class="rueda" stroke="#e6b576" fill="none" stroke-width="6"><circle cx="300" cy="91" r="40" /><path d="M260 91H340M300 51V131M272 63L328 119M272 119L328 63" /></g>
			<path d="M34 36H65" stroke="#d6b277" stroke-width="6" />
			<ellipse cx="82" cy="22" rx="4" ry="10" stroke="#d9b971" fill="none" stroke-width="3" />
			{#if efecto === 'mecha' || efecto === 'llama'}
				<path d="M42 35Q49 17 119 22" stroke="#ffb54c" fill="none" stroke-width={efecto === 'mecha' ? 4 : 16} />
			{:else}
				<path fill="#ffad46" d="M50 35Q31 33 48 11L50 20 56 6Q73 34 50 35Z" />
			{/if}
			{#if efecto}
				<path d={flujo(efecto)} stroke="#52e7eb" stroke-width={ancho(efecto)} fill="none" class="flujo" />
			{/if}
			{#if efecto === 'fuego'}
				<circle cx="50" cy="23" r="21" fill="none" stroke="#ffe299" stroke-dasharray="4 3" stroke-width="2" />
			{:else if efecto === 'agua'}
				<circle cx="92" cy="54" r="24" stroke="#ffe498" stroke-width="3" fill="none" />
			{:else if efecto === 'salpica'}
				<path d="M189 63l-17 -28m16 30l-33 12" stroke="#aefaff" stroke-width="4" />
			{/if}
		</svg>
		<div class="piezas" role="group" aria-label="Elige una pieza por columna">
			{#each PIEZAS as col, k (k)}
				<div>
					{#each col as v (v)}
						<button type="button" aria-pressed={sel[k] === v} onclick={() => (sel[k] = v)}>{v || 'Sin prefijo'}</button>
					{/each}
				</div>
			{/each}
		</div>
		<button type="button" class="lanzar" onclick={() => ensayar([...sel])}>Lanzar · {formula}</button>
		<p class="resultado" role="status">{resultado}</p>
		<p class="cuaderno">Cuaderno: {formulas.length ? formulas.join(' · ') : 'sin ensayos'}</p>
	</section>
</div>

<style>
	.cabeza {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		position: sticky;
		top: -12px;
		z-index: 1;
		background: var(--panel, #14202a);
		padding: 4px 0;
	}
	small {
		letter-spacing: 0.15em;
		color: var(--vivo, #94e6d4);
		font-size: 11px;
	}
	.intro {
		margin: 6px 0 10px;
		font-size: 14px;
	}
	.hoja {
		display: grid;
		grid-template-columns: 1fr 1.2fr;
		gap: 10px;
		background: #efdfbb;
		color: #382c24;
		border: 4px double #a88753;
		border-radius: 12px;
		padding: 10px;
	}
	h3 {
		margin: 0 0 6px;
		font: 400 18px Georgia, serif;
	}
	.ejemplo {
		display: flex;
		align-items: center;
		gap: 10px;
		border-top: 1px solid #b99c65;
		padding: 6px 0;
		font-size: 14px;
	}
	.ejemplo svg {
		width: 52px;
		flex: none;
		background: #183a42;
		border-radius: 50%;
	}
	.ejemplo b {
		display: block;
		font: 600 17px Georgia, serif;
		color: #116357;
	}
	details {
		margin-top: 8px;
		font-size: 14px;
	}
	summary {
		cursor: pointer;
		min-height: 32px;
	}
	.ensayo {
		background: #fff3d7;
		border-radius: 10px;
		padding: 8px;
	}
	.escena {
		width: 100%;
		display: block;
		border-radius: 8px;
		margin-bottom: 8px;
	}
	.rueda {
		transform-origin: 300px 91px;
	}
	.gira .rueda {
		animation: girar 3s linear infinite;
	}
	.flujo {
		stroke-dasharray: 7 5;
		animation: correr 0.6s linear infinite;
	}
	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}
	@keyframes correr {
		to {
			stroke-dashoffset: -24;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gira .rueda,
		.flujo {
			animation: none;
		}
	}
	.piezas {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.piezas div {
		display: grid;
		gap: 5px;
	}
	.hoja button {
		background: #fff9e7 !important;
		color: #443521 !important;
		border: 1px solid #ab905c !important;
		border-radius: 8px !important;
		padding: 0 6px !important;
	}
	.hoja button[aria-pressed='true'],
	.hoja .lanzar {
		background: #155c57 !important;
		color: #fff !important;
	}
	.lanzar {
		width: 100%;
		margin: 8px 0;
	}
	.resultado {
		margin: 4px 0;
		font-size: 15px;
	}
	.cuaderno {
		margin: 4px 0 0;
		font-size: 13px;
		overflow-wrap: anywhere;
	}
	@media (max-width: 620px) {
		.hoja {
			display: block;
		}
		.ensayo {
			margin-top: 8px;
		}
	}
</style>
