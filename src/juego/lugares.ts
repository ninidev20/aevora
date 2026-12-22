// Lugares con nombre que ve quien juega. Solo nombres ya conocidos al empezar (guía de Arais:
// «en la demo pública mostrar solo los nombres que ya se conozcan»). Las demás anclas se ven como
// marcas sin nombre.
import type { Casilla, Mapa } from '../nucleo/mapa';
import { escalarCasilla } from '../nucleo/escala';

export interface Lugar {
	id: string;
	nombre: string;
	casilla: Casilla;
}

export function lugaresPublicos(mapa: Mapa): Lugar[] {
	const en = (id: string) => mapa.ancla(id).tile;
	return [
		{ id: 'inicio', nombre: 'Inicio', casilla: en('inicio') },
		{ id: 'molino', nombre: 'Molino', casilla: en('mesa_molino') },
		{ id: 'mercado', nombre: 'Mercado', casilla: en('balanza') },
		{ id: 'puente', nombre: 'Puente', casilla: escalarCasilla([31, 62]) },
		{ id: 'biblioteca', nombre: 'Biblioteca', casilla: en('biblioteca_entrada') },
		{ id: 'faro', nombre: 'Faro', casilla: en('faro_entrada') },
		{ id: 'aldea', nombre: 'Aldea del norte', casilla: en('salia') }
	];
}
