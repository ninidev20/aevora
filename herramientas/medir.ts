// Mide la primera carga después de `vite build`: todo lo que pide el navegador para poder caminar.
// Regla de NiniDev20: lo jugable carga al instante; esto lo deja a la vista en cada build.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const carpeta = 'build/aevora';
const archivos: string[] = [];
const recorrer = (d: string) => {
	for (const f of readdirSync(d)) {
		const p = join(d, f);
		if (statSync(p).isDirectory()) recorrer(p);
		else archivos.push(p);
	}
};
recorrer(carpeta);
const total = archivos.reduce((n, f) => n + statSync(f).size, 0);
const gzip = archivos.reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
console.log(`Salida de Aevora · ${archivos.length} archivos, ${(total/1024).toFixed(1)} KiB, ${(gzip/1024).toFixed(1)} KiB gzip`);
