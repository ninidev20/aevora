<script lang="ts">
	// Lo que va encima del pueblo en 3D: minimapa, zoom, hora, la tarjeta del lugar, «Ir a…», diario,
	// folio, traje y entrenamiento. Sigue el marco oscuro con dorado de la ribera de Arais.
	import { tick } from 'svelte';
	import { CERCA, type Estado, type Sesion } from '../juego/sesion';
	import { NOMBRES, pista } from '../nucleo/partida';
	import Diario from '../interfaz/Diario.svelte';
	import Folio from '../interfaz/Folio.svelte';
	import type { Combate, Vista } from './combate';
	import type { Minimapa } from './minimapa';
	import { NOMBRE_ZONA } from './claro';
	import type { PasosClaro, VistaPasos } from './pasos';
	import Ficha from './Ficha.svelte';
	import Pelea from './Pelea.svelte';
	import { RINCONES, type Sitio } from './trazado';
	import { manadaPara } from '../nucleo/pelea';

	interface Props {
		sesion: Sesion;
		zoom: (d: number) => void;
		mini: Minimapa;
		irEnMini: (u: number, v: number) => void;
		vestir: (v: number) => void;
		cambiarHora: () => boolean;
		callar: () => boolean;
		combate: Combate;
		pelear: (sitio?: Sitio, personas?: number) => void;
		pasos: PasosClaro;
		gustos: { traje: number; ocaso: boolean; mudo: boolean };
		ir: (c: [number, number]) => void;
	}
	let { sesion, zoom, mini, irEnMini, vestir, cambiarHora, callar, combate, pelear, pasos, gustos, ir }: Props = $props();
	// svelte-ignore state_referenced_locally
	let e: Estado = $state(sesion.estado);
	$effect(() => {
		const quitar = sesion.subscribe((v) => (e = v));
		return () => void quitar();
	});
	const TRAJES = ['Bufanda al viento', 'Explorador', 'Capa de azur'];
	// svelte-ignore state_referenced_locally
	let traje = $state(gustos.traje);
	// svelte-ignore state_referenced_locally
	let ocaso = $state(gustos.ocaso);
	// svelte-ignore state_referenced_locally
	let mudo = $state(gustos.mudo);
	// svelte-ignore state_referenced_locally
	let pelea: Vista | null = $state.raw(combate.vista);
	$effect(() => {
		const quitar = combate.subscribe((v) => (pelea = v));
		return () => void quitar();
	});
	// svelte-ignore state_referenced_locally
	let paso: VistaPasos = $state.raw(pasos.vista);
	$effect(() => {
		const quitar = pasos.subscribe((v) => (paso = v));
		return () => void quitar();
	});
	let ficha: string | null = $state(null);
	// Tocar al rival sin nada que hacerle abre su ficha.
	$effect(() => {
		const ver = (ev: Event) => (ficha = (ev as CustomEvent<string>).detail);
		addEventListener('ficha', ver);
		return () => removeEventListener('ficha', ver);
	});
	let ropero = $state(false);
	let mas = $state(false);
	/** Con cuántos personajes propios se entra a la manada. */
	let cuantos = $state(1);
	/** El panel recibe el foco al abrirse y lo devuelve al cerrarse. */
	function foco(el: HTMLElement) {
		const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		void tick().then(() => el.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true }));
		return () => antes?.isConnected && antes.focus({ preventScroll: true });
	}
	function tocarMini(ev: MouseEvent) {
		const c = ev.currentTarget as HTMLCanvasElement;
		const r = c.getBoundingClientRect();
		irEnMini(((ev.clientX - r.left) / r.width) * c.width, ((ev.clientY - r.top) / r.height) * c.height);
	}
	function tecla(ev: KeyboardEvent) {
		if (ev.key !== 'Escape') return;
		if (ficha) ficha = null;
		else if (pelea) pelea.girando ? combate.girar(false) : pelea.hab && combate.elegir(null);
		else if (paso.turno) pasos.salir();
		else if (ropero) ropero = false;
		else if (e.panel) sesion.cerrar();
		else if (e.cerca) sesion.mostrarCerca(false);
	}
	function ponerse(v: number) {
		traje = v;
		vestir(v);
	}
	const alternar = () => {
		ropero = false;
		sesion.mostrarCerca(!e.cerca);
	};
