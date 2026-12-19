import { defineConfig } from 'vite';

// Aevora vive solo en ninidev20.dev/aevora (sin subdominio propio). La salida va a build/aevora/
// para que el Worker sirva cada archivo en la misma ruta que pide el navegador.
export default defineConfig({
	base: '/aevora/',
	build: {
		outDir: 'build/aevora',
		emptyOutDir: true,
		target: 'es2022',
		assetsInlineLimit: 0,
		modulePreload: false
	}
});
