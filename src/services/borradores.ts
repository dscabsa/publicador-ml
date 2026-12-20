import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import type { Prediccion } from './ml';

/**
 * Borradores de publicaciones, para capturar sin internet. Los datos van en Preferences (clave 'borradores') y las
 * fotos se copian a Data/borradores/<id>/, porque las de la cámara viven en el caché y Android puede borrarlas.
 */
export interface FotoGuardada {
  /** file:// del archivo (para subirla o compartirla) */
  path: string;
  /** ruta que entiende el WebView, para mostrarla */
  webPath: string;
}

export interface Borrador {
  id: string;
  creado: number;
  actualizado: number;
  fotos: FotoGuardada[];
  titulo: string;
  notas: string;
  condicion: 'new' | 'used' | 'not_specified';
  precio: string;
  cantidad: string;
  garantia: string;
  desc: string;
  valores: Record<string, { value_id?: string; value_name?: string; numero?: string; unidad?: string }>;
  categoriaId?: string;
  predicciones?: Prediccion[];
  tipo?: string;
}

const K = 'borradores';
const DIR = 'borradores';

export async function listarBorradores(): Promise<Borrador[]> {
  const { value } = await Preferences.get({ key: K });
  const l: Borrador[] = value ? JSON.parse(value) : [];
  return l.sort((a, b) => b.actualizado - a.actualizado);
}

export async function leerBorrador(id: string): Promise<Borrador | null> {
  return (await listarBorradores()).find((b) => b.id === id) || null;
}

async function escribir(l: Borrador[]) {
  await Preferences.set({ key: K, value: JSON.stringify(l) });
}

export const nuevoId = () => `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Deja una foto en la carpeta del borrador (si ya está ahí, no la copia de nuevo). */
export async function guardarFoto(id: string, f: { path?: string; webPath: string }): Promise<FotoGuardada> {
  if (f.path?.includes(`/${DIR}/${id}/`)) return { path: f.path, webPath: f.webPath };
  // Filesystem.copy no crea carpetas: se crea antes (si ya existe, marca error y se ignora)
  await Filesystem.mkdir({ path: `${DIR}/${id}`, directory: Directory.Data, recursive: true }).catch(() => undefined);
  const nombre = `${DIR}/${id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
  if (f.path) {
    try {
      const r = await Filesystem.copy({ from: f.path, to: nombre, toDirectory: Directory.Data });
      return { path: r.uri, webPath: Capacitor.convertFileSrc(r.uri) };
    } catch {
      /* algunas galerías dan rutas que no se pueden copiar: se guarda el contenido */
    }
  }
  const blob = await (await fetch(f.webPath)).blob();
  const data = await new Promise<string>((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result).split(',')[1]);
    lector.onerror = mal;
    lector.readAsDataURL(blob);
  });
  const r = await Filesystem.writeFile({ path: nombre, data, directory: Directory.Data, recursive: true });
  return { path: r.uri, webPath: Capacitor.convertFileSrc(r.uri) };
}

export async function guardarBorrador(b: Borrador): Promise<void> {
  const l = (await listarBorradores()).filter((x) => x.id !== b.id);
  await escribir([{ ...b, actualizado: Date.now() }, ...l]);
  window.dispatchEvent(new Event('borradores'));
  // quita fotos que ya no se usan
  try {
    const usadas = new Set(b.fotos.map((f) => f.path.split('/').pop()));
    const { files } = await Filesystem.readdir({ path: `${DIR}/${b.id}`, directory: Directory.Data });
    for (const f of files) if (!usadas.has(f.name)) await Filesystem.deleteFile({ path: `${DIR}/${b.id}/${f.name}`, directory: Directory.Data });
  } catch {
    /* carpeta aún no existe */
  }
}

export async function borrarBorrador(id: string): Promise<void> {
  await escribir((await listarBorradores()).filter((x) => x.id !== id));
  window.dispatchEvent(new Event('borradores'));
  await Filesystem.rmdir({ path: `${DIR}/${id}`, directory: Directory.Data, recursive: true }).catch(() => undefined);
}

/** true si el borrador tiene algo capturado (para no guardar formularios vacíos). */
export const tieneDatos = (b: Pick<Borrador, 'titulo' | 'precio' | 'desc' | 'notas'> & { fotos: unknown[] }) =>
  b.fotos.length > 0 || !!b.titulo.trim() || !!b.precio || !!b.desc.trim() || !!b.notas.trim();
