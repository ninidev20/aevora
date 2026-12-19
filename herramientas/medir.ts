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
let crudo = 0;
let gz = 0;
for (const f of archivos) {
	const b = readFileSync(f);
	crudo += b.length;
	gz += gzipSync(b, { level: 9 }).length;
	console.log(`  ${f.replace(carpeta + '/', '').padEnd(36)} ${(b.length / 1024).toFixed(1).padStart(7)} KiB  (${(gzipSync(b).length / 1024).toFixed(1)} KiB gzip)`);
}
console.log(`Primera carga: ${(crudo / 1024).toFixed(1)} KiB, ${(gz / 1024).toFixed(1)} KiB comprimido, ${archivos.length} archivos.`);
