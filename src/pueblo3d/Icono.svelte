<script lang="ts">
	// Iconos de la pelea: trazos simples, un color, sin imágenes.
	let { id }: { id: string } = $props();
	const T: Record<string, string> = {
		tajo: 'M19 3l2 2L10 16l-2-2zM7 13l4 4M6 18l-3 3M5 14l5 5',
		embestida: 'M3 7h6M2 12h8M3 17h6M12 5l7 7-7 7M16 12h5',
		flecha: 'M4 20L20 4M20 4h-6M20 4v6M4 20l1-5M4 20l5-1',
		'flecha-raiz': 'M3 21L21 3M21 3h-7M21 3v7M12 12l-5-1M12 12l1 5M8 16l-4-1M8 16l1 4',
		chispa: 'M12 2v6M12 16v6M2 12h6M16 12h6M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
		deshilar: 'M4 6c5 0 5 5 8 5s4-6 8-6M4 13c4 0 5 4 8 4s4-4 8-4M9 20l6-17',
		cubrirse: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
		pan: 'M4 14c0-5 4-8 9-8 4 0 7 2 7 5 0 5-6 8-11 8-3 0-5-2-5-5zM9 9l2 3M13 8l2 3',
		pocion: 'M9 3h6M10 3v6l-5 8c-1 2 0 4 2 4h10c2 0 3-2 2-4l-5-8V3M7 15h10',
		persona: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM4 21c0-5 4-6 8-6s8 1 8 6',
		tortuga: 'M3 16c0-5 4-8 8-8s7 3 7 8zM18 13c2-1 4 0 4 3h-4M6 16v3M15 16v3M11 8V4M11 5l3-2',
		polilla: 'M12 9v11M12 11C9 4 2 5 3 9s6 5 9 3M12 11c3-7 10-6 9-2s-6 5-9 3M12 9L9 4M12 9l3-5',
		piedra: 'M5 19L3 11l5-7h8l5 7-2 8zM12 8l3 4-3 4-3-4z',
		sonido: 'M4 9v6h4l5 4V5L8 9zM16 9c2 2 2 4 0 6M18 6c4 4 4 8 0 12',
		mudo: 'M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6'
	};
</script>

<svg viewBox="0 0 24 24" aria-hidden="true"><path d={T[id]} /></svg>

<style>
	svg {
		width: 22px;
		height: 22px;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
