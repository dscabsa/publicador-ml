import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonThumbnail,
  IonTitle,
  IonToolbar,
  useIonViewWillEnter,
} from '@ionic/react';
import { add, helpCircleOutline, settingsOutline } from 'ionicons/icons';
import { useState } from 'react';
import { leerSesion, mensaje } from '../services/ajustes';
import AvisoActualizacion from './AvisoActualizacion';
import { ESTADOS, misPublicaciones, moneda, type Publicacion } from '../services/ml';

const Inicio: React.FC = () => {
  const [items, setItems] = useState<Publicacion[] | null>(null);
  const [filtro, setFiltro] = useState<string>('active');
  const [error, setError] = useState('');
  const [conSesion, setConSesion] = useState(true);

  const cargar = async (status = filtro) => {
    setError('');
    const s = await leerSesion();
    setConSesion(!!s);
    if (!s) return setItems([]);
    try {
      setItems(await misPublicaciones(status === 'todas' ? undefined : status));
    } catch (e) {
      setError(mensaje(e));
      setItems([]);
    }
  };

  useIonViewWillEnter(() => {
    cargar();
  });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Mis publicaciones</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/ayuda" aria-label="Cómo funciona">
              <IonIcon slot="icon-only" icon={helpCircleOutline} />
            </IonButton>
            <IonButton routerLink="/ajustes" aria-label="Ajustes">
              <IonIcon slot="icon-only" icon={settingsOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={filtro} onIonChange={(e) => { const v = String(e.detail.value); setFiltro(v); setItems(null); cargar(v); }}>
            <IonSegmentButton value="active">Activas</IonSegmentButton>
            <IonSegmentButton value="paused">Pausadas</IonSegmentButton>
            <IonSegmentButton value="todas">Todas</IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={async (e) => { await cargar(); e.detail.complete(); }}>
          <IonRefresherContent />
        </IonRefresher>

        <AvisoActualizacion />
        {!conSesion && (
          <div className="aviso">
            <p>Para empezar, captura los datos de tu aplicación del DevCenter e inicia sesión con Mercado Libre.</p>
            <IonButton routerLink="/ajustes" size="small">Ir a Ajustes</IonButton>
            <IonButton routerLink="/ayuda" size="small" fill="clear">Cómo funciona</IonButton>
          </div>
        )}
        {error && <p className="error ion-padding">{error}</p>}
        {items === null ? (
          <div className="vacio"><IonSpinner /></div>
        ) : items.length === 0 && conSesion && !error ? (
          <div className="vacio">
            <p>No hay publicaciones aquí.</p>
            <p className="nota">Toca + para publicar un artículo.</p>
          </div>
        ) : (
          <IonList>
            {items.map((p) => (
              <IonItem key={p.id} routerLink={`/publicacion/${p.id}`} detail>
                <IonThumbnail slot="start">
                  {(p.secure_thumbnail || p.thumbnail) && <img src={p.secure_thumbnail || p.thumbnail} alt="" />}
                </IonThumbnail>
                <IonLabel>
                  <h2>{p.title}</h2>
                  <p>
                    {moneda(p.price)} · {p.available_quantity} disp.{p.sold_quantity ? ` · ${p.sold_quantity} vendidos` : ''}
                  </p>
                </IonLabel>
                <span slot="end" className={`estado ${p.status}`}>{ESTADOS[p.status] || p.status}</span>
              </IonItem>
            ))}
          </IonList>
        )}

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton routerLink="/nueva" disabled={!conSesion} aria-label="Nueva publicación">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
      </IonContent>
    </IonPage>
  );
};

export default Inicio;
