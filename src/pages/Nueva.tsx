import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonProgressBar,
  IonRadio,
  IonRadioGroup,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
  useIonViewWillLeave,
} from '@ionic/react';
import { camera, closeCircle, cloudOfflineOutline, colorWandOutline, images, sparklesOutline, clipboardOutline } from 'ionicons/icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { borrarBorrador, guardarBorrador, guardarFoto, leerBorrador, nuevoId, tieneDatos, type FotoGuardada } from '../services/borradores';
import { mensaje } from '../services/ajustes';
import Ganancia, { type Calculo } from './Ganancia';
import { copiarPeticion, copiarPromptFotos, leerRespuesta, pedirAClaude } from '../services/claude';
import {
  atributosCategoria,
  categoria as leerCategoria,
  moneda,
  predecirCategoria,
  publicar,
  subirFoto,
  tiposPublicacion,
  validar,
  type Atributo,
  type Categoria,
  type NuevaPublicacion,
  type Prediccion,
  type TipoPublicacion,
  type ValorAtributo,
} from '../services/ml';

interface Foto { webPath: string; path?: string }
interface Valor { value_id?: string; value_name?: string; numero?: string; unidad?: string }
const OTRO = '__otro__';
const CONDICIONES: Record<string, string> = { new: 'Nuevo', used: 'Usado', not_specified: 'Sin especificar' };
const GARANTIAS = [
  { id: 'sin', nombre: 'Sin garantía' },
  { id: '30 días', nombre: 'Del vendedor, 30 días' },
  { id: '90 días', nombre: 'Del vendedor, 90 días' },
  { id: '6 meses', nombre: 'Del vendedor, 6 meses' },
  { id: '12 meses', nombre: 'Del vendedor, 12 meses' },
];

/** Atributos que se muestran: los obligatorios (o condicionalmente obligatorios) y, si se piden, los opcionales editables. */
function visibles(attrs: Atributo[], todos: boolean): Atributo[] {
  return attrs.filter((a) => {
    const t = a.tags || {};
    if (t.hidden || t.read_only || t.fixed || a.id === 'ITEM_CONDITION') return false;
    if (t.required || t.catalog_required || t.conditional_required) return true;
    return todos && !t.variation_attribute && !t.multivalued;
  });
}
const obligatorio = (a: Atributo) => !!(a.tags?.required || a.tags?.catalog_required);

