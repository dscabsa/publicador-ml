import { Preferences } from '@capacitor/preferences';

/** Datos de la aplicación del DevCenter y la sesión de Mercado Libre. Se guardan solo en el teléfono. */
export interface Ajustes {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Tiene RFC registrado en Mercado Libre: cambia las retenciones de ISR e IVA. */
  conRfc: boolean;
}

export interface Sesion {
  accessToken: string;
  refreshToken: string;
  /** milisegundos epoch en que vence el access token */
  vence: number;
  userId: number;
  nickname: string;
}

export const REDIRECT_DEFAULT = 'https://github.com/dscabsa/publicador-ml';

const K_AJUSTES = 'ajustes';
const K_SESION = 'sesion';

export async function leerAjustes(): Promise<Ajustes> {
  const { value } = await Preferences.get({ key: K_AJUSTES });
  return { clientId: '', clientSecret: '', redirectUri: REDIRECT_DEFAULT, conRfc: true, ...(value ? JSON.parse(value) : {}) };
}

export async function guardarAjustes(cambios: Partial<Ajustes>): Promise<Ajustes> {
  const a = { ...(await leerAjustes()), ...cambios };
  await Preferences.set({ key: K_AJUSTES, value: JSON.stringify(a) });
  return a;
}

export async function leerSesion(): Promise<Sesion | null> {
  const { value } = await Preferences.get({ key: K_SESION });
  return value ? JSON.parse(value) : null;
}

export async function guardarSesion(s: Sesion | null): Promise<void> {
  if (s) await Preferences.set({ key: K_SESION, value: JSON.stringify(s) });
  else await Preferences.remove({ key: K_SESION });
}

/** Mensaje legible de cualquier error. */
export function mensaje(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
