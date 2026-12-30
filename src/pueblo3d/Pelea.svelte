<script lang="ts">
	// Lo que va encima de la pelea: quién está cómo, de quién es el turno, qué puedes hacer y cuánto
	// haría. Todo se puede con el pulgar; con teclado, la tecla sale en cada botón.
	import { BASE, enPie, habilidad, lista, PAN, PASOS, POCION, SEGUNDOS, ser, tiene } from '../nucleo/pelea';
	import type { Combate, Vista } from './combate';
	import Icono from './Icono.svelte';
	import Vida from './Vida.svelte';

	let { v, combate, verFicha, mudo, callar, otra }: { v: Vista; combate: Combate; ficha: string | null; verFicha: (id: string | null) => void; mudo: boolean; callar: () => void; otra: () => void } = $props();
	/** De quien se muestra el maná y las acciones: tuyo, o de otro de tus personajes en su turno. */
	const yo = $derived(ser(v.p, v.p.de).bando === 0 ? ser(v.p, v.p.de) : ser(v.p, 'yo'));
	const rivales = $derived(v.p.seres.filter((s) => s.bando === 1));
	const manada = $derived(rivales.length > 1);
	const rival = $derived(rivales[0]);
	const varios = $derived(v.p.seres.length - rivales.length > 1);
	const juegoYo = $derived(ser(v.p, v.juega).bando === 0);
	const mio = $derived(!v.ocupada && !v.p.fin);
	const nombre = $derived(yo.id === 'yo' ? 'Tú' : yo.nombre);
	/** A quién le toca ahora y quiénes siguen, sin los que ya cayeron. */
	const turnos = $derived.by(() => {
		const i = v.p.orden.indexOf(v.juega);
		return [...v.p.orden.slice(i), ...v.p.orden.slice(0, i)].filter((id) => v.vidas[id] > 0).map((id) => ser(v.p, id));
	});
	const TINTES = ['#5fb45c', '#4b9fe0', '#e0a92e', '#b07ae0', '#e08a5c', '#3fbfae'];
	const tinteDe = (id: string) => (varios ? TINTES[v.p.seres.findIndex((s) => s.id === id) % TINTES.length] : undefined);
	const blanco = $derived(v.previas.find((q) => q.id === v.blanco));
	const elegida = $derived(v.hab ? habilidad(v.hab) : null);
	const habs = $derived(v.orden.map(habilidad));
	const ESTADOS: Record<string, string> = { cubierto: 'En guardia', aturdida: 'Aturdida', conjurando: 'Conjura', cristal: 'Piel de cristal', furia: 'Furiosa', polen: 'Polen' };
	const consejo = $derived.by(() => {
		if (!mio) return '';
		if (v.girando) return 'Así te van a encontrar en su turno. Por la espalda duele más.';
		if (v.aviso) return v.aviso;
		if (elegida) return v.previas.length > 1 ? 'Toca a otra criatura para cambiar de blanco.' : elegida.texto;
		const t = rival.intento;
		if (t?.tipo === 'lluvia') return `Conjura con ${t.piezas.length} ${t.piezas.length === 1 ? 'cristal' : 'cristales'}. ${t.faltan === 2 ? 'Cae en dos turnos' : 'Cae al terminar tu turno'}. Cada golpe rompe uno y salva su franja.`;
		if (t?.tipo === 'rodar') return 'Va a rodar por la línea roja. Si choca con una roca, se aturde.';
		if (tiene(yo, 'polen') && v.p.pasos === PASOS - 1) return `${yo.id === 'yo' ? 'Tienes' : 'Tiene'} polen encima: este turno hay un paso menos.`;
		if (tiene(rival, 'aturdida')) return 'Está aturdida: ahora no aguanta nada.';
		return v.p.pasos ? 'Toca una casilla turquesa para moverte.' : 'Ya no te quedan pasos.';
	});
	// La letra que de verdad sale en ese lugar del teclado (Colemak, español…), si el navegador la dice.
	let letras: Record<string, string> = $state({});
	const conTeclas = matchMedia('(hover: hover) and (pointer: fine)').matches;
	$effect(() => {
		const k = (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard;
		k?.getLayoutMap().then((m) => (letras = Object.fromEntries(['KeyQ', 'KeyE', 'KeyR', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => [c, m.get(c)?.toUpperCase() ?? c.slice(3)])))).catch(() => {});
	});
	const tecla = (c: string) => letras[c] ?? c.slice(3);
	/** Lleva cada barra encima de su dueño, cuadro a cuadro, y las separa si se enciman. */
	function seguir(caja: HTMLElement) {
		let id = 0;
		const mover = () => {
			id = requestAnimationFrame(mover);
			const l = [...caja.children].map((el) => ({ el: el as HTMLElement, q: combate.sobre((el as HTMLElement).dataset.id!) })).filter((a) => a.q);
			// De abajo hacia arriba: la de atrás sube lo justo para que se lean las dos. La que lleva la cuenta va al final.
			const alta = (a: { el: HTMLElement }) => Number(a.el.classList.contains('blanco'));
			l.sort((a, b) => alta(a) - alta(b) || b.q!.y - a.q!.y);
			const puestas: { x: number; y: number; w: number; h: number }[] = [];
			for (const { el, q } of l) {
				const [w, h] = [el.offsetWidth, el.offsetHeight];
				const x = Math.max(w / 2 + 4, Math.min(innerWidth - w / 2 - 4, q!.x));
				let y = q!.y;
				if (!el.classList.contains('fuera')) {
					for (let i = 0; i < puestas.length; i++) {
						const p = puestas[i];
						if (Math.abs(p.x - x) >= (p.w + w) / 2 + 3 || y <= p.y - p.h - 3 || y - h >= p.y + 3) continue;
						y = p.y - p.h - 4;
						i = -1;
					}
					puestas.push({ x, y, w, h });
				}
				el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
				el.style.setProperty('--hilo', q!.y - y > 6 ? `${(q!.y - y).toFixed(0)}px` : '0');
			}
		};
		mover();
		return () => cancelAnimationFrame(id);
	}
	const resta = $derived(Math.ceil(v.segundos));
	const gano = $derived({ ataque: v.p.practica.ataque - v.entro.ataque, aguante: v.p.practica.aguante - v.entro.aguante });
</script>

<div class="marcador">
	<button type="button" class={['quien', { turno: juegoYo }]} onclick={() => verFicha(yo.id)} aria-label={`${nombre}: ${v.vidas[yo.id]} de ${yo.vidaMax} de vida y ${v.manas[yo.id]} de maná. Ver ficha`}>
		<b>{#if varios}<i class="pinta" style:background={tinteDe(yo.id)}></i>{/if}{nombre}</b>
		<span class="barra mana"><i style:width={`${(v.manas[yo.id] / yo.manaMax) * 100}%`}></i><em>Maná {v.manas[yo.id]}</em></span>
		<span class="estados">{#each yo.estados as s (s.id)}<small>{ESTADOS[s.id]}</small>{/each}{#if v.vidas[yo.id] * 3 <= yo.vidaMax && v.vidas[yo.id]}<small class="limite">Practicas el doble</small>{/if}</span>
	</button>
	<div class={['reloj', { prisa: resta <= 10 && mio }]}>
		<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="va" cx="22" cy="22" r="19" pathLength="100" stroke-dasharray={`${(v.segundos / SEGUNDOS) * 100} 100`} /></svg>
		<b role="timer" aria-label={`${resta} segundos`}>{juegoYo ? resta : '…'}</b>
	</div>
	{#if manada}
		<button type="button" class={['quien', 'rival', { turno: !juegoYo }]} onclick={() => verFicha(combate.cercano())} aria-label={`La manada: quedan ${turnos.filter((s) => s.bando === 1).length} de ${rivales.length}. Ver la más cercana`}>
			<b>Manada</b>
			<span class="estados"><small class="nada">Quedan {turnos.filter((s) => s.bando === 1).length} de {rivales.length}</small></span>
		</button>
	{:else}
		<button type="button" class={['quien', 'rival', { turno: !juegoYo }]} onclick={() => verFicha(rival.id)} aria-label={`${rival.nombre}: ${v.vidas[rival.id]} de ${rival.vidaMax} de vida. Ver ficha`}>
			<b>Piedra</b>
			<span class="estados">{#each rival.estados as s (s.id)}<small class={{ mala: s.id === 'furia' }}>{ESTADOS[s.id]}</small>{:else}<small class="nada">Ver ficha</small>{/each}</span>
		</button>
	{/if}
	{#if v.p.seres.length > 2 && !v.fin}
		<ol class="turnos" aria-label="Orden de turnos">
			{#each turnos as s, i (s.id)}
				<li>
					<button type="button" class={['ficha', { rival: s.bando === 1, ahora: !i, apunta: v.blanco === s.id }]} style:--tinte={tinteDe(s.id)} onclick={() => (v.previas.some((q) => q.id === s.id) ? combate.apuntarA(s.id) : verFicha(s.id))} aria-label={`${i ? 'Después' : 'Ahora'}: ${s.id === 'yo' ? 'Tú' : s.nombre}, ${v.vidas[s.id]} de vida`}>
						<Icono id={s.clase} />
						<i style:width={`${(v.vidas[s.id] / s.vidaMax) * 100}%`}></i>
					</button>
				</li>
			{/each}
		</ol>
	{/if}
</div>

<!-- La vida va encima de cada quien: es la convención para todos los que peleen. -->
<div class="vidas" aria-hidden="true" {@attach seguir}>
	{#each v.p.seres as s (s.id)}
		<Vida {s} queda={v.vidas[s.id]} previa={v.previas.find((q) => q.id === s.id)} blanco={v.blanco === s.id} angosta={v.p.seres.length > 2} tinte={s.bando ? undefined : tinteDe(s.id)} />
	{/each}
</div>

{#if v.letrero}{#key v.letrero.n}<p class={['letrero', { rival: v.letrero.de !== 'yo' }]} role="status">{v.letrero.texto}</p>{/key}{/if}
{#each v.flotantes as f (f.n)}<span class={['flota', f.clase]} style:left={`${f.x}px`} style:top={`${f.y}px`} aria-hidden="true">{f.texto}</span>{/each}

{#if v.fin && v.fin !== 'retirada'}
	<div class="mando fin">
		<section class="caja" aria-labelledby="fin">
			<h2 id="fin">{v.fin === 'gana' ? (manada ? '¡La manada se fue!' : '¡Le ganaste a la piedra!') : 'Te quedaste sin aliento'}</h2>
			<p>{v.fin === 'gana' ? manada ? 'Se esconden entre las flores. Vuelven cuando quieras, a la altura de lo que practiques.' : 'Se sienta a descansar. La próxima vez va a estar más fuerte.' : 'No pierdes nada. Lo que practicaste se queda contigo y la próxima se nota.'}</p>
			<ul>
				<li>Ataque <b>{BASE.ataque + v.p.practica.ataque}</b>{#if gano.ataque}<span> +{gano.ataque} practicando</span>{/if}</li>
				<li>Aguante <b>{BASE.aguante + v.p.practica.aguante}</b>{#if gano.aguante}<span> +{gano.aguante} practicando</span>{/if}</li>
			</ul>
			<div class="fila"><button type="button" onclick={otra}>Otra vez</button><button type="button" class="suave" onclick={() => combate.cerrar()}>Volver</button></div>
		</section>
	</div>
{:else}
	<div class="mando">
		<p class="consejo" role="status" hidden={!consejo}>{consejo}</p>
		<div class={['caja', { espera: !mio }]}>
			<div class="resumen">
				<span class="pasos" aria-label={`${v.p.pasos} pasos`}>Pasos {#each { length: PASOS } as _, i (i)}<i class={{ hay: i < v.p.pasos }}></i>{/each}</span>
				<span class="pasos una" aria-label={v.p.accion ? 'Acción lista' : 'Acción usada'}>Acción <i class={{ hay: v.p.accion }}></i></span>
				<button type="button" class="suave chico salir" onclick={() => combate.ordenar({ t: 'retirarse' })} disabled={v.ocupada}>Retirarse</button>
				<button type="button" class="suave chico" onclick={callar} aria-label={mudo ? 'Poner sonido' : 'Quitar sonido'}><Icono id={mudo ? 'mudo' : 'sonido'} /></button>
			</div>
			{#if v.girando}
				<p class="pregunta">¿Hacia dónde te quedas mirando?</p>
				<div class="rumbos">
					{#each combate.rumbos() as r, i (i)}<button type="button" class="suave" onclick={() => combate.quedar(r.m)} aria-label={['Arriba', 'A la derecha', 'Abajo', 'A la izquierda'][i]}><svg viewBox="0 0 24 24" style:rotate={`${r.grados}deg`} aria-hidden="true"><path d="M4 12h15M12 5l7 7-7 7" /></svg>{#if conTeclas}<kbd>{['W', 'D', 'S', 'A'].map((k) => letras[`Key${k}`] ?? k)[i]}</kbd>{/if}</button>{/each}
				</div>
				<div class="fila">
					<button type="button" class="suave volver" onclick={() => combate.girar(false)}>Volver</button>
					<button type="button" onclick={() => combate.quedar(null)}>{manada ? 'A la más cercana' : 'Hacia la piedra'}{#if conTeclas}<kbd>Espacio</kbd>{/if}</button>
				</div>
			{:else}
			<div class="barra-hab">
				{#each habs as h, i (h.id)}
					<button type="button" class={['hab', h.arma, { sel: v.hab === h.id }]} disabled={!mio || !lista(v.p, h)} aria-pressed={v.hab === h.id} onclick={() => combate.elegir(h.id)} title={h.texto}>
						<Icono id={h.id} /><span>{h.nombre}</span>
						{#if h.mana}<em>{h.mana}</em>{/if}{#if conTeclas}<kbd>{i + 1}</kbd>{/if}
					</button>
				{/each}
			</div>
			<div class="cosas">
				<button type="button" class="suave" disabled={!mio || !v.p.accion} onclick={() => combate.ordenar({ t: 'cubrirse' })} title="Aguantas el doble y no te empujan hasta tu próximo turno"><Icono id="cubrirse" /><span>Cubrirse</span>{#if conTeclas}<kbd>{tecla('KeyQ')}</kbd>{/if}</button>
				<button type="button" class="suave" disabled={!mio || !v.p.accion || !v.p.pan || yo.vida >= yo.vidaMax} onclick={() => combate.ordenar({ t: 'pan' })} title={`Pan del horno: +${PAN} de vida`}><Icono id="pan" /><span>Pan {v.p.pan}</span>{#if conTeclas}<kbd>{tecla('KeyE')}</kbd>{/if}</button>
				<button type="button" class="suave" disabled={!mio || !v.p.accion || !v.p.pocion || yo.mana >= yo.manaMax} onclick={() => combate.ordenar({ t: 'pocion' })} title={`Poción de Nela: +${POCION} de maná`}><Icono id="pocion" /><span>Maná {v.p.pocion}</span>{#if conTeclas}<kbd>{tecla('KeyR')}</kbd>{/if}</button>
				{#if elegida && blanco}<button type="button" class="pegar" onclick={() => combate.elegir(elegida.id)}><b>−{blanco.daño}</b><span>{elegida.nombre}</span>{#if conTeclas}<kbd>Espacio</kbd>{/if}</button>
				{:else}<button type="button" disabled={!mio} onclick={() => combate.girar()}><span>Terminar turno</span>{#if conTeclas}<kbd>Espacio</kbd>{/if}</button>{/if}
			</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.marcador {
		position: absolute;
		top: max(8px, env(safe-area-inset-top));
		left: 50%;
		translate: -50% 0;
		display: grid;
		grid-template-columns: 1fr 52px 1fr;
		gap: 6px;
		width: min(560px, calc(100% - 16px));
	}
	.vidas {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.pinta {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 5px;
		border: 1px solid #0c1c25;
		border-radius: 50%;
	}
	.marcador .turnos {
		grid-column: 1 / -1;
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		justify-content: center;
		gap: 5px;
	}
	.turnos li {
		flex: 0 1 38px;
		min-width: 0;
	}
	.marcador .ficha {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 36px;
		padding: 0 0 5px;
		overflow: hidden;
		background: #14303ce8;
		border: 1.5px solid var(--tinte, #6cc465);
		border-radius: 8px;
		box-shadow: 0 2px 0 #0f2630;
		color: #fff3d7;
	}
	.marcador .ficha.rival {
		border-color: #e0604f;
	}
	.marcador .ficha.ahora {
		background: #ffdb8b;
		color: #302738;
	}
	.marcador .ficha.apunta {
		box-shadow: 0 0 0 2.5px #ffdb8b;
	}
	.ficha i {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 4px;
		background: var(--tinte, #6cc465);
		transition: width 0.3s;
	}
	.ficha.rival i {
		background: #e0604f;
	}
	.pregunta {
		margin: 0;
		font: 700 17px/1.25 Georgia, serif;
		text-align: center;
	}
	.rumbos {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 7px;
	}
	.rumbos button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 58px;
		padding: 0;
	}
	.rumbos svg {
		width: 32px;
		height: 32px;
		fill: none;
		stroke: #3ff5e2;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.rumbos kbd {
		margin: 0;
	}
	.fila .volver {
		flex: 0 0 auto;
		padding: 0 16px;
	}
	.marcador .quien {
		display: grid;
		align-content: start;
		gap: 3px;
		min-width: 0;
		min-height: 50px;
		padding: 5px 9px 6px;
		background: #14303ce8;
		border: 1px solid #f1d7a855;
		border-radius: 11px;
		box-shadow: 0 3px 0 #0f2630, 0 5px 9px #0c1c2566;
		color: #fff3d7;
		font-size: 14px;
		text-align: left;
	}
	.marcador .quien.turno {
		border-color: #ffdb8b;
		box-shadow: 0 0 0 2px #ffdb8b88, 0 3px 0 #0f2630;
	}
	.quien.rival {
		text-align: right;
	}
	.barra {
		position: relative;
		height: 15px;
		overflow: hidden;
		background: #0c1c25;
		border-radius: 5px;
	}
	.barra i {
		position: absolute;
		inset: 0 auto 0 0;
		background: linear-gradient(#8fe07a, #57b356);
		transition: width 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
	}
	.barra.mana {
		height: 12px;
	}
	.barra.mana i {
		background: linear-gradient(#8bb8ff, #4b7fe0);
	}
	.barra em {
		position: relative;
		display: block;
		padding: 0 5px;
		font: 700 11px/15px system-ui, sans-serif;
		text-shadow: 0 1px 2px #000;
	}
	.barra.mana em {
		font-size: 10px;
		line-height: 12px;
	}
	.estados {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
	}
	.rival .estados {
		justify-content: flex-end;
	}
	small {
		padding: 1px 5px;
		background: #2f6a6c;
		border-radius: 5px;
		font: 600 11px/1.35 system-ui, sans-serif;
	}
	small.nada {
		padding: 0;
		background: none;
		opacity: 0.75;
	}
	small.mala {
		background: #a5382f;
	}
	small.limite {
		background: #a55a1c;
	}
	.reloj {
		position: relative;
		width: 52px;
		height: 52px;
		display: grid;
		place-items: center;
		background: #14303ce8;
		border-radius: 50%;
	}
	.reloj svg {
		position: absolute;
		inset: 0;
		rotate: -90deg;
	}
	circle {
		fill: none;
		stroke: #0c1c25;
		stroke-width: 5;
	}
	circle.va {
		stroke: #ffdb8b;
	}
	.prisa circle.va {
		stroke: #ff8a78;
	}
	.reloj b {
		position: relative;
		font: 700 17px/1 Georgia, serif;
	}
	.prisa b {
		color: #ff8a78;
	}
	.letrero {
		position: absolute;
		top: max(124px, 17%);
		left: 0;
		right: 0;
		margin: 0;
		font: 700 30px/1.1 Georgia, serif;
		text-align: center;
		color: #ffe9b0;
		text-shadow: 0 3px 0 #0c1c25, 0 0 10px #0c1c25, 0 0 3px #0c1c25;
		animation: pasa 1.05s both;
	}
	.letrero.rival {
		color: #ffb1a3;
	}
	@keyframes pasa {
		0% {
			opacity: 0;
			scale: 1.5;
		}
		18%,
		65% {
			opacity: 1;
			scale: 1;
		}
		100% {
			opacity: 0;
			translate: 0 -14px;
		}
	}
	.flota {
		position: absolute;
		translate: -50% -100%;
		white-space: nowrap;
		font: 800 26px/1 system-ui, sans-serif;
		color: #fff;
		-webkit-text-stroke: 5px #1c1626;
		paint-order: stroke fill;
		animation: salta 1.25s cubic-bezier(0.2, 0.9, 0.3, 1) both;
	}
	.flota.fuerte {
		font-size: 38px;
		color: #ffd23f;
	}
	.flota.mio {
		font-size: 30px;
		color: #ff8a78;
	}
	.flota.nulo {
		color: #bfe6ef;
	}
	.flota.espalda {
		font-size: 21px;
		color: #ff8a52;
	}
	.flota.dato {
		font-size: 16px;
		color: #fff3d7;
	}
	.flota.practica {
		font-size: 16px;
		color: #ffd98a;
	}
	.flota.cura {
		color: #aef088;
	}
	.flota.mana {
		color: #a9c9ff;
	}
	@keyframes salta {
		0% {
			opacity: 0;
			transform: translateY(12px) scale(0.4);
		}
		14% {
			opacity: 1;
			transform: translateY(-10px) scale(1.25);
		}
		28% {
			transform: translateY(-8px) scale(1);
		}
		75% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-42px);
		}
	}
	.mando {
		position: absolute;
		left: 0;
		right: 0;
		bottom: max(8px, env(safe-area-inset-bottom));
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 7px;
		padding: 0 8px;
	}
	.consejo {
		max-width: 460px;
		margin: 0;
		padding: 6px 11px;
		background: #14303ce8;
		border-radius: 9px;
		font-size: 13.5px;
		line-height: 1.35;
		text-align: center;
	}
	.caja {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
		width: min(460px, 100%);
		padding: 9px 10px 12px;
		background: var(--panel);
		border: 1px solid #ffe4a361;
		border-radius: 14px;
		box-shadow: 0 6px 20px #0c1c2577;
		pointer-events: auto;
		touch-action: manipulation;
	}
	.resumen {
		display: flex;
		align-items: center;
		gap: 9px;
		font-size: 13px;
		font-weight: 600;
	}
	.pasos {
		white-space: nowrap;
	}
	.pasos i {
		display: inline-block;
		width: 11px;
		height: 11px;
		margin-left: 4px;
		border: 1.5px solid #54e0d2;
		border-radius: 3px;
		vertical-align: -1px;
	}
	.pasos i.hay {
		background: #54e0d2;
	}
	.una i {
		border-color: var(--acento);
		border-radius: 50%;
	}
	.una i.hay {
		background: var(--acento);
	}
	.resumen .chico {
		display: grid;
		place-items: center;
		min-width: 44px;
		min-height: 38px;
		padding: 0 8px;
		font-size: 13px;
	}
	.resumen .salir {
		flex: none;
		margin-left: auto;
	}
	.barra-hab {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.caja button {
		position: relative;
	}
	.caja button:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.espera button:disabled {
		opacity: 0.62;
	}
	.caja .hab {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		min-height: 48px;
		padding: 3px 4px;
		border: 1px solid #f1d7a866;
		border-left: 4px solid #ffb27a;
		background: #1d4150;
		box-shadow: 0 3px 0 #0f2630;
		color: #fff3d7;
		font-size: 12.5px;
		line-height: 1.2;
	}
	.caja .hab.arco {
		border-left-color: #a5dc7c;
	}
	.caja .hab.baculo {
		border-left-color: #8be8f0;
	}
	.caja .hab span {
		letter-spacing: -0.01em;
	}
	.caja .hab.sel {
		background: #ffda88;
		color: #302738;
	}
	.hab em {
		position: absolute;
		top: -5px;
		right: -3px;
		min-width: 17px;
		padding: 0 4px;
		background: #4b7fe0;
		border-radius: 8px;
		color: #fff;
		font: 700 11px/17px system-ui, sans-serif;
		text-align: center;
	}
	kbd {
		margin-left: auto;
		padding: 1px 5px;
		background: #0c1c2599;
		border-radius: 4px;
		color: #fff3d7;
		font: 600 11px/1.4 system-ui, sans-serif;
	}
	.fila {
		display: flex;
		gap: 7px;
	}
	.fila button {
		display: flex;
		flex: 1 1 0;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-width: 0;
		padding: 0 8px;
	}
	.cosas {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.7fr);
		gap: 6px;
	}
	.caja .cosas button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		min-height: 50px;
		padding: 3px 4px;
		font-size: 12.5px;
		line-height: 1.2;
	}
	.caja .cosas button:last-child {
		font-size: 14.5px;
	}
	.pegar b {
		font: 800 19px/1 system-ui, sans-serif;
	}
	.caja .suave {
		background: #1d4150;
		border-color: #f1d7a866;
		box-shadow: 0 3px 0 #0f2630;
		color: #fff3d7;
	}
	.pegar {
		background: #ff9a5c !important;
		border-color: #ffd0a8 !important;
	}
	.fin h2 {
		margin: 0;
	}
	.fin p {
		margin: 0;
		font-size: 15px;
		line-height: 1.4;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 15px;
	}
	li span {
		margin-left: 5px;
		color: #ffd98a;
		font-weight: 700;
	}
	@media (max-width: 380px) {
		.resumen {
			gap: 6px;
			font-size: 12px;
		}
		.resumen .chico {
			padding: 0 5px;
			font-size: 12px;
		}
		.pasos i {
			width: 9px;
			height: 9px;
			margin-left: 2px;
		}
	}
	@media (max-width: 340px) {
		.caja .hab,
		.caja .cosas button {
			font-size: 12px;
		}
	}
	@media (min-width: 900px) {
		.mando .caja {
			width: 620px;
		}
		.cosas {
			grid-template-columns: 1.3fr 1fr 1.05fr 1.9fr;
		}
		.caja .cosas button span {
			white-space: nowrap;
		}
		.caja .hab,
		.caja .cosas button {
			flex-direction: row;
			gap: 6px;
			min-height: 42px;
			padding: 3px 8px;
		}
		.caja .hab {
			justify-content: flex-start;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flota,
		.letrero {
			animation-duration: 1.2s;
			animation-name: quieto;
		}
		@keyframes quieto {
			0%,
			80% {
				opacity: 1;
			}
			100% {
				opacity: 0;
			}
		}
	}
</style>
