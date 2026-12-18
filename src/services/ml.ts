import { renovar, sesionVigente } from './auth';
import { leerSesion } from './ajustes';

/** Cliente de la API de Mercado Libre (sitio México, MLM). Las llamadas pasan por CapacitorHttp. */
const API = 'https://api.mercadolibre.com';
export const SITIO = 'MLM';

export class ErrorML extends Error {
  constructor(public status: number, public detalle: string[], msg: string) {
    super(msg);
  }
}

function leerError(status: number, j: any): ErrorML {
  const causas: string[] = (j?.cause || [])
    .filter((c: any) => c && (c.type === 'error' || !c.type))
    .map((c: any) => c.message || c.code)
    .filter(Boolean);
  const base = j?.message || j?.error || `Error ${status}`;
  return new ErrorML(status, causas, causas.length ? `${base}:\n• ${causas.join('\n• ')}` : base);
}

async function llamar<T>(ruta: string, opciones: RequestInit = {}, conSesion = true, reintento = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...((opciones.headers as Record<string, string>) || {}) };
  if (conSesion) headers.Authorization = `Bearer ${(await sesionVigente()).accessToken}`;
  const r = await fetch(API + ruta, { ...opciones, headers });
  if (r.status === 401 && conSesion && reintento) {
    const s = await leerSesion();
    if (s) {
      await renovar(s);
      return llamar<T>(ruta, opciones, conSesion, false);
    }
  }
  const texto = await r.text();
  const j = texto ? JSON.parse(texto) : null;
  if (!r.ok) throw leerError(r.status, j);
  return j as T;
}

const json = (metodo: string, datos: unknown): RequestInit => ({
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(datos),
});

// ---------- Categorías y atributos ----------

export interface Prediccion {
  domain_id: string;
  domain_name: string;
  category_id: string;
  category_name: string;
  attributes: { id: string; name: string; value_id?: string; value_name?: string }[];
}

export const predecirCategoria = (titulo: string) =>
  llamar<Prediccion[]>(`/sites/${SITIO}/domain_discovery/search?limit=5&q=${encodeURIComponent(titulo)}`, {}, false);

export interface Atributo {
  id: string;
  name: string;
  value_type: 'string' | 'number' | 'number_unit' | 'list' | 'boolean' | string;
  tags: Record<string, boolean>;
  values?: { id: string; name: string }[];
  allowed_units?: { id: string; name: string }[];
  default_unit?: string;
  hint?: string;
  tooltip?: string;
}

export const atributosCategoria = (categoria: string) => llamar<Atributo[]>(`/categories/${categoria}/attributes`, {}, false);

export interface Categoria {
  id: string;
  name: string;
  path_from_root: { id: string; name: string }[];
  settings: { item_conditions?: string[]; buying_modes?: string[]; listing_allowed?: boolean; max_pictures_per_item?: number };
}

export const categoria = (id: string) => llamar<Categoria>(`/categories/${id}`, {}, false);

export interface TipoPublicacion {
  id: string;
  name: string;
}

export async function tiposPublicacion(categoriaId: string): Promise<TipoPublicacion[]> {
  const s = await sesionVigente();
  const r = await llamar<{ available: TipoPublicacion[] } | TipoPublicacion[]>(
    `/users/${s.userId}/available_listing_types?category_id=${categoriaId}`,
  );
  return Array.isArray(r) ? r : r.available || [];
}

// ---------- Fotos ----------

/** Sube una foto (por su URL local del WebView) y regresa el id de imagen de Mercado Libre. */
export async function subirFoto(webPath: string): Promise<string> {
  const blob = await (await fetch(webPath)).blob();
  const fd = new FormData();
  fd.append('file', blob, 'foto.jpg');
  const r = await llamar<{ id: string }>('/pictures/items/upload', { method: 'POST', body: fd });
  return r.id;
}

// ---------- Publicaciones ----------

export interface ValorAtributo {
  id: string;
  value_id?: string;
  value_name?: string;
}

export interface NuevaPublicacion {
  title: string;
  category_id: string;
  price: number;
  currency_id: 'MXN';
  available_quantity: number;
  buying_mode: 'buy_it_now';
  listing_type_id: string;
  condition: 'new' | 'used' | 'not_specified';
  pictures: { id: string }[];
  attributes: ValorAtributo[];
  sale_terms?: ValorAtributo[];
}

/** Valida sin publicar (Mercado Libre responde 204 si todo está bien). */
export const validar = (p: NuevaPublicacion) => llamar<null>('/items/validate', json('POST', p));

export interface Publicacion {
  id: string;
  title: string;
  price: number;
  currency_id: string;
  available_quantity: number;
  sold_quantity?: number;
  status: 'active' | 'paused' | 'closed' | 'under_review' | 'inactive' | string;
  permalink: string;
  thumbnail?: string;
  secure_thumbnail?: string;
  listing_type_id?: string;
  category_id?: string;
}

export async function publicar(p: NuevaPublicacion, descripcion: string): Promise<{ item: Publicacion; avisoDescripcion?: string }> {
  const item = await llamar<Publicacion>('/items', json('POST', p));
  if (!descripcion.trim()) return { item };
  try {
    await llamar(`/items/${item.id}/description`, json('POST', { plain_text: descripcion }));
    return { item };
  } catch (e) {
    return { item, avisoDescripcion: `La publicación se creó, pero no se guardó la descripción: ${(e as Error).message}` };
  }
}

/** Mis publicaciones (todas las de la cuenta), de 20 en 20 para el multiget. */
export async function misPublicaciones(status?: string): Promise<Publicacion[]> {
  const s = await sesionVigente();
  const ids: string[] = [];
  for (let offset = 0; offset < 1000; offset += 50) {
    const r = await llamar<{ results: string[]; paging: { total: number } }>(
      `/users/${s.userId}/items/search?limit=50&offset=${offset}${status ? `&status=${status}` : ''}`,
    );
    ids.push(...r.results);
    if (offset + 50 >= r.paging.total) break;
  }
  const out: Publicacion[] = [];
  const campos = 'id,title,price,currency_id,available_quantity,sold_quantity,status,permalink,thumbnail,secure_thumbnail,listing_type_id,category_id';
  for (let i = 0; i < ids.length; i += 20) {
    const r = await llamar<{ code: number; body: Publicacion }[]>(`/items?ids=${ids.slice(i, i + 20).join(',')}&attributes=${campos}`);
    out.push(...r.filter((x) => x.code === 200).map((x) => x.body));
  }
  return out;
}

export const publicacion = (id: string) => llamar<Publicacion>(`/items/${id}`);

export const descripcion = (id: string) =>
  llamar<{ plain_text: string }>(`/items/${id}/description`).then((d) => d.plain_text).catch(() => '');

export const actualizar = (id: string, cambios: Partial<Pick<Publicacion, 'price' | 'available_quantity' | 'status' | 'title'>>) =>
  llamar<Publicacion>(`/items/${id}`, json('PUT', cambios));

export const actualizarDescripcion = (id: string, texto: string) =>
  llamar(`/items/${id}/description?api_version=2`, json('PUT', { plain_text: texto }));

export const ESTADOS: Record<string, string> = {
  active: 'Activa',
  paused: 'Pausada',
  closed: 'Finalizada',
  under_review: 'En revisión',
  inactive: 'Inactiva',
  payment_required: 'Pago pendiente',
};

export const moneda = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
