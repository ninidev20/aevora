import type { Pueblo } from './trazado';
export function crearMundo(): { pueblo: Pueblo; cosas: { id: string; x: number; y: number; z: number; visible?: boolean }[]; terreno: unknown; textura: { image: { data: Uint8Array; width: number; height: number } } };
export function colocar(p: Pueblo): { id: string; x: number; y: number; z: number }[];
export const MOLINO: { x: number; y: number };
export const RUEDA: { x: number; y: number; alto: number };