const Nueva: React.FC = () => {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [titulo, setTitulo] = useState('');
  const [notas, setNotas] = useState('');
  const [predicciones, setPredicciones] = useState<Prediccion[] | null>(null);
  const [cat, setCat] = useState<Categoria | null>(null);
  const [attrs, setAttrs] = useState<Atributo[]>([]);
  const [valores, setValores] = useState<Record<string, Valor>>({});
  const [todos, setTodos] = useState(false);
  const [condicion, setCondicion] = useState<'new' | 'used' | 'not_specified'>('used');
  const [precio, setPrecio] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [tipos, setTipos] = useState<TipoPublicacion[]>([]);
  const [tipo, setTipo] = useState('');
  const [garantia, setGarantia] = useState('sin');
  const [desc, setDesc] = useState('');
  const [calculo, setCalculo] = useState<Calculo | null>(null);
  const [progreso, setProgreso] = useState<{ texto: string; fraccion?: number } | null>(null);
  const [toast] = useIonToast();
  const [alerta] = useIonAlert();
  const router = useIonRouter();
  // fotos ya subidas (por si la validación falla y se vuelve a intentar, no se suben dos veces)
  const fotosSubidas = useRef(new Map<string, string>()).current;

  // ---------- Borrador (se guarda solo, con o sin internet) ----------
  const location = useLocation();
  const borradorId = useRef(new URLSearchParams(location.search).get('borrador') || nuevoId());
  const catPendiente = useRef<string | undefined>(undefined); // categoría del borrador mientras no hay internet
  const [cargado, setCargado] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [enLinea, setEnLinea] = useState(navigator.onLine);
  const guardando = useRef(Promise.resolve());
  const pendiente = useRef<(() => void) | null>(null);
  const creado = useRef(Date.now());
  const avisado = useRef(false);
  // al salir de la pantalla se guarda lo último aunque no haya pasado la espera
  useIonViewWillLeave(() => pendiente.current?.());
  useEffect(() => () => pendiente.current?.(), []);

  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    leerBorrador(borradorId.current)
      .then((b) => {
        if (!b) return;
        creado.current = b.creado;
        setFotos(b.fotos);
        setTitulo(b.titulo);
        setNotas(b.notas);
        setCondicion(b.condicion);
        setPrecio(b.precio);
        setCantidad(b.cantidad);
        setGarantia(b.garantia);
        setDesc(b.desc);
        setValores(b.valores || {});
        if (b.tipo) setTipo(b.tipo);
        setGuardado(true);
        if (b.categoriaId) {
          catPendiente.current = b.categoriaId;
          if (b.predicciones) setPredicciones(b.predicciones);
          if (navigator.onLine) {
            const p = b.predicciones?.find((x) => x.category_id === b.categoriaId);
            elegirCategoria(p || ({ category_id: b.categoriaId, attributes: [] } as unknown as Prediccion));
          }
        }
      })
      .finally(() => setCargado(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // al volver la conexión, carga la categoría que quedó pendiente
  useEffect(() => {
    if (enLinea && cargado && !cat && catPendiente.current) {
      const p = predicciones?.find((x) => x.category_id === catPendiente.current);
      elegirCategoria(p || ({ category_id: catPendiente.current, attributes: [] } as unknown as Prediccion));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enLinea, cargado]);

  useEffect(() => {
    if (!cargado) return;
    const datos = { fotos, titulo, notas, precio, desc };
    if (!tieneDatos(datos)) return;
    const guardar = () => {
      pendiente.current = null;
      guardando.current = guardando.current.then(async () => {
        try {
          const id = borradorId.current;
          const guardadas: FotoGuardada[] = [];
          let fallo: unknown = null;
          for (const f of fotos) {
            try {
              guardadas.push(await guardarFoto(id, f));
            } catch (e) {
              // la foto se queda como está; el resto del borrador sí se guarda
              fallo = e;
              guardadas.push({ path: f.path || f.webPath, webPath: f.webPath });
            }
          }
          if (fallo && !avisado.current) {
            avisado.current = true;
            toast({ message: `Una foto no se pudo copiar al borrador: ${mensaje(fallo)}`, duration: 5000, color: 'warning' });
          }
          await guardarBorrador({
            id,
            creado: creado.current,
            actualizado: Date.now(),
            fotos: guardadas,
            titulo,
            notas,
            condicion,
            precio,
            cantidad,
            garantia,
            desc,
            valores,
            categoriaId: cat?.id || catPendiente.current,
            predicciones: predicciones || undefined,
            tipo,
          });
          setGuardado(true);
          // las fotos nuevas ahora apuntan a su copia guardada
          if (guardadas.some((g, i) => g.path !== fotos[i]?.path)) {
            setFotos((actual) => actual.map((f) => guardadas.find((_, i) => fotos[i]?.webPath === f.webPath) || f));
          }
        } catch (e) {
          toast({ message: `No se pudo guardar el borrador: ${mensaje(e)}`, duration: 4000, color: 'warning' });
        }
      });
    };
    pendiente.current = guardar;
    const t = setTimeout(guardar, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargado, fotos, titulo, notas, condicion, precio, cantidad, garantia, desc, valores, cat, predicciones, tipo]);

  const error = (e: unknown) => toast({ message: mensaje(e), duration: 7000, color: 'danger' });
  const ponValor = (id: string, v: Valor) => setValores((x) => ({ ...x, [id]: v }));

  // ---------- Fotos ----------
  const tomarFoto = async () => {
    try {
      const f = await Camera.getPhoto({ source: CameraSource.Camera, resultType: CameraResultType.Uri, quality: 85, width: 1600 });
      if (f.webPath) setFotos((x) => [...x, { webPath: f.webPath!, path: f.path }]);
    } catch (e) {
      if (!/cancel/i.test(mensaje(e))) error(e);
    }
  };
  const elegirFotos = async () => {
    try {
      const r = await Camera.pickImages({ quality: 85, width: 1600, limit: 10 });
      setFotos((x) => [...x, ...r.photos.map((p) => ({ webPath: p.webPath, path: p.path }))].slice(0, 12));
    } catch (e) {
      if (!/cancel/i.test(mensaje(e))) error(e);
    }
  };

  // ---------- Claude ----------
  const claude = async () => {
    try {
      toast({
        message: 'La petición quedó copiada. En Claude, si solo ves las fotos, mantén presionado el cuadro de mensaje y toca Pegar.',
        duration: 6000,
      });
      await pedirAClaude(fotos.map((f) => f.path!).filter(Boolean), [titulo, notas].filter(Boolean).join('. '));
    } catch (e) {
      if (!/cancel/i.test(mensaje(e))) error(e);
    }
  };
  const pegarClaude = async () => {
    try {
      const s = await leerRespuesta();
      if (s.titulo) setTitulo(s.titulo);
      if (s.descripcion) setDesc(s.descripcion);
      if (s.precio) setPrecio(String(Math.round(s.precio)));
      if (s.condicion) setCondicion(s.condicion);
      if (s.marca) ponValor('BRAND', { value_name: s.marca });
      if (s.modelo) ponValor('MODEL', { value_name: s.modelo });
      toast({ message: 'Datos de Claude aplicados. Revisa y busca la categoría.', duration: 2500 });
      if (s.titulo) buscarCategoria(s.titulo);
    } catch (e) {
      error(e);
    }
  };

  // ---------- Categoría ----------
  const buscarCategoria = async (t = titulo, avisar = true) => {
    if (t.trim().length < 3) return;
    if (!navigator.onLine) {
      if (avisar) toast({ message: 'Sin internet: la categoría se elige cuando tengas conexión. Lo demás se guarda como borrador.', duration: 3500 });
      return;
    }
    setPredicciones(null);
    try {
      const p = await predecirCategoria(t);
      setPredicciones(p);
      if (p.length) await elegirCategoria(p[0]);
    } catch (e) {
      setPredicciones([]);
      error(e);
    }
  };

  const elegirCategoria = async (p: Prediccion) => {
    try {
      const [c, a, tp] = await Promise.all([leerCategoria(p.category_id), atributosCategoria(p.category_id), tiposPublicacion(p.category_id)]);
      setCat(c);
      catPendiente.current = undefined;
      setAttrs(a);
      setTipos(tp);
      setTipo((x) => (tp.some((t) => t.id === x) ? x : tp.find((t) => t.id === 'gold_special')?.id || tp[0]?.id || ''));
      const conds = c.settings.item_conditions || [];
      if (conds.length && !conds.includes(condicion)) setCondicion(conds[0] as typeof condicion);
      // valores sugeridos por el predictor (p. ej. la marca), sin pisar lo que ya se capturó
      setValores((x) => {
        const n = { ...x };
        for (const s of p.attributes) if (!n[s.id]?.value_name && !n[s.id]?.value_id) n[s.id] = { value_id: s.value_id, value_name: s.value_name };
        return n;
      });
    } catch (e) {
      error(e);
    }
  };

  const lista = useMemo(() => visibles(attrs, todos), [attrs, todos]);
  const condiciones = cat?.settings.item_conditions?.filter((c) => CONDICIONES[c]) || ['new', 'used'];

  // ---------- Armar la publicación ----------
  const valorDe = (a: Atributo): ValorAtributo | null => {
    const v = valores[a.id];
    if (!v) return null;
    if (a.value_type === 'number_unit') {
      if (!v.numero) return null;
      return { id: a.id, value_name: `${v.numero} ${v.unidad || a.default_unit || a.allowed_units?.[0]?.id || ''}`.trim() };
    }
    if (v.value_id) return { id: a.id, value_id: v.value_id };
    if (v.value_name?.trim()) return { id: a.id, value_name: v.value_name.trim() };
    return null;
  };

  const faltantes = (): string[] => {
    const f: string[] = [];
    if (!fotos.length) f.push('al menos una foto');
    if (!titulo.trim()) f.push('título');
    if (!cat) f.push('categoría');
    if (!(Number(precio) > 0)) f.push('precio');
    if (!(Number(cantidad) > 0)) f.push('cantidad');
    if (!tipo) f.push('tipo de publicación');
    for (const a of lista) if (obligatorio(a) && !valorDe(a)) f.push(a.name);
    return f;
  };

  const armar = (fotosIds: { id: string }[]): NuevaPublicacion => {
    const attributes = attrs.map(valorDe).filter(Boolean) as ValorAtributo[];
    const cond = attrs.find((a) => a.id === 'ITEM_CONDITION');
    const vCond = cond?.values?.find((v) => v.name.toLowerCase().startsWith(condicion === 'new' ? 'nuevo' : 'usado'));
    if (vCond) attributes.push({ id: 'ITEM_CONDITION', value_id: vCond.id });
    const sale_terms: ValorAtributo[] =
      garantia === 'sin'
        ? [{ id: 'WARRANTY_TYPE', value_name: 'Sin garantía' }]
        : [{ id: 'WARRANTY_TYPE', value_name: 'Garantía del vendedor' }, { id: 'WARRANTY_TIME', value_name: garantia }];
    return {
      title: titulo.trim(),
      category_id: cat!.id,
      price: Number(precio),
      currency_id: 'MXN',
      available_quantity: Number(cantidad),
      buying_mode: 'buy_it_now',
      listing_type_id: tipo,
      condition: condicion,
      pictures: fotosIds,
      attributes,
      sale_terms,
    };
  };

  const subirTodas = async () => {
    const ids: { id: string }[] = [];
    for (let i = 0; i < fotos.length; i++) {
      setProgreso({ texto: `Subiendo foto ${i + 1} de ${fotos.length}…`, fraccion: i / fotos.length });
      const f = fotos[i];
      const id = fotosSubidas.get(f.webPath) || (await subirFoto(f.webPath));
      fotosSubidas.set(f.webPath, id);
      ids.push({ id });
    }
    return ids;
  };

  const enviar = async () => {
    const f = faltantes();
    if (f.length) {
      alerta({ header: 'Falta información', message: f.join(', ') + '.', buttons: ['OK'] });
      return;
    }
    try {
      const datos = armar(await subirTodas());
      setProgreso({ texto: 'Validando con Mercado Libre…' });
      await validar(datos);
      setProgreso(null);
      const tipoNombre = tipos.find((t) => t.id === tipo)?.name || tipo;
      alerta({
        header: '¿Publicar?',
        message:
          `"${datos.title}" por ${moneda(datos.price)}, ${datos.available_quantity} disponible(s), publicación ${tipoNombre}.` +
          (calculo && calculo.precio === datos.price
            ? ` Por cada venta recibes aprox. ${moneda(calculo.recibes)} (comisión ${moneda(calculo.comision.total)}` +
              `${calculo.envio ? `, envío ${moneda(calculo.envio)}` : ''}, retenciones ${moneda(calculo.isr + calculo.iva)}).`
            : ' Mercado Libre cobra la comisión de ese tipo de publicación cuando vendas.'),
        buttons: [
          { text: 'Cancelar', role: 'cancel' },
          { text: 'Publicar', handler: () => { confirmar(datos); } },
        ],
      });
    } catch (e) {
      setProgreso(null);
      alerta({ header: 'Mercado Libre no aceptó la publicación', message: mensaje(e), buttons: ['OK'] });
    }
  };

  const confirmar = async (datos: NuevaPublicacion) => {
    try {
      setProgreso({ texto: 'Publicando…' });
      const r = await publicar(datos, desc);
      setProgreso(null);
      await guardando.current;
      await borrarBorrador(borradorId.current);
      if (r.avisoDescripcion) toast({ message: r.avisoDescripcion, duration: 7000, color: 'warning' });
      else toast({ message: `Publicado: ${r.item.id}`, duration: 3000 });
      router.push(`/publicacion/${r.item.id}`, 'forward', 'replace');
    } catch (e) {
      setProgreso(null);
      alerta({ header: 'No se pudo publicar', message: mensaje(e), buttons: ['OK'] });
    }
  };

  // ---------- Vista ----------
  const campoAtributo = (a: Atributo) => {
    const v = valores[a.id] || {};
    const etiqueta = `${a.name}${obligatorio(a) ? ' *' : ''}`;
    if (a.value_type === 'number_unit') {
      return (
        <IonItem key={a.id}>
          <IonInput label={etiqueta} labelPlacement="stacked" type="number" inputmode="decimal" value={v.numero}
            onIonInput={(e) => ponValor(a.id, { ...v, numero: String(e.detail.value || '') })} />
          <IonSelect slot="end" interface="popover" value={v.unidad || a.default_unit || a.allowed_units?.[0]?.id}
            onIonChange={(e) => ponValor(a.id, { ...v, unidad: e.detail.value })}>
            {(a.allowed_units || []).map((u) => <IonSelectOption key={u.id} value={u.id}>{u.name}</IonSelectOption>)}
          </IonSelect>
        </IonItem>
      );
    }
    const opciones = a.values || [];
    const libre = a.value_type !== 'list' && a.value_type !== 'boolean';
    if (opciones.length && !(libre && v.value_id === OTRO) && !(libre && v.value_name && !v.value_id)) {
      return (
        <IonItem key={a.id}>
          <IonSelect label={etiqueta} labelPlacement="stacked" interface="action-sheet" value={v.value_id}
            onIonChange={(e) => ponValor(a.id, e.detail.value === OTRO ? { value_id: OTRO } : { value_id: e.detail.value, value_name: opciones.find((o) => o.id === e.detail.value)?.name })}>
            {opciones.map((o) => <IonSelectOption key={o.id} value={o.id}>{o.name}</IonSelectOption>)}
            {libre && <IonSelectOption value={OTRO}>Otro (escribir)…</IonSelectOption>}
          </IonSelect>
        </IonItem>
      );
    }
    return (
      <IonItem key={a.id}>
        <IonInput label={etiqueta} labelPlacement="stacked" value={v.value_name} placeholder={a.hint || ''}
          type={a.value_type === 'number' ? 'number' : 'text'}
          onIonInput={(e) => ponValor(a.id, { value_name: String(e.detail.value || '') })} />
      </IonItem>
    );
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start"><IonBackButton defaultHref="/inicio" /></IonButtons>
          <IonTitle>Nueva publicación</IonTitle>
        </IonToolbar>
        {progreso && <IonProgressBar value={progreso.fraccion} type={progreso.fraccion === undefined ? 'indeterminate' : 'determinate'} />}
      </IonHeader>
      <IonContent>
        {!enLinea && (
          <div className="aviso sin-red">
            <IonIcon icon={cloudOfflineOutline} />
            <p>Sin internet. Captura fotos y datos: se guardan como borrador. La categoría, las características y la
              publicación se completan cuando haya conexión.</p>
          </div>
        )}
        {/* Fotos */}
        <IonListHeader><IonLabel>Fotos</IonLabel></IonListHeader>
        <div className="fotos">
          {fotos.map((f, i) => (
            <div key={f.webPath} className="foto">
              <img src={f.webPath} alt="" />
              {i === 0 && <span className="portada">Portada</span>}
              <IonIcon icon={closeCircle} className="quitar" onClick={() => setFotos((x) => x.filter((y) => y !== f))} />
            </div>
          ))}
          <button className="foto agregar" onClick={tomarFoto}><IonIcon icon={camera} /><span>Cámara</span></button>
          <button className="foto agregar" onClick={elegirFotos}><IonIcon icon={images} /><span>Galería</span></button>
        </div>
        <p className="nota ion-padding-horizontal">La primera foto es la portada: fondo claro y el producto completo.</p>
        <div className="ion-padding-horizontal">
          <IonButton fill="outline" size="small" onClick={() =>
            copiarPromptFotos().then(() => toast({
              message: 'Prompt copiado. Pégalo junto con una foto en tu editor con IA (ChatGPT, Gemini…). Revisa que el producto se vea igual.',
              duration: 5000,
            }))}>
            <IonIcon slot="start" icon={colorWandOutline} />Copiar prompt para mejorar fotos
          </IonButton>
        </div>

        {/* Claude */}
        <IonList inset>
          <IonItem>
            <IonInput label="Datos para Claude (opcional)" labelPlacement="stacked" value={notas}
              placeholder="ej. lo compré en 2023, incluye caja y cargador"
              onIonInput={(e) => setNotas(String(e.detail.value || ''))} />
          </IonItem>
          <IonItem lines="none">
            <IonButton fill="outline" size="small" onClick={claude}><IonIcon slot="start" icon={sparklesOutline} />Pedir a Claude</IonButton>
            <IonButton fill="clear" size="small" onClick={pegarClaude}><IonIcon slot="start" icon={clipboardOutline} />Pegar respuesta</IonButton>
          </IonItem>
          <IonItem lines="none">
            <IonNote className="nota">
              Al pedir, la petición se copia sola: si en Claude solo llegan las fotos, pégala en el mensaje y envía. Luego copia
              la respuesta completa y toca Pegar respuesta.{' '}
              <a onClick={() => copiarPeticion([titulo, notas].filter(Boolean).join('. ')).then(() => toast({ message: 'Petición copiada.', duration: 2000 }))}>
                Copiar petición otra vez
              </a>
            </IonNote>
          </IonItem>
        </IonList>

        {/* Título y categoría */}
        <IonList inset>
          <IonItem>
            <IonInput label="Título *" labelPlacement="stacked" maxlength={60} counter value={titulo}
              placeholder="Producto, marca, modelo y característica"
              onIonInput={(e) => setTitulo(String(e.detail.value || ''))}
              onIonBlur={() => { if (!cat) buscarCategoria(titulo, false); }} />
          </IonItem>
          <IonItem lines="none">
            <IonButton size="small" onClick={() => buscarCategoria()} disabled={titulo.trim().length < 3}>Buscar categoría</IonButton>
          </IonItem>
          {predicciones === null && titulo && !cat && <IonItem lines="none"><IonSpinner name="dots" /></IonItem>}
          {predicciones && predicciones.length > 0 && (
            <IonRadioGroup value={cat?.id} onIonChange={(e) => { const p = predicciones.find((x) => x.category_id === e.detail.value); if (p) elegirCategoria(p); }}>
              {predicciones.map((p) => (
                <IonItem key={p.category_id}>
                  <IonRadio value={p.category_id} justify="space-between">
                    {p.category_name}
                    <br />
                    <IonNote>{p.domain_name}</IonNote>
                  </IonRadio>
                </IonItem>
              ))}
            </IonRadioGroup>
          )}
          {predicciones && predicciones.length === 0 && <IonItem lines="none"><IonNote>Sin sugerencias; prueba con otro título.</IonNote></IonItem>}
          {cat && <IonItem lines="none"><IonNote>{cat.path_from_root.map((x) => x.name).join(' › ')}</IonNote></IonItem>}
        </IonList>

        <IonList inset>
          <IonListHeader><IonLabel>Condición</IonLabel></IonListHeader>
          <IonItem lines="none">
            <IonSegment value={condicion} onIonChange={(e) => setCondicion(e.detail.value as typeof condicion)}>
              {condiciones.map((c) => <IonSegmentButton key={c} value={c}>{CONDICIONES[c]}</IonSegmentButton>)}
            </IonSegment>
          </IonItem>
        </IonList>

        {cat && (
          <IonList inset>
            <IonListHeader><IonLabel>Características</IonLabel></IonListHeader>
            {lista.map(campoAtributo)}
            <IonItem lines="none">
              <IonToggle checked={todos} onIonChange={(e) => setTodos(e.detail.checked)}>Mostrar las opcionales</IonToggle>
            </IonItem>
          </IonList>
        )}

        <IonList inset>
          <IonListHeader><IonLabel>Venta</IonLabel></IonListHeader>
          <IonItem>
            <IonInput label="Precio (MXN) *" labelPlacement="stacked" type="number" inputmode="decimal" value={precio}
              onIonInput={(e) => setPrecio(String(e.detail.value || ''))} />
          </IonItem>
          <IonItem>
            <IonInput label="Cantidad disponible *" labelPlacement="stacked" type="number" inputmode="numeric" value={cantidad}
              onIonInput={(e) => setCantidad(String(e.detail.value || ''))} />
          </IonItem>
          {cat && (
            <IonItem>
              <IonSelect label="Tipo de publicación *" labelPlacement="stacked" interface="action-sheet" value={tipo}
                onIonChange={(e) => setTipo(e.detail.value)}>
                {tipos.map((t) => <IonSelectOption key={t.id} value={t.id}>{t.name}</IonSelectOption>)}
              </IonSelect>
            </IonItem>
          )}
          <IonItem>
            <IonSelect label="Garantía" labelPlacement="stacked" interface="action-sheet" value={garantia}
              onIonChange={(e) => setGarantia(e.detail.value)}>
              {GARANTIAS.map((g) => <IonSelectOption key={g.id} value={g.id}>{g.nombre}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          <IonItem>
            <IonTextarea label="Descripción" labelPlacement="stacked" autoGrow rows={4} value={desc}
              placeholder="Estado, qué incluye, medidas. Sin teléfonos ni enlaces."
              onIonInput={(e) => setDesc(String(e.detail.value || ''))} />
          </IonItem>
        </IonList>
        {cat && <Ganancia precio={Number(precio) || 0} categoriaId={cat.id} tipo={tipo} condicion={condicion} onCalculo={setCalculo} />}

        <div className="ion-padding">
          {progreso && <p className="nota centro">{progreso.texto}</p>}
          {guardado && <p className="nota centro">Guardado como borrador en este teléfono.</p>}
          <IonButton expand="block" onClick={enviar} disabled={!!progreso || !cat || !enLinea}>Revisar y publicar</IonButton>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Nueva;
