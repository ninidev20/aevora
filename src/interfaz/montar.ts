// La interfaz de la sesión (Svelte). main.ts la pide cuando ya se puede caminar, así que nunca
// retrasa el primer cuadro. El folio se pide aparte, solo al abrirlo.
import { mount } from 'svelte';
import App from './App.svelte';
import type { Sesion } from '../juego/sesion';

export function montar(destino: HTMLElement, sesion: Sesion) {
	return mount(App, { target: destino, props: { sesion } });
}
