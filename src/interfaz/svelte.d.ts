// Para `tsc`: los componentes .svelte los revisa svelte-check.
declare module '*.svelte' {
	import type { Component } from 'svelte';
	const componente: Component<any>;
	export default componente;
}
