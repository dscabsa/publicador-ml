import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';

/**
 * Actualización desde la misma app: cada compilación de GitHub Actions publica un Release `v1.0.<n>` con el APK,
 * donde <n> es el número de corrida y también el versionCode. La app compara su versionCode con el del último
 * Release, descarga el APK y abre el instalador de Android (que pide permiso la primera vez).
 * Para que Android acepte instalar encima, todos los APK van firmados con la misma llave (secretos del repo).
 */
const REPO = 'dscabsa/publicador-ml';

export interface Version {
  version: string;
  build: number;
  url: string;
  notas: string;
  fecha: string;
}

export async function versionActual(): Promise<{ version: string; build: number }> {
  if (!Capacitor.isNativePlatform()) return { version: 'web', build: 0 };
  const i = await App.getInfo();
  return { version: i.version, build: Number(i.build) || 0 };
}

/** Último Release publicado, o null si no hay o no tiene APK. */
export async function ultimaVersion(): Promise<Version | null> {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`No se pudo consultar GitHub (${r.status}).`);
  const j = await r.json();
  const apk = (j.assets || []).find((a: { name: string }) => a.name.endsWith('.apk'));
  const build = Number(String(j.tag_name).split('.').pop());
  if (!apk || !build) return null;
  return { version: String(j.tag_name).replace(/^v/, ''), build, url: apk.browser_download_url, notas: j.body || '', fecha: j.published_at };
}

/** Versión nueva disponible, o null si la app ya está al día. */
export async function buscarActualizacion(): Promise<Version | null> {
  const [actual, ultima] = await Promise.all([versionActual(), ultimaVersion()]);
  return ultima && actual.build > 0 && ultima.build > actual.build ? ultima : null;
}

/** Descarga el APK al caché y abre el instalador. `avance` recibe de 0 a 1. */
export async function instalar(v: Version, avance?: (f: number) => void): Promise<void> {
  const h = await Filesystem.addListener('progress', (p) => {
    if (p.contentLength > 0) avance?.(p.bytes / p.contentLength);
  });
  try {
    const nombre = `publicador-ml-${v.version}.apk`;
    const r = await Filesystem.downloadFile({ url: v.url, path: nombre, directory: Directory.Cache, progress: true });
    const ruta = r.path || (await Filesystem.getUri({ path: nombre, directory: Directory.Cache })).uri;
    await FileOpener.openFile({ path: ruta, mimeType: 'application/vnd.android.package-archive' });
  } finally {
    h.remove();
  }
}
