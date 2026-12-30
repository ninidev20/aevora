<script>
 import {onMount} from 'svelte'
 import {PIEZAS} from '../nucleo/folio'
 import {nueva} from '../nucleo/partida'
 import {iniciar} from './escena.js'
 let canvas,dialog=$state(),motor
 let error=$state('')
 const ui=$state({estado:nueva(),guardado:true,zoom:false,ocaso:false,cerca:'',aviso:'',titulo:'',texto:'',acciones:[],seleccion:[],folio:false,traje:0})
 const pista=$derived(!ui.estado.diario.includes('nela')?'Habla con Nela en la plaza.':!ui.estado.diario.includes('eco')?'Investiga los dos golpes del molino.':!ui.estado.diario.includes('molino')?'Consulta a Galo y revisa la pasarela.':'El molino vuelve a girar.')
 onMount(()=>{
 if(!canvas.getContext('webgl2',{antialias:false})){error='No se pudo iniciar WebGL 2. Comprueba la aceleración gráfica del navegador.';return}
 motor=iniciar(canvas,ui,dialog)
 return ()=>motor.destruir()
 })
</script>
<canvas bind:this={canvas} aria-label="Ribera. Toca el suelo o usa WASD para caminar."></canvas>
{#if error}<p role="alert">{error}</p>
{:else}
<header>
<section><small>AEVORA　/　01</small><h1>Ribera</h1>
<div id="stats">Pan {ui.estado.pan} · {ui.guardado?'Diario '+ui.estado.diario.length:'Sin guardado'}</div></section>
<nav>
<button class="gold" onclick={()=>motor.destinos()}>Ir a…</button>
<button onclick={()=>motor.diarioLocal()}>Diario</button>
<button onclick={()=>motor.vestuario()}>Viajero</button>
<button onclick={()=>motor.luz()}>{ui.ocaso?'Día':'Ocaso'}</button>
<button id="plus" aria-label="Cambiar zoom" onclick={()=>motor.acercar()}>{ui.zoom?'−':'＋'}</button>
</nav></header>
<footer><aside><small>EN EL PUEBLO</small><div>{pista}</div><div id="tip">Camina con clic o WASD · E para actuar</div></aside>
{#if ui.cerca}<button id="near" class="gold" onclick={()=>motor.usar()}>{ui.cerca} · E</button>{/if}</footer>
{#if ui.aviso}<div id="notice" role="status">{ui.aviso}</div>{/if}
<dialog bind:this={dialog} aria-labelledby="titulo" class={{fight:ui.estado.combate}} oncancel={e=>{if(ui.estado.combate)e.preventDefault()}}>
{#if !ui.estado.combate}<button id="close" onclick={()=>dialog.close()}>Cerrar</button>{/if}
<small>RIBERA</small><h2 id="titulo">{ui.titulo}</h2>
<p id="story" aria-live="polite">{ui.texto}</p>
{#if ui.folio}
{#each PIEZAS as piezas,i}
<select aria-label={['Prefijo','Raíz','Final'][i]} bind:value={ui.seleccion[i]}>
{#each piezas as pieza}<option value={pieza}>{pieza||'—'}</option>{/each}
</select>
{/each}
{/if}
<div id="actions">
{#each ui.acciones as opcion}<button class={{active:opcion.activo}} onclick={opcion.accion}>{opcion.nombre}</button>{/each}
</div></dialog>
{/if}
  <style>
    * {
      box-sizing: border-box;
    }
    :global(body) {
      margin: 0;
      background: #172c35;
      color: #fff3d7;
      font: 15px system-ui;
      overflow: hidden;
    }
    canvas {
      width: 100vw;
      height: 100dvh;
      display: block;
      touch-action: none;
      cursor: crosshair;
    }
    button,
    select {
      font: 600 14px system-ui;
      cursor: pointer;
      border: 1px solid #f1d7a84d;
      border-radius: 9px;
      background: #1a303bf5;
      color: inherit;
      padding: 11px 14px;
      box-shadow: 0 2px 4px #16232c35;
    }
    button:hover,
    button:focus-visible,
    button.active {
      background: #365e62;
      border-color: #ffdb88;
    }
    button.gold {
      background: #ffda88;
      color: #302738;
    }
    header,
    footer {
      position: fixed;
      left: 14px;
      right: 14px;
      display: flex;
      justify-content: space-between;
      align-items: start;
      gap: 6px;
      pointer-events: none;
    }
    header {
      top: 14px;
    }
    footer {
      bottom: 16px;
      align-items: end;
    }
    button,
    aside,
    header section {
      pointer-events: auto;
    }
    section,
    aside,
    dialog,
    #notice {
      background: #112632f2;
      border: 1px solid #ffe4a361;
      border-radius: 14px;
      padding: 14px;
      box-shadow: 0 5px 18px #14243544;
    }
    h1,
    h2 {
      font: 26px Georgia;
      margin: 2px 0;
    }
    small {
      font: bold 11px monospace;
      color: #91e3ce;
      letter-spacing: 2px;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: end;
    }
    aside {
      max-width: 330px;
      line-height: 1.4;
    }
    p {
      margin: 8px 0 13px;
      line-height: 1.5;
    }
    dialog {
      color: inherit;
      width: min(440px, 94%);
      max-height: 78dvh;
      padding: 20px;
    }
    dialog::backdrop {
      background: #0e213453;
    }
    dialog button,
    select {
      margin: 3px;
    }
    #close {
      float: right;
    }
    #notice {
      position: fixed;
      top: 108px;
      left: 50%;
      transform: translateX(-50%);
      pointer-events: none;
      text-align: center;
      width: max-content;
      max-width: 88%;
    }
    #actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }
    #actions button {
      text-align: left;
    }
    #near {
      max-width: 46vw;
    }
    #story {
      white-space: pre-line;
    }
    #plus {
      min-width: 44px;
    }
    #stats {
      margin-top: 4px;
      font-size: 13px;
      color: #ffdb8b;
    }
    #tip {
      font-size: 13px;
    }
    dialog.fight {
      margin: auto auto 10px;
    }
    dialog.fight::backdrop {
      background: transparent;
    }
    @media (max-width: 660px) {
      header,
      footer {
        left: 7px;
        right: 7px;
      }
      header {
        top: 7px;
      }
      footer {
        bottom: 7px;
      }
      section,
      aside {
        padding: 9px;
      }
      h1 {
        font-size: 21px;
      }
      button,
      select {
        padding: 10px;
        font-size: 13px;
      }
      nav {
        max-width: 165px;
      }
      #tip {
        display: none;
      }
      aside {
        font-size: 13px;
        max-width: 50%;
      }
      small {
        letter-spacing: 1px;
      }
      #notice {
        top: 112px;
      }
      dialog {
        padding: 12px;
      }
    }
  p[role="alert"] {position:fixed;top:35%;padding:2rem;}
</style>
