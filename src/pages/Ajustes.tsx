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
  IonListHeader,
  IonNote,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonToast,
  useIonViewWillEnter,
} from '@ionic/react';
import { useEffect, useState } from 'react';
import { guardarAjustes, leerAjustes, leerSesion, mensaje, REDIRECT_DEFAULT, type Ajustes as TAjustes, type Sesion } from '../services/ajustes';
import { cerrarSesion, iniciarSesion } from '../services/auth';

const Ajustes: React.FC = () => {
  const [a, setA] = useState<TAjustes | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(false);
  const [toast] = useIonToast();

  const cargar = () => {
    leerAjustes().then(setA);
    leerSesion().then(setSesion);
  };
  // La página debe dibujar siempre su IonPage: si regresa null mientras carga, Ionic no hace la transición
  // ni dispara useIonViewWillEnter, y la pantalla nunca se abre.
  useEffect(cargar, []);
  useIonViewWillEnter(cargar);

  const cambiar = async (c: Partial<TAjustes>) => setA(await guardarAjustes(c));

  const entrar = async () => {
    setCargando(true);
    try {
      const s = await iniciarSesion();
      setSesion(s);
      toast({ message: `Sesión iniciada como ${s.nickname || s.userId}.`, duration: 2500 });
    } catch (e) {
      toast({ message: mensaje(e), duration: 5000, color: 'danger' });
    } finally {
      setCargando(false);
    }
  };

  const salir = async () => {
    await cerrarSesion();
    setSesion(null);
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start">
            <IonBackButton defaultHref="/inicio" />
          </IonButtons>
          <IonTitle>Ajustes</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {!a ? (
          <div className="vacio"><IonSpinner /></div>
        ) : (
        <>
        <IonList inset>
          <IonListHeader>
            <IonLabel>Cuenta de Mercado Libre</IonLabel>
          </IonListHeader>
          <IonItem>
            <IonLabel>
              {sesion ? (
                <>
                  <h2>{sesion.nickname || `Usuario ${sesion.userId}`}</h2>
                  <p>Sesión iniciada. Se renueva sola.</p>
                </>
              ) : (
                <p>Sin sesión.</p>
              )}
            </IonLabel>
            {cargando ? (
              <IonSpinner slot="end" />
            ) : sesion ? (
              <IonButton slot="end" fill="outline" color="medium" onClick={salir}>
                Cerrar sesión
              </IonButton>
            ) : (
              <IonButton slot="end" onClick={entrar} disabled={!a.clientId || !a.clientSecret}>
                Iniciar sesión
              </IonButton>
            )}
          </IonItem>
        </IonList>

        <IonList inset>
          <IonListHeader>
            <IonLabel>Aplicación del DevCenter</IonLabel>
          </IonListHeader>
          <IonItem>
            <IonInput label="App ID" labelPlacement="stacked" inputmode="numeric" value={a.clientId}
              onIonChange={(e) => cambiar({ clientId: String(e.detail.value || '').trim() })} />
          </IonItem>
          <IonItem>
            <IonInput label="Secret Key" labelPlacement="stacked" type="password" value={a.clientSecret}
              onIonChange={(e) => cambiar({ clientSecret: String(e.detail.value || '').trim() })} />
          </IonItem>
          <IonItem>
            <IonInput label="Redirect URI" labelPlacement="stacked" value={a.redirectUri}
              onIonChange={(e) => cambiar({ redirectUri: String(e.detail.value || '').trim() || REDIRECT_DEFAULT })} />
          </IonItem>
        </IonList>
        <p className="nota ion-padding-horizontal">
          Los datos están en developers.mercadolibre.com.mx, en Mis aplicaciones. La Redirect URI debe ser idéntica a la
          registrada allá; la app la intercepta y nunca la abre. Todo se guarda solo en este teléfono.
        </p>
        <IonNote className="ion-padding-horizontal">Publicador ML 1.0.1</IonNote>
        </>
        )}
      </IonContent>
    </IonPage>
  );
};

export default Ajustes;
