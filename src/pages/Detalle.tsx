import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { mensaje } from '../services/ajustes';
import { actualizar, actualizarDescripcion, descripcion, ESTADOS, moneda, publicacion, type Publicacion } from '../services/ml';

const Detalle: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<Publicacion | null>(null);
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');
  const [desc, setDesc] = useState('');
  const [descOriginal, setDescOriginal] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [toast] = useIonToast();
  const [alerta] = useIonAlert();

  const cargar = async () => {
    const x = await publicacion(id);
    setP(x);
    setPrecio(String(x.price));
    setStock(String(x.available_quantity));
    const d = await descripcion(id);
    setDesc(d);
    setDescOriginal(d);
  };

  useEffect(() => {
    cargar().catch((e) => toast({ message: mensaje(e), duration: 4000, color: 'danger' }));
  }, [id]);

  const hacer = async (accion: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await accion();
      await cargar();
      toast({ message: ok, duration: 2000 });
    } catch (e) {
      toast({ message: mensaje(e), duration: 6000, color: 'danger' });
    } finally {
      setOcupado(false);
    }
  };

  const guardar = () => {
    const cambios: { price?: number; available_quantity?: number } = {};
    if (Number(precio) !== p!.price) cambios.price = Number(precio);
    if (Number(stock) !== p!.available_quantity) cambios.available_quantity = Number(stock);
    hacer(async () => {
      if (Object.keys(cambios).length) await actualizar(id, cambios);
      if (desc !== descOriginal) await actualizarDescripcion(id, desc);
    }, 'Cambios guardados.');
  };

  const finalizar = () =>
    alerta({
      header: 'Finalizar publicación',
      message: 'Una publicación finalizada ya no se puede reactivar; tendrías que publicarla de nuevo. ¿Continuar?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Finalizar', role: 'destructive', handler: () => { hacer(() => actualizar(id, { status: 'closed' }), 'Publicación finalizada.'); } },
      ],
    });

  const abrir = () => window.cordova?.InAppBrowser.open(p!.permalink, '_system', '');

  if (!p) return (<IonPage><IonContent><div className="vacio"><IonSpinner /></div></IonContent></IonPage>);
  const cambiado = Number(precio) !== p.price || Number(stock) !== p.available_quantity || desc !== descOriginal;
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start"><IonBackButton defaultHref="/inicio" /></IonButtons>
          <IonTitle>{p.id}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <h2 className="titulo-detalle">{p.title}</h2>
        <p className="nota">
          <span className={`estado ${p.status}`}>{ESTADOS[p.status] || p.status}</span> · {moneda(p.price)} ·{' '}
          {p.sold_quantity || 0} vendidos
        </p>
        <IonList>
          <IonItem>
            <IonInput label="Precio (MXN)" labelPlacement="stacked" type="number" inputmode="decimal" value={precio}
              onIonInput={(e) => setPrecio(String(e.detail.value || ''))} />
          </IonItem>
          <IonItem>
            <IonInput label="Disponibles" labelPlacement="stacked" type="number" inputmode="numeric" value={stock}
              onIonInput={(e) => setStock(String(e.detail.value || ''))} />
          </IonItem>
          <IonItem>
            <IonTextarea label="Descripción" labelPlacement="stacked" autoGrow value={desc}
              onIonInput={(e) => setDesc(String(e.detail.value || ''))} />
          </IonItem>
        </IonList>
        <IonButton expand="block" disabled={!cambiado || ocupado || Number(precio) <= 0} onClick={guardar}>
          Guardar cambios
        </IonButton>
        {p.status === 'active' && (
          <IonButton expand="block" fill="outline" disabled={ocupado} onClick={() => hacer(() => actualizar(id, { status: 'paused' }), 'Publicación pausada.')}>
            Pausar
          </IonButton>
        )}
        {p.status === 'paused' && (
          <IonButton expand="block" fill="outline" disabled={ocupado} onClick={() => hacer(() => actualizar(id, { status: 'active' }), 'Publicación reactivada.')}>
            Reactivar
          </IonButton>
        )}
        <IonButton expand="block" fill="clear" onClick={abrir}>Ver en Mercado Libre</IonButton>
        {p.status !== 'closed' && (
          <IonButton expand="block" fill="clear" color="danger" disabled={ocupado} onClick={finalizar}>
            Finalizar publicación
          </IonButton>
        )}
        {ocupado && <div className="centro"><IonSpinner /></div>}
        <IonLabel />
      </IonContent>
    </IonPage>
  );
};

export default Detalle;
