import { Clipboard } from '@capacitor/clipboard';
import { Share } from '@capacitor/share';

/**
 * Ayuda de Claude sin API (igual que Actas): se comparten las fotos con una petición ya armada a la app
 * de Claude, y la respuesta (un JSON) se copia y se pega aquí con "Pegar respuesta de Claude".
 */
export interface Sugerencia {
  titulo?: string;
  descripcion?: string;
  precio?: number;
  condicion?: 'new' | 'used';
  marca?: string;
  modelo?: string;
}

export const PETICION = `Voy a publicar este artículo en Mercado Libre México. Con base en las fotos (y estos datos: {DATOS}), responde SOLO con un JSON, sin texto adicional, con este formato:
{"titulo": "máximo 60 caracteres: producto, marca, modelo y característica principal; sin signos ni palabras como 'oferta'", "descripcion": "texto plano en español: qué es, estado, qué incluye, características y medidas; sin datos de contacto ni enlaces", "condicion": "new o used", "marca": "", "modelo": "", "precio": número sugerido en MXN considerando precios en Mercado Libre}`;

/**
 * Comparte las fotos con la petición. Algunas apps (Claude entre ellas) ignoran el texto cuando también llegan
 * imágenes, así que la petición se copia antes al portapapeles para pegarla en el mensaje.
 */
export async function pedirAClaude(fotos: string[], datos: string): Promise<void> {
  const text = PETICION.replace('{DATOS}', datos.trim() || 'sin datos adicionales');
  await Clipboard.write({ string: text });
  await Share.share({ text, files: fotos.length ? fotos : undefined, dialogTitle: 'Enviar a Claude' });
}

/** Solo copia la petición (para pegarla en Claude si no llegó al compartir). */
export async function copiarPeticion(datos: string): Promise<void> {
  await Clipboard.write({ string: PETICION.replace('{DATOS}', datos.trim() || 'sin datos adicionales') });
}

/** Lee del portapapeles la respuesta de Claude y extrae el JSON (aunque venga con texto o ```json alrededor). */
export async function leerRespuesta(): Promise<Sugerencia> {
  const { value } = await Clipboard.read();
  const m = (value || '').match(/\{[\s\S]*\}/);
  if (!m) throw new Error('El portapapeles no tiene la respuesta de Claude (copia el JSON completo).');
  const j = JSON.parse(m[0]);
  return {
    titulo: typeof j.titulo === 'string' ? j.titulo.slice(0, 60) : undefined,
    descripcion: typeof j.descripcion === 'string' ? j.descripcion : undefined,
    precio: Number(j.precio) > 0 ? Number(j.precio) : undefined,
    condicion: j.condicion === 'new' || j.condicion === 'used' ? j.condicion : undefined,
    marca: j.marca || undefined,
    modelo: j.modelo || undefined,
  };
}

/** Prompt para mejorar fotos con un editor de imágenes con IA (ChatGPT, Gemini…), respetando las reglas de ML. */
export const PROMPT_FOTOS = `Mejora esta foto para publicarla en Mercado Libre, sin cambiar el producto.

Haz:
- Fondo blanco puro (#FFFFFF), liso, sin sombras duras ni objetos alrededor. Conserva solo una sombra suave y natural debajo del producto.
- Centra el producto y que ocupe entre el 80 % y el 90 % de la imagen, completo, sin cortes.
- Corrige la iluminación: pareja, sin reflejos fuertes ni zonas quemadas u oscuras.
- Ajusta el balance de blancos para que los colores se vean como en la realidad.
- Endereza la perspectiva si la foto está chueca y aumenta un poco la nitidez.
- Formato cuadrado, 1200 x 1200 px como mínimo.

No hagas:
- No cambies la forma, el color, la marca, el modelo ni el estado del producto.
- No borres rayones, desgaste ni defectos: si es usado, debe verse tal cual está.
- No agregues textos, logos, marcas de agua, bordes, accesorios ni otros objetos.
- No inventes partes que no se ven en la foto original.

Si es una foto de detalle (etiqueta, número de serie, un defecto), solo mejora la luz y la nitidez; conserva el fondo y el encuadre.

Entrégame la imagen editada.`;

export const copiarPromptFotos = () => Clipboard.write({ string: PROMPT_FOTOS });
