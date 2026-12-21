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
// Lo que está en sprites/ llega en segundo plano, cuando ya se puede caminar. La zona de prueba
// (su código y sus piezas) solo se pide si se abre.
const esZona = (f: string) => /\/assets\/mundo-[^/]*\.js$/.test(f) || f.includes('/sprites/fuente-claro/');
const despues = (f: string) => f.includes('/sprites/') || esZona(f);
let crudo = 0;
let gz = 0;
let tarde = 0;
for (const f of archivos) {
	const b = readFileSync(f);
	if (despues(f)) tarde += b.length;
	else {
		crudo += b.length;
		gz += gzipSync(b, { level: 9 }).length;
	}
	console.log(`  ${f.replace(carpeta + '/', '').padEnd(36)} ${(b.length / 1024).toFixed(1).padStart(7)} KiB  (${(gzipSync(b).length / 1024).toFixed(1)} KiB gzip)`);
}
const primeros = archivos.filter((f) => !despues(f)).length;
console.log(`Primera carga (ya se puede caminar): ${(crudo / 1024).toFixed(1)} KiB, ${(gz / 1024).toFixed(1)} KiB comprimido, ${primeros} archivos.`);
const zona = archivos.filter(esZona);
const deZona = (f: (n: string) => boolean) => zona.filter((n) => f(n)).reduce((t, n) => t + readFileSync(n).length, 0);
console.log(`En segundo plano: ${((tarde - deZona(() => true)) / 1024).toFixed(1)} KiB (hoja del Viajero y capas de la base B).`);

// Zona «De la fuente al claro»: código al abrirla, piezas que se ven desde el inicio en un celular
// de 390 × 844 (primera tanda) y el resto del campo después.
const { ordenDeCarga } = await import('../src/zona/dibujo-zona');
const primera = ordenDeCarga([5, 8], 390, 844, 0.75).vista;
const codigo = zona.filter((n) => n.endsWith('.js'));
const kib = (b: number) => (b / 1024).toFixed(1);
const gzCodigo = codigo.reduce((t, n) => t + gzipSync(readFileSync(n), { level: 9 }).length, 0);
const tanda1 = deZona((n) => n.includes('/sprites/fuente-claro/') && primera.has(n.split('/').pop()!.replace('.webp', '')));
const resto = deZona((n) => n.includes('/sprites/fuente-claro/')) - tanda1;
console.log(`Zona fuente → claro: código ${kib(gzCodigo)} KiB comprimido; primera tanda ${kib(tanda1)} KiB (${primera.size} piezas a la vista desde el inicio en 390 × 844); campo después ${kib(resto)} KiB.`);
