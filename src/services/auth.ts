import { guardarSesion, leerAjustes, leerSesion, type Sesion } from './ajustes';

/**
 * Inicio de sesión con Mercado Libre (OAuth 2.0, Authorization Code + PKCE) sin servidor:
 * se abre la página de autorización en un navegador interno (cordova-plugin-inappbrowser) y, cuando
 * Mercado Libre redirige a la Redirect URI, se toma el código de la URL y se cierra el navegador.
 * La Redirect URI nunca llega a cargarse.
 */
const AUTH_URL = 'https://auth.mercadolibre.com.mx/authorization';
const TOKEN_URL = 'https://api.mercadolibre.com/oauth/token';

interface InAppBrowserRef {
  addEventListener(evento: 'loadstart' | 'exit' | 'loaderror', cb: (e: { url: string; message?: string }) => void): void;
  close(): void;
}
declare global {
  interface Window {
    cordova?: { InAppBrowser: { open(url: string, target: string, opciones: string): InAppBrowserRef } };
  }
}

function base64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function aleatorio(n = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(n)));
}

async function challenge(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(hash));
}

/** Abre el navegador interno y regresa el `code` de la redirección. */
function pedirCodigo(url: string, redirectUri: string, state: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!window.cordova?.InAppBrowser) {
      reject(new Error('El inicio de sesión solo funciona en la app instalada en Android.'));
      return;
    }
    const ref = window.cordova.InAppBrowser.open(url, '_blank', 'location=yes,clearcache=no,clearsessioncache=no,hidenavigationbuttons=yes');
    let terminado = false;
    ref.addEventListener('loadstart', (e) => {
      if (terminado || !e.url.startsWith(redirectUri)) return;
      terminado = true;
      ref.close();
      const p = new URL(e.url).searchParams;
      if (p.get('error')) reject(new Error(`Mercado Libre rechazó el acceso: ${p.get('error_description') || p.get('error')}`));
      else if (p.get('state') !== state) reject(new Error('La respuesta de Mercado Libre no coincide con la solicitud (state).'));
      else if (!p.get('code')) reject(new Error('Mercado Libre no regresó el código de autorización.'));
      else resolve(p.get('code')!);
    });
    ref.addEventListener('exit', () => {
      if (!terminado) reject(new Error('Se cerró la ventana de Mercado Libre antes de terminar.'));
    });
  });
}

async function pedirToken(datos: Record<string, string>): Promise<{ access_token: string; refresh_token: string; expires_in: number; user_id: number }> {
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(datos).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`No se pudo obtener el acceso (${r.status}): ${j.message || j.error || 'sin detalle'}`);
  return j;
}

async function nickname(token: string): Promise<string> {
  const r = await fetch('https://api.mercadolibre.com/users/me', { headers: { Authorization: `Bearer ${token}` } });
  return r.ok ? (await r.json()).nickname : '';
}

export async function iniciarSesion(): Promise<Sesion> {
  const a = await leerAjustes();
  if (!a.clientId || !a.clientSecret) throw new Error('Captura primero el App ID y la Secret Key.');
  const verifier = aleatorio(48);
  const state = aleatorio(16);
  const url =
    `${AUTH_URL}?response_type=code&client_id=${encodeURIComponent(a.clientId)}` +
    `&redirect_uri=${encodeURIComponent(a.redirectUri)}&state=${state}` +
    `&code_challenge=${await challenge(verifier)}&code_challenge_method=S256`;
  const code = await pedirCodigo(url, a.redirectUri, state);
  const t = await pedirToken({
    grant_type: 'authorization_code',
    client_id: a.clientId,
    client_secret: a.clientSecret,
    code,
    redirect_uri: a.redirectUri,
    code_verifier: verifier,
  });
  const s: Sesion = {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    vence: Date.now() + (t.expires_in - 120) * 1000,
    userId: t.user_id,
    nickname: await nickname(t.access_token),
  };
  await guardarSesion(s);
  return s;
}

export async function cerrarSesion(): Promise<void> {
  await guardarSesion(null);
}

/** Renueva el access token con el refresh token (Mercado Libre entrega uno nuevo cada vez). */
export async function renovar(s: Sesion): Promise<Sesion> {
  const a = await leerAjustes();
  const t = await pedirToken({
    grant_type: 'refresh_token',
    client_id: a.clientId,
    client_secret: a.clientSecret,
    refresh_token: s.refreshToken,
  });
  const n: Sesion = { ...s, accessToken: t.access_token, refreshToken: t.refresh_token, vence: Date.now() + (t.expires_in - 120) * 1000 };
  await guardarSesion(n);
  return n;
}

/** Sesión vigente, renovándola si ya venció. */
export async function sesionVigente(): Promise<Sesion> {
  const s = await leerSesion();
  if (!s) throw new Error('No has iniciado sesión con Mercado Libre (Ajustes).');
  return Date.now() < s.vence ? s : renovar(s);
}
