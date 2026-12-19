// Configuración de Cloudflare para el CLI cf. Solo sirve los archivos estáticos de build/: no hay
// código de servidor ni se guarda nada de quien juega.
// Workers Builds: comando de build `bun cf build` (Vite con cloudflare() deja la salida en
// .cloudflare/output), comando de deploy `bunx cf deploy`.
export default {
	worker: {
		name: 'aevora',
		compatibilityDate: '2026-12-01',
		// Aevora vive en ninidev20.dev/aevora: estas rutas le ganan al Worker de ninidev20.dev solo
		// en /aevora (mismo esquema que Myria, Eidos y Kinetra).
		triggers: [
			{ type: 'fetch', pattern: 'ninidev20.dev/aevora', zone: 'ninidev20.dev' },
			{ type: 'fetch', pattern: 'ninidev20.dev/aevora/*', zone: 'ninidev20.dev' }
		],
	}
};
