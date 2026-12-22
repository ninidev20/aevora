import { cloudflare } from '@cloudflare/vite-plugin';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { cpSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// Aevora vive solo en ninidev20.dev/aevora (sin subdominio propio), así que todo se pide bajo
// /aevora/. cloudflare() deja la salida que espera `cf build` (Workers Builds) en .cloudflare/output
// con la configuración de cloudflare.config.ts; solo hay archivos estáticos, sin código de servidor.
const BASE = 'aevora';

/**
 * Los archivos estáticos se sirven en la misma ruta que pide el navegador: el Worker recibe
 * /aevora/... y busca /aevora/... en sus archivos. cloudflare() los deja en la raíz de su carpeta
 * de archivos, así que aquí se mueven dentro de aevora/. También se copian a build/aevora/ para
 * que sirva igual `cf deploy build` (despliegue de una carpeta) y para medir la carga.
 */
function bajoLaRuta(): Plugin {
	let salida = '';
	return {
		name: 'aevora:bajo-la-ruta',
		apply: 'build',
		configResolved(config) {
			salida = config.build.outDir;
		},
		closeBundle: {
			order: 'post',
			handler() {
				const destino = join(salida, BASE);
				const piezas = readdirSync(salida).filter((f) => f !== BASE);
				mkdirSync(destino, { recursive: true });
				for (const f of piezas) renameSync(join(salida, f), join(destino, f));
				rmSync('build', { recursive: true, force: true });
				cpSync(destino, join('build', BASE), { recursive: true });
			}
		}
	};
}

// En `vite dev` no hace falta el Worker: Vite sirve /aevora/ tal cual. Svelte solo se usa en la
// interfaz (src/interfaz/), que se carga después del primer cuadro.
export default defineConfig(({ command }) => ({
	base: `/${BASE}/`,
	plugins: command === 'build' ? [svelte(), cloudflare(), bajoLaRuta()] : [svelte()],
	build: {
		target: 'es2022',
		assetsInlineLimit: 0,
		modulePreload: false
	}
}));
