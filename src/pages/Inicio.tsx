import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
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
  useIonAlert,
  useIonViewWillEnter,
} from '@ionic/react';
import { add, cloudOfflineOutline, documentTextOutline, helpCircleOutline, settingsOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { leerSesion, mensaje } from '../services/ajustes';
import AvisoActualizacion from './AvisoActualizacion';
import { borrarBorrador, listarBorradores, type Borrador } from '../services/borradores';
import { ESTADOS, misPublicaciones, moneda, type Publicacion } from '../services/ml';

const Inicio: React.FC = () => {
  const [items, setItems] = useState<Publicacion[] | null>(null);
  const [filtro, setFiltro] = useState<string>('active');
  const [error, setError] = useState('');
  const [conSesion, setConSesion] = useState(true);
  const [borradores, setBorradores] = useState<Borrador[]>([]);
  const [alerta] = useIonAlert();

  const cargar = async (status = filtro) => {
    setError('');
    setBorradores(await listarBorradores());
    if (status === 'borradores') return setItems([]);
    if (!navigator.onLine) {
      setError('Sin internet. Puedes seguir capturando publicaciones: se guardan en Borradores.');
      return setItems([]);
    }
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
  // la lista de borradores se refresca cuando Nueva termina de guardar
  useEffect(() => {
    const f = () => listarBorradores().then(setBorradores);
    window.addEventListener('borradores', f);
    return () => window.removeEventListener('borradores', f);
  }, []);

  const borrar = (b: Borrador) =>
    alerta({
      header: '¿Borrar borrador?',
      message: `"${b.titulo || 'Sin título'}" y sus fotos se borran de este teléfono. No se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Borrar', role: 'destructive', handler: () => { borrarBorrador(b.id).then(() => cargar()); } },
      ],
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
            <IonSegmentButton value="borradores">Borradores{borradores.length ? ` (${borradores.length})` : ''}</IonSegmentButton>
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
        {error && (
          <div className={navigator.onLine ? 'error ion-padding' : 'aviso sin-red'}>
            {!navigator.onLine && <IonIcon icon={cloudOfflineOutline} />}
            <p>{error}</p>
          </div>
        )}
        {filtro === 'borradores' ? (
          borradores.length === 0 ? (
            <div className="vacio">
              <p>No hay borradores.</p>
              <p className="nota">Todo lo que captures en una publicación nueva se guarda aquí, aun sin internet.</p>
            </div>
          ) : (
            <IonList>
              {borradores.map((b) => (
                <IonItemSliding key={b.id}>
                  <IonItem routerLink={`/nueva?borrador=${b.id}`} detail>
                    <IonThumbnail slot="start">
                      {b.fotos[0] ? <img src={b.fotos[0].webPath} alt="" /> : <IonIcon icon={documentTextOutline} className="sin-foto" />}
                    </IonThumbnail>
                    <IonLabel>
                      <h2>{b.titulo || 'Sin título'}</h2>
                      <p>
                        {Number(b.precio) > 0 ? moneda(Number(b.precio)) : 'Sin precio'} · {b.fotos.length} foto(s) ·{' '}
                        {new Date(b.actualizado).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </IonLabel>
                  </IonItem>
                  <IonItemOptions side="end">
                    <IonItemOption color="danger" onClick={() => borrar(b)}>Borrar</IonItemOption>
                  </IonItemOptions>
                </IonItemSliding>
              ))}
            </IonList>
          )
        ) : items === null ? (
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
          <IonFabButton routerLink="/nueva" aria-label="Nueva publicación">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
      </IonContent>
    </IonPage>
  );
};

export default Inicio;
