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
// La interfaz de la sesión (Svelte: acciones, diario, sendero) se pide tras el primer cuadro y el
// folio solo al abrirlo.
const esInterfaz = (f: string) => /\/assets\/(montar|Folio)-[^/]*\.(js|css)$/.test(f);
const despues = (f: string) => f.includes('/sprites/') || esZona(f) || esInterfaz(f);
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
const gzDe = (fs: string[]) => fs.reduce((t, n) => t + gzipSync(readFileSync(n), { level: 9 }).length, 0);
const interfaz = archivos.filter(esInterfaz);
const deInterfaz = interfaz.reduce((t, n) => t + readFileSync(n).length, 0);
const molino = archivos.filter((n) => n.includes('/sprites/molino/')).reduce((t, n) => t + readFileSync(n).length, 0);
console.log(`En segundo plano: ${((tarde - deZona(() => true) - deInterfaz - molino) / 1024).toFixed(1)} KiB (hoja del Viajero y capas de la base B).`);
console.log(`Kit del molino: ${(molino / 1024).toFixed(1)} KiB en total; se piden solo las piezas y texturas de lo que entra en pantalla.`);
console.log(`Interfaz tras el primer cuadro: ${(gzDe(interfaz.filter((n) => !n.includes('/Folio-'))) / 1024).toFixed(1)} KiB comprimido; folio al abrirlo: ${(gzDe(interfaz.filter((n) => n.includes('/Folio-'))) / 1024).toFixed(1)} KiB comprimido.`);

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
