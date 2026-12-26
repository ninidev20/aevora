// Empaqueta la muestra en pixel art en un solo archivo HTML (salida/pixel.html), para verla en una
// página privada sin publicar nada: bun run pagina
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

function enUnArchivo(): Plugin {
	return {
		name: 'aevora:en-un-archivo',
		enforce: 'post',
		generateBundle(_, paquete) {
			const html = Object.values(paquete).find((f) => f.fileName.endsWith('.html'));
			if (!html || html.type !== 'asset') return;
			let texto = String(html.source);
			for (const [nombre, f] of Object.entries(paquete)) {
				if (f.type === 'chunk') {
					texto = texto.replace(/<script type="module"[^>]*><\/script>/, '').replace('</body>', () => `<script type="module">${f.code.replace(/<\/script/g, '<\\/script')}</script>\n</body>`);
					delete paquete[nombre];
				} else if (nombre.endsWith('.css')) {
					texto = texto.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${f.source}</style>`);
					delete paquete[nombre];
				}
			}
			html.source = texto;
		}
	};
}

export default defineConfig({
	base: './',
	publicDir: false,
	plugins: [svelte(), enUnArchivo()],
	build: { target: 'es2022', outDir: 'salida', assetsInlineLimit: 1e7, modulePreload: false, rollupOptions: { input: 'pixel.html', output: { inlineDynamicImports: true } } }
});