</script>

<svelte:window onkeydown={tecla} />

<div class="todo">
{#if pelea}
	<Pelea v={pelea} {combate} {ficha} verFicha={(id) => (ficha = id)} {mudo} callar={() => (mudo = callar())} otra={() => (combate.cerrar(), pelear())} />
{:else}
	<header>
		<h1>Aevora</h1>
		<p>{NOMBRE_ZONA[paso.zona]}</p>
		<p class="bolsa">Pan: {e.partida.pan}</p>
	</header>

	<div class="lado">
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<canvas class="mini" aria-label="Mapa de la zona. Toca un punto para caminar hasta ahí." {@attach (c) => mini.montar(c)} onclick={tocarMini}></canvas>
		<div class="zoom">
			<button type="button" onclick={() => (ocaso = cambiarHora())} aria-label={ocaso ? 'Pasar al día' : 'Pasar al ocaso'}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					{#if ocaso}
						<circle cx="12" cy="12" r="4.4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
					{:else}
						<path d="M19 14.5A8 8 0 0 1 9.5 5a7.6 7.6 0 1 0 9.5 9.5z" />
					{/if}
				</svg>
			</button>
			<button type="button" onclick={() => zoom(-1)} aria-label="Alejar">−</button>
			<button type="button" onclick={() => zoom(1)} aria-label="Acercar">+</button>
		</div>
	</div>

	{#if !e.panel}
		<div class="abajo">
			{#if e.aviso}
				<section class="caja aviso" role="status">
					<p>{e.aviso}</p>
					<button type="button" onclick={() => sesion.descartarAviso()}>Entendido</button>
				</section>
			{/if}
			{#if ropero}
				<section class="caja" aria-labelledby="ropero">
					<h2 id="ropero">El viajero</h2>
					<div class="opciones tres">
						{#each TRAJES as n, i (n)}<button type="button" class={{ suave: traje !== i }} aria-pressed={traje === i} onclick={() => ponerse(i)}>{n}</button>{/each}
					</div>
				</section>
			{:else if paso.turno}
				<section class="caja" aria-labelledby="pasos">
					<h2 id="pasos">Turno {paso.turno} · {paso.pasos === 1 ? 'queda 1 paso' : `quedan ${paso.pasos} pasos`}</h2>
					<p>Toca una casilla turquesa. Rodea las lajas y párate frente a una runa.</p>
					<div class="opciones pares">
						<button type="button" onclick={() => pasos.otroTurno()}>Otro turno</button>
						<button type="button" class="suave" onclick={() => pasos.salir()}>Salir</button>
					</div>
				</section>
			{:else if e.cerca}
				<section class="caja" aria-labelledby="cerca">
					<h2 id="cerca">¿A dónde vamos?</h2>
					<p>Toca el suelo para caminar. Donde flota una gema turquesa hay algo que hacer.</p>
					<div class="opciones pares">
						{#each CERCA as c (c.ancla)}<button type="button" onclick={() => sesion.irA(c.ancla)}>{c.texto === 'Entrenar' ? 'Pelear' : c.texto}</button>{/each}
					</div>
					<div class="opciones rincones">
						{#if mas}
							{#each RINCONES as r (r.id)}<button type="button" class="suave" onclick={() => ir(r.tile)}>{r.nombre}</button>{/each}
						{:else}
							<button type="button" class="suave" onclick={() => (mas = true)}>Más lugares</button>
						{/if}
					</div>
				</section>
			{:else if e.ancla}
				<section class="caja" aria-labelledby="lugar">
					<h2 id="lugar">{NOMBRES[e.ancla]}</h2>
					{#if e.ancla === 'arco_pueblo'}
						<p>La piedra con cristales cuida el claro. Puedes mirarla, pasar de largo o pelear: si pierdes o te retiras, no pierdes nada.</p>
					{:else if e.anuncio}
						{#key e.turno}<p role="status">{e.anuncio}</p>{/key}
					{:else if e.ancla === 'horno'}
						<p>{pista(e.partida)}</p>
					{/if}
					<div class="opciones">
						{#if e.ancla === 'arco_pueblo'}
							<button type="button" onclick={() => pelear('arco')}>Pelear</button>
							<button type="button" class="suave" onclick={() => (ficha = 'piedra')}>Observar</button>
						{:else}
							{#each e.acciones as a (a)}<button type="button" onclick={() => sesion.actuar(a)}>{a}</button>{/each}
						{/if}
					</div>
				</section>
			{:else if paso.manada}
				<section class="caja" aria-labelledby="prado">
					<h2 id="prado">La manada de las flores</h2>
					<p>Tortugas que se acercan a morder y polillas que soplan polen de lejos. Si pierdes o te retiras, no pierdes nada.</p>
					<div class="opciones tres" role="group" aria-label="Con cuántos personajes entras">
						{#each [1, 2, 3] as n (n)}<button type="button" class={{ suave: cuantos !== n }} aria-pressed={cuantos === n} onclick={() => (cuantos = n)}>{n === 1 ? 'Solo tú' : `Tú y ${n - 1} más`}</button>{/each}
					</div>
					<p class="nota" role="status">{cuantos === 1 ? `Salen ${manadaPara(1).length} criaturas.` : `Adelanto del escuadrón: juegas el turno de tus ${cuantos} personajes. Salen ${manadaPara(cuantos).length} criaturas.`}</p>
					<div class="opciones">
						<button type="button" onclick={() => pelear('flores', cuantos)}>Pelear</button>
						<button type="button" class="suave" onclick={() => (ficha = 'tortuga')}>Tortuga</button>
						<button type="button" class="suave" onclick={() => (ficha = 'polilla')}>Polilla</button>
					</div>
				</section>
			{:else if paso.cerca}
				<section class="caja" aria-labelledby="claro">
					<h2 id="claro">Claro de las runas</h2>
					<p>Siete piedras con signos que alumbran. Aquí puedes practicar los pasos de una pelea, sin rival.</p>
					<div class="opciones"><button type="button" onclick={() => pasos.empezar()}>Practicar pasos</button></div>
				</section>
			{/if}
			<nav>
				<button type="button" class="suave" aria-pressed={e.cerca} onclick={alternar}>Ir a…</button>
				<button type="button" class="suave" onclick={() => sesion.abrir('diario')}>Diario{e.partida.diario.length ? ` · ${e.partida.diario.length}` : ''}</button>
				<button type="button" class="suave" aria-pressed={ropero} onclick={() => (ropero = !ropero)}>Traje</button>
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
{/if}
{#if ficha}
	<Ficha id={ficha} {combate} v={pelea} victorias={e.partida.victorias} cerrar={() => (ficha = null)} {foco} />
{/if}
</div>

<style>
	.todo {
		--panel: #14303c;
		--acento: #ffdb8b;
		--vivo: #91e3ce;
		--peligro: #ff8a78;
		--tinta: #0c1c25;
		position: fixed;
		inset: 0;
		pointer-events: none;
		color: #fff3d7;
	}
	header {
		position: absolute;
		top: max(12px, env(safe-area-inset-top));
		left: 14px;
		text-shadow: 0 2px 0 var(--tinta), 0 0 6px var(--tinta), 0 0 2px var(--tinta);
	}
	h1 {
		margin: 0;
		font: 700 27px/1 Georgia, serif;
	}
	header p {
		max-width: calc(100vw - 196px);
		margin: 5px 0 0;
		font-size: 13px;
		font-weight: 600;
	}
	header .bolsa {
		color: var(--acento);
	}
	.todo :global(button) {
		min-height: 44px;
		padding: 0 14px;
		border: 1px solid #f7cf7c;
		border-radius: 10px;
		background: #ffda88;
		color: #302738;
		font: 600 15px/1.15 system-ui, 'Segoe UI', sans-serif;
		box-shadow: 0 3px 0 #b98a45, 0 5px 9px #0c1c2566;
		cursor: pointer;
		touch-action: manipulation;
		pointer-events: auto;
	}
	.todo :global(button:active) {
		translate: 0 2px;
		box-shadow: 0 1px 0 #b98a45;
	}
	.todo :global(button:focus-visible) {
		outline: 3px solid #7ff5e4;
		outline-offset: 2px;
	}
	.todo .suave,
	.zoom button {
		background: #1d4150;
		border-color: #f1d7a866;
		color: #fff3d7;
		box-shadow: 0 3px 0 #0f2630, 0 5px 9px #0c1c2566;
	}
	.todo .suave[aria-pressed='true'] {
		background: #2f6a6c;
		border-color: #ffdb88;
	}
	.lado {
		position: absolute;
		top: max(10px, env(safe-area-inset-top));
		right: 12px;
		display: grid;
		justify-items: end;
		gap: 8px;
	}
	.mini {
		display: block;
		width: 152px;
		pointer-events: auto;
		cursor: pointer;
		filter: drop-shadow(1.5px 0 0 #0c1c25) drop-shadow(-1.5px 0 0 #0c1c25) drop-shadow(0 1.5px 0 #0c1c25) drop-shadow(0 -1.5px 0 #0c1c25);
	}
	.zoom {
		display: flex;
		gap: 6px;
	}
	.zoom button {
		display: grid;
		place-items: center;
		width: 44px;
		padding: 0;
		font-size: 22px;
	}
	svg {
		width: 22px;
		fill: #ffdb8b;
		stroke: #ffdb8b;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.abajo {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(14px, env(safe-area-inset-bottom));
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 12px;
		padding: 0 12px;
	}
	.caja {
		width: min(440px, 100%);
		max-height: calc(100dvh - 250px);
		overflow: auto;
		touch-action: pan-y;
		padding: 13px 15px 15px;
		background: var(--panel);
		border: 1px solid #ffe4a361;
		border-radius: 14px;
		box-shadow: 0 6px 20px #0c1c2577;
		pointer-events: auto;
	}
	.todo :global(h2) {
		margin: 0 0 6px;
		font: 700 20px/1.2 Georgia, serif;
	}
	.caja > p {
		margin: 0 0 12px;
		font-size: 15px;
		line-height: 1.4;
	}
	.caja > p.nota {
		margin: 8px 0 10px;
		font-size: 13.5px;
		color: #ffd98a;
	}
	.opciones,
	.caja :global(.opciones) {
		display: flex;
		flex-wrap: wrap;
		gap: 9px;
		padding-bottom: 3px;
	}
	.opciones button,
	.caja :global(.opciones button) {
		flex: 1 1 auto;
	}
	.opciones.pares {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}
	.opciones.tres {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
	}
	.todo .pares button,
	.todo .tres button {
		padding: 6px 8px;
		font-size: 14px;
	}
	.opciones.rincones {
		margin-top: 10px;
		gap: 7px;
	}
	.todo .rincones button {
		padding: 0 10px;
		font-size: 13px;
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
		justify-content: center;
		gap: 9px;
		width: min(440px, 100%);
	}
	.todo nav button {
		white-space: nowrap;
	}
	.fondo {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: end center;
		padding: max(12px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom));
		background: #0e213480;
		pointer-events: auto;
	}
	.hoja-grande {
		width: min(560px, 100%);
		max-height: 100%;
	}
	@media (min-width: 900px) {
		.mini {
			width: 270px;
		}
		.fondo {
			place-items: center;
		}
	}
</style>
