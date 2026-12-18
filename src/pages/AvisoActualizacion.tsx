import { IonButton, IonProgressBar, useIonToast } from '@ionic/react';
import { useEffect, useState } from 'react';
import { mensaje } from '../services/ajustes';
import { buscarActualizacion, instalar, type Version } from '../services/actualizar';

let revisado = false; // una revisión automática por sesión de la app

/** Aviso en Inicio cuando hay una versión nueva en GitHub. */
const AvisoActualizacion: React.FC = () => {
  const [v, setV] = useState<Version | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const [toast] = useIonToast();

  useEffect(() => {
    if (revisado) return;
    revisado = true;
    buscarActualizacion().then(setV).catch(() => undefined);
  }, []);

  if (!v) return null;
  const actualizar = async () => {
    setAvance(0);
    try {
      await instalar(v, setAvance);
    } catch (e) {
      toast({ message: mensaje(e), duration: 5000, color: 'danger' });
    } finally {
      setAvance(null);
    }
  };
  return (
    <div className="aviso">
      <p>Hay una versión nueva: <b>{v.version}</b>.</p>
      {avance !== null ? (
        <IonProgressBar value={avance} />
      ) : (
        <>
          <IonButton size="small" onClick={actualizar}>Actualizar</IonButton>
          <IonButton size="small" fill="clear" color="medium" onClick={() => setV(null)}>Después</IonButton>
        </>
      )}
    </div>
  );
};

export default AvisoActualizacion;
